import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * STEP 8 (automatic editing): combines the rendered silent animation with
 * its voice-over track and burns in subtitles. `musicFile` is optional and
 * must be a track you hold the rights to use (Rule: no illegal music/SFX) -
 * when omitted the final video carries voice-over only.
 */
export async function muxFinal(
  silentVideoFile: string,
  voiceoverFile: string,
  srtFile: string,
  outFile: string,
  musicFile?: string
): Promise<string> {
  const escapedSrt = srtFile.replace(/:/g, "\\:").replace(/'/g, "\\'");
  const subtitleFilter = `subtitles='${escapedSrt}':force_style='FontName=DejaVu Sans,FontSize=16,PrimaryColour=&HFFFFFF&,OutlineColour=&H000000&,BorderStyle=3'`;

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
      `[1:a]volume=1.0[voice];[2:a]volume=0.15[music];[voice][music]amix=inputs=2:duration=first[aout];[0:v]${subtitleFilter}[vout]`,
      "-map",
      "[vout]",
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
      "-vf",
      subtitleFilter,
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
