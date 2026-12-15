import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const execFileAsync = promisify(execFile);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ScriptLine {
  speaker: string; // "narrator" or a character_name
  text: string;
  voice?: string; // edge-tts voice id, e.g. "id-ID-ArdiNeural"
  pitch?: string;
  rate?: string;
  expression?: string;
  movement?: string;
}

export interface ScriptScene {
  sceneNumber: number;
  environment?: string;
  /** The director's deliberate storyboard choice for this scene's framing -
   * one of: wide|medium|closeup|lowAngle|dutchTilt|sideLeft|sideRight (see
   * AGENTS.md's storyboard step and `pickShot`/`shotFraming` in
   * `Scene.tsx`). Overrides the automatic per-scene heuristic when set to
   * a recognized value; leave unset to let the renderer choose. This is
   * the shot *choice* (which angle/framing); `cameraMovement` below is the
   * motion *within* that choice (zoom/pan), not a substitute for it. */
  cameraAngle?: string;
  cameraMovement?: string;
  lighting?: string;
  background?: string;
  soundEffects?: string[];
  /** An optional physical interaction beat for this scene, beyond plain
   * talking: "point" (the active speaker gestures at something exciting),
   * "together" (every character on screen throws their arms up in a
   * synced cheer - a resolution/celebration beat), "jump" (the active
   * speaker bounces with extra energy). See AGENTS.md's script-writing
   * guidance for when to use each. */
  interaction?: "point" | "together" | "jump";
  /** "dialogue" (default) is the normal characters-talking shot. "cutaway"
   * replaces the character row entirely with a full-bleed illustrated shot
   * of an object/document/place/detail the narration is describing (an old
   * photo, a newspaper clipping, a map, a crime-scene-style detail, a
   * clock, ...) - this is what gives an episode varied "footage" instead
   * of the same two characters standing in front of a backdrop for its
   * entire runtime. See AGENTS.md's script-writing guidance for the
   * required ratio/spacing of cutaway scenes. */
  shotType?: "dialogue" | "cutaway";
  /** Only meaningful on a "cutaway" scene whose line states a real,
   * verifiable fact - NOT the in-story mystery/legend "evidence" beats,
   * which must stay as drawn illustrations. A short English search query
   * (e.g. "niagara falls winter frozen") for a REAL free-to-use,
   * no-license photo to show instead of a drawn illustration. The
   * pipeline searches a public-domain/CC0 image source before rendering
   * and falls back to the drawn illustration automatically if nothing
   * suitable is found - never assume this always succeeds. See
   * `src/render/stockPhoto.ts`. */
  realPhotoQuery?: string;
  /** One word (exact substring of this scene's dialogue/narration) to give
   * visual emphasis in the burned-in caption - rendered larger and in the
   * channel's accent color instead of plain text. Optional; a caption with
   * no emphasized word just renders as before. Pick the single word that
   * carries the beat (a number, a name, "stopped", "never") rather than a
   * whole phrase - this is a caption-readability aid (Section 10 of the
   * operating spec), not a second effect to overuse every scene. */
  emphasisWord?: string;
  /** How this scene cuts in from the previous one - "cut" (default, the
   * existing quick dip-fade), "flash" (a bright white frame-flash, for a
   * sudden reveal/shock beat), or "hold" (a brief freeze-to-black beat
   * before the scene starts, for a deliberate dramatic pause). Editing
   * variety (Section 8): using the same transition for every single scene
   * is part of what reads as a slideshow; reserve "flash"/"hold" for
   * scenes that actually land a reveal or a beat, not routine cuts. */
  transition?: "cut" | "flash" | "hold";
  /** Documentation-only: why this scene exists in the story (what new
   * information or turn it delivers). Never rendered or used by the
   * pipeline directly - it exists so the script author (and the Creative
   * Director review) can see at a glance whether a scene actually earns
   * its place, the same way a real shot list annotates each shot's story
   * purpose. Optional; omitting it changes nothing about the render. */
  narrativePurpose?: string;
  lines: ScriptLine[];
}

export interface Script {
  scenes: ScriptScene[];
}

export interface TimelineLine {
  speaker: string;
  text: string;
  file: string;
  startMs: number;
  endMs: number;
  expression?: string;
  movement?: string;
}

