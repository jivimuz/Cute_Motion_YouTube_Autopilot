import React from "react";
import { useCurrentFrame } from "remotion";

export type SceneryKind =
  | "garden"
  | "forest"
  | "river"
  | "island"
  | "beach"
  | "snow"
  | "pond"
  | "mountain"
  | "space"
  | "lab"
  | "cave"
  | "default";

const SCENERY_KEYWORDS: Record<Exclude<SceneryKind, "default">, string[]> = {
  garden: ["kebun", "garden", "bunga", "flower", "taman", "meadow", "padang"],
  forest: ["hutan", "forest", "pohon", "tree", "woods"],
  river: ["sungai", "river", "stream", "air mengalir", "creek"],
  island: ["pulau", "island", "floating", "awan", "cloud valley"],
  beach: ["pantai", "beach", "laut", "ocean", "sea", "pasir", "sand"],
  snow: ["salju", "snow", "bersalju", "winter", "es batu", "ice cap"],
  pond: ["kolam", "pond", "danau", "lake", "pool"],
  mountain: ["gunung", "mountain", "bukit", "hill", "puncak", "peak"],
  space: ["luar angkasa", "angkasa", "space", "galaksi", "galaxy", "planet", "cosmic", "universe", "orbit"],
  lab: ["laboratorium", "laboratory", "workshop", "bengkel", "eksperimen lab"],
  cave: ["gua", "goa", "cave", "cavern"],
};

function hasKeyword(lowerText: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(lowerText);
}

export function pickScenery(text: string): SceneryKind {
  const lower = text.toLowerCase();
  for (const [kind, keywords] of Object.entries(SCENERY_KEYWORDS) as [SceneryKind, string[]][]) {
    if (keywords.some((k) => hasKeyword(lower, k))) return kind;
  }
  return "default";
}

export type WeatherKind = "rain" | "fireflies" | "bubbles" | "shootingStars" | "none";

const WEATHER_KEYWORDS: Record<Exclude<WeatherKind, "none">, string[]> = {
  rain: ["hujan", "rain", "rains", "raining", "rained", "rainy", "drizzle", "shower"],
  fireflies: ["kunang", "firefly", "fireflies"],
  bubbles: ["gelembung", "bubble", "underwater", "bawah air"],
  shootingStars: ["bintang jatuh", "shooting star", "meteor", "falling star"],
};

export function pickWeather(text: string): WeatherKind {
  const lower = text.toLowerCase();
  for (const [kind, keywords] of Object.entries(WEATHER_KEYWORDS) as [WeatherKind, string[]][]) {
    if (keywords.some((k) => hasKeyword(lower, k))) return kind;
  }
  return "none";
}

const GROUND_COLOR: Record<SceneryKind, string> = {
  garden: "#8FCB7A",
  forest: "#5E9E52",
  river: "#9AC98C",
  island: "#B9E6A8",
  beach: "#F3D99B",
  snow: "#EAF4FA",
  pond: "#9AC98C",
  mountain: "#B9AE93",
  space: "#241B3A",
  lab: "#D9E2EC",
  cave: "#3C3242",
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

  if (kind === "pond") {
    return (
      <>
        <rect x={0} y={880} width={1920} height={200} fill={GROUND_COLOR.garden} />
        <ellipse cx={960} cy={1005} rx={640} ry={110} fill="#6FB8E0" opacity={0.92} />
        <ellipse cx={960} cy={988 + sway * 0.3} rx={520} ry={68} fill="#86C7E8" opacity={0.5} />
      </>
    );
  }

  if (kind === "space") {
    return <ellipse cx={960} cy={1040} rx={760} ry={90} fill={color} opacity={0.9} />;
  }

  if (kind === "lab") {
    const tiles = [];
    for (let x = 0; x < 1920; x += 160) {
      tiles.push(
        <rect
          key={x}
          x={x}
          y={900}
          width={160}
          height={180}
          fill={(x / 160) % 2 === 0 ? "#D9E2EC" : "#C6D3E0"}
        />
      );
    }
    return <>{tiles}</>;
  }

  return <rect x={0} y={900} width={1920} height={180} fill={color} />;
}

