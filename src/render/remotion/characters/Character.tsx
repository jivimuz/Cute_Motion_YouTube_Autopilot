import React from "react";
import { interpolate, useCurrentFrame, spring, useVideoConfig } from "remotion";

export type CharacterShape = "blob" | "bunny" | "dino" | "cloud" | "fruit" | "human";
export type Expression = "neutral" | "happy" | "curious" | "surprised";

export interface CharacterProps {
  primary: string;
  secondary: string;
  shape: CharacterShape;
  expression: Expression;
  isSpeaking: boolean;
  flip?: boolean;
  /** Frames to delay this character's entrance bounce by, for staggered,
   * choreographed multi-character arrivals instead of a synchronized pop. */
  entranceDelay?: number;
  /** Per-character phase offset so idle motion (breathing, sway, blinking)
   * never ticks in lockstep across different characters on screen. */
  seed?: number;
  /** True if this character was already on screen in the previous scene -
   * gives a quick, subtle "still here" settle instead of a fresh pop-in,
   * so a continuing conversation doesn't look like everyone teleports away
   * and back on every single scene cut. */
  isContinuing?: boolean;
  /** Freezes a single, maximally expressive pose instead of whatever an
   * arbitrary animation frame happens to land on - no blink, no mid-phase
   * idle mouth state, a stronger eye/brow curve. Used only by the CTR
   * thumbnail, which renders one still frame and needs its one shot at an
   * expression to always land fully "open", not a half-blinked or
   * half-closed-mouth frame a sine wave happened to be at. */
  thumbnailBoost?: boolean;
  /** True when this character is on screen during dialogue but is not the
   * one currently speaking - gives a subtle lean/tilt toward the
   * conversation instead of swaying in its own little bubble, so a
   * two-character scene reads as an actual back-and-forth exchange rather
   * than two independent floating heads. */
  isListening?: boolean;
  /** An explicit physical-interaction beat for this scene (see
   * ScriptScene.interaction) - overrides the normal expression-driven
   * pose for as long as it applies. */
  interaction?: "point" | "together" | "jump";
}

// A fresh arrival pops up from a noticeably smaller/lower/faded state. A
// character who was already here a moment ago just needs a quick, small
// re-settle - no fade, almost no bounce - so the cut reads as "still here",
// not "gone and back".
const CONTINUING_SPRING = { damping: 20, mass: 0.4 };

// Each expression gets its own entrance feel instead of one generic spring
// reused everywhere: a jolt for surprise, a bouncier settle for happy, a
// slower, thoughtful arrival for curious.
const ENTRANCE_SPRING: Record<Expression, { damping: number; mass: number }> = {
  surprised: { damping: 7, mass: 0.5 },
  happy: { damping: 9, mass: 0.6 },
  curious: { damping: 15, mass: 0.7 },
  neutral: { damping: 13, mass: 0.6 },
};