export interface TimelineScene {
  sceneNumber: number;
  environment?: string;
  cameraAngle?: string;
  cameraMovement?: string;
  lighting?: string;
  background?: string;
  soundEffects?: string[];
  interaction?: "point" | "together" | "jump";
  shotType?: "dialogue" | "cutaway";
  realPhotoQuery?: string;
  emphasisWord?: string;
  transition?: "cut" | "flash" | "hold";
  narrativePurpose?: string;
  /** Resolved by `produce` (see src/render/stockPhoto.ts) right before
   * rendering - a public/-relative path (for Remotion's `staticFile`) to a
   * downloaded free/no-license photo, or left unset if none was found or
   * `realPhotoQuery` wasn't set. Never set this by hand. */
  stockPhotoFile?: string;
  startMs: number;
  endMs: number;
  lines: TimelineLine[];
}

export interface Timeline {
  scenes: TimelineScene[];
  totalDurationMs: number;
  voiceoverFile: string;
  srtFile: string;
}

const GAP_MS = 450; // silence between lines, for natural pacing

async function getAudioDurationMs(file: string): Promise<number> {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    file,
  ]);
  return Math.round(parseFloat(stdout.trim()) * 1000);
}

// A content-addressed cache of synthesized lines (Section 9 of the
// operating spec: "TTS caching using content/configuration hashes"). Two
// real problems this solves: (1) edge-tts's free endpoint rate-limits
// (HTTP 429) under repeated short-interval requests - exactly what this
// pipeline hit repeatedly while iterating on a script locally - and a
// cache means re-running `produce` on an unchanged script re-synthesizes
// nothing; (2) it makes a re-render (e.g. after a camera/illustration-only
// code change) both faster and free of another round of API calls. The hash
// covers every input that changes the resulting audio - voice/pitch/rate
// and the exact text - so an edited line always gets a fresh cache key.
const TTS_CACHE_DIR = path.resolve(process.cwd(), "data", "tts-cache");

function ttsCacheKey(line: ScriptLine, defaultVoice: string): string {
  const payload = JSON.stringify({
    text: line.text,
    voice: line.voice ?? defaultVoice,
    pitch: line.pitch ?? "default",
    rate: line.rate ?? "default",
  });
  return crypto.createHash("sha256").update(payload).digest("hex");
}

/**
 * Synthesizes one line via edge-tts, with a content-hash cache (see
 * TTS_CACHE_DIR above) and a retry/backoff loop for transient failures -
 * most commonly edge-tts's free endpoint returning HTTP 429 under bursty
 * request volume. Retries 1s, then 3s, then 9s before giving up, so a
 * single rate-limit blip doesn't fail the whole production run the way it
 * did before this was added.
 */
/**
 * Synthesizes one line via edge-tts, with a content-hash cache (see
 * TTS_CACHE_DIR above) and a retry/backoff loop for transient failures -
 * most commonly edge-tts's service occasionally closing the connection
 * before sending audio under light rate-limiting. Calls the `edge-tts`
 * Python CLI (this server's environment needs the CLI form rather than
 * the `node-edge-tts` npm wrapper) - kept exactly as the server's own
 * hotfix had it, with the content-hash cache layered around it.
 */
async function synthLine(
  line: ScriptLine,
  outFile: string,
  defaultVoice: string
): Promise<void> {
  fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
  const cacheFile = path.join(TTS_CACHE_DIR, `${ttsCacheKey(line, defaultVoice)}.mp3`);

  if (fs.existsSync(cacheFile)) {
    fs.copyFileSync(cacheFile, outFile);
    return;
  }

  const voice = line.voice ?? defaultVoice;
  const textFile = outFile.replace(/\.mp3$/, ".txt");
  fs.writeFileSync(textFile, line.text, "utf-8");
  const args = ["-m", "edge_tts", "--voice", voice, "--file", textFile, "--write-media", outFile];
  if (line.rate) args.push("--rate", line.rate);
  if (line.pitch) args.push("--pitch", line.pitch);

  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await execFileAsync("python3", args);
      break;
    } catch (err) {
      if (attempt === maxAttempts) {
        fs.unlinkSync(textFile);
        throw err;
      }
      // edge-tts's service occasionally closes the connection before sending
      // audio under light rate-limiting; a short backoff and retry clears it.
      await sleep(attempt * 1500);
    }
  }
  fs.unlinkSync(textFile);
  fs.copyFileSync(outFile, cacheFile);
}

