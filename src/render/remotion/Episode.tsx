import React from "react";
import { Sequence, useVideoConfig } from "remotion";
import { Scene } from "./Scene";
import type { CharacterVisual } from "./Scene";
import type { Timeline } from "../../tts/voiceover.js";

export type EpisodeProps = {
  timeline: Timeline;
  characters: Record<string, CharacterVisual>;
} & Record<string, unknown>;

export const Episode: React.FC<EpisodeProps> = ({ timeline, characters }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {timeline.scenes.map((scene) => {
        const from = Math.round((scene.startMs / 1000) * fps);
        const durationInFrames = Math.max(1, Math.round(((scene.endMs - scene.startMs) / 1000) * fps));
        return (
          <Sequence key={scene.sceneNumber} from={from} durationInFrames={durationInFrames} name={`Scene ${scene.sceneNumber}`}>
            <Scene scene={scene} characters={characters} />
          </Sequence>
        );
      })}
    </>
  );
};
