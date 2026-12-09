import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Character, type CharacterShape, type Expression } from "./characters/Character";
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

const LIGHTING_GRADIENTS: Record<string, [string, string]> = {
  soft: ["#FFEFD5", "#FFD6A5"],
  golden: ["#FFE29F", "#FFA99F"],
  night: ["#1B1F3B", "#3A2E6E"],
  bright: ["#CFF9FF", "#9AD9FF"],
  stormy: ["#8D9BB3", "#5C6B8A"],
  default: ["#D9F2E6", "#A8E0C9"],
};

function pickGradient(lighting?: string): [string, string] {
  if (!lighting) return LIGHTING_GRADIENTS.default;
  const key = Object.keys(LIGHTING_GRADIENTS).find((k) => lighting.toLowerCase().includes(k));
  return LIGHTING_GRADIENTS[key ?? "default"];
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
  const [c1, c2] = pickGradient(scene.lighting);

  const speakerNames = Array.from(new Set(scene.lines.map((l) => l.speaker))).filter(
    (name) => name !== "narrator" && characters[name]
  );

  const activeSpeaker = scene.lines.find((l) => absoluteMs >= l.startMs && absoluteMs < l.endMs);
  const activeLine = activeSpeaker
    ? activeSpeaker.speaker === "narrator"
      ? null
      : activeSpeaker.text
    : null;

  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${c1}, ${c2})`, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: cameraTransform(scene.cameraMovement, progress) }}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "flex-end", flexDirection: "row", gap: 160, paddingBottom: 140 }}>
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
            fontSize: 28,
            color: "#00000066",
            fontWeight: 600,
          }}
        >
          {scene.environment}
        </div>
      )}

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