// Soft rolling hills on the horizon - a cheap atmospheric-perspective depth
// cue so a plain meadow isn't just empty sky down to a flat ground line.
function Hills() {
  return (
    <>
      <ellipse cx={-60} cy={965} rx={560} ry={150} fill="#9FD1AE" opacity={0.65} />
      <ellipse cx={560} cy={945} rx={600} ry={125} fill="#8FCB9A" opacity={0.55} />
      <ellipse cx={1420} cy={955} rx={560} ry={140} fill="#9FD1AE" opacity={0.6} />
      <ellipse cx={2000} cy={940} rx={580} ry={120} fill="#8FCB9A" opacity={0.5} />
    </>
  );
}

// A small cluster of background trees, muted and smaller-scale than the
// dedicated "forest" trees, so a default meadow scene still reads as a
// real landscape instead of just a strip of grass under empty sky.
function DistantTrees({ frame }: { frame: number }) {
  const tree = (x: number, s: number, key: string, phase: number) => {
    const sway = Math.sin(frame / 55 + phase) * 1.4;
    return (
      <g key={key} transform={`translate(${x} 892) scale(${s}) rotate(${sway})`} opacity={0.8}>
        <rect x={-4} y={-20} width={8} height={26} fill="#8A7A5C" />
        <circle cx={0} cy={-36} r={24} fill="#6FA36A" />
        <circle cx={-16} cy={-26} r={16} fill="#79B074" />
        <circle cx={16} cy={-26} r={16} fill="#79B074" />
      </g>
    );
  };
  return (
    <>
      {tree(460, 0.85, "dt1", 0)}
      {tree(540, 0.6, "dt2", 1.4)}
      {tree(1400, 0.7, "dt3", 2.1)}
      {tree(1470, 0.5, "dt4", 0.6)}
    </>
  );
}

// A small cottage landmark so the background has a focal point/sense of
// scale, not just procedural plants against an empty sky.
function Cottage() {
  return (
    <g transform="translate(1660 900)">
      <ellipse cx={0} cy={6} rx={110} ry={16} fill="#00000018" />
      <rect x={-72} y={-112} width={144} height={112} fill="#F2E3C9" />
      <polygon points="-88,-112 0,-182 88,-112" fill="#C97B5A" />
      <rect x={-19} y={-56} width={38} height={56} fill="#8A5A36" />
      <circle cx={10} cy={-28} r={2.4} fill="#F2E3C9" />
      <rect x={-54} y={-86} width={28} height={28} fill="#BFE4FF" stroke="#8A5A36" strokeWidth={3} />
      <rect x={26} y={-86} width={28} height={28} fill="#BFE4FF" stroke="#8A5A36" strokeWidth={3} />
      <rect x={58} y={-168} width={14} height={32} fill="#9E9E9E" />
    </g>
  );
}

