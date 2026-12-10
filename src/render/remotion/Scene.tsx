import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Character, type CharacterShape, type Expression } from "./characters/Character";
import { SceneBackground, pickSkyGradient } from "./Background";
import { pickConcept, ConceptIllustration } from "./illustrations/Concept";
import type { TimelineScene } from "../../tts/voiceover.js";

export interface CharacterVisual {
  primary: string;
  secondary: string;
  shape: CharacterShape;
}

interface SceneProps {
  scene: TimelineScene;
  characters: Record<string, CharacterVisual>;
}

function cameraTransform(movement: string | undefined, progress: number): string {
  const m = (movement ?? "").toLowerCase();
  if (m.includes("zoom in")) {
    const scale = interpolate(progress, [0, 1], [1, 1.12]);
    return `scale(${scale})`;
  }
  if (m.includes("zoom out")) {
    const scale = interpolate(progress, [0, 1], [1.12, 1]);
    return `scale(${scale})`;
  }
  if (m.includes("pan right")) {
    const x = interpolate(progress, [0, 1], [-20, 20]);
    return `translateX(${x}px)`;
  }
  if (m.includes("pan left")) {
    const x = interpolate(progress, [0, 1], [20, -20]);
    return `translateX(${x}px)`;
  }
  return "none";
}

export const Scene: React.FC<SceneProps> = ({ scene, characters }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const relativeMs = (frame / fps) * 1000;
  const absoluteMs = scene.startMs + relativeMs;
  const sceneDurationMs = Math.max(1, scene.endMs - scene.startMs);
  const progress = Math.min(1, relativeMs / sceneDurationMs);
  const [c1, c2] = pickSkyGradient(scene.lighting);

  const speakerNames = Array.from(new Set(scene.lines.map((l) => l.speaker))).filter(
    (name) => name !== "narrator" && characters[name]
  );

  const activeSpeaker = scene.lines.find((l) => absoluteMs >= l.startMs && absoluteMs < l.endMs);
  const activeLine = activeSpeaker
    ? activeSpeaker.speaker === "narrator"
      ? null
      : activeSpeaker.text
    : null;

  const conceptText = `${scene.environment ?? ""} ${scene.background ?? ""} ${scene.lines.map((l) => l.text).join(" ")}`;
  const concept = pickConcept(conceptText);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: cameraTransform(scene.cameraMovement, progress) }}>
        <SceneBackground
          environment={scene.environment}
          background={scene.background}
          lighting={scene.lighting}
          skyTop={c1}
          skyBottom={c2}
        />
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "flex-end", flexDirection: "row", gap: 160, paddingBottom: 175 }}>
          {speakerNames.length === 0 &&
            Object.keys(characters)
              .slice(0, 1)
              .map((name) => (
                <Character
                  key={name}
                  primary={characters[name].primary}
                  secondary={characters[name].secondary}
                  shape={characters[name].shape}
                  expression="neutral"
                  isSpeaking={false}
                />
              ))}
          {speakerNames.map((name, idx) => (
            <Character
              key={name}
              primary={characters[name].primary}
              secondary={characters[name].secondary}
              shape={characters[name].shape}
              expression={activeSpeaker?.speaker === name ? (activeSpeaker.expression as Expression) ?? "happy" : "neutral"}
              isSpeaking={activeSpeaker?.speaker === name}
              flip={idx % 2 === 1}
            />
          ))}
        </AbsoluteFill>
      </AbsoluteFill>

      {scene.environment && (
        <div
          style={{
            position: "absolute",
            top: 40,
            left: 50,
            fontFamily: "sans-serif",
            fontSize: 26,
            color: "#3a2e22",
            fontWeight: 600,
            background: "rgba(255,255,255,0.72)",
            padding: "8px 20px",
            borderRadius: 999,
            boxShadow: "0 2px 10px rgba(0,0,0,0.12)",
          }}
        >
          {scene.environment}
        </div>
      )}

      {concept !== "none" && <ConceptIllustration kind={concept} frame={frame} progress={progress} />}

      {activeLine && (
        <div
          style={{
            position: "absolute",
            bottom: 60,
            left: 0,
            right: 0,
            textAlign: "center",
            fontFamily: "sans-serif",
            fontSize: 36,
            color: "#ffffff",
            textShadow: "0 2px 8px rgba(0,0,0,0.5)",
            padding: "0 120px",
          }}
        >
          {activeLine}
        </div>
      )}
    </AbsoluteFill>
  );
};
