import React from "react";
import { Composition } from "remotion";
import { z } from "zod";
import { Episode, type EpisodeProps } from "./Episode";
import { Thumbnail, type ThumbnailProps } from "./Thumbnail";

const FPS = 30;
// Landscape (uploaded as a normal YouTube video) vs. short (uploaded as a
// YouTube Short: portrait, same 1080 as landscape's height, just transposed).
const LANDSCAPE_WIDTH = 1920;
const LANDSCAPE_HEIGHT = 1080;
const SHORT_WIDTH = 1080;
const SHORT_HEIGHT = 1920;

function dimensionsFor(contentType: unknown): { width: number; height: number } {
  return contentType === "short"
    ? { width: SHORT_WIDTH, height: SHORT_HEIGHT }
    : { width: LANDSCAPE_WIDTH, height: LANDSCAPE_HEIGHT };
}

// Loose schemas: the real shapes are `EpisodeProps`/`ThumbnailProps`;
// Remotion only needs a zod object here to type-check `calculateMetadata`.
const episodeSchema = z.object({
  timeline: z.any(),
  characters: z.any(),
  contentType: z.any(),
  niche: z.any(),
});

const thumbnailSchema = z.object({
  character: z.any(),
  expression: z.any(),
  environment: z.any(),
  background: z.any(),
  lighting: z.any(),
  text: z.any(),
  contentType: z.any(),
});

const defaultProps: EpisodeProps = {
  timeline: { scenes: [], totalDurationMs: 2000, voiceoverFile: "", srtFile: "" },
  characters: {},
};

const thumbnailDefaultProps: ThumbnailProps = {
  character: { primary: "#4C8BF5", secondary: "#FFD166", shape: "blob" },
  expression: "surprised",
  environment: undefined,
  background: undefined,
  lighting: undefined,
  text: "WOW!",
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition<typeof episodeSchema, EpisodeProps>
        id="Episode"
        component={Episode}
        width={LANDSCAPE_WIDTH}
        height={LANDSCAPE_HEIGHT}
        fps={FPS}
        durationInFrames={Math.round((defaultProps.timeline.totalDurationMs / 1000) * FPS) || 1}
        schema={episodeSchema}
        defaultProps={defaultProps}
        calculateMetadata={({ props }) => {
          const timeline = props.timeline as EpisodeProps["timeline"];
          const durationInFrames = Math.max(1, Math.round((timeline.totalDurationMs / 1000) * FPS));
          return { durationInFrames, fps: FPS, ...dimensionsFor(props.contentType) };
        }}
      />
      {/* durationInFrames is 45 (not 1) even though only one still frame is
          ever captured: the character's entrance spring reads 0 opacity at
          frame 0, so `renderViralThumbnail` captures a later, settled frame
          instead - the composition needs those frames to exist to pick one. */}
      <Composition<typeof thumbnailSchema, ThumbnailProps>
        id="Thumbnail"
        component={Thumbnail}
        width={1280}
        height={720}
        fps={FPS}
        durationInFrames={45}
        schema={thumbnailSchema}
        defaultProps={thumbnailDefaultProps}
        calculateMetadata={({ props }) => dimensionsFor(props.contentType)}
      />
    </>
  );
};
