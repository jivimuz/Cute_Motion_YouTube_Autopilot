import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Timeline } from "../tts/voiceover.js";
import type { CharacterVisual } from "./remotion/Scene.js";
import type { ThumbnailProps } from "./remotion/Thumbnail.js";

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
  outFile: string,
  contentType?: "landscape" | "short"
): Promise<string> {
  const serveUrl = await getServeUrl();
  const inputProps = { timeline, characters, contentType };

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
 * Renders a dedicated, CTR-oriented thumbnail (bold caption text, zoomed
 * exaggerated-expression character, darkened scenery) - the "viral
 * thumbnail" generator. Prefer this over `renderThumbnail` below.
 */
export async function renderViralThumbnail(
  props: ThumbnailProps,
  outFile: string,
  contentType?: "landscape" | "short"
): Promise<string> {
  const serveUrl = await getServeUrl();
  const inputProps = { ...props, contentType };

  const composition = await selectComposition({
    serveUrl,
    id: "Thumbnail",
    inputProps,
  });

  // Frame 0 is mid-entrance-spring (the character pops in starting from 0
  // opacity/scale) - capture a frame once that settles instead of an empty
  // frame.
  await renderStill({
    serveUrl,
    composition,
    output: outFile,
    inputProps,
    frame: Math.round(composition.fps * 0.8),
  });

  return outFile;
}

/**
 * Plain fallback: renders one frame of the real character art as a
 * thumbnail (no caption text, no zoom) when no thumbnail text was
 * supplied. `atMs` should point at an expressive, representative moment.
 */
export async function renderThumbnail(
  timeline: Timeline,
  characters: Record<string, CharacterVisual>,
  atMs: number,
  outFile: string,
  contentType?: "landscape" | "short"
): Promise<string> {
  const serveUrl = await getServeUrl();
  const inputProps = { timeline, characters, contentType };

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