function Scenery({ kind, frame }: { kind: SceneryKind; frame: number }) {
  if (kind === "forest") {
    const tree = (x: number, s: number, key: string, phase: number) => {
      const sway = Math.sin(frame / 50 + phase) * 2;
      return (
        <g key={key} transform={`translate(${x} 900) scale(${s}) rotate(${sway})`}>
          <rect x={-8} y={-40} width={16} height={60} fill="#8A5A36" />
          <circle cx={0} cy={-70} r={48} fill="#3E7D3E" />
          <circle cx={-30} cy={-50} r={34} fill="#4A8F4A" />
          <circle cx={30} cy={-50} r={34} fill="#4A8F4A" />
        </g>
      );
    };
    return (
      <>
        {tree(220, 1, "t1", 0)}
        {tree(1750, 1.1, "t2", 1.3)}
        {tree(1600, 0.7, "t3", 2.6)}
        {tree(90, 0.65, "t4", 0.7)}
      </>
    );
  }

  if (kind === "garden" || kind === "default" || kind === "island") {
    const flower = (x: number, c: string, key: string, phase: number) => {
      const sway = Math.sin(frame / 38 + phase) * 4;
      return (
        <g key={key} transform={`translate(${x} 950) rotate(${sway})`}>
          <rect x={-3} y={-30} width={6} height={30} fill="#5A9E4A" />
          <circle cx={-10} cy={-32} r={9} fill={c} />
          <circle cx={10} cy={-32} r={9} fill={c} />
          <circle cx={0} cy={-42} r={9} fill={c} />
          <circle cx={0} cy={-22} r={9} fill={c} />
          <circle cx={0} cy={-32} r={6} fill="#FFE07A" />
        </g>
      );
    };
    const colors = ["#F2879E", "#F7C6D9", "#FFFFFF", "#F6A5C0"];
    return (
      <>
        {kind !== "island" && <Hills />}
        {kind !== "island" && <DistantTrees frame={frame} />}
        {kind !== "island" && <Cottage />}
        {[180, 340, 1560, 1720, 1420].map((x, i) => flower(x, colors[i % colors.length], `f${i}`, i * 1.1))}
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

  if (kind === "pond") {
    const lily = (x: number, key: string) => (
      <g key={key} transform={`translate(${x} 998)`}>
        <ellipse cx={0} cy={0} rx={34} ry={12} fill="#4FA85A" />
        <circle cx={0} cy={-4} r={5} fill="#F7C6D9" />
      </g>
    );
    return <>{[500, 760, 1280, 1480].map((x, i) => lily(x, `l${i}`))}</>;
  }

  if (kind === "mountain") {
    const peak = (x: number, h: number, w: number, key: string, snow = true) => (
      <g key={key}>
        <polygon points={`${x - w},900 ${x},${900 - h} ${x + w},900`} fill="#8B8296" />
        {snow && (
          <polygon
            points={`${x - w * 0.3},${900 - h * 0.78} ${x},${900 - h} ${x + w * 0.3},${900 - h * 0.78}`}
            fill="#FFFFFF"
          />
        )}
      </g>
    );
    return (
      <>
        {peak(420, 360, 260, "p1")}
        {peak(760, 260, 200, "p2", false)}
        {peak(1500, 420, 320, "p3")}
      </>
    );
  }

  if (kind === "space") {
    const spin = frame * 0.6;
    return (
      <g>
        <circle cx={1600} cy={260} r={90} fill="#C97B4A" />
        <ellipse cx={1600} cy={260} rx={150} ry={22} fill="none" stroke="#E8B98A" strokeWidth={10} transform="rotate(-18 1600 260)" />
        <g transform={`rotate(${spin} 1600 260)`}>
          <circle cx={1740} cy={260} r={16} fill="#D9D9D9" />
        </g>
        {[[250, 760], [700, 860], [1180, 760]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={30 + i * 6} fill="#4A3F63" opacity={0.7} />
        ))}
      </g>
    );
  }

  if (kind === "lab") {
    const bubble = (seed: number) => 0.5 + 0.5 * Math.abs(Math.sin(frame / 14 + seed));
    return (
      <g transform="translate(220 900)">
        <rect x={-120} y={-30} width={320} height={30} fill="#C9B79A" />
        <rect x={-60} y={-150} width={18} height={120} fill="#BFD6E0" opacity={0.6} />
        <path d="M-60,-150 L-42,-150 L-30,-30 L-72,-30 Z" fill="#8FD1C9" opacity={0.55} />
        <circle cx={-51} cy={-60 - 10 * bubble(0)} r={5} fill="#FFFFFF" opacity={0.8} />
        <circle cx={-45} cy={-80 - 14 * bubble(2)} r={4} fill="#FFFFFF" opacity={0.7} />
      </g>
    );
  }

  if (kind === "cave") {
    const stal = (x: number, h: number, top: boolean, key: string) => (
      <polygon
        key={key}
        points={top ? `${x - 20},800 ${x},${800 + h} ${x + 20},800` : `${x - 22},900 ${x},${900 - h} ${x + 22},900`}
        fill="#2B2335"
      />
    );
    return (
      <>
        {stal(260, 90, true, "s1")}
        {stal(520, 60, true, "s2")}
        {stal(1600, 100, true, "s3")}
        {stal(340, 70, false, "s4")}
        {stal(1480, 85, false, "s5")}
        <circle cx={900} cy={780} r={10} fill="#8FE3E0" opacity={0.6 + 0.3 * Math.sin(frame / 20)} />
        <circle cx={1050} cy={830} r={7} fill="#8FE3E0" opacity={0.5 + 0.3 * Math.cos(frame / 18)} />
      </>
    );
  }

  return null;
}

function Rain({ frame }: { frame: number }) {
  return (
    <>
      {Array.from({ length: 28 }, (_, i) => {
        const x = (i * 71 + 40) % 1920;
        const speed = 14 + (i % 5) * 3;
        const y = ((frame * speed + i * 97) % 1150) - 80;
        return (
          <line key={i} x1={x} y1={y} x2={x - 10} y2={y + 36} stroke="#BFE4FF" strokeWidth={3} opacity={0.6} strokeLinecap="round" />
        );
      })}
    </>
  );
}

function Fireflies({ frame }: { frame: number }) {
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => {
        const baseX = 160 + i * 170;
        const x = baseX + Math.sin(frame / 25 + i) * 60;
        const y = 700 + Math.cos(frame / 32 + i * 1.3) * 120;
        const glow = 0.4 + 0.6 * Math.abs(Math.sin(frame / 10 + i * 2));
        return <circle key={i} cx={x} cy={y} r={6} fill="#F7F28A" opacity={glow} />;
      })}
    </>
  );
}

