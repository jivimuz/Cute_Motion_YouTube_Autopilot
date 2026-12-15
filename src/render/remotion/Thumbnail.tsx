import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Character, type Expression } from "./characters/Character";
import type { CharacterVisual } from "./Scene";
import { SceneBackground, pickSkyGradient } from "./Background";
import { ConceptIllustration, pickConcept } from "./illustrations/Concept";
import { CutawayIllustration, pickCutaway } from "./illustrations/Cutaway";

export type ThumbnailProps = {
  /** Pass `null` (not `undefined` - Remotion's inputProps are JSON-
   * serialized, which drops an `undefined` key entirely and falls back to
   * the composition's hardcoded `defaultProps.character`, silently
   * un-hiding a character) for a character-less, illustration-only
   * thumbnail - the channel's no-character "full cerita dan ilustrasi"
   * mode (see AGENTS.md). */
  character?: CharacterVisual | null;
  expression?: Expression;
  environment?: string;
  background?: string;
  lighting?: string;
  text: string;
  /** Deterministic 0-2 index that swaps the accent color, badge corner and
   * caption rotation so different stories don't all render the identical-looking
   * thumbnail template. Omit it to auto-derive a stable value from the character/text hash. */
  variant?: number;
  /** Picks the real composition size in Root.tsx (1080x1920 for a Short's
   * thumbnail, matching its own portrait video, vs. 1920x1080 landscape). */
  contentType?: "landscape" | "short";
} & Record<string, unknown>;

/**
 * A dedicated, CTR-oriented thumbnail: a glowing, larger-than-life
 * exaggerated-expression character bursting off a darkened/vignetted scene
 * background, with bold sticker-style caption text - distinct from the
 * plain mid-scene screenshot `renderThumbnail` produces as a fallback.
 * Reads its own real width/height from `useVideoConfig` (set by Root.tsx's
 * `calculateMetadata` off `contentType`) so the same component lays out
 * correctly for both the landscape and the portrait/Short canvas.
 */
