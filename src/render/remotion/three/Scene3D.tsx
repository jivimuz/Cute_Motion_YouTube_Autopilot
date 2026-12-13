import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { interpolate, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { Outlines } from "@react-three/drei";
import * as THREE from "three";
import { Character3D, type Character3DProps } from "./Character3D";
import { getToonGradientMap } from "./toonGradient";

export interface Scene3DCharacterSpec extends Omit<Character3DProps, "x"> {
  name: string;
}

export interface Scene3DProps {
  width: number;
  height: number;
  characters: Scene3DCharacterSpec[];
  cameraMovement?: string;
  progress: number; // 0..1 through the shot, already eased by the caller
  lighting?: string;
}

const skyColorFor: Record<string, string> = {
  soft: "#cfe8ff",
  golden: "#ffd9a0",
  night: "#1b2340",
  bright: "#bfe7ff",
  stormy: "#8d97a8",
};

const groundColorFor: Record<string, string> = {
  soft: "#bfe3b0",
  golden: "#c9dd9a",
  night: "#3a4a3a",
  bright: "#b7e6a8",
  stormy: "#9aab8d",
};

const TRUNK_COLOR = new THREE.Color("#8a5a3a");
const LEAF_COLOR = new THREE.Color("#4a9d5f");
const TREE_OUTLINE = "#17120d";

function SimpleTree({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, -1, z]} scale={scale}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 0.6, 8]} />
        <meshToonMaterial color={TRUNK_COLOR} gradientMap={getToonGradientMap()} />
        <Outlines thickness={2} color={TREE_OUTLINE} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <coneGeometry args={[0.5, 1, 10]} />
        <meshToonMaterial color={LEAF_COLOR} gradientMap={getToonGradientMap()} />
        <Outlines thickness={2} color={TREE_OUTLINE} />
      </mesh>
    </group>
  );
}

export const Scene3D: React.FC<Scene3DProps> = ({ width, height, characters, cameraMovement, progress, lighting }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sky = skyColorFor[lighting ?? "bright"] ?? skyColorFor.bright;
  const ground = groundColorFor[lighting ?? "bright"] ?? groundColorFor.bright;

  // A fixed (vertical) FOV camera sees a much narrower *horizontal* slice
  // in portrait than in landscape - the same character spacing/distance
  // that frames nicely at 16:9 crops and overlaps faces at 9:16. Rather
  // than just pulling the camera back (which would also shrink the
  // subject and leave the shot looking distant/empty), a portrait shot
  // also brings the characters closer together, the way a real camera
  // operator would re-stage a duo shot for a vertical frame instead of
  // just zooming out of the same wide landscape blocking.
  const aspect = width / height;
  const isPortrait = aspect < 1;

  const m = (cameraMovement ?? "").toLowerCase();
  const ease = Easing.bezier(0.33, 0, 0.2, 1);
  const [zFar, zNear] = isPortrait ? [9.8, 8.3] : [7.6, 6.2];
  let camZ = zFar;
  let camX = 0;
  if (m.includes("zoom in")) camZ = interpolate(progress, [0, 1], [zFar, zNear], { easing: ease });
  else if (m.includes("zoom out")) camZ = interpolate(progress, [0, 1], [zNear, zFar], { easing: ease });
  else if (m.includes("pan right")) camX = interpolate(progress, [0, 1], [-1, 1], { easing: ease });
  else if (m.includes("pan left")) camX = interpolate(progress, [0, 1], [1, -1], { easing: ease });

  const activeCount = Math.max(1, characters.length);
  const spacing = isPortrait ? 1.15 : 1.9;
  const totalWidth = (activeCount - 1) * spacing;

  return (
    <ThreeCanvas width={width} height={height} camera={{ position: [camX, 0.3, camZ], fov: 32 }}>
      <color attach="background" args={[sky]} />
      <fog attach="fog" args={[sky, 8, 16]} />
      {/* A toon material's whole look lives in its hard shading bands, so
          lighting is tuned the opposite way from the earlier PBR pass:
          a strong single key light (clear band separation) with just
          enough low, cool ambient/hemisphere fill to keep shadow sides
          readable instead of pure black - plus a soft warm back/rim light,
          the one simple "cinematic" light-direction trick that reads
          instantly (a bright edge separating the character from the sky)
          without needing full post-processing. */}
      <hemisphereLight args={[sky, ground, 0.45]} />
      <ambientLight intensity={0.2} />
      <directionalLight position={[3, 5, 4]} intensity={2.4} castShadow />
      <directionalLight position={[-2.5, 2, -4]} intensity={0.6} color="#ffd9a0" />

      <mesh position={[0, -1, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshToonMaterial color={new THREE.Color(ground)} gradientMap={getToonGradientMap()} />
      </mesh>

      <SimpleTree x={-3.4} z={-1.5} scale={1.1} />
      <SimpleTree x={3.6} z={-2} scale={1.3} />
      <SimpleTree x={-4.6} z={-3} scale={0.9} />

      {characters.map((c, i) => (
        <Character3D key={c.name} {...c} x={i * spacing - totalWidth / 2} />
      ))}
    </ThreeCanvas>
  );
};