async function makeSilence(durationMs: number, outFile: string): Promise<void> {
  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `anullsrc=r=24000:cl=mono`,
    "-t",
    (durationMs / 1000).toFixed(3),
    "-q:a",
    "9",
    outFile,
  ]);
}

function srtTimestamp(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const msRem = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(
    msRem
  ).padStart(3, "0")}`;
}

function buildSrt(lines: { startMs: number; endMs: number; speaker: string; text: string }[]): string {
  return lines
    .map((l, i) => {
      const label = l.speaker === "narrator" ? l.text : `${l.speaker}: ${l.text}`;
      return `${i + 1}\n${srtTimestamp(l.startMs)} --> ${srtTimestamp(l.endMs)}\n${label}\n`;
    })
    .join("\n");
}

/**
 * Synthesizes voice-over for every line in the script, concatenates it into
 * a single track per content item, and derives per-scene timing so the
 * renderer and subtitles stay in sync with the audio (STEP 7 / STEP 8 of
 * the production pipeline).
 */
export async function buildVoiceover(
  contentId: string,
  script: Script,
  defaultVoice: string,
  outDir: string
): Promise<Timeline> {
  fs.mkdirSync(outDir, { recursive: true });
  const silenceFile = path.join(outDir, "_gap.mp3");
  await makeSilence(GAP_MS, silenceFile);

  const concatParts: string[] = [];
  const timelineScenes: TimelineScene[] = [];
  let cursorMs = 0;
  const allLinesForSrt: { startMs: number; endMs: number; speaker: string; text: string }[] = [];

  for (const scene of script.scenes) {
    const sceneStart = cursorMs;
    const timelineLines: TimelineLine[] = [];
    for (let i = 0; i < scene.lines.length; i++) {
      const line = scene.lines[i];
      const file = path.join(outDir, `scene${scene.sceneNumber}_line${i + 1}.mp3`);
      await synthLine(line, file, defaultVoice);
      const durationMs = await getAudioDurationMs(file);
      const startMs = cursorMs;
      const endMs = startMs + durationMs;
      timelineLines.push({ speaker: line.speaker, text: line.text, file, startMs, endMs, expression: line.expression, movement: line.movement });
      allLinesForSrt.push({ startMs, endMs, speaker: line.speaker, text: line.text });
      concatParts.push(file);
      cursorMs = endMs;
      if (i < scene.lines.length - 1) {
        concatParts.push(silenceFile);
        cursorMs += GAP_MS;
      }
    }
    // small breathing room between scenes
    concatParts.push(silenceFile);
    cursorMs += GAP_MS;
    timelineScenes.push({
      sceneNumber: scene.sceneNumber,
      environment: scene.environment,
      cameraAngle: scene.cameraAngle,
      cameraMovement: scene.cameraMovement,
      lighting: scene.lighting,
      background: scene.background,
      soundEffects: scene.soundEffects,
      interaction: scene.interaction,
      shotType: scene.shotType,
      realPhotoQuery: scene.realPhotoQuery,
      emphasisWord: scene.emphasisWord,
      transition: scene.transition,
      narrativePurpose: scene.narrativePurpose,
      startMs: sceneStart,
      endMs: cursorMs,
      lines: timelineLines,
    });
  }

  const voiceoverFile = path.join(outDir, "voiceover.mp3");
  const listFile = path.join(outDir, "concat_list.txt");
  fs.writeFileSync(
    listFile,
    concatParts.map((p) => `file '${path.resolve(p).replace(/'/g, "'\\''")}'`).join("\n")
  );
  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listFile,
    "-c:a",
    "libmp3lame",
    "-q:a",
    "3",
    voiceoverFile,
  ]);

  const srtFile = path.join(outDir, "captions.srt");
  fs.writeFileSync(srtFile, buildSrt(allLinesForSrt));

  const timeline: Timeline = {
    scenes: timelineScenes,
    totalDurationMs: cursorMs,
    voiceoverFile,
    srtFile,
  };
  fs.writeFileSync(path.join(outDir, "timeline.json"), JSON.stringify(timeline, null, 2));
  return timeline;
}
