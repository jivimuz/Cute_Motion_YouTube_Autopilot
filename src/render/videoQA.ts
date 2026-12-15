import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";

const execFileAsync = promisify(execFile);

export type QAStatus = "APPROVED" | "NEEDS_REVISION" | "REJECTED";

export interface QACheckResult {
  name: string;
  status: "pass" | "warning" | "fail";
  detail: string;
}

export interface VideoQAReport {
  status: QAStatus;
  checks: QACheckResult[];
}

/**
 * Automated post-render video QA (Section 11 of the operating spec): this
 * actually decodes the rendered `final.mp4` with ffmpeg/ffprobe and
 * inspects it - it does NOT pretend a multimodal AI model looked at the
 * frames, because no such provider is configured for this pipeline. Every
 * check below is a measurable, deterministic signal (black frames, frozen/
 * duplicate frames, audio silence, audio clipping, wrong dimensions,
 * caption-length overflow) - the kind of problem that's actually visible
 * in the file, not a subjective "is this good" judgment. A future revision
 * that wires in a real vision-capable AI provider should ADD scene-sampling
 * checks here, not replace these - deterministic checks never go stale or
 * hallucinate a result.
 */
export async function runVideoQA(
  videoFile: string,
  srtFile: string | undefined,
  expectedOrientation: "landscape" | "short"
): Promise<VideoQAReport> {
  const checks: QACheckResult[] = [];

  // --- file exists & decodes at all ------------------------------------
  if (!fs.existsSync(videoFile)) {
    return {
      status: "REJECTED",
      checks: [{ name: "file_exists", status: "fail", detail: `${videoFile} does not exist - rendering did not produce an output file.` }],
    };
  }

  let probe: { width: number; height: number; durationSec: number } | null = null;
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=width,height",
      "-show_entries", "format=duration",
      "-of", "json",
      videoFile,
    ]);
    const data = JSON.parse(stdout);
    const stream = data.streams?.[0];
    probe = {
      width: stream?.width ?? 0,
      height: stream?.height ?? 0,
      durationSec: parseFloat(data.format?.duration ?? "0"),
    };
    checks.push({ name: "decode", status: "pass", detail: `Decodes fine: ${probe.width}x${probe.height}, ${probe.durationSec.toFixed(1)}s.` });
  } catch (err) {
    return {
      status: "REJECTED",
      checks: [{ name: "decode", status: "fail", detail: `ffprobe could not read the video: ${String((err as Error).message)}` }],
    };
  }

  // --- dimensions / orientation -----------------------------------------
  const isPortrait = probe.height > probe.width;
  const expectedPortrait = expectedOrientation === "short";
  if (isPortrait !== expectedPortrait) {
    checks.push({
      name: "orientation",
      status: "fail",
      detail: `Expected ${expectedOrientation} (${expectedPortrait ? "portrait" : "landscape"}) but got ${probe.width}x${probe.height} (${isPortrait ? "portrait" : "landscape"}).`,
    });
  } else {
    checks.push({ name: "orientation", status: "pass", detail: `Orientation matches ${expectedOrientation}.` });
  }

  if (probe.durationSec < 1) {
    checks.push({ name: "duration", status: "fail", detail: `Duration is ${probe.durationSec.toFixed(2)}s - effectively empty.` });
  } else {
    checks.push({ name: "duration", status: "pass", detail: `${probe.durationSec.toFixed(1)}s.` });
  }

  // --- black frames -------------------------------------------------------
  // blackdetect reports black_start/black_end on stderr; anything beyond a
  // brief opening/closing beat (<0.4s) is flagged - "opening starts with
  // excessive darkness" from the brief is exactly a long black_duration at
  // black_start=0.
  try {
    const { stderr } = await execFileAsync("ffmpeg", [
      "-i", videoFile,
      "-vf", "blackdetect=d=0.3:pic_th=0.98",
      "-an", "-f", "null", "-",
    ]).catch((e) => e as { stderr: string });
    const matches = [...stderr.matchAll(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/g)];
    const openingBlack = matches.find((m) => parseFloat(m[1]) < 0.5 && parseFloat(m[3]) > 0.8);
    if (openingBlack) {
      checks.push({
        name: "black_frames",
        status: "warning",
        detail: `Opens on ${parseFloat(openingBlack[3]).toFixed(1)}s of near-black video - "excessive darkness" at the start the brief specifically flags as a problem. Make sure scene 1 has a lit \`lighting\` value and isn't a dark cutaway.`,
      });
    } else if (matches.length > 0) {
      checks.push({
        name: "black_frames",
        status: "warning",
        detail: `${matches.length} black-frame span(s) detected mid-video (not at the opening) - verify these are intentional (a scene transition "hold", not a rendering gap).`,
      });
    } else {
      checks.push({ name: "black_frames", status: "pass", detail: "No significant black-frame spans detected." });
    }
  } catch {
    checks.push({ name: "black_frames", status: "warning", detail: "blackdetect could not run (ffmpeg build may lack the filter) - skipped." });
  }

  // --- frozen / duplicate frames -----------------------------------------
  // freezedetect flags any span where the frame stops changing for >=1s -
  // "excessive static scenes" / duplicate-frame-shaped problem, measured
  // directly on the actual pixels rather than inferred from the script.
  try {
    const { stderr } = await execFileAsync("ffmpeg", [
      "-i", videoFile,
      "-vf", "freezedetect=n=-30dB:d=1.0",
      "-an", "-f", "null", "-",
    ]).catch((e) => e as { stderr: string });
    const freezeCount = (stderr.match(/freeze_start/g) ?? []).length;
    if (freezeCount > 0) {
      checks.push({
        name: "frozen_frames",
        status: "warning",
        detail: `${freezeCount} frozen-frame span(s, >=1s each) detected - likely a scene with zero camera movement held too long. Cross-check against the Creative Director's "excessive static screen time" findings for the matching scene.`,
      });
    } else {
      checks.push({ name: "frozen_frames", status: "pass", detail: "No frozen-frame spans of 1s or longer detected." });
    }
  } catch {
    checks.push({ name: "frozen_frames", status: "warning", detail: "freezedetect could not run - skipped." });
  }

  // --- audio: silence & clipping ------------------------------------------
  try {
    const { stderr } = await execFileAsync("ffmpeg", [
      "-i", videoFile,
      "-af", "silencedetect=noise=-35dB:d=1.5",
      "-vn", "-f", "null", "-",
    ]).catch((e) => e as { stderr: string });
    const silenceCount = (stderr.match(/silence_start/g) ?? []).length;
    if (silenceCount > 1) {
      checks.push({
        name: "audio_silence",
        status: "warning",
        detail: `${silenceCount} silent span(s, >=1.5s each) in the audio track beyond the usual scene gap - check for a missed/failed voice-over line.`,
      });
    } else {
      checks.push({ name: "audio_silence", status: "pass", detail: "No unexpected long silences." });
    }
  } catch {
    checks.push({ name: "audio_silence", status: "warning", detail: "silencedetect could not run - skipped." });
  }

  try {
    const { stderr } = await execFileAsync("ffmpeg", [
      "-i", videoFile,
      "-af", "astats=metadata=1:reset=1",
      "-vn", "-f", "null", "-",
    ]).catch((e) => e as { stderr: string });
    const peaks = [...stderr.matchAll(/Peak level dB:\s*(-?[\d.]+)/g)].map((m) => parseFloat(m[1]));
    const maxPeak = peaks.length > 0 ? Math.max(...peaks) : null;
    if (maxPeak !== null && maxPeak > -0.3) {
      checks.push({
        name: "audio_clipping",
        status: "warning",
        detail: `Peak audio level reaches ${maxPeak.toFixed(2)} dB - at or above clipping. Re-check mux.ts's loudness normalization.`,
      });
    } else {
      checks.push({ name: "audio_clipping", status: "pass", detail: maxPeak !== null ? `Peak ${maxPeak.toFixed(2)} dB, no clipping.` : "No peak data available." });
    }
  } catch {
    checks.push({ name: "audio_clipping", status: "warning", detail: "astats could not run - skipped." });
  }

  // --- caption overflow (deterministic length heuristic) -------------------
  // Not a real rendered-pixel check (that would need an actual frame
  // screenshot + OCR or a headless layout measurement, out of scope here) -
  // this is a conservative proxy: a caption line that is very long relative
  // to how long it's on screen will either need a tiny font or get cut off.
  if (srtFile && fs.existsSync(srtFile)) {
    const srt = fs.readFileSync(srtFile, "utf-8");
    const blocks = srt.split(/\n\n+/).filter(Boolean);
    const overflowing: string[] = [];
    for (const block of blocks) {
      const lines = block.split("\n");
      const timeLine = lines[1];
      const text = lines.slice(2).join(" ");
      const m = timeLine?.match(/(\d\d):(\d\d):(\d\d),(\d\d\d) --> (\d\d):(\d\d):(\d\d),(\d\d\d)/);
      if (!m || !text) continue;
      const toMs = (h: string, mi: string, s: string, ms: string) => (+h * 3600 + +mi * 60 + +s) * 1000 + +ms;
      const durMs = toMs(m[5], m[6], m[7], m[8]) - toMs(m[1], m[2], m[3], m[4]);
      // ~12 readable characters/second is a comfortable mobile reading
      // budget at the caption sizes this renderer uses - well under actual
      // adult reading speed, intentionally conservative.
      const budget = Math.max(20, (durMs / 1000) * 12);
      if (text.length > budget * 1.4) {
        overflowing.push(`"${text.slice(0, 40)}..." (${text.length} chars in ${(durMs / 1000).toFixed(1)}s, budget ~${Math.round(budget)})`);
      }
    }
    if (overflowing.length > 0) {
      checks.push({
        name: "caption_overflow",
        status: "warning",
        detail: `${overflowing.length} caption line(s) likely too long to read comfortably at their on-screen duration: ${overflowing.slice(0, 2).join("; ")}`,
      });
    } else {
      checks.push({ name: "caption_overflow", status: "pass", detail: "All caption lines fit a comfortable reading-speed budget." });
    }
  }

  const fails = checks.filter((c) => c.status === "fail").length;
  const warnings = checks.filter((c) => c.status === "warning").length;
  const status: QAStatus = fails > 0 ? "REJECTED" : warnings > 2 ? "NEEDS_REVISION" : "APPROVED";
  return { status, checks };
}