// Lightens/darkens a hex color by a flat channel amount - used to build a
// soft form-shading gradient (and an auto-derived outline tone) from each
// character's two brand colors instead of flat, unshaded fills.
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(((n >> 16) & 0xff) + amount);
  const g = clamp(((n >> 8) & 0xff) + amount);
  const b = clamp((n & 0xff) + amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * A parametric, non-human creature. The same (primary, secondary, shape)
 * combination always renders the same silhouette, which is how character
 * consistency is kept across every scene and every episode.
 */
export const Character: React.FC<CharacterProps> = ({
  primary,
  secondary,
  shape,
  expression,
  isSpeaking,
  flip,
  entranceDelay = 0,
  seed = 0,
  isContinuing = false,
  thumbnailBoost = false,
  isListening = false,
  interaction,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const entranceFrame = Math.max(0, frame - entranceDelay);
  const entrance = spring({
    frame: entranceFrame,
    fps,
    config: isContinuing ? CONTINUING_SPRING : ENTRANCE_SPRING[expression],
    durationInFrames: Math.round(fps * (isContinuing ? 0.25 : 0.5)),
  });
  const entranceOpacity = isContinuing
    ? interpolate(entrance, [0, 1], [0.9, 1], { extrapolateRight: "clamp" })
    : interpolate(entrance, [0, 1], [0, 1], { extrapolateRight: "clamp" });
  const entranceScale = isContinuing
    ? interpolate(entrance, [0, 1], [0.97, 1])
    : interpolate(entrance, [0, 1], [0.82, 1]);
  const bobY = isContinuing ? interpolate(entrance, [0, 1], [4, -2]) : interpolate(entrance, [0, 1], [10, -6]);

  // A silent character still breathes - a slow, continuous scale wobble so
  // nothing on screen ever reads as a frozen, lifeless frame.
  const breathe = 1 + 0.018 * Math.sin(frame / 42 + seed * 1.7);

  // An excited hop for the "jump" interaction beat, on top of everything
  // else - a quick, repeated upward bounce rather than the gentle idle bob.
  const jumpBounce = interaction === "jump" ? 16 * Math.abs(Math.sin(frame / 7)) : 0;

  // A character who is on stage but not speaking leans/tilts gently toward
  // the conversation instead of idling in its own bubble - a cheap, always-
  // on cue that two characters are actually listening to each other.
  const listenLean = isListening ? 4 * Math.sin(frame / 18 + seed) : 0;

  // A slow, subtle 3D-style turn (perspective + rotateY) layered on top of
  // the breathing wobble - a flat character never turns even a few degrees
  // toward or away from camera, which is part of what makes a pose look
  // pasted-on rather than occupying real space. Kept small: this is a
  // depth cue for an otherwise-flat 2D character, not an attempt to fake
  // an actual 3D turnaround.
  const turnDeg = 5 * Math.sin(frame / 70 + seed * 2.1);

  // Smooth sine (no abs()) - abs(sin) has a velocity-reversal cusp every
  // half-cycle that reads as a twitch; a plain sine stays natural.
  const mouthOpen = thumbnailBoost ? 0.62 : isSpeaking ? 0.3 + 0.32 * (0.5 + 0.5 * Math.sin(frame / 2.4 + seed)) : 0.07;

  // Periodic natural blink, phase-offset per character so a two-character
  // shot never blinks in unison.
  const blinkCycle = (frame + seed * 41) % 150;
  const blinkCloseness = thumbnailBoost ? 0 : blinkCycle > 144 ? Math.sin(((blinkCycle - 144) / 6) * Math.PI) : 0;

  const expressionBoost = thumbnailBoost ? 1.6 : 1;
  const eyeCurve =
    (expression === "happy" ? -6 : expression === "surprised" ? 10 : expression === "curious" ? -2 : 0) * expressionBoost;
  const browY = (expression === "curious" ? -4 : expression === "surprised" ? -8 : 0) * expressionBoost;
  const eyeOpenness = 1 - blinkCloseness * 0.92;

  // Arms: idle sway by default, an alternating explaining/gesturing motion
  // while the line is spoken, and a couple of fixed expressive poses. Angle
  // is degrees of rotation around the shoulder, 0 = hanging straight down.
  const armAngle = (side: "left" | "right"): number => {
    const sign = side === "left" ? 1 : -1;
    const phase = side === "left" ? 0 : Math.PI;
    // An explicit interaction beat (a director's cue for this exact moment)
    // takes priority over everything else, including expression.
    if (interaction === "together") {
      // Every on-screen character throws both arms overhead in the same
      // shared phase (no per-character seed offset) so it reads as one
      // synced victory cheer - a clearly different silhouette from
      // "surprised"'s more horizontal fling, not several characters
      // independently waving.
      return sign * (135 + 10 * Math.sin(frame / 8));
    }
    if (interaction === "point") {
      // Both arms are owned by this pose (not left to fall through to an
      // expression-driven fling) so a single raised, pointing arm always
      // reads clearly against a calm resting one, whatever expression is
      // also set on the line.
      return side === "right" ? sign * 125 : sign * (16 + 7 * Math.sin(frame / 20 + phase + seed));
    }
    // Expressive fixed poses take priority over the generic talking gesture,
    // so a curious/surprised/happy line still reads as that expression on
    // screen (and in thumbnails, which always render with isSpeaking=true).
    if (expression === "curious" && side === "right") {
      return sign * 145; // hand raised near the face, thinking
    }
    if (expression === "surprised") {
      return sign * 95; // both arms thrown up
    }
    if (expression === "happy" && side === "right") {
      return sign * (55 + 15 * Math.sin(frame / 10 + seed)); // gentle wave
    }
    if (isSpeaking) {
      return sign * (65 + 35 * Math.sin(frame / 4 + phase + seed));
    }
    return sign * (16 + 7 * Math.sin(frame / 20 + phase + seed));
  };

  const bodyClipId = `charClip-${primary.replace("#", "")}-${shape}`;
  const halftoneId = `charDots-${primary.replace("#", "")}`;

  // Bold black ink + flat "spot" shading (one hard-edged shadow shape, one
  // hard-edged highlight shape - no smooth gradient) instead of a soft
  // continuous gradient is what actually reads as "comic", the same way a
  // printed comic colors a flat shape with one or two solid shade patches,
  // never a photographic blend.
  const INK = "#17110c";

  const renderArm = (side: "left" | "right") => {
    // A human's shoulders sit narrower, at the top of the (much smaller,
    // separately drawn) torso below the head, instead of the wide, mid-body
    // attachment point that suits the round blob/bunny/dino/cloud/fruit
    // shapes - see HEAD_SCALE/TORSO_TOP_Y below for why the head is small
    // here while every other shape's "head" is actually its whole body.
    const shoulderX = shape === "human" ? (side === "left" ? 60 : 140) : side === "left" ? 28 : 172;
    const shoulderY = shape === "human" ? 118 : 122;
    const armLen = shape === "human" ? 42 : 56;
    const angle = armAngle(side);
    // A gently tapered limb (wider at the shoulder, narrower at the wrist)
    // instead of a uniform-width stroked line - reads as an organic limb,
    // not a stick glued onto a shape.
    const armPath = `M ${shoulderX - 9},${shoulderY - 2} Q ${shoulderX},${shoulderY - 7} ${shoulderX + 9},${shoulderY - 2} L ${shoulderX + 6},${shoulderY + armLen} Q ${shoulderX},${shoulderY + armLen + 6} ${shoulderX - 6},${shoulderY + armLen} Z`;
    return (
      <g key={side}>
        <circle cx={shoulderX} cy={shoulderY} r={12} fill={primary} stroke={INK} strokeWidth={4.5} />
        <g transform={`rotate(${angle} ${shoulderX} ${shoulderY})`}>
          <path d={armPath} fill={primary} stroke={INK} strokeWidth={4.5} strokeLinejoin="round" />
          {/* The hand is skin, not a clothing color, for "human" - every
              other shape keeps its original `secondary` paw/wingtip color. */}
          <circle cx={shoulderX} cy={shoulderY + armLen} r={12} fill={isHuman ? SKIN_TONE : secondary} stroke={INK} strokeWidth={4} />
        </g>
      </g>
    );
  };

  const bodyPath: Record<CharacterShape, string> = {
    blob: "M100,20 C150,20 180,60 180,110 C180,160 145,190 100,190 C55,190 20,160 20,110 C20,60 50,20 100,20 Z",
    bunny: "M100,35 C140,35 170,70 170,115 C170,160 140,190 100,190 C60,190 30,160 30,115 C30,70 60,35 100,35 Z",
    dino: "M70,40 C110,20 160,40 165,80 C170,110 150,130 150,160 C150,180 60,185 55,160 C50,135 40,120 40,95 C40,65 45,55 70,40 Z",
    cloud: "M40,120 C20,120 10,95 30,85 C25,55 65,45 80,65 C95,40 145,45 150,75 C180,75 185,115 160,125 C165,150 120,165 95,150 C75,165 40,155 40,120 Z",
    fruit: "M100,30 C150,30 175,70 175,115 C175,160 142,190 100,190 C58,190 25,160 25,115 C25,70 50,30 100,30 Z",
    // Same silhouette as "blob" - every eye/mouth/brow/shine/shadow/
    // highlight coordinate below still lands correctly on it unchanged -
    // but for "human" this whole path is rendered much smaller (see
    // HEAD_SCALE below) and used as just the HEAD, sitting on top of a
    // separately drawn, full-size torso+legs. Every other shape in this
    // record uses this same path as its entire body (no torso/legs at
    // all), which is exactly why they read as creatures, not people.
    human: "M100,20 C150,20 180,60 180,110 C180,160 145,190 100,190 C55,190 20,160 20,110 C20,60 50,20 100,20 Z",
  };

  const isHuman = shape === "human";

  // For every other shape, (primary, secondary) are the whole creature's
  // two brand colors. For "human" they instead mean CLOTHING - shirt and
  // pants - because a person's skin and hair are not brand colors to pick
  // per-character; they're fixed here so "human" always actually reads as
  // a person (skin-toned face/hands, dark hair) no matter what colors a
  // channel's character was set up with.
  const SKIN_TONE = "#E8B48A";
  const HAIR_COLOR = "#3B2A1E";

  // The whole bodyPath/eyes/mouth/shading system above was designed for
  // shapes where the path IS the entire creature (head and body fused) -
  // on a real human silhouette a head that size reads as a bobblehead, not
  // a person. Scaling that same path down to HEAD_SCALE and re-centering
  // it at HEAD_CENTER_Y - instead of hand-redrawing every eye/mouth/shine
  // coordinate for a differently proportioned head - keeps the face
  // rendering (and its consistency guarantee) identical, while giving
  // "human" an actual human head-to-body ratio once the torso/legs below
  // are drawn at the original, unscaled size.
  const HEAD_SCALE = 0.52;
  const HEAD_CENTER_Y = 56;
  const headTransform = isHuman ? `translate(100 ${HEAD_CENTER_Y}) scale(${HEAD_SCALE}) translate(-100 -105)` : undefined;

  const TORSO_PATH = "M64,106 Q100,97 136,106 L128,166 Q100,175 72,166 Z";

  const renderLeg = (side: "left" | "right") => {
    const hipX = side === "left" ? 78 : 122;
    const sign = side === "left" ? -1 : 1;
    // A small idle weight-shift sway, phase-offset from the arms so legs
    // don't move in obvious lockstep with them.
    const sway = 3 * Math.sin(frame / 26 + seed * 1.3 + (side === "left" ? 0 : Math.PI));
    const kneeKick = interaction === "jump" ? 10 * Math.abs(Math.sin(frame / 7 + (side === "left" ? 0 : Math.PI))) : 0;
    const footX = hipX + sign * (4 + sway * 0.4);
    const footY = 210 - kneeKick;
    return (
      <g key={side}>
        <path
          d={`M ${hipX - 10},164 Q ${hipX},160 ${hipX + 10},164 L ${footX + 9},${footY - 6} Q ${footX + 11},${footY + 6} ${footX - 2},${footY + 8} L ${footX - 20},${footY + 8} Q ${footX - 24},${footY - 2} ${footX - 9},${footY - 6} Z`}
          fill={secondary}
          stroke={INK}
          strokeWidth={6}
          strokeLinejoin="round"
        />
      </g>
    );
  };

  const earsOrHorns =
    shape === "bunny" ? (
      <>
        <ellipse cx="65" cy="20" rx="14" ry="38" fill={primary} stroke={INK} strokeWidth={4.5} transform="rotate(-12 65 20)" />
        <ellipse cx="135" cy="20" rx="14" ry="38" fill={primary} stroke={INK} strokeWidth={4.5} transform="rotate(12 135 20)" />
      </>
    ) : shape === "dino" ? (
      <>
        <polygon points="70,45 80,10 95,45" fill={secondary} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <polygon points="100,42 110,8 125,42" fill={secondary} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      </>
    ) : shape === "blob" ? (
      <>
        <polygon points="80,22 88,2 96,22" fill={secondary} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      </>
    ) : null;

  return (
    <svg
      width={475}
      height={439}
      viewBox={isHuman ? "-30 -20 260 250" : "-30 -20 260 240"}
      style={{
        opacity: entranceOpacity,
        transform: `perspective(1400px) rotateY(${turnDeg}deg) translateY(${bobY - jumpBounce}px) scale(${entranceScale * breathe}) scaleX(${flip ? -1 : 1}) rotate(${listenLean}deg)`,
        overflow: "visible",
      }}
    >
      <defs>
        <clipPath id={bodyClipId}>
          <path d={bodyPath[shape]} />
        </clipPath>
        {/* Small repeating ink dots - the halftone texture real comics use
            for printed shading, laid only inside the shadow patch below so
            it reads as a shaded region's texture, not a flat gray wash. */}
        <pattern id={halftoneId} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="3.5" cy="3.5" r="1.4" fill={INK} />
        </pattern>
      </defs>

      {/* ground-contact shadow so the character reads as standing, not floating */}
      <ellipse cx="100" cy={isHuman ? 216 : 206} rx="54" ry="10" fill="#00000022" />
      {/* Legs, then torso, drawn before the head so the head's bottom edge
          overlaps the torso's top - the combination that actually makes
          this read as "a person standing on legs", not a floating ball
          with sticks attached, per the user's request. Human-only: every
          other shape skips straight to its single head/body path below. */}
      {isHuman && (
        <>
          {renderLeg("left")}
          {renderLeg("right")}
          <path d={TORSO_PATH} fill={shade(primary, -8)} stroke={INK} strokeWidth={6.5} strokeLinejoin="round" />
        </>
      )}
      {renderArm("left")}
      {earsOrHorns}
      {/* Flat base color + bold ink outline (the comic look lives in the
          outline weight and the hard-edged shade/highlight patches below,
          not in a smooth gradient - a continuous blend is a painterly
          technique, not a comic one). For "human" this whole head group is
          scaled down and re-centered by headTransform (see above) instead
          of being drawn at full size like every other shape's body. */}
      <g transform={headTransform}>
        {/* Human-only hair: a simple cap silhouette hugging the scalp,
            drawn BEHIND the face path and inside the same headTransform
            group so it scales/moves with the head exactly like every
            other facial feature. This - plus a skin-toned face instead of
            a flat brand-color head - is what actually makes "human" read
            as a person instead of a smaller painted ball. */}
        {isHuman && (
          <path
            d="M24,85 Q18,15 100,12 Q182,15 176,85 Q176,50 100,46 Q24,50 24,85 Z"
            fill={HAIR_COLOR}
            stroke={INK}
            strokeWidth={7}
            strokeLinejoin="round"
          />
        )}
        <path d={bodyPath[shape]} fill={isHuman ? SKIN_TONE : primary} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
        <g clipPath={`url(#${bodyClipId})`}>
          {/* one hard-edged shadow patch (light reads as coming from upper
              right, same story the old gradient told, just as a flat shape
              instead of a blend). For "human" this is pulled smaller and
              higher - a jawline/cheek shadow - instead of the monster-head
              version's large patch low enough to sit across the mouth,
              which reads as a dirt smudge or stubble on an actual face. The
              dot-texture overlay is skipped entirely for "human" for the
              same reason - halftone dots read as shading on a flat cartoon
              body, not on a face. */}
          <ellipse cx={isHuman ? 62 : 68} cy={isHuman ? 118 : 158} rx={isHuman ? 40 : 68} ry={isHuman ? 46 : 58} fill={shade(isHuman ? SKIN_TONE : primary, -35)} opacity={isHuman ? 0.35 : 0.55} />
          {!isHuman && <ellipse cx="68" cy="158" rx="68" ry="58" fill={`url(#${halftoneId})`} opacity={0.5} />}
          {/* one hard-edged highlight patch, same spot-shading logic */}
          <ellipse cx="138" cy="52" rx="42" ry="32" fill={shade(isHuman ? SKIN_TONE : primary, 60)} opacity={0.4} />
        </g>
        {shape === "fruit" && (
          <ellipse cx="100" cy="190" rx="18" ry="8" fill={secondary} stroke={INK} strokeWidth={3} opacity={0.9} />
        )}
        {/* belly / secondary marking - skipped for "human": at head scale
            this would land as a cheek patch, not a belly, and a human face
            doesn't need one. */}
        {!isHuman && <ellipse cx="100" cy="130" rx="38" ry="30" fill={secondary} stroke={INK} strokeWidth={4} />}
        {/* a crisp white shine shape - flat and hard-edged like printed
            comic "shine" marks, not a soft translucent glow */}
        <ellipse cx="132" cy="55" rx="20" ry="11" fill="#FFFFFF" opacity={0.55} transform="rotate(-18 132 55)" />
        {/* eyes */}
        <g transform={`translate(0 ${browY})`}>
          <ellipse cx="78" cy="100" rx="15" ry={(17 + eyeCurve * 0.1) * eyeOpenness} fill="white" stroke={INK} strokeWidth={3} />
          <ellipse cx="122" cy="100" rx="15" ry={(17 + eyeCurve * 0.1) * eyeOpenness} fill="white" stroke={INK} strokeWidth={3} />
          <circle cx="79" cy={102 + eyeCurve * 0.2} r={6.5 * eyeOpenness} fill="#1a1a1a" />
          <circle cx="123" cy={102 + eyeCurve * 0.2} r={6.5 * eyeOpenness} fill="#1a1a1a" />
          <circle cx="76.5" cy={99.5 + eyeCurve * 0.2} r={2 * eyeOpenness} fill="#FFFFFF" opacity={0.9} />
          <circle cx="120.5" cy={99.5 + eyeCurve * 0.2} r={2 * eyeOpenness} fill="#FFFFFF" opacity={0.9} />
        </g>
        {/* mouth */}
        <ellipse cx="100" cy={140} rx={16} ry={6 + mouthOpen * 14} fill="#1a1a1a" stroke={INK} strokeWidth={2} opacity={0.95} />
      </g>
      {renderArm("right")}
    </svg>
  );
};
