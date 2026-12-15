import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * STEP 8 (automatic editing): combines the rendered silent animation with
 * its voice-over track. `musicFile` is optional and must be a track you
 * hold the rights to use (Rule: no illegal music/SFX) - when omitted the
 * final video carries voice-over only.
 *
 * Captions are burned in by the Remotion render itself (Scene.tsx's
 * animated per-line caption card, which covers narrator lines too) - this
 * step intentionally does NOT also burn the `srtFile` via an ffmpeg
 * `subtitles` filter, which used to stack a second, differently-styled
 * caption track on top of the first in the same screen region. `srtFile`
 * is kept as a parameter (and still generated upstream) in case a future
 * feature wants to upload it as a separate YouTube caption track.
 *
 * The voice track is run through `loudnorm` (EBU R128 loudness
 * normalization) so volume is consistent episode-to-episode regardless of
 * how loud the source TTS happened to render, and gets a brief fade-in so
 * the video never opens on an abrupt audio cut (a fade-OUT would need the
 * final duration measured up front via a separate ffprobe pass - skipped
 * here as a secondary nicety; the mux still ends cleanly via `-shortest`,
 * it just isn't additionally faded). When `musicFile` is given, the music
 * is ducked to a fixed -16dB relative to the voice (not a dynamic
 * sidechain compressor - no new audio-processing dependency is pulled in
 * for that, so this is a fixed-level duck, not one that reacts moment-to-
 * moment to how loud the voice is - documented here rather than silently
 * assumed to be smarter than it is).
 */
export async function muxFinal(
  silentVideoFile: string,
  voiceoverFile: string,
  srtFile: string,
  outFile: string,
  musicFile?: string
): Promise<string> {
  void srtFile;

  // A short, fixed fade-in works for every clip length this pipeline
  // produces without needing the final duration up front.
  const FADE_SEC = 0.3;

  if (musicFile) {
    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      silentVideoFile,
      "-i",
      voiceoverFile,
      "-i",
      musicFile,
      "-filter_complex",
      `[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=${FADE_SEC}[voice];` +
        `[2:a]volume=0.15,afade=t=in:st=0:d=${FADE_SEC}[music];` +
        `[voice][music]amix=inputs=2:duration=first[aout]`,
      "-map",
      "0:v",
      "-map",
      "[aout]",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      outFile,
    ]);
  } else {
    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      silentVideoFile,
      "-i",
      voiceoverFile,
      "-filter_complex",
      `[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=${FADE_SEC}[aout]`,
      "-map",
      "0:v",
      "-map",
      "[aout]",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      outFile,
    ]);
  }

  return outFile;
}
