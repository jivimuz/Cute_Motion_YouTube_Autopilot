import React, { useMemo } from "react";
import { interpolate, useCurrentFrame, spring, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { CharacterShape, Expression } from "../characters/Character";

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

  // Body proportions per shape, in abstract "character units" (1 unit =
  // roughly head radius) - mirrors the silhouette variety of the 2D
  // bodyPath table without trying to match it vertex-for-vertex.
  const bodyScale: Record<CharacterShape, [number, number, number]> = {
    blob: [1, 1.05, 1],
    bunny: [0.95, 1.1, 0.95],
    dino: [0.9, 1, 1.15],
    cloud: [1.3, 0.85, 1],
    fruit: [0.95, 1.15, 0.95],
  };

  const primaryColor = useMemo(() => new THREE.Color(primary), [primary]);
  const secondaryColor = useMemo(() => new THREE.Color(secondary), [secondary]);
  const darkColor = useMemo(() => new THREE.Color("#1a1a1a"), []);
  const whiteColor = useMemo(() => new THREE.Color("#ffffff"), []);

  const renderArm = (side: "left" | "right") => {
    const sx = side === "left" ? -0.92 : 0.92;
    const angle = THREE.MathUtils.degToRad(armAngleDeg(side));
    return (
      <group position={[sx, 0.35, 0]} rotation={[0, 0, angle]}>
        <mesh position={[side === "left" ? -0.28 : 0.28, -0.35, 0]} castShadow>
          <capsuleGeometry args={[0.16, 0.5, 4, 8]} />
          <meshStandardMaterial color={primaryColor} roughness={0.55} />
        </mesh>
        <mesh position={[side === "left" ? -0.28 : 0.28, -0.68, 0]} castShadow>
          <sphereGeometry args={[0.17, 16, 16]} />
          <meshStandardMaterial color={secondaryColor} roughness={0.5} />
        </mesh>
      </group>
    );
  };

  const [sx, sy, sz] = bodyScale[shape];

  return (
    <group
      position={[x, bobY - jumpBounce, 0]}
      scale={entranceScale * breathe}
      rotation={[0, flip ? Math.PI : 0, listenLean]}
    >
      {/* ground-contact shadow disc, same role as the 2D version's ellipse */}
      <mesh position={[0, -0.98, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.6, 24]} />
        <meshBasicMaterial color={darkColor} transparent opacity={0.18} />
      </mesh>

      {renderArm("left")}

      {/* body */}
      <mesh castShadow receiveShadow scale={[sx, sy, sz]}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial color={primaryColor} roughness={0.5} metalness={0.05} />
      </mesh>

      {/* belly / secondary marking - noticeably smaller and set further
          back than the face features below, so it never visually competes
          with the eyes/mouth even when a character's secondary color is
          dark (e.g. Fenn's navy, which otherwise reads as a second "mouth"
          sitting right behind the real one). */}
      <mesh position={[0, -0.08, 0.78 * sz]} scale={[0.38, 0.3, 0.18]}>
        <sphereGeometry args={[1, 20, 20]} />
        <meshStandardMaterial color={secondaryColor} roughness={0.6} />
      </mesh>

      {/* glossy highlight */}
      <mesh position={[0.4 * sx, 0.55 * sy, 0.82 * sz]} scale={[0.22, 0.14, 0.05]}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial color={whiteColor} transparent opacity={0.35} />
      </mesh>

      {/* eyes */}
      <group position={[0, 0.12 + browY, 0]}>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.32, 0, 0.9 * sz]}>
            {/* Flat, unlit materials for the face features (not the
                lighting-shaded meshStandardMaterial used elsewhere) - the
                eyes/pupils/mouth need to read as a crisp, flat-vector
                white/black in every lighting condition, the same way they
                do in the 2D renderer, not darken or wash out with the
                scene's directional light. */}
            <mesh scale={[0.17, 0.2 * eyeOpenness, 0.1]}>
              <sphereGeometry args={[1, 16, 16]} />
              <meshBasicMaterial color={whiteColor} />
            </mesh>
            <mesh position={[0, -0.02, 0.07]} scale={[1, eyeOpenness, 1]}>
              <sphereGeometry args={[0.08, 12, 12]} />
              <meshBasicMaterial color={darkColor} />
            </mesh>
          </group>
        ))}
      </group>

      {/* mouth - a flattened sphere that opens by scaling on Y */}
      <mesh position={[0, -0.22, 0.95 * sz]} scale={[0.18, 0.08 + mouthOpen * 0.16, 0.08]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={darkColor} />
      </mesh>

      {renderArm("right")}
    </group>
  );
};
