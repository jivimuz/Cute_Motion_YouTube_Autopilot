import React, { useMemo } from "react";
import { interpolate, useCurrentFrame, spring, useVideoConfig } from "remotion";
import { Outlines } from "@react-three/drei";
import * as THREE from "three";
import type { CharacterShape, Expression } from "../characters/Character";
import { getToonGradientMap } from "./toonGradient";

export interface Character3DProps {
  primary: string;
  secondary: string;
  shape: CharacterShape;
  expression: Expression;
  isSpeaking: boolean;
  flip?: boolean;
  entranceDelay?: number;
  seed?: number;
  isContinuing?: boolean;
  thumbnailBoost?: boolean;
  isListening?: boolean;
  interaction?: "point" | "together" | "jump";
  /** World position (x, z) to place this character at - the row layout
   * that used to be CSS flexbox is now the caller's job in 3D space. */
  x?: number;
}

// Same two constants as the 2D Character - entrance feel is part of this
// character's identity, not something that should drift between the 2D
// and 3D renderers.
const CONTINUING_SPRING = { damping: 20, mass: 0.4 };
const ENTRANCE_SPRING: Record<Expression, { damping: number; mass: number }> = {
  surprised: { damping: 7, mass: 0.5 },
  happy: { damping: 9, mass: 0.6 },
  curious: { damping: 15, mass: 0.7 },
  neutral: { damping: 13, mass: 0.6 },
};

// A character is built from a big head + a much smaller body + small
// feet, following the standard "cute character" proportion rule (enlarge
// the head, shrink the body - chibi work is usually drawn 2-3 head-heights
// tall) instead of one uniform blob with stick arms, which is what made
// the first 3D pass read as an odd floating shape rather than a character.
// The body is also tucked up so its narrow top pole overlaps the head's
// underside - two full-width spheres meeting edge-to-edge reads as a
// harsh seam/ring (confirmed by an earlier render of this exact mistake),
// while a small sphere nestling into a much bigger one blends into one
// continuous silhouette instead.
const OVERALL_SCALE = 0.74;

// Every solid body part gets a flat, banded (toon/cel) material plus a
// drawn black outline instead of a smooth PBR gradient with a specular
// highlight - a real earlier render of the PBR version, reviewed by the
// person this is for, read as an unsettling glossy doll, not a cartoon.
// MeshToonMaterial's hard-edged shading bands + an inverted-hull outline
// (drei's <Outlines>) is the standard, well-documented fix for exactly
// this (Wind-Waker-style cel shading), and it also matches the 2D
// renderer's own look: flat fills with a dark stroke around the shape.
function ToonMat({ color }: { color: THREE.Color }) {
  return <meshToonMaterial color={color} gradientMap={getToonGradientMap()} />;
}

const OUTLINE_COLOR = "#17120d";
const OUTLINE_THICKNESS = 2.4;

/**
 * The 3D counterpart of ../characters/Character.tsx. Keeps the same prop
 * contract and the same per-frame animation math (entrance spring,
 * breathing, blink, mouth, arm poses per expression/interaction) so a
 * character's *performance* is identical between the 2D and 3D renderers -
 * only how a pose is drawn (SVG path vs. a 3D mesh transform) differs.
 */
