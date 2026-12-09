import React from "react";
import { useCurrentFrame } from "remotion";

export type SceneryKind = "garden" | "forest" | "river" | "island" | "beach" | "snow" | "default";

const SCENERY_KEYWORDS: Record<Exclude<SceneryKind, "default">, string[]> = {
  garden: ["kebun", "garden", "bunga", "flower", "taman"],
  forest: ["hutan", "forest", "pohon", "tree", "woods"],
  river: ["sungai", "river", "stream", "air mengalir", "creek"],
  island: ["pulau", "island", "floating", "awan", "cloud valley"],
  beach: ["pantai", "beach", "laut", "ocean", "sea", "sand"],
  snow: ["salju", "snow", "winter", "es", "ice"],
};

export function pickScenery(text: string): SceneryKind {
  const lower = text.toLowerCase();
  for (const [kind, keywords] of Object.entries(SCENERY_KEYWORDS) as [SceneryKind, string[]][]) {
    if (keywords.some((k) => lower.includes(k))) return kind;
  }
  return "default";
}

const GROUND_COLOR: Record<SceneryKind, string> = {
  garden: "#8FCB7A",
  forest: "#5E9E52",
  river: "#9AC98C",
  island: "#B9E6A8",
  beach: "#F3D99B",
  snow: "#EAF4FA",
  default: "#A4D89A",
};

interface BackgroundProps {
  environment?: string;
  background?: string;
  lighting?: string;
  skyTop: string;
  skyBottom: string;
}

function Clouds({ frame, tint }: { frame: number; tint: string }) {
  const drift = (speed: number, offset: number) => ((frame * speed + offset) % 2200) - 300;
  const cloud = (x: number, y: number, scale: number, key: string) => (
    <g key={key} transform={`translate(${x} ${y}) scale(${scale})`} opacity={0.85}>
      <ellipse cx="0" cy="0" rx="70" ry="26" fill={tint} />
      <ellipse cx="45" cy="-10" rx="40" ry="22" fill={tint} />
      <ellipse cx="-45" cy="-6" rx="36" ry="20" fill={tint} />
    </g>
  );
  return (
    <>
      {cloud(drift(0.25, 0), 110, 0.55, "c1")}
      {cloud(drift(0.15, 700), 190, 0.4, "c2")}
      {cloud(drift(0.35, 1400), 70, 0.7, "c3")}
    </>
  );
}

function Stars({ frame }: { frame: number }) {
  const twinkle = (seed: number) => 0.5 + 0.5 * Math.abs(Math.sin(frame / 25 + seed));
  const positions = [
    [120, 60], [260, 100], [420, 50], [600, 120], [760, 70], [900, 140],
    [1050, 60], [1200, 110], [1400, 55], [1560, 130], [1700, 70], [1820, 110],
  ];
  return (
    <>
      {positions.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.5 + (i % 3)} fill="#FFFFFF" opacity={twinkle(i)} />
      ))}
    </>
  );
}

function Sun() {
  return (
    <g transform="translate(1700 130)">
      <circle r={70} fill="#FFE59A" opacity={0.9} />
      <circle r={48} fill="#FFD166" />
    </g>
  );
}

function Moon({ skyBottom }: { skyBottom: string }) {
  return (
    <g transform="translate(1700 130)">
      <circle r={55} fill="#F4F1DE" />
      <circle cx={-18} cy={-10} r={48} fill={skyBottom} />
    </g>
  );
}

function Ground({ kind, frame }: { kind: SceneryKind; frame: number }) {
  const color = GROUND_COLOR[kind];
  const sway = Math.sin(frame / 30) * 4;

  if (kind === "island") {
    return (
      <>
        <ellipse cx={420} cy={900} rx={420} ry={90} fill={color} />
        <rect x={0} y={900} width={1920} height={180} fill={color} />
        <ellipse cx={1550} cy={960} rx={340} ry={70} fill={color} opacity={0.9} />
      </>
    );
  }

  if (kind === "river") {
    return (
      <>
        <rect x={0} y={880} width={1920} height={200} fill={GROUND_COLOR.garden} />
        <path
          d={`M0,960 Q 480,${930 + sway} 960,960 T 1920,960 L1920,1080 L0,1080 Z`}
          fill="#6FB8E0"
          opacity={0.9}
        />
        <path
          d={`M0,978 Q 480,${952 + sway} 960,978 T 1920,978`}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.35}
          strokeWidth={6}
        />
      </>
    );
  }

  return <rect x={0} y={900} width={1920} height={180} fill={color} />;
}

