import React from "react";
import { Composition } from "remotion";
import { z } from "zod";
import { Episode, type EpisodeProps } from "./Episode";

const FPS = 30;
const WIDTH = 1920;
const HEIGHT = 1080;

// Loose schema: the real shape is `EpisodeProps` (see Episode.tsx); Remotion
// only needs a zod object here to type-check `calculateMetadata`.
const episodeSchema = z.object({
  timeline: z.any(),
  characters: z.any(),
});

const defaultProps: EpisodeProps = {
  timeline: { scenes: [], totalDurationMs: 2000, voiceoverFile: "", srtFile: "" },
  characters: {},
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition<typeof episodeSchema, EpisodeProps>
      id="Episode"
      component={Episode}
      width={WIDTH}
      height={HEIGHT}
      fps={FPS}
      durationInFrames={Math.round((defaultProps.timeline.totalDurationMs / 1000) * FPS) || 1}
      schema={episodeSchema}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => {
        const timeline = props.timeline as EpisodeProps["timeline"];
        const durationInFrames = Math.max(1, Math.round((timeline.totalDurationMs / 1000) * FPS));
        return { durationInFrames, fps: FPS, width: WIDTH, height: HEIGHT };
      }}
    />
  );
};
