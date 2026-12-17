import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Character, type CharacterShape, type Expression } from "./characters/Character";
import { SceneBackground, pickSkyGradient } from "./Background";
import { pickConcept, ConceptIllustration } from "./illustrations/Concept";
import { pickCutaway, CutawayIllustration } from "./illustrations/Cutaway";
import { pickGenre } from "../genre";
import type { TimelineScene } from "../../tts/voiceover.js";

export interface CharacterVisual {
  primary: string;
  secondary: string;
  shape: CharacterShape;
}

interface SceneProps {
  scene: TimelineScene;
  characters: Record<string, CharacterVisual>;
  /** Speakers who were already present in the immediately-previous scene -
   * they get a subtle "still here" settle instead of a fresh pop-in entrance. */
  continuingSpeakers?: Set<string>;
  /** The channel's free-text niche - resolved to a GenrePreset (genre.ts)
   * for color grading, vignette/grain and camera pacing. */
  niche?: string;
}

// A deterministic per-character phase so idle motion never ticks in
// lockstep across different characters sharing a shot.
function seedFromName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 1000;
  return h / 50;
}

const CAMERA_EASE = Easing.bezier(0.33, 0, 0.2, 1);

// Splits a caption line around its (optional) emphasized word - a case-
// insensitive, whole-word match of `ScriptScene.emphasisWord` - and renders
// that word bigger, bolder and in the genre's accent color. Falls back to
// the plain string whenever no word is set or it doesn't actually occur in
// this exact line (never throws, never silently mismatches a shorter word
// contained inside the emphasized one).
function renderCaptionText(text: string, emphasisWord: string | undefined, accentColor: string): React.ReactNode {
  if (!emphasisWord) return text;
  const escaped = emphasisWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = text.match(new RegExp(`\\b${escaped}\\b`, "i"));
  if (!match || match.index === undefined) return text;
  const before = text.slice(0, match.index);
  const word = text.slice(match.index, match.index + match[0].length);
  const after = text.slice(match.index + match[0].length);
  return (
    <>
      {before}
      <span style={{ color: accentColor, fontWeight: 900, fontSize: "1.15em" }}>{word}</span>
      {after}
    </>
  );
}