function Scenery({ kind }: { kind: SceneryKind }) {
  if (kind === "forest") {
    const tree = (x: number, s: number, key: string) => (
      <g key={key} transform={`translate(${x} 900) scale(${s})`}>
        <rect x={-8} y={-40} width={16} height={60} fill="#8A5A36" />
        <circle cx={0} cy={-70} r={48} fill="#3E7D3E" />
        <circle cx={-30} cy={-50} r={34} fill="#4A8F4A" />
        <circle cx={30} cy={-50} r={34} fill="#4A8F4A" />
      </g>
    );
    return (
      <>
        {tree(220, 1, "t1")}
        {tree(1750, 1.1, "t2")}
        {tree(1600, 0.7, "t3")}
        {tree(90, 0.65, "t4")}
      </>
    );
  }

  if (kind === "garden" || kind === "default" || kind === "island") {
    const flower = (x: number, c: string, key: string) => (
      <g key={key} transform={`translate(${x} 950)`}>
        <rect x={-3} y={-30} width={6} height={30} fill="#5A9E4A" />
        <circle cx={-10} cy={-32} r={9} fill={c} />
        <circle cx={10} cy={-32} r={9} fill={c} />
        <circle cx={0} cy={-42} r={9} fill={c} />
        <circle cx={0} cy={-22} r={9} fill={c} />
        <circle cx={0} cy={-32} r={6} fill="#FFE07A" />
      </g>
    );
    const colors = ["#F2879E", "#F7C6D9", "#FFFFFF", "#F6A5C0"];
    return (
      <>
        {[180, 340, 1560, 1720, 1420].map((x, i) => flower(x, colors[i % colors.length], `f${i}`))}
      </>
    );
  }

  if (kind === "beach") {
    return (
      <>
        <ellipse cx={1750} cy={960} rx={160} ry={40} fill="#D7B36A" opacity={0.6} />
        <path d="M-50,940 Q 20,900 90,935" stroke="#6E8E50" strokeWidth={14} fill="none" strokeLinecap="round" />
      </>
    );
  }

  if (kind === "snow") {
    const mound = (x: number, key: string) => (
      <ellipse key={key} cx={x} cy={930} rx={120} ry={34} fill="#FFFFFF" opacity={0.85} />
    );
    return (
      <>
        {mound(260, "m1")}
        {mound(1680, "m2")}
      </>
    );
  }

  return null;
}

export function pickSkyGradient(lighting: string | undefined): [string, string] {
  const key = (lighting ?? "").toLowerCase();
  if (key.includes("night")) return ["#1B1F3B", "#3A2E6E"];
  if (key.includes("stormy")) return ["#8D9BB3", "#5C6B8A"];
  if (key.includes("bright")) return ["#CFF9FF", "#9AD9FF"];
  if (key.includes("golden")) return ["#FFE29F", "#FFA99F"];
  return ["#FFEFD5", "#FFD6A5"]; // soft / default
}

/**
 * A real layered backdrop (sky + sun/moon/stars + drifting clouds + ground
 * + scenery) instead of a flat gradient, picked from the script's
 * environment/background text so each scene actually looks like the place
 * it describes.
 */
export const SceneBackground: React.FC<BackgroundProps> = ({ environment, background, lighting, skyTop, skyBottom }) => {
  const frame = useCurrentFrame();
  const isNight = (lighting ?? "").toLowerCase().includes("night");
  const kind = pickScenery(`${background ?? ""} ${environment ?? ""}`);

  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 1920 1080"
      preserveAspectRatio="xMidYMax slice"
      style={{ position: "absolute", inset: 0 }}
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="100%" stopColor={skyBottom} />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={1920} height={1080} fill="url(#sky)" />
      {isNight ? (
        <>
          <Stars frame={frame} />
          <Moon skyBottom={skyBottom} />
        </>
      ) : (
        <Sun />
      )}
      <Clouds frame={frame} tint={isNight ? "#2E3568" : "#FFFFFF"} />
      <Ground kind={kind} frame={frame} />
      <Scenery kind={kind} />
    </svg>
  );
};
