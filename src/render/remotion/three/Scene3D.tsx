import React from "react";
import { ThreeCanvas } from "@remotion/three";
import { interpolate, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Character3D, type Character3DProps } from "./Character3D";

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

function SimpleTree({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, -1, z]} scale={scale}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 0.6, 8]} />
        <meshStandardMaterial color={new THREE.Color("#8a5a3a")} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <coneGeometry args={[0.5, 1, 10]} />
        <meshStandardMaterial color={new THREE.Color("#4a9d5f")} roughness={0.7} />
      </mesh>
    </group>
  );
}

export const Scene3D: React.FC<Scene3DProps> = ({ width, height, characters, cameraMovement, progress, lighting }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sky = skyColorFor[lighting ?? "bright"] ?? skyColorFor.bright;
  const ground = groundColorFor[lighting ?? "bright"] ?? groundColorFor.bright;

  const m = (cameraMovement ?? "").toLowerCase();
  const ease = Easing.bezier(0.33, 0, 0.2, 1);
  let camZ = 6.5;
  let camX = 0;
  if (m.includes("zoom in")) camZ = interpolate(progress, [0, 1], [6.5, 5.2], { easing: ease });
  else if (m.includes("zoom out")) camZ = interpolate(progress, [0, 1], [5.2, 6.5], { easing: ease });
  else if (m.includes("pan right")) camX = interpolate(progress, [0, 1], [-1, 1], { easing: ease });
  else if (m.includes("pan left")) camX = interpolate(progress, [0, 1], [1, -1], { easing: ease });

  const activeCount = Math.max(1, characters.length);
  const spacing = 1.9;
  const totalWidth = (activeCount - 1) * spacing;

  return (
    <ThreeCanvas width={width} height={height} camera={{ position: [camX, 0.3, camZ], fov: 32 }}>
      <color attach="background" args={[sky]} />
      <fog attach="fog" args={[sky, 8, 16]} />
      <hemisphereLight args={[sky, ground, 0.9]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 4]} intensity={1.1} castShadow />

      <mesh position={[0, -1, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={new THREE.Color(ground)} roughness={0.9} />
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
