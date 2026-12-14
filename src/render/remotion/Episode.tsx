import React from "react";
import { Sequence, useVideoConfig } from "remotion";
import { Scene } from "./Scene";
import type { CharacterVisual } from "./Scene";
import type { Timeline } from "../../tts/voiceover.js";

export type EpisodeProps = {
  timeline: Timeline;
  characters: Record<string, CharacterVisual>;
  // "short" picks a portrait 1080x1920 canvas (see Root.tsx's
  // calculateMetadata); omitted/"landscape" keeps the normal 1920x1080 one.
  contentType?: "landscape" | "short";
  /** The channel's free-text niche (e.g. "cerita misteri, urban legend") -
   * resolved to a GenrePreset in Scene.tsx (see render/genre.ts) to nudge
   * color grading, vignette/grain and camera pacing per genre. */
  niche?: string;
} & Record<string, unknown>;

// Each scene is a separate Sequence, so characters normally remount - and
// fully replay their "pop in from nothing" entrance - on every single scene
// cut, even one who was already mid-conversation a moment ago. That reads
// as the dominant, mechanical rhythm of a whole video. Tracking which
// speakers carry over from the immediately-previous scene lets Scene give
// them a subtler "still here" settle instead of a fresh arrival.
function speakerSet(scene: Timeline["scenes"][number], characters: Record<string, CharacterVisual>): Set<string> {
  return new Set(scene.lines.map((l) => l.speaker).filter((name) => name !== "narrator" && characters[name]));
}

export const Episode: React.FC<EpisodeProps> = ({ timeline, characters, niche }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {timeline.scenes.map((scene, i) => {
        const from = Math.round((scene.startMs / 1000) * fps);
        const durationInFrames = Math.max(1, Math.round(((scene.endMs - scene.startMs) / 1000) * fps));
        const continuingSpeakers = i > 0 ? speakerSet(timeline.scenes[i - 1], characters) : new Set<string>();
        return (
          <Sequence key={scene.sceneNumber} from={from} durationInFrames={durationInFrames} name={`Scene ${scene.sceneNumber}`}>
            <Scene scene={scene} characters={characters} continuingSpeakers={continuingSpeakers} niche={niche} />
          </Sequence>
        );
      })}
    </>
  );
};
