import * as THREE from "three";

// A 4-step gradient map turns MeshToonMaterial's shading into flat,
// hard-edged color bands instead of a continuous PBR gradient - the
// classic "cel shaded" cartoon look (Zelda: Wind Waker, most cute mobile-
// game mascots), and specifically the fix for the smooth, glossy-plastic
// gradient + specular highlight that made an earlier PBR-shaded attempt
// at these same characters read as an unsettling doll rather than a toy.
// Built once and reused (DataTexture creation is cheap but pointless to
// repeat per character instance).
let cached: THREE.DataTexture | null = null;

export function getToonGradientMap(): THREE.DataTexture {
  if (cached) return cached;
  const steps = 4;
  const data = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) {
    data[i] = Math.round((i / (steps - 1)) * 255);
  }
  const texture = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  cached = texture;
  return texture;
}
