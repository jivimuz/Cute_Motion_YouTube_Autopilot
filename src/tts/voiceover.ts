import { EdgeTTS } from "node-edge-tts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";

const execFileAsync = promisify(execFile);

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

async function synthLine(
  line: ScriptLine,
  outFile: string,
  defaultVoice: string
): Promise<void> {
  const tts = new EdgeTTS({
    voice: line.voice ?? defaultVoice,
    pitch: line.pitch ?? "default",
    rate: line.rate ?? "default",
    // This sandbox's network goes through an HTTP(S) proxy that resolves
    // hostnames itself; node-edge-tts only tunnels through it when told to.
    proxy: process.env.https_proxy ?? process.env.HTTPS_PROXY,
  });
  await tts.ttsPromise(line.text, outFile);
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
