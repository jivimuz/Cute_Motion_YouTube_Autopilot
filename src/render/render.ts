import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Timeline } from "../tts/voiceover.js";
import type { CharacterVisual } from "./remotion/Scene.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENTRY = path.resolve(__dirname, "remotion/index.ts");

let cachedServeUrl: string | null = null;

async function getServeUrl(): Promise<string> {
  if (cachedServeUrl) return cachedServeUrl;
  cachedServeUrl = await bundle({ entryPoint: ENTRY });
  return cachedServeUrl;
}

/**
 * Renders the silent animation track for one piece of content from its
 * voice-over timeline (STEP 5 / STEP 6 of the production pipeline). Audio,
 * subtitles and music are layered on afterwards by the mux step.
 */
export async function renderSilentVideo(
  timeline: Timeline,
  characters: Record<string, CharacterVisual>,
  outFile: string
): Promise<string> {
  const serveUrl = await getServeUrl();
  const inputProps = { timeline, characters };

  const composition = await selectComposition({
    serveUrl,
    id: "Episode",
    inputProps,
  });

  await renderMedia({
    serveUrl,
    composition,
    codec: "h264",
    outputLocation: outFile,
    inputProps,
  });

  return outFile;
}

/**
 * Renders one frame of the real character art as a thumbnail (STEP 9).
 * `atMs` should point at an expressive, representative moment of the story.
 */
export async function renderThumbnail(
  timeline: Timeline,
  characters: Record<string, CharacterVisual>,
  atMs: number,
  outFile: string
): Promise<string> {
  const serveUrl = await getServeUrl();
  const inputProps = { timeline, characters };

  const composition = await selectComposition({
    serveUrl,
    id: "Episode",
    inputProps,
  });

  await renderStill({
    serveUrl,
    composition,
    output: outFile,
    inputProps,
    frame: Math.round((atMs / 1000) * composition.fps),
  });

  return outFile;
}