export const Thumbnail: React.FC<ThumbnailProps> = ({
  character,
  expression,
  environment,
  background,
  lighting,
  text,
  variant,
}) => {
  const { width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  const skyStops = pickSkyGradient(lighting);
  const hasCharacter = !!character;
  // Deterministic visual-variety pick (0-2) so different stories get a different
  // accent color / badge corner / caption rotation instead of one fixed look.
  const varietySeed = `${character ?? ""}|${text}`;
  let seedHash = 0;
  for (let i = 0; i < varietySeed.length; i++) {
    seedHash = (seedHash * 31 + varietySeed.charCodeAt(i)) >>> 0;
  }
  const THUMBNAIL_THEMES = [
    { badgeFrom: "#FF8A75", badgeTo: "#E63946", badgeShadow: "rgba(230,57,70,0.55)", glow: "rgba(255,214,10,0.5)", captionBg: "#FFD60A", captionRotate: -2.5, badgeSide: "right" as const },
    { badgeFrom: "#7AD9FF", badgeTo: "#0096C7", badgeShadow: "rgba(0,150,199,0.55)", glow: "rgba(0,229,255,0.5)", captionBg: "#00E5FF", captionRotate: 2.5, badgeSide: "left" as const },
    { badgeFrom: "#FF8AD8", badgeTo: "#D6006F", badgeShadow: "rgba(214,0,111,0.55)", glow: "rgba(255,61,176,0.5)", captionBg: "#FF3DB0", captionRotate: -1.8, badgeSide: "right" as const },
  ];
  const theme = THUMBNAIL_THEMES[variant ?? seedHash % THUMBNAIL_THEMES.length];
  // Same topic/concept detection the video itself uses (see Scene.tsx's
  // conceptText) - if the title/story is about something this renderer has
  // a diagram for (a wilting flower, a rainbow, an animal...), the
  // thumbnail shows it too instead of only the character and caption.
  const concept = pickConcept(`${environment ?? ""} ${background ?? ""} ${text}`);
  // Character-less "full cerita dan ilustrasi" thumbnail: the same
  // full-bleed "evidence" illustration a cutaway scene would show (old
  // photo/newspaper/map/clock/...), picked from the same text, fills the
  // whole frame as the backdrop instead of a character bursting off it.
  const cutawayKind = hasCharacter ? undefined : pickCutaway(`${environment ?? ""} ${background ?? ""} ${text}`);

  // Tuned directly against the two real canvas sizes Root.tsx now hands
  // this composition: 1920x1080 landscape (same resolution as the actual
  // video) and 1080x1920 portrait for a Short - not one shared/scaled
  // formula, since a Short's extra vertical headroom lets the character
  // go noticeably bigger relative to its own canvas, not just a scaled-
  // down landscape layout.
  const isPortrait = height > width;
  const fontSize = isPortrait ? 96 : 120;
  const charScale = isPortrait ? 2.6 : 1.9;
  const burstSize = isPortrait ? 1700 : 2040;
  // The text and character never share vertical space - a reserved top
  // zone for the (possibly 2-line) caption and a separate bottom zone for
  // the character, instead of guessing padding offsets that happened to
  // clear each other for one caption length but collided for another.
  const textZoneHeight = height * (isPortrait ? 0.21 : 0.36);
  // The concept card sits in the open space between the caption and the
  // character (there's real room there in both orientations - see the
  // PR's QC renders) rather than needing its own reserved zone.
  const conceptSize = Math.min(width, height) * (isPortrait ? 0.42 : 0.3);
  const conceptTop = textZoneHeight + height * 0.02;
  const conceptLeft = width * 0.05;
  // A small attention badge mirrors the concept card on the opposite
  // corner - every thumbnail gets one, concept diagram or not, since it's
  // a pure attention accent rather than something tied to the topic.
  const badgeSize = conceptSize * 0.52;
  const badgeTop = conceptTop;
  const badgeRight = width * 0.05;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: -40, filter: "saturate(1.15)" }}>
        {hasCharacter ? (
          <SceneBackground environment={environment} background={background} lighting={lighting} skyStops={skyStops} />
        ) : (
          <CutawayIllustration kind={cutawayKind!} frame={frame} progress={0.45} />
        )}
      </div>

      {hasCharacter && (
        <>
          {/* comic-style sunburst radiating from behind the character - gives
              the subject energy/pop instead of sitting flat on the scenery */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              bottom: 0,
              width: burstSize,
              height: burstSize,
              transform: "translate(-50%, 30%)",
              background:
                "repeating-conic-gradient(from 0deg, rgba(255,255,255,0.24) 0deg 8deg, rgba(255,255,255,0) 8deg 16deg)",
              WebkitMaskImage: "radial-gradient(circle, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 82%)",
              maskImage: "radial-gradient(circle, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.5) 55%, rgba(0,0,0,0) 82%)",
              borderRadius: "50%",
            }}
          />

          {/* a glowing accent ring behind the subject - a classic viral-thumbnail
              "spotlight" cue that gives the character a focal badge to pop out
              of, instead of just sitting on the plain scene background */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              bottom: height * 0.02,
              width: burstSize * 0.52,
              height: burstSize * 0.52,
              transform: "translate(-50%, 15%)",
              borderRadius: "50%",
              border: `${Math.round(burstSize * 0.012)}px solid rgba(255,255,255,0.6)`,
              boxShadow: `0 0 50px ${theme.glow}`,
            }}
          />
        </>
      )}

      {/* vignette so bright backgrounds don't fight the text/illustration for attention */}
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse at 50% 62%, rgba(0,0,0,0) 42%, rgba(0,0,0,0.4) 100%)",
        }}
      />

      {/* a bold alert badge in the mirrored corner - present on every
          thumbnail (unlike the concept diagram, which only shows when the
          topic matches one) so there's always a punchy, sticker-style
          attention cue, the way high-CTR thumbnails use an exclamation or
          arrow accent regardless of subject matter */}
      <div
        style={{
          position: "absolute",
          top: badgeTop,
          right: theme.badgeSide === "right" ? badgeRight : undefined,
          left: theme.badgeSide === "left" ? badgeRight : undefined,
          width: badgeSize,
          height: badgeSize,
          borderRadius: "50%",
          background: `radial-gradient(circle at 35% 30%, ${theme.badgeFrom}, ${theme.badgeTo})`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: "rotate(12deg)",
          border: `${Math.round(badgeSize * 0.055)}px solid #FFFFFF`,
          boxShadow: `0 ${Math.round(badgeSize * 0.09)}px 0 rgba(0,0,0,0.35), 0 0 30px ${theme.badgeShadow}`,
        }}
      >
        <span
          style={{
            fontFamily: "sans-serif",
            fontWeight: 900,
            fontSize: badgeSize * 0.56,
            color: "#FFFFFF",
            transform: "rotate(-12deg)",
            textShadow: "0 3px 0 rgba(0,0,0,0.3)",
          }}
        >
          !
        </span>
      </div>

      {hasCharacter && concept !== "none" && (
        <ConceptIllustration
          kind={concept}
          frame={frame}
          progress={0.5}
          style={{
            top: conceptTop,
            left: conceptLeft,
            right: "auto",
            width: conceptSize,
            height: conceptSize,
            transform: "none",
          }}
        />
      )}

      {hasCharacter && (
        <div
          style={{
            position: "absolute",
            top: textZoneHeight,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            paddingBottom: height * 0.03,
          }}
        >
          <div
            style={{
              transform: `scale(${charScale}) rotate(-3deg)`,
              transformOrigin: "center bottom",
              filter: "drop-shadow(0 0 32px rgba(255,255,255,0.5))",
            }}
          >
            <Character
              primary={character!.primary}
              secondary={character!.secondary}
              shape={character!.shape}
              expression={expression ?? "surprised"}
              isSpeaking
              thumbnailBoost
            />
          </div>
        </div>
      )}

      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: textZoneHeight,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: `0 ${width * 0.05}px`,
          transform: `rotate(${theme.captionRotate}deg)`,
        }}
      >
        {/* box-decoration-break:clone draws a separate rounded "sticker"
            pill behind each wrapped line automatically - no manual line
            splitting needed for a 1-3 word caption that might wrap. */}
        <span
          style={{
            display: "inline",
            WebkitBoxDecorationBreak: "clone",
            boxDecorationBreak: "clone",
            background: theme.captionBg,
            color: "#17120B",
            fontFamily: "sans-serif",
            fontWeight: 900,
            fontSize,
            lineHeight: 1.3,
            textTransform: "uppercase",
            letterSpacing: -1,
            padding: `${fontSize * 0.08}px ${fontSize * 0.26}px`,
            borderRadius: fontSize * 0.22,
            textShadow: "0 3px 0 rgba(0,0,0,0.22)",
            WebkitTextStroke: "1.5px rgba(23,18,11,0.5)",
            boxShadow: `0 ${Math.round(fontSize * 0.11)}px 0 rgba(0,0,0,0.4), 0 0 0 6px rgba(255,255,255,0.55)`,
          }}
        >
          {text}
        </span>
      </div>
    </AbsoluteFill>
  );
};