export const Character3D: React.FC<Character3DProps> = ({
  primary,
  secondary,
  shape,
  expression,
  isSpeaking,
  flip = false,
  entranceDelay = 0,
  seed = 0,
  isContinuing = false,
  thumbnailBoost = false,
  isListening = false,
  interaction,
  x = 0,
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
  const entranceScale = isContinuing
    ? interpolate(entrance, [0, 1], [0.97, 1])
    : interpolate(entrance, [0, 1], [0.1, 1]);
  const bobY = isContinuing ? interpolate(entrance, [0, 1], [0.3, 0]) : interpolate(entrance, [0, 1], [0.7, 0]);

  const breathe = 1 + 0.018 * Math.sin(frame / 42 + seed * 1.7);
  const jumpBounce = interaction === "jump" ? 0.22 * Math.abs(Math.sin(frame / 7)) : 0;
  const listenLean = isListening ? 0.08 * Math.sin(frame / 18 + seed) : 0;

  const mouthOpen = thumbnailBoost ? 0.62 : isSpeaking ? 0.3 + 0.32 * (0.5 + 0.5 * Math.sin(frame / 2.4 + seed)) : 0.07;
  const blinkCycle = (frame + seed * 41) % 150;
  const blinkCloseness = thumbnailBoost ? 0 : blinkCycle > 144 ? Math.sin(((blinkCycle - 144) / 6) * Math.PI) : 0;
  const eyeOpenness = Math.max(0.06, 1 - blinkCloseness * 0.92);
  const expressionBoost = thumbnailBoost ? 1.6 : 1;
  const browY = (expression === "curious" ? -0.03 : expression === "surprised" ? -0.06 : 0) * expressionBoost;

  const armAngleDeg = (side: "left" | "right"): number => {
    const sign = side === "left" ? 1 : -1;
    const phase = side === "left" ? 0 : Math.PI;
    if (interaction === "together") return sign * (135 + 10 * Math.sin(frame / 8));
    if (interaction === "point") {
      return side === "right" ? sign * 125 : sign * (16 + 7 * Math.sin(frame / 20 + phase + seed));
    }
    if (expression === "curious" && side === "right") return sign * 145;
    if (expression === "surprised") return sign * 95;
    if (expression === "happy" && side === "right") return sign * (55 + 15 * Math.sin(frame / 10 + seed));
    if (isSpeaking) return sign * (65 + 35 * Math.sin(frame / 4 + phase + seed));
    return sign * (16 + 7 * Math.sin(frame / 20 + phase + seed));
  };

  // Body proportions per shape, in abstract "character units" - mirrors the
  // silhouette variety of the 2D bodyPath table without trying to match it
  // vertex-for-vertex.
  const bodyScale: Record<CharacterShape, [number, number, number]> = {
    blob: [1, 1.03, 1],
    bunny: [0.95, 1.05, 0.95],
    dino: [0.9, 1, 1.1],
    cloud: [1.25, 0.88, 1],
    fruit: [0.95, 1.08, 0.95],
  };

  const primaryColor = useMemo(() => new THREE.Color(primary), [primary]);
  const secondaryColor = useMemo(() => new THREE.Color(secondary), [secondary]);
  const darkColor = useMemo(() => new THREE.Color("#1a1a1a"), []);
  const whiteColor = useMemo(() => new THREE.Color("#ffffff"), []);

  const [sx, sy, sz] = bodyScale[shape];

  // Head: the dominant shape, clearly bigger than the body. Body: a
  // visible, properly sized torso (not a vestigial bump) placed just
  // under the head with only a slight overlap - enough to avoid a harsh
  // seam ring where the two spheres meet, not so much that it swallows
  // the body and leaves no room between the shoulders and the hips for
  // the arms/legs to attach without looking cramped or crossed.
  const HEAD_Y = 0.5;
  const HEAD_RX = 0.95 * sx;
  const HEAD_RY = 0.88 * sy;
  const HEAD_RZ = 0.95 * sz;
  const BODY_RX = 0.56 * sx;
  const BODY_RY = 0.5 * sy;
  const BODY_RZ = 0.56 * sz;
  const BODY_Y = HEAD_Y - HEAD_RY - BODY_RY + 0.08;
  const SHOULDER_Y = BODY_Y + BODY_RY * 0.75;

  const renderArm = (side: "left" | "right") => {
    const sign = side === "left" ? -1 : 1;
    const attachX = sign * (BODY_RX + 0.12);
    const angle = THREE.MathUtils.degToRad(armAngleDeg(side));
    return (
      <group position={[attachX, SHOULDER_Y, 0]} rotation={[0, 0, angle]}>
        <mesh position={[sign * 0.24, -0.28, 0]} castShadow>
          <capsuleGeometry args={[0.135, 0.42, 4, 8]} />
          <ToonMat color={primaryColor} />
          <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
        </mesh>
        <mesh position={[sign * 0.24, -0.55, 0]} castShadow>
          <sphereGeometry args={[0.15, 16, 16]} />
          <ToonMat color={secondaryColor} />
          <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
        </mesh>
      </group>
    );
  };

  return (
    <group
      position={[x, bobY - jumpBounce, 0]}
      scale={entranceScale * breathe * OVERALL_SCALE}
      rotation={[0, flip ? Math.PI : 0, listenLean]}
    >
      {/* ground-contact shadow disc, same role as the 2D version's ellipse */}
      <mesh position={[0, BODY_Y - BODY_RY - 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.5, 24]} />
        <meshBasicMaterial color={darkColor} transparent opacity={0.2} />
      </mesh>

      {/* small feet, so the character reads as standing rather than
          floating with nothing below the body */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.32 * sx, BODY_Y - BODY_RY + 0.1, 0.1]} castShadow>
          <sphereGeometry args={[0.2, 16, 16]} />
          <ToonMat color={secondaryColor} />
          <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
        </mesh>
      ))}

      {renderArm("left")}

      {/* body - deliberately small and tucked up under the head, per
          chibi proportions (see BODY_Y's comment above) */}
      <mesh position={[0, BODY_Y, 0]} scale={[BODY_RX, BODY_RY, BODY_RZ]} castShadow receiveShadow>
        <sphereGeometry args={[1, 28, 28]} />
        <ToonMat color={primaryColor} />
        <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
      </mesh>

      {/* belly / secondary marking, kept subtle and clear of the face */}
      <mesh position={[0, BODY_Y - BODY_RY * 0.3, BODY_RZ * 0.85]} scale={[BODY_RX * 0.55, BODY_RY * 0.5, 0.1]}>
        <sphereGeometry args={[1, 18, 18]} />
        <ToonMat color={secondaryColor} />
      </mesh>

      {/* head - the dominant shape, carrying the face and any
          shape-specific silhouette feature (ears, horn, leaf, puffs) */}
      <group position={[0, HEAD_Y, 0]}>
        <mesh scale={[HEAD_RX, HEAD_RY, HEAD_RZ]} castShadow receiveShadow>
          <sphereGeometry args={[1, 32, 32]} />
          <ToonMat color={primaryColor} />
          <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
        </mesh>

        {shape === "bunny" &&
          [-1, 1].map((side) => (
            <group key={side} position={[side * 0.32 * sx, 0.72 * sy, -0.05]} rotation={[0.15, 0, side * 0.1]}>
              <mesh position={[0, 0.28, 0]} castShadow>
                <capsuleGeometry args={[0.12, 0.5, 4, 8]} />
                <ToonMat color={primaryColor} />
                <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
              </mesh>
              <mesh position={[0, 0.28, 0.035]} scale={[0.55, 0.8, 0.3]}>
                <capsuleGeometry args={[0.1, 0.38, 4, 8]} />
                <ToonMat color={secondaryColor} />
              </mesh>
            </group>
          ))}

        {shape === "dino" && (
          <mesh position={[0, 0.5 * sy, -0.62 * sz]} rotation={[0.35, 0, 0]} castShadow>
            <coneGeometry args={[0.17, 0.4, 8]} />
            <ToonMat color={secondaryColor} />
            <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
          </mesh>
        )}

        {shape === "fruit" && (
          <mesh position={[0.1, 0.88 * sy, 0]} rotation={[0, 0, 0.5]} castShadow>
            <coneGeometry args={[0.15, 0.3, 10]} />
            <ToonMat color={secondaryColor} />
            <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
          </mesh>
        )}

        {shape === "cloud" &&
          [-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.72 * sx, -0.08, 0.08]} scale={[0.5, 0.4, 0.5]} castShadow>
              <sphereGeometry args={[1, 20, 20]} />
              <ToonMat color={primaryColor} />
              <Outlines thickness={OUTLINE_THICKNESS} color={OUTLINE_COLOR} />
            </mesh>
          ))}

        {/* drawn-on "toy shine" highlight - a deliberate flat cartoon
            device (the 2D renderer paints the same thing as a plain
            opacity ellipse), not a PBR specular artifact, so it stays a
            flat, unlit shape layered on top of the toon-shaded head. */}
        <mesh position={[0.3 * sx, 0.4 * sy, 0.66 * sz]} scale={[0.19, 0.13, 0.05]}>
          <sphereGeometry args={[1, 12, 12]} />
          <meshBasicMaterial color={whiteColor} transparent opacity={0.3} />
        </mesh>

        {/* eyes - deliberately large, per the "bigger eyes read as cuter
            and more watchable" rule, and flat/unlit so they stay a crisp
            white/black regardless of scene lighting, like the 2D
            renderer's face features. */}
        <group position={[0, 0.06 + browY, 0]}>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.34 * sx, 0, 0.85 * sz]}>
              <mesh scale={[0.2, 0.24 * eyeOpenness, 0.12]}>
                <sphereGeometry args={[1, 16, 16]} />
                <meshBasicMaterial color={whiteColor} />
              </mesh>
              <mesh position={[0, -0.02, 0.08]} scale={[1, eyeOpenness, 1]}>
                <sphereGeometry args={[0.095, 12, 12]} />
                <meshBasicMaterial color={darkColor} />
              </mesh>
              {/* a tiny catchlight sparkle - flat cartoon eyes read as
                  warm and alive specifically because of a drawn highlight
                  dot, the same trick the 2D renderer's eyes use; a toon
                  material with no specular has nothing like it on its
                  own. */}
              <mesh position={[-0.04, 0.06, 0.1]} scale={[1, eyeOpenness, 1]}>
                <sphereGeometry args={[0.028, 8, 8]} />
                <meshBasicMaterial color={whiteColor} />
              </mesh>
            </group>
          ))}
        </group>

        {/* mouth - a flattened sphere that opens by scaling on Y */}
        <mesh position={[0, -0.32, 0.86 * sz]} scale={[0.17, 0.07 + mouthOpen * 0.15, 0.08]}>
          <sphereGeometry args={[1, 16, 16]} />
          <meshBasicMaterial color={darkColor} />
        </mesh>
      </group>

      {renderArm("right")}
    </group>
  );
};