function Bubbles({ frame }: { frame: number }) {
  return (
    <>
      {Array.from({ length: 14 }, (_, i) => {
        const x = 100 + i * 135 + Math.sin(frame / 20 + i) * 20;
        const y = 1080 - ((frame * (3 + (i % 4)) + i * 60) % 1100);
        const r = 6 + (i % 4) * 3;
        return <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.35} stroke="#FFFFFF" strokeOpacity={0.6} />;
      })}
    </>
  );
}

function ShootingStars({ frame }: { frame: number }) {
  const t = frame % 90;
  if (t >= 22) return null;
  const progress = t / 22;
  const x = 300 + progress * 700;
  const y = 140 + progress * 260;
  return (
    <g opacity={1 - progress}>
      <line x1={x} y1={y} x2={x - 90} y2={y - 40} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
      <circle cx={x} cy={y} r={5} fill="#FFFFFF" />
    </g>
  );
}

const WeatherFX: React.FC<{ kind: WeatherKind; frame: number }> = ({ kind, frame }) => {
  if (kind === "rain") return <Rain frame={frame} />;
  if (kind === "fireflies") return <Fireflies frame={frame} />;
  if (kind === "bubbles") return <Bubbles frame={frame} />;
  if (kind === "shootingStars") return <ShootingStars frame={frame} />;
  return null;
};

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
 * + scenery + weather particles) instead of a flat gradient, picked from the
 * script's environment/background text so each scene actually looks like
 * the place - and weather - it describes.
 */
export const SceneBackground: React.FC<BackgroundProps> = ({ environment, background, lighting, skyTop, skyBottom }) => {
  const frame = useCurrentFrame();
  const isNight = (lighting ?? "").toLowerCase().includes("night");
  const combinedText = `${background ?? ""} ${environment ?? ""}`;
  const kind = pickScenery(combinedText);
  const weather = pickWeather(combinedText);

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
      {isNight || kind === "space" ? (
        <>
          <Stars frame={frame} />
          {isNight && kind !== "space" && <Moon skyBottom={skyBottom} />}
        </>
      ) : (
        <Sun />
      )}
      <Clouds frame={frame} tint={isNight ? "#2E3568" : "#FFFFFF"} />
      <Ground kind={kind} frame={frame} />
      <Scenery kind={kind} frame={frame} />
      <WeatherFX kind={weather} frame={frame} />
    </svg>
  );
};
