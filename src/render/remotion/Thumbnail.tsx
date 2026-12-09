import React from "react";
import { AbsoluteFill } from "remotion";
import { Character, type Expression } from "./characters/Character";
import type { CharacterVisual } from "./Scene";
import { SceneBackground, pickSkyGradient } from "./Background";

export type ThumbnailProps = {
  character: CharacterVisual;
  expression: Expression;
  environment?: string;
  background?: string;
  lighting?: string;
  text: string;
} & Record<string, unknown>;

/**
 * A dedicated, CTR-oriented thumbnail: a zoomed, exaggerated-expression
 * character over a darkened/vignetted version of the scene's own
 * background, with bold outlined caption text - distinct from the plain
 * mid-scene screenshot `renderThumbnail` produces as a fallback.
 */
export const Thumbnail: React.FC<ThumbnailProps> = ({
  character,
  expression,
  environment,
  background,
  lighting,
  text,
}) => {
  const [skyTop, skyBottom] = pickSkyGradient(lighting);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: -40, filter: "saturate(1.15)" }}>
        <SceneBackground environment={environment} background={background} lighting={lighting} skyTop={skyTop} skyBottom={skyBottom} />
      </div>
      {/* vignette so bright backgrounds don't fight the text/character for attention */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 60%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.32) 100%)",
        }}
      />
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 30 }}>
        <div style={{ transform: "scale(1.9)", transformOrigin: "center bottom" }}>
          <Character
            primary={character.primary}
            secondary={character.secondary}
            shape={character.shape}
            expression={expression}
            isSpeaking
          />
        </div>
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: 44,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: "sans-serif",
          fontWeight: 900,
          fontSize: 104,
          lineHeight: 1.05,
          color: "#FFF233",
          WebkitTextStroke: "11px #1a1a1a",
          paintOrder: "stroke" as const,
          textTransform: "uppercase",
          padding: "0 50px",
          letterSpacing: -1,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};