// A deterministic 0..1 pseudo-random value per integer, no Math.random -
// used to give each scene a slightly different camera drift direction so
// a run of "zoom in" shots back to back doesn't all push dead-center in
// the same line.
function seedFromNumber(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

// A climactic beat (a "surprised" emphasis, or a "together" celebration)
// gets a camera that leans in fast and then holds near the end of its
// move instead of still visibly travelling right up to the cut - the
// nearest a static zoom/pan can get to a cinematic push-and-linger without
// touching the voiceover-synced scene timing.
function holdProgress(p: number, holdMul = 1): number {
  // holdMul > 1 (horror/drama) enters the "holding" phase earlier and
  // lingers longer - reads as dread/suspense. holdMul < 1 (education/
  // business) barely holds at all, so the shot keeps moving on to the
  // next beat instead of dwelling.
  const breakpoint = Math.max(0.15, Math.min(0.85, 0.55 / Math.max(0.3, holdMul)));
  if (p < breakpoint) return (p / breakpoint) * 0.92;
  return 0.92 + ((p - breakpoint) / (1 - breakpoint)) * 0.08;
}

// The background artwork is hand-authored against this fixed 1920x1080
// coordinate system (Background.tsx). Rather than redrawing all of it per
// orientation, a short's portrait 1080x1920 canvas gets this same artwork
// scaled up and center-cropped to cover the frame (the standard way to
// reframe 16:9 footage as 9:16) - for the landscape canvas this scale is
// exactly 1 with zero crop, so it's pixel-identical to the
// pre-portrait-support behavior. Characters are deliberately NOT part of
// this cropped background layer (see charRowScale below) - cropping a
// wide character row the same way would cut characters off at the edges
// of a narrow portrait frame instead of just losing some decorative
// scenery, which is an acceptable crop but character mutilation is not.
const STAGE_WIDTH = 1920;
const STAGE_HEIGHT = 1080;
const CHARACTER_WIDTH = 475;
const CHARACTER_GAP = 90;

// A fixed zoom/pan amount regardless of shot length or story beat is the
// signature of a canned preset, not direction: a quick, surprising beat
// should push harder and faster than a long, quiet one. durationMs scales
// intensity against a 4s reference shot (shorter = punchier, longer = a
// gentler drift so it doesn't look like it's still crawling 10s in), and
// emphasize bumps it further for a scene that lands on a "surprised" beat.
// How much less the background moves than the character layer for the
// same camera push/pan - the single cheapest, highest-impact depth cue
// available without real 3D geometry: a background that visibly lags
// behind a foreground that moves at full amplitude reads as "there's real
// space between them" (parallax), instead of the whole scene sliding
// around as one flat, glued-together plane.
const BG_PARALLAX = 0.45;
// Comic-style bold ink outline color, matching Character.tsx's INK.
const INK = "#17110c";

// A shot is the director's framing CHOICE for the whole scene (how zoomed
// in, how centered, whether the frame tilts) - constant for the scene's
// duration. The per-frame zoom/pan computed below is the camera's
// MOVEMENT within that choice. Conflating the two is why a renderer ends
// up with exactly one angle (front, medium, dead-center) repeated for
// every scene: "camera movement" alone only ever nudges that same single
// framing, it never actually changes it.
export type ShotType = "wide" | "medium" | "closeup" | "lowAngle" | "dutchTilt" | "sideLeft" | "sideRight";

const SHOT_TYPES: readonly ShotType[] = ["wide", "medium", "closeup", "lowAngle", "dutchTilt", "sideLeft", "sideRight"];
function isShotType(value: unknown): value is ShotType {
  return typeof value === "string" && (SHOT_TYPES as readonly string[]).includes(value);
}

export interface ShotFraming {
  scale: number;
  translateY: number;
  rotateDeg: number;
  /** Horizontal rule-of-thirds offset - without this every shot frames
   * the subject dead-center, which is why the camera always reads as
   * "facing forward" no matter how it zooms/pans. Only sideLeft/sideRight
   * set this. */
  translateX?: number;
  /** A 3D turn around the vertical axis (paired with `perspective()` in
   * cameraTransform) - the thing that actually makes a shot read as "from
   * the left/right" rather than a flat front view nudged sideways. Only
   * sideLeft/sideRight set this. */
  rotateY3d?: number;
}

function shotFraming(shot: ShotType, vSeed: number): ShotFraming {
  switch (shot) {
    // Zoomed out further than any in-scene "zoom out" move reaches on its
    // own - the establishing/orienting shot, so the environment reads as a
    // real place instead of a backdrop glimpsed only at the edges.
    case "wide":
      return { scale: 0.8, translateY: 0, rotateDeg: 0 };
    // Pushed in HARD and recentred high in frame, cropping the legs (and
    // often the lower torso) off the bottom edge entirely - this must read
    // as an actual face/chest-filling close-up, not a slightly-bigger
    // medium shot. The character row sits at ~90%+ of frame width even at
    // baseline scale, so the earlier 1.3x/-70 delta barely changed the
    // silhouette - this needs to be aggressive enough that it visibly
    // crops, not just "a bit closer."
    case "closeup":
      return { scale: 2.2, translateY: -230, rotateDeg: 0 };
    // Bigger and framed noticeably high, as if the camera is down low
    // looking up - reserved for a triumphant/energetic beat (a shared
    // "together" cheer, an excited "jump"), so it reads as a deliberate
    // high point rather than just another push-in. Distinct in scale from
    // both "medium" and "closeup", not squeezed between them.
    case "lowAngle":
      return { scale: 1.6, translateY: -70, rotateDeg: 0 };
    // A small, seeded tilt (direction/magnitude varies by scene, never
    // random each render) for a startled/surprised beat - the one angle
    // here that isn't just scale/position, a genuine off-kilter frame.
    case "dutchTilt":
      return { scale: 1.35, translateY: -30, rotateDeg: (vSeed - 0.5) * 10 };
    // The camera as if it had actually walked around to the subject's
    // left: framed off-center (rule of thirds) and turned in 3D via
    // rotateY, instead of the same dead-on front view every shot.
    case "sideLeft":
      return { scale: 1.3, translateY: -40, rotateDeg: 0, translateX: 120, rotateY3d: -22 };
    case "sideRight":
      return { scale: 1.3, translateY: -40, rotateDeg: 0, translateX: -120, rotateY3d: 22 };
    case "medium":
    default:
      return { scale: 1, translateY: 0, rotateDeg: 0 };
  }
}

// Chooses the shot per scene from what the scene actually contains, not a
// fixed rotation - an establishing wide for the episode's opening beat, a
// heroic low angle for a shared celebration or an excited burst, a
// startled dutch tilt for a "surprised" line, and otherwise an alternation
// (seeded by scene number, so it's stable across renders rather than
// reshuffling) across four ordinary angles - medium, closeup/wide, and a
// left- or right-turned shot - so scenes don't all read as the same
// dead-center front view with only zoom/pan varying.
function pickShot(
  sceneNumber: number,
  speakerCount: number,
  interaction: string | undefined,
  hasEmphasis: boolean,
  directedShot?: string
): ShotType {
  // An explicit, hand-authored shot (the script's own storyboard - see
  // AGENTS.md) always wins over the automatic heuristic below: a real
  // director's deliberate choice for this exact beat beats a seeded
  // alternation that has no idea what the scene is actually about.
  if (isShotType(directedShot)) return directedShot;
  if (sceneNumber === 1) return "wide";
  if (interaction === "together" || interaction === "jump") return "lowAngle";
  if (hasEmphasis) return "dutchTilt";
  const seed = seedFromNumber(sceneNumber * 7.3);
  const variants: ShotType[] = speakerCount <= 1
    ? ["closeup", "medium", "sideLeft", "sideRight"]
    : ["wide", "medium", "sideLeft", "sideRight"];
  return variants[Math.floor(seed * variants.length) % variants.length];
}

function cameraTransform(
  movement: string | undefined,
  progress: number,
  durationMs: number,
  emphasize: boolean,
  vSeed: number,
  parallax = 1,
  shot: ShotFraming = { scale: 1, translateY: 0, rotateDeg: 0 },
  genreSpeedMul = 1
): string {
  const m = (movement ?? "").toLowerCase();
  const opts = { easing: CAMERA_EASE, extrapolateRight: "clamp" as const };
  const durationFactor = Math.max(0.6, Math.min(1.4, 4000 / Math.max(1, durationMs)));
  const intensity = durationFactor * (emphasize ? 1.15 : 1) * parallax * genreSpeedMul;
  // A shot is never perfectly frozen: even a "none" move gets an
  // almost-imperceptible continuous drift instead of a dead static frame.
  const drift = interpolate(progress, [0, 1], [1, 1 + 0.018 * intensity], opts);
  // A small per-scene vertical component (direction/size fixed by vSeed, not
  // random each render) so a straight zoom reads as a slightly diagonal
  // push rather than a perfectly centered, mechanical one every time.
  const vShift = interpolate(progress, [0, 1], [0, (vSeed - 0.5) * 22 * intensity], opts);

  let moveX = 0;
  let moveScale = drift;
  if (m.includes("zoom in")) {
    moveScale = interpolate(progress, [0, 1], [1, 1 + 0.16 * intensity], opts);
  } else if (m.includes("zoom out")) {
    moveScale = interpolate(progress, [0, 1], [1 + 0.16 * intensity, 1], opts);
  } else if (m.includes("pan right")) {
    moveX = interpolate(progress, [0, 1], [-28 * intensity, 28 * intensity], opts);
  } else if (m.includes("pan left")) {
    moveX = interpolate(progress, [0, 1], [28 * intensity, -28 * intensity], opts);
  }

  const totalScale = shot.scale * moveScale;
  const totalY = shot.translateY + vShift;
  const totalX = moveX + (shot.translateX ?? 0);
  const rotateY3d = shot.rotateY3d ?? 0;
  // `perspective()` has no visible effect by itself (rotateY3d is 0 for
  // every shot but sideLeft/sideRight) - it only matters once a rotateY
  // is actually present, so it's safe to always include.
  return `perspective(1200px) translate(${totalX}px, ${totalY}px) rotateY(${rotateY3d}deg) rotate(${shot.rotateDeg}deg) scale(${totalScale})`;
}

export const Scene: React.FC<SceneProps> = ({ scene, characters, continuingSpeakers, niche }) => {
  const frame = useCurrentFrame();
  const genre = pickGenre(niche);
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;
  const baseStageScale = Math.max(width / STAGE_WIDTH, height / STAGE_HEIGHT);
  // Portrait's zero-vertical-crop cover fit shows the *entire* original
  // 1920x1080 art - sky all the way down to the ground - stretched to fill
  // a much taller frame, so the sky reads as a vast empty expanse above a
  // thin ground strip, with the (now vertically centered) character
  // floating in the middle of it. A bit of extra zoom, re-centered on the
  // art's ground/horizon band instead of its true geometric middle, crops
  // some of that empty sky off the top so the character reads as standing
  // in front of the scene instead of floating above it. Landscape is
  // unaffected (its baseStageScale is already an exact, uncropped 1:1 fit).
  const PORTRAIT_ZOOM = 1.6;
  const PORTRAIT_FOCUS_Y = 720;
  const stageScale = isPortrait ? baseStageScale * PORTRAIT_ZOOM : baseStageScale;
  const stageLeft = (width - STAGE_WIDTH * stageScale) / 2;
  const centeredStageTop = (height - STAGE_HEIGHT * stageScale) / 2;
  const focusedStageTop = height / 2 - PORTRAIT_FOCUS_Y * stageScale;
  const stageTop = isPortrait
    ? Math.min(0, Math.max(height - STAGE_HEIGHT * stageScale, focusedStageTop))
    : centeredStageTop;
  // Where the background's grass/ground band actually lands on screen, given
  // the stage transform above - the character's feet must be pinned to this
  // exact pixel, not just "centered in the frame", or it reads as floating
  // whenever the background's own zoom/focus puts the ground somewhere else.
  const GROUND_STAGE_Y = 900;
  const groundScreenY = stageTop + GROUND_STAGE_Y * stageScale;
  const characterPaddingBottom = Math.max(0, height - groundScreenY);
  const relativeMs = (frame / fps) * 1000;
  const absoluteMs = scene.startMs + relativeMs;
  const sceneDurationMs = Math.max(1, scene.endMs - scene.startMs);
  const sceneHasEmphasis = scene.lines.some((l) => l.expression === "surprised");
  const progress = Math.min(1, relativeMs / sceneDurationMs);
  const skyStops = pickSkyGradient(scene.lighting);

  const totalFrames = Math.max(1, Math.round((sceneDurationMs / 1000) * fps));

  // Soften every hard cut into a quick dip instead of an abrupt jump - the
  // single highest-impact fix for a slideshow-like, jarring edit rhythm.
  // This is the DEFAULT ("cut") transition; `scene.transition` can opt a
  // specific scene into a different contextual transition instead (Section
  // 8: "do not use the same transition for every scene"). Reusing one
  // fixed dip-fade everywhere is itself a canned-transition problem once a
  // script is long enough, so a "flash"/"hold" scene should be rare - a
  // handful of real reveal/dramatic-pause beats, not a new default.
  const transitionKind = scene.transition ?? "cut";
  // A cutaway scene is treated as the episode's climax/reveal moment - and
  // rendered with a distinct "something has changed" variant where the
  // illustration supports one (see ClockIllustration's `climax` prop) -
  // when the author has explicitly marked it as a reveal via `transition`
  // ("flash"/"hold") or named it one in `narrativePurpose`. This directly
  // targets "duplicated clock visuals lacking meaningful action" and "the
  // ending repeats the opening clock without a strong climax": an opening
  // clock just ticks; a climax clock can actually stop.
  const isClimaxCutaway =
    scene.transition === "flash" ||
    scene.transition === "hold" ||
    /climax|reveal|akhir|puncak/i.test(scene.narrativePurpose ?? "");
  const cutFadeFrames = Math.max(1, Math.min(10, Math.floor(totalFrames / 4)));
  const cutFade =
    totalFrames > cutFadeFrames * 2
      ? interpolate(frame, [0, cutFadeFrames, totalFrames - cutFadeFrames, totalFrames], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  // "flash": a bright white frame-flash at the very start of the scene
  // instead of a plain dip - reads as a sudden reveal/shock cut. "hold": a
  // brief held black beat before the scene's content appears at all - a
  // deliberate dramatic pause, distinct from "flash"'s energy.
  const flashFrames = Math.min(6, Math.max(2, Math.round(fps * 0.12)));
  const flashOpacity =
    transitionKind === "flash"
      ? interpolate(frame, [0, flashFrames * 0.4, flashFrames], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : 0;
  const holdFrames = Math.min(14, Math.max(4, Math.round(fps * 0.3)));
  const holdBlack =
    transitionKind === "hold"
      ? interpolate(frame, [0, holdFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : 0;

  const speakerNames = Array.from(new Set(scene.lines.map((l) => l.speaker))).filter(
    (name) => name !== "narrator" && characters[name]
  );

  const activeSpeaker = scene.lines.find((l) => absoluteMs >= l.startMs && absoluteMs < l.endMs);
  const isNarratorLine = activeSpeaker?.speaker === "narrator";
  const speakerColor = activeSpeaker && !isNarratorLine ? characters[activeSpeaker.speaker]?.primary : undefined;
  // Mobile-first caption sizing (Section 10 of the operating spec): the
  // previous 34-44px range read as small and visually disconnected on an
  // actual phone screen at arm's length - bumped up across the board,
  // portrait (where almost all viewing happens) more than landscape.
  const captionFontSize = isNarratorLine ? (isPortrait ? 46 : 40) : isPortrait ? 54 : 48;

  // A fresh little pop-in per line (not per scene) - driven off how far into
  // *this line* we are, so captions arrive with the dialogue instead of
  // sitting on screen as a static, inert text block.
  const lineLocalFrame = activeSpeaker ? ((absoluteMs - activeSpeaker.startMs) / 1000) * fps : 0;
  const captionIn = activeSpeaker
    ? spring({ frame: lineLocalFrame, fps, config: { damping: 16, mass: 0.5 }, durationInFrames: Math.round(fps * 0.35) })
    : 0;

  // The environment label is a quick orienting beat, not permanent UI - it
  // slides in, then clears itself out of the way on anything but a very
  // short shot, instead of sitting static for the whole scene.
  const labelHold = Math.min(totalFrames, Math.round(fps * 3.2));
  const labelFadeStart = Math.max(10, labelHold - Math.round(fps * 0.5));
  const labelOpacity =
    totalFrames > fps * 4
      ? interpolate(frame, [0, 10, labelFadeStart, labelHold], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const labelSlide = spring({ frame, fps, config: { damping: 16, mass: 0.6 }, durationInFrames: Math.round(fps * 0.4) });

  // Shrink the character row just enough to fit the real canvas width when
  // it's narrower than the row's native size (portrait, or an ensemble
  // scene with several speakers) - never grows past 1, so landscape with
  // its usual 1-2 speakers is completely unaffected (scale stays 1).
  const activeCharCount = Math.max(1, speakerNames.length || 1);
  const charRowNativeWidth = activeCharCount * CHARACTER_WIDTH + (activeCharCount - 1) * CHARACTER_GAP;
  const charRowScale = Math.min(1, (width * 0.92) / charRowNativeWidth);

  const conceptText = `${scene.environment ?? ""} ${scene.background ?? ""} ${scene.lines.map((l) => l.text).join(" ")}`;
  const concept = pickConcept(conceptText);
  // A rainbow is a landscape feature, not a diagram - it's baked straight
  // into the sky layer instead of floating in a card, so skip the generic
  // concept-card treatment for this one kind only.
  const showRainbow = concept === "rainbow";
  // A "cutaway" scene (see AGENTS.md) swaps the usual backdrop+characters
  // composition for a full-bleed "evidence" shot - a photo, newspaper, map,
  // clock, etc. - so a run of scenes reads as genuinely varied footage
  // instead of the same two characters standing in front of a backdrop for
  // the whole episode. It still keeps the caption/vignette/grain layers
  // below, since those are what let a narrator line play *over* the shot.
  const isCutaway = scene.shotType === "cutaway";
  const cutawayKind = isCutaway ? pickCutaway(conceptText) : undefined;

  // A climactic beat (an emphasized line, or the whole crew's "together"
  // celebration) gets the push-and-hold camera treatment instead of the
  // normal steady drift. (A depth-of-field blur on just the background
  // layer was tried here too, but a controlled render comparison showed
  // it visibly softening the characters as well, despite being a sibling
  // layer with no CSS relationship to them - this renderer's compositing
  // doesn't isolate a large filtered layer cleanly, so it was dropped
  // rather than ship a quality regression for a subtle effect.)
  const isClimax = sceneHasEmphasis || scene.interaction === "together";

  // Keep any one camera angle on screen for at most ~2s. A scene whose
  // narration runs longer than that gets re-cut into beats instead of
  // holding one framing (and one continuous zoom) for the whole line -
  // that read as a static slideshow rather than a directed video. Climax
  // beats are the deliberate exception: the slow push-and-hold across the
  // *whole* scene is the dramatic point there, so they keep one shot.
  const MAX_SHOT_HOLD_MS = 2000;
  const beatCount = isClimax ? 1 : Math.max(1, Math.ceil(sceneDurationMs / MAX_SHOT_HOLD_MS));
  const beatDurationMs = sceneDurationMs / beatCount;
  const beatIndex = Math.min(beatCount - 1, Math.floor(relativeMs / beatDurationMs));
  const beatRelativeMs = relativeMs - beatIndex * beatDurationMs;
  const beatProgress = Math.min(1, beatDurationMs > 0 ? beatRelativeMs / beatDurationMs : 1);

  const cameraProgress = isClimax ? holdProgress(progress, genre.holdMul) : beatProgress;
  const vSeed = seedFromNumber(scene.sceneNumber * 97 + beatIndex * 13 + 1);
  // The director's framing choice for this scene (script storyboard, see
  // pickShot/shotFraming above) always wins for the scene's first beat. A
  // scene only gets re-cut into further beats once it is long enough to
  // need it, and those later beats fall back to the seeded auto-picker -
  // keyed off the beat index too - so the shot genuinely changes instead
  // of repeating the same angle for the whole scene.
  const shot = shotFraming(
    pickShot(
      scene.sceneNumber * 10 + beatIndex,
      speakerNames.length,
      scene.interaction,
      sceneHasEmphasis,
      beatIndex === 0 ? scene.cameraAngle : undefined
    ),
    vSeed
  );
  // The background art is painted edge-to-edge with zero overscan margin
  // (Background.tsx's viewBox is exactly the 1920x1080 stage) - on an
  // exact-aspect landscape frame that leaves no slack to zoom OUT or shift
  // without baring an unpainted edge. A "wide" shot's smaller scale (and
  // closeup/lowAngle's upward shift) is only safe to apply to the
  // character layer, which is transparent everywhere else and has no edge
  // to bare. The background still shares the shot's rotation (a dutch
  // tilt has to turn the whole world, or only the characters would look
  // tilted) and never shrinks past its native 1:1 fit.
  const backgroundShot: ShotFraming = {
    scale: Math.max(1, shot.scale),
    translateY: 0,
    rotateDeg: shot.rotateDeg,
    // The background shifts/turns less than the characters for the same
    // side shot - real depth parallax, not the whole flat image sliding
    // in lockstep with the foreground.
    translateX: (shot.translateX ?? 0) * 0.35,
    rotateY3d: (shot.rotateY3d ?? 0) * 0.5,
  };
  // A closeup/low-angle's extra zoom is applied on top of the character
  // row's own already-tight portrait fit (charRowScale, above) - on a
  // multi-speaker portrait scene that row can be fitted right up against
  // the frame's edges already, and stacking more zoom on top of that would
  // push hands/arms off-screen instead of just reading as "closer". Capped
  // to whatever headroom charRowScale has left, so a lone speaker (which
  // never needs the cap) still gets the full intended push.
  const charShotScaleCap = Math.max(1, (width * 0.98) / (charRowNativeWidth * charRowScale));
  const characterShot: ShotFraming = { ...shot, scale: Math.min(shot.scale, charShotScaleCap) };
  // Landscape only: thin top/bottom bars for a widescreen cinematic frame.
  // Shorts stay full-bleed - a portrait Short has no spare vertical room to
  // give up for a look that reads as "widescreen" anyway. Painted behind
  // the label/caption/concept layers below, never in front, so nothing a
  // viewer needs to read is ever covered by them.
  const letterboxHeight = !isPortrait ? height * 0.06 : 0;

  return (
    <AbsoluteFill style={{ overflow: "hidden", opacity: cutFade, filter: `contrast(${genre.contrast}) saturate(${genre.saturate})` }}>
      {isCutaway ? (
        <AbsoluteFill
          style={{
            transform: cameraTransform(scene.cameraMovement, cameraProgress, sceneDurationMs, sceneHasEmphasis, vSeed, 1, { scale: 1, translateY: 0, rotateDeg: 0 }, genre.cameraSpeedMul),
          }}
        >
          {/* A real, free/no-license photo (fetched at produce time - see
              stockPhoto.ts) takes priority over the drawn illustration when
              the script asked for one and a suitable photo was actually
              found; otherwise this falls back to the drawn illustration
              automatically, so a network miss never breaks the render. */}
          {scene.stockPhotoFile ? (
            <AbsoluteFill style={{ background: "#000" }}>
              <Img src={staticFile(scene.stockPhotoFile)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              {/* A thin ink-colored inset frame so a real photo still reads
                  as part of this show's comic-panel language instead of a
                  jarring raw photo pasted over hand-drawn scenes. */}
              <div style={{ position: "absolute", inset: 0, border: `10px solid ${INK}`, boxSizing: "border-box" }} />
            </AbsoluteFill>
          ) : (
            <CutawayIllustration kind={cutawayKind!} frame={frame} progress={progress} climax={isClimaxCutaway} />
          )}
        </AbsoluteFill>
      ) : (
        <>
          {/* A fixed, unscaled sky-color fill behind everything - a "wide" shot
              zooms the background out past its normal 1:1 cover fit, which on
              an exact-aspect landscape frame has zero overscan margin to spare;
              this is the fallback so that ever shows plain sky color at the
              frame's edge instead of a blank gap, not just normal letterboxing. */}
          <AbsoluteFill style={{ background: skyStops[0] ?? "#bfe3f7" }} />
          {/* Background and characters get their own camera transforms, the
              background's dampened by BG_PARALLAX - the same push/pan then
              moves the two layers at different speeds (true parallax) instead
              of sliding the whole flat composite as one glued-together plane,
              which is the single biggest "this has real depth" cue available
              without actual 3D geometry. */}
          <AbsoluteFill
            style={{
              transform: cameraTransform(scene.cameraMovement, cameraProgress, sceneDurationMs, sceneHasEmphasis, vSeed, BG_PARALLAX, backgroundShot, genre.cameraSpeedMul),
            }}
          >
            <div
              style={{
                position: "absolute",
                width: STAGE_WIDTH,
                height: STAGE_HEIGHT,
                transform: `translate(${stageLeft}px, ${stageTop}px) scale(${stageScale})`,
                transformOrigin: "0 0",
              }}
            >
              <SceneBackground
                environment={scene.environment}
                background={scene.background}
                lighting={scene.lighting}
                skyStops={skyStops}
                showRainbow={showRainbow}
              />
            </div>
          </AbsoluteFill>

          <AbsoluteFill
            style={{
              transform: cameraTransform(scene.cameraMovement, cameraProgress, sceneDurationMs, sceneHasEmphasis, vSeed, 1, characterShot, genre.cameraSpeedMul),
              justifyContent: "center",
              alignItems: "flex-end",
              flexDirection: "row",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "flex-end",
                gap: CHARACTER_GAP,
                paddingBottom: characterPaddingBottom,
                transform: `scale(${charRowScale})`,
                transformOrigin: "center bottom",
              }}
            >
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
                      seed={seedFromName(name)}
                    />
                  ))}
              {speakerNames.map((name, idx) => {
                const isActiveSpeaker = activeSpeaker?.speaker === name;
                // "together" is a shared beat for everyone on stage; "point"/
                // "jump" are a single moment for whoever is talking right now.
                const characterInteraction =
                  scene.interaction === "together" ? "together" : isActiveSpeaker ? scene.interaction : undefined;
                return (
                  <Character
                    key={name}
                    primary={characters[name].primary}
                    secondary={characters[name].secondary}
                    shape={characters[name].shape}
                    expression={isActiveSpeaker ? (activeSpeaker.expression as Expression) ?? "happy" : "neutral"}
                    isSpeaking={isActiveSpeaker}
                    flip={idx % 2 === 1}
                    entranceDelay={idx * 5}
                    seed={seedFromName(name)}
                    isContinuing={continuingSpeakers?.has(name) ?? false}
                    isListening={!!activeSpeaker && !isActiveSpeaker}
                    interaction={characterInteraction}
                  />
                );
              })}
            </div>
          </AbsoluteFill>
        </>
      )}

      {letterboxHeight > 0 && (
        <>
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: letterboxHeight, background: "#000" }} />
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: letterboxHeight, background: "#000" }} />
        </>
      )}

      {/* A soft vignette plus a faint, per-scene film-grain texture - both
          sit above the scene art but below every readable UI layer
          (label/caption/concept card) so neither ever softens text. */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,${genre.vignetteIntensity}) 100%)`,
          pointerEvents: "none",
        }}
      />
      <svg style={{ position: "absolute", width: 0, height: 0 }}>
        <filter id={`grain-${scene.sceneNumber}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves={2} seed={scene.sceneNumber} stitchTiles="stitch" />
        </filter>
      </svg>
      <AbsoluteFill
        style={{ filter: `url(#grain-${scene.sceneNumber})`, opacity: genre.grainOpacity, mixBlendMode: "overlay", pointerEvents: "none" }}
      />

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
            opacity: labelOpacity,
            transform: `translateX(${interpolate(labelSlide, [0, 1], [-30, 0], { extrapolateRight: "clamp" })}px)`,
          }}
        >
          {scene.environment}
        </div>
      )}

      {!isCutaway && concept !== "none" && !showRainbow && <ConceptIllustration kind={concept} frame={frame} progress={progress} />}

      {activeSpeaker && (() => {
        // A speech bubble (round, tailed, white) for a character's line vs
        // a narration box (square-cornered, cream, no tail) for the
        // narrator - the same distinction real comics draw between
        // dialogue and captions - instead of one plain dark bar for both.
        const bubbleBg = isNarratorLine ? "#fbf3df" : "#ffffff";
        const activeSpeakerIdx = !isNarratorLine ? speakerNames.indexOf(activeSpeaker.speaker) : -1;
        const tailFraction =
          !isNarratorLine && speakerNames.length > 1 && activeSpeakerIdx >= 0
            ? activeSpeakerIdx / (speakerNames.length - 1)
            : 0.5;
        return (
          <div
            style={{
              position: "absolute",
              // Clear the letterbox bar (landscape only) plus room for the
              // speech bubble's tail, so neither gets swallowed by it.
              bottom: letterboxHeight + 60,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
              opacity: captionIn,
              transform: `translateY(${interpolate(captionIn, [0, 1], [16, 0])}px) scale(${interpolate(captionIn, [0, 1], [0.96, 1])})`,
            }}
          >
            <div
              style={{
                position: "relative",
                maxWidth: Math.min(1100, width * 0.92),
                padding: "14px 32px",
                borderRadius: isNarratorLine ? 12 : 32,
                background: bubbleBg,
                border: `5px solid ${INK}`,
                // A flat, hard-edged offset shadow (no blur) - the comic-
                // panel look, as distinct from a soft realistic drop
                // shadow as the bold ink outline is from a thin stroke.
                boxShadow: `8px 8px 0 rgba(0,0,0,0.75)`,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              {speakerColor && (
                <span
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: "50%",
                    background: speakerColor,
                    border: `2.5px solid ${INK}`,
                    flexShrink: 0,
                  }}
                />
              )}
              <span
                style={{
                  fontFamily: "sans-serif",
                  fontSize: captionFontSize,
                  fontStyle: isNarratorLine ? "italic" : "normal",
                  color: INK,
                  textAlign: "center",
                  lineHeight: 1.3,
                }}
              >
                {!isNarratorLine && (
                  <span style={{ fontWeight: 800 }}>{activeSpeaker.speaker}: </span>
                )}
                <span style={{ fontWeight: isNarratorLine ? 500 : 400 }}>
                  {renderCaptionText(activeSpeaker.text, scene.emphasisWord, genre.accentColor)}
                </span>
              </span>

              {!isNarratorLine && (
                <>
                  <div
                    style={{
                      position: "absolute",
                      bottom: -19,
                      left: `${10 + tailFraction * 80}%`,
                      transform: "translateX(-50%)",
                      width: 0,
                      height: 0,
                      borderLeft: "20px solid transparent",
                      borderRight: "20px solid transparent",
                      borderTop: `22px solid ${INK}`,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      bottom: -12,
                      left: `${10 + tailFraction * 80}%`,
                      transform: "translateX(-50%)",
                      width: 0,
                      height: 0,
                      borderLeft: "14px solid transparent",
                      borderRight: "14px solid transparent",
                      borderTop: `16px solid ${bubbleBg}`,
                    }}
                  />
                </>
              )}
            </div>
          </div>
        );
      })()}
    </AbsoluteFill>
  );
};
