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
 */
export async function muxFinal(
  silentVideoFile: string,
  voiceoverFile: string,
  srtFile: string,
  outFile: string,
  musicFile?: string
): Promise<string> {
  void srtFile;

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
      `[1:a]volume=1.0[voice];[2:a]volume=0.15[music];[voice][music]amix=inputs=2:duration=first[aout]`,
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
      "-map",
      "0:v",
      "-map",
      "1:a",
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
