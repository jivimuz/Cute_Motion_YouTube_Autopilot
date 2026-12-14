import React from "react";
import { useCurrentFrame } from "remotion";
import { pickScenery, pickWeather, INDOOR_SCENERY_KINDS, type SceneryKind, type WeatherKind } from "./scenery-keywords";

export { pickScenery, pickWeather };
export type { SceneryKind, WeatherKind };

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
  indoor: "#E8C9A0",
  default: "#A4D89A",
};

interface BackgroundProps {
  environment?: string;
  background?: string;
  lighting?: string;
  skyStops: string[];
  /** Bakes a soft, atmospheric rainbow arc directly into the sky layer -
   * never as a floating UI card - when the script's text calls for one. */
  showRainbow?: boolean;
}

function Clouds({ frame, tint }: { frame: number; tint: string }) {
  const drift = (speed: number, offset: number) => ((frame * speed + offset) % 2200) - 300;
  const cloud = (x: number, y: number, scale: number, key: string, breathePhase: number) => {
    const breathe = scale * (1 + 0.04 * Math.sin(frame / 45 + breathePhase));
    return (
      <g key={key} transform={`translate(${x} ${y}) scale(${breathe})`} opacity={0.85}>
        <ellipse cx="0" cy="0" rx="70" ry="26" fill={tint} />
        <ellipse cx="45" cy="-10" rx="40" ry="22" fill={tint} />
        <ellipse cx="-45" cy="-6" rx="36" ry="20" fill={tint} />
      </g>
    );
  };
  return (
    <>
      {cloud(drift(0.25, 0), 110, 0.55, "c1", 0)}
      {cloud(drift(0.15, 700), 190, 0.4, "c2", 2)}
      {cloud(drift(0.35, 1400), 70, 0.7, "c3", 4)}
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

// A true atmospheric arc baked into the sky itself - a soft outer glow
// halo plus the color bands - instead of a semicircle glyph boxed into a
// floating UI card. Its lower ends are meant to be covered by the
// foreground hills/scenery, so it reads as rising from the landscape.
function RainbowArc({ frame }: { frame: number }) {
  const bandColors = ["#F2545B", "#F7A23D", "#F4D35E", "#8FCB7A", "#5AA9E6", "#6C63FF", "#C86DD7"];
  const drift = Math.sin(frame / 110) * 10;
  return (
    <g transform={`translate(${960 + drift} 960)`}>
      {bandColors.map((c, i) => {
        const r = 740 - i * 32;
        return (
          <path
            key={`glow-${c}`}
            d={`M ${-r},0 A ${r},${r} 0 0 1 ${r},0`}
            fill="none"
            stroke={c}
            strokeWidth={46}
            strokeLinecap="round"
            opacity={0.12}
          />
        );
      })}
      {bandColors.map((c, i) => {
        const r = 740 - i * 32;
        return (
          <path
            key={c}
            d={`M ${-r},0 A ${r},${r} 0 0 1 ${r},0`}
            fill="none"
            stroke={c}
            strokeWidth={26}
            strokeLinecap="round"
            opacity={0.82}
          />
        );
      })}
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

// --- Rolling landscape -------------------------------------------------

// Three atmospheric-perspective hill bands, drawn as organic bezier
// contours (not stacked circles) so the terrain actually reads as a
// landscape silhouette instead of overlapping geometric primitives.
function Hills() {
  return (
    <>
      <path
        d="M-100,1080 L-100,860 C150,830 350,870 600,845 C850,820 1050,860 1300,840 C1550,820 1750,850 1920,835 L2020,860 L2020,1080 Z"
        fill="#C9E3C4"
      />
      <path
        d="M-100,1080 L-100,905 C200,860 420,920 680,890 C900,865 1150,910 1400,880 C1620,855 1800,895 2020,878 L2020,1080 Z"
        fill="#A8D1A0"
      />
      <path
        d="M-100,1080 L-100,955 C250,905 500,970 760,935 C980,905 1250,955 1500,920 C1700,895 1850,930 2020,918 L2020,1080 Z"
        fill="#7FB977"
      />
    </>
  );
}

// --- A small, varied vegetation "kit" instead of one repeated asset ----

function RoundTree(x: number, s: number, phase: number, key: string, frame: number) {
  const sway = Math.sin(frame / 48 + phase) * 2.2;
  return (
    <g key={key} transform={`translate(${x} 900) scale(${s}) rotate(${sway})`}>
      <ellipse cx={0} cy={2} rx={34} ry={9} fill="#00000018" />
      <rect x={-7} y={-46} width={14} height={50} fill="#8A6A45" />
      <circle cx={0} cy={-78} r={46} fill="#4E8F52" />
      <circle cx={-26} cy={-58} r={32} fill="#5AA05C" />
      <circle cx={24} cy={-62} r={30} fill="#5AA05C" />
      <circle cx={14} cy={-96} r={26} fill="#6CB36A" />
    </g>
  );
}

function ConiferTree(x: number, s: number, phase: number, key: string, frame: number) {
  const sway = Math.sin(frame / 52 + phase) * 1.6;
  return (
    <g key={key} transform={`translate(${x} 900) scale(${s}) rotate(${sway})`}>
      <ellipse cx={0} cy={2} rx={26} ry={7} fill="#00000018" />
      <rect x={-6} y={-20} width={12} height={24} fill="#7A5C3E" />
      <polygon points="-38,-20 0,-70 38,-20" fill="#3C7A4A" />
      <polygon points="-32,-48 0,-96 32,-48" fill="#488C56" />
      <polygon points="-24,-76 0,-118 24,-76" fill="#59A066" />
    </g>
  );
}

function ShrubTree(x: number, s: number, phase: number, key: string, frame: number) {
  const sway = Math.sin(frame / 44 + phase) * 2.6;
  return (
    <g key={key} transform={`translate(${x} 900) scale(${s}) rotate(${sway})`}>
      <ellipse cx={0} cy={2} rx={38} ry={8} fill="#00000015" />
      <ellipse cx={-20} cy={-20} rx={26} ry={20} fill="#6CAE63" />
      <ellipse cx={20} cy={-18} rx={28} ry={22} fill="#5F9E57" />
      <ellipse cx={0} cy={-30} rx={30} ry={24} fill="#79BA70" />
    </g>
  );
}

const TREE_VARIANTS = [RoundTree, ConiferTree, ShrubTree];

function GrassTuft(x: number, y: number, key: string, phase: number, frame: number) {
  const sway = Math.sin(frame / 18 + phase) * 6;
  return (
    <g key={key} transform={`translate(${x} ${y})`}>
      <path d={`M0,0 Q -6,-18 ${-10 + sway * 0.3},-26`} stroke="#4F8F4A" strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d={`M0,0 Q 0,-20 ${sway * 0.4},-30`} stroke="#5FA055" strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d={`M0,0 Q 6,-18 ${10 + sway * 0.3},-26`} stroke="#4F8F4A" strokeWidth={3} fill="none" strokeLinecap="round" />
    </g>
  );
}

function RoundPetalFlower(x: number, c: string, key: string, phase: number, frame: number) {
  const sway = Math.sin(frame / 38 + phase) * 4;
  return (
    <g key={key} transform={`translate(${x} 950) rotate(${sway})`}>
      <path d="M0,0 Q -10,-16 -4,-28" stroke="#5A9E4A" strokeWidth={4} fill="none" strokeLinecap="round" />
      <circle cx={-9} cy={-32} r={8} fill={c} />
      <circle cx={9} cy={-32} r={8} fill={c} />
      <circle cx={0} cy={-41} r={8} fill={c} />
      <circle cx={0} cy={-23} r={8} fill={c} />
      <circle cx={0} cy={-32} r={5.5} fill="#FFE07A" />
    </g>
  );
}

function StarFlower(x: number, c: string, key: string, phase: number, frame: number) {
  const sway = Math.sin(frame / 34 + phase) * 3;
  return (
    <g key={key} transform={`translate(${x} 948) rotate(${sway})`}>
      <path d="M0,0 L0,-14" stroke="#4F8F4A" strokeWidth={4} strokeLinecap="round" />
      <g transform="translate(0 -24)">
        {[0, 72, 144, 216, 288].map((deg) => (
          <polygon key={deg} points="0,-18 3.5,-5 0,0 -3.5,-5" fill={c} transform={`rotate(${deg})`} />
        ))}
        <circle r={5} fill="#FFE07A" />
      </g>
    </g>
  );
}

function BellFlower(x: number, c: string, key: string, phase: number, frame: number) {
  const sway = Math.sin(frame / 36 + phase) * 4;
  const bell = (dx: number, dy: number, bkey: string) => (
    <path key={bkey} d={`M${dx},${dy} q -5,9 0,15 q 5,-6 0,-15 Z`} fill={c} />
  );
  return (
    <g key={key} transform={`translate(${x} 946) rotate(${sway})`}>
      <path d="M0,0 Q 4,-16 10,-26" stroke="#4F8F4A" strokeWidth={4} fill="none" strokeLinecap="round" />
      {bell(6, -30, "b1")}
      {bell(14, -24, "b2")}
      {bell(16, -34, "b3")}
    </g>
  );
}

const FLOWER_VARIANTS = [RoundPetalFlower, StarFlower, BellFlower];

function RockCluster(x: number, y: number, s: number, key: string) {
  return (
    <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={28} ry={16} fill="#A79C8E" />
      <ellipse cx={18} cy={4} rx={16} ry={10} fill="#8F8577" />
      <ellipse cx={-10} cy={-6} rx={10} ry={6} fill="#C7BDAE" opacity={0.8} />
    </g>
  );
}

// A small cluster of background trees, smaller-scale than the dedicated
// "forest" trees, so a default meadow scene still reads as a real
// landscape instead of just a strip of grass under empty sky.
function DistantTrees({ frame }: { frame: number }) {
  const specs: [number, number, string, number][] = [
    [460, 0.85, "dt1", 0],
    [540, 0.55, "dt2", 1.4],
    [1180, 0.6, "dt5", 1.9],
    [1400, 0.7, "dt3", 2.1],
    [1470, 0.5, "dt4", 0.6],
  ];
  return <>{specs.map(([x, s, key, phase], i) => TREE_VARIANTS[i % TREE_VARIANTS.length](x, s, phase, key, frame))}</>;
}

// A dirt path leading from the cottage's door toward the viewer, with
// scattered pebble marks, so the house feels like a real, reachable place
// rather than scenery pasted beside the garden.
// Scaled up from the ground anchor (the translate below), not the SVG's own
// origin, so the cottage grows from its foundation instead of floating or
// sinking. Capped at 1.3x so its chimney smoke (see smokePuff) still clears
// the concept-illustration card in the top-right corner (top:130, height:
// 360) with margin to spare, rather than drifting up into it.
const COTTAGE_SCALE = 1.3;

function CottagePath() {
  return (
    <g transform={`translate(1660 900) scale(${COTTAGE_SCALE})`}>
      <path d="M-40,180 C-30,120 -24,60 -16,0 L16,0 C24,60 30,120 40,180 Z" fill="#D9BE93" opacity={0.9} />
      {[[-18, 140], [10, 110], [-10, 70], [14, 36]].map(([px, py], i) => (
        <ellipse key={i} cx={px} cy={py} rx={9} ry={5} fill="#C2A371" opacity={0.7} />
      ))}
    </g>
  );
}

// A proper storybook cottage - roof with thickness/fascia, a chimney with
// drifting smoke, windows with mullions and a soft glass reflection, a
// real door with a step, and foundation bushes - instead of a rectangle
// with a triangle on top.
function Cottage({ frame }: { frame: number }) {
  const smokePuff = (seed: number) => {
    const t = ((frame + seed * 25) % 70) / 70;
    return { y: -t * 55, opacity: (1 - t) * 0.5, scale: 0.5 + t * 0.7 };
  };
  const puffs = [smokePuff(0), smokePuff(1), smokePuff(2)];

  return (
    <g transform={`translate(1660 900) scale(${COTTAGE_SCALE})`}>
      <ellipse cx={0} cy={8} rx={130} ry={18} fill="#00000020" />

      <g transform="translate(-96 0)">
        <ellipse cx={-14} cy={0} rx={22} ry={17} fill="#5F9E57" />
        <ellipse cx={10} cy={-4} rx={20} ry={18} fill="#6CAE63" />
      </g>
      <g transform="translate(96 0)">
        <ellipse cx={14} cy={0} rx={22} ry={17} fill="#5F9E57" />
        <ellipse cx={-10} cy={-4} rx={20} ry={18} fill="#6CAE63" />
      </g>

      <defs>
        <linearGradient id="cottageWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FAF0D8" />
          <stop offset="100%" stopColor="#E9D6AE" />
        </linearGradient>
        <linearGradient id="cottageGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EAF7FF" />
          <stop offset="100%" stopColor="#9FD3F1" />
        </linearGradient>
      </defs>

      <rect x={-80} y={-118} width={160} height={118} rx={6} fill="url(#cottageWall)" />
      {[-50, -16, 18, 52].map((lx) => (
        <line key={lx} x1={lx} y1={-114} x2={lx} y2={-4} stroke="#00000010" strokeWidth={2} />
      ))}

      <polygon points="-96,-118 0,-196 96,-118" fill="#B5603F" />
      <rect x={-98} y={-122} width={196} height={10} rx={3} fill="#8A4327" />

      <rect x={58} y={-230} width={18} height={44} fill="#A79C8E" />
      <rect x={55} y={-234} width={24} height={8} fill="#8F8577" />
      {puffs.map((p, i) => (
        <circle key={i} cx={67} cy={-238 + p.y} r={10 * p.scale} fill="#FFFFFF" opacity={p.opacity} />
      ))}

      {[-46, 22].map((wx, i) => (
        <g key={i} transform={`translate(${wx} -70)`}>
          <rect x={-20} y={-20} width={40} height={40} rx={4} fill="#9C6B3E" />
          <rect x={-16} y={-16} width={32} height={32} fill="url(#cottageGlass)" />
          <line x1={0} y1={-16} x2={0} y2={16} stroke="#9C6B3E" strokeWidth={2.5} />
          <line x1={-16} y1={0} x2={16} y2={0} stroke="#9C6B3E" strokeWidth={2.5} />
          <path d="M-13,-13 L-2,-13 L-13,2 Z" fill="#FFFFFF" opacity={0.45} />
          <rect x={-20} y={18} width={40} height={8} rx={3} fill="#8A5A36" />
          <circle cx={-10} cy={16} r={5} fill="#F2879E" />
          <circle cx={2} cy={15} r={5} fill="#FFE07A" />
          <circle cx={12} cy={16} r={5} fill="#F6A5C0" />
        </g>
      ))}

      <path d="M-20,0 L-20,-34 Q-20,-54 0,-54 Q20,-54 20,-34 L20,0 Z" fill="#8A5A36" />
      <circle cx={12} cy={-24} r={3} fill="#F2E3C9" />
      <rect x={-50} y={0} width={100} height={10} rx={3} fill="#C2A371" />
    </g>
  );
}

function Scenery({ kind, frame }: { kind: SceneryKind; frame: number }) {
  if (kind === "forest") {
    const specs: [number, number, string, number][] = [
      [220, 1, "t1", 0],
      [1750, 1.05, "t2", 1.3],
      [1600, 0.7, "t3", 2.6],
      [90, 0.65, "t4", 0.7],
      [420, 0.8, "t5", 1.8],
      [1300, 0.6, "t6", 2.2],
    ];
    return <>{specs.map(([x, s, key, phase], i) => TREE_VARIANTS[i % TREE_VARIANTS.length](x, s, phase, key, frame))}</>;
  }

  if (kind === "garden" || kind === "default" || kind === "island") {
    const flowerSpecs: [number, string, number][] = [
      [180, "#F2879E", 0],
      [340, "#F7C6D9", 1.1],
      [760, "#F6A5C0", 2.2],
      [1040, "#E78FB3", 3.3],
      [1310, "#F2879E", 0.6],
      [1560, "#F7C6D9", 1.7],
      [1760, "#F6A5C0", 2.8],
    ];
    const grassSpecs: [number, number][] = [
      [120, 900], [300, 898], [620, 900], [860, 898], [1100, 900], [1240, 898], [1620, 900], [1870, 898],
    ];
    return (
      <>
        {kind !== "island" && <Hills />}
        {kind !== "island" && <CottagePath />}
        {kind !== "island" && <DistantTrees frame={frame} />}
        {kind !== "island" && <Cottage frame={frame} />}
        {kind !== "island" && RockCluster(260, 955, 0.8, "r1")}
        {kind !== "island" && RockCluster(1880, 950, 0.7, "r2")}
        {grassSpecs.map(([x, y], i) => GrassTuft(x, y, `g${i}`, i * 0.8, frame))}
        {flowerSpecs.map(([x, c, phase], i) => FLOWER_VARIANTS[i % FLOWER_VARIANTS.length](x, c, `f${i}`, phase, frame))}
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

// Four-stop golden-hour-capable sky gradients (replacing a flat 2-stop
// gradient) so the sky itself has real color transitions, not a single
// linear blend.
export function pickSkyGradient(lighting: string | undefined): string[] {
  const key = (lighting ?? "").toLowerCase();
  if (key.includes("night")) return ["#171B33", "#242952", "#352C66", "#3A2E6E"];
  if (key.includes("stormy")) return ["#7E8CA6", "#8D9BB3", "#7A88A0", "#5C6B8A"];
  if (key.includes("bright")) return ["#D8FBFF", "#C3F3FF", "#AFE6FF", "#9AD9FF"];
  if (key.includes("golden")) return ["#FFF1C9", "#FFD98F", "#FFB199", "#F78FA0"];
  return ["#FFF3E0", "#FFE6C2", "#FFD8B8", "#FFCDAE"]; // soft / default - warm
}

// --- Indoor backdrops (lab / cave / generic room) ----------------------
//
// Every scenery kind used to funnel through the same outdoor pipeline
// above - open sky, sun/stars, drifting clouds, rolling hills - even
// "lab" and "cave", which are indoor settings by name, just got a
// re-tinted floor under that same open sky. A real indoor composition
// (wall, ceiling, floor, no sky) instead of a floor-color reskin.

const INK_WALL = "#2a2018";

// A small window cut into a wall, showing a sliver of the outside sky +
// one drifting cloud - keeps an indoor scene from reading as a sealed
// box with nothing beyond it, and doubles as the one outdoor-connection
// cue a room needs instead of a full sky.
function RoomWindow({ x, frame, skyStops }: { x: number; frame: number; skyStops: string[] }) {
  const cloudX = ((frame / 3 + 10) % 140) - 20;
  return (
    <g>
      <rect x={x - 8} y={190} width={176} height={176} rx={14} fill="#6B4A2E" />
      <defs>
        <linearGradient id={`winSky-${x}`} x1="0" y1="0" x2="0" y2="1">
          {skyStops.map((c, i) => (
            <stop key={i} offset={`${(i / (skyStops.length - 1)) * 100}%`} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <rect x={x} y={198} width={160} height={160} rx={8} fill={`url(#winSky-${x})`} />
      <ellipse cx={x + 40 + cloudX} cy={240} rx={30} ry={14} fill="#FFFFFF" opacity={0.85} />
      <path d={`M${x},278 L${x + 160},278`} stroke={INK_WALL} strokeWidth={4} />
      <path d={`M${x + 80},198 L${x + 80},358`} stroke={INK_WALL} strokeWidth={4} />
    </g>
  );
}

// A pendant lamp that swings gently on its cord - the single highest-
// impact "this room is alive, not a painted box" cue available without
// a character moving at all.
function HangingLamp({ x, frame, glow }: { x: number; frame: number; glow: string }) {
  const swing = Math.sin(frame / 55) * 6;
  return (
    <g transform={`rotate(${swing} ${x} 0)`}>
      <line x1={x} y1={0} x2={x} y2={140} stroke="#4A3A28" strokeWidth={5} />
      <ellipse cx={x} cy={178} rx={62} ry={30} fill="#5C4630" />
      <ellipse cx={x} cy={300} rx={140} ry={90} fill={glow} opacity={0.22} />
      <circle cx={x} cy={195} r={10} fill="#FFE9A8" opacity={0.9} />
    </g>
  );
}

// Dust motes drifting through a light beam - a cheap, generic "the air in
// this room is alive" detail reused across all three indoor kinds.
function DustMotes({ frame, tint }: { frame: number; tint: string }) {
  return (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const baseX = 120 + i * 112;
        const x = baseX + Math.sin(frame / 40 + i * 1.7) * 26;
        const y = 300 + ((frame * (0.6 + (i % 3) * 0.3) + i * 53) % 560);
        const glow = 0.15 + 0.25 * Math.abs(Math.sin(frame / 18 + i));
        return <circle key={i} cx={x} cy={y} r={3} fill={tint} opacity={glow} />;
      })}
    </>
  );
}

function LabInterior({ frame, isNight }: { frame: number; isNight: boolean }) {
  const bubble = (phase: number) => 0.3 + 0.5 * Math.abs(Math.sin(frame / 14 + phase));
  return (
    <>
      <rect x={0} y={0} width={1920} height={860} fill={isNight ? "#2E3B4E" : "#D9E2EC"} />
      <rect x={0} y={760} width={1920} height={100} fill="#B9C6D6" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={i * 160} y={860} width={160} height={220} fill={i % 2 === 0 ? "#D9E2EC" : "#C6D3E0"} />
      ))}
      <RoomWindow x={1540} frame={frame} skyStops={isNight ? ["#171B33", "#3A2E6E"] : ["#AFE6FF", "#FFF3E0"]} />
      {/* Workbench with a row of bubbling beakers. */}
      <rect x={120} y={700} width={560} height={60} fill="#8A5A34" />
      <rect x={120} y={690} width={560} height={14} fill="#A06B3E" />
      {[180, 280, 380, 480, 580].map((bx, i) => (
        <g key={bx}>
          <rect x={bx - 22} y={610} width={44} height={80} rx={6} fill="#EAF2FA" opacity={0.85} />
          <rect x={bx - 20} y={650} width={40} height={38} rx={4} fill={["#8CD9C7", "#F4A6A6", "#F6E08A", "#A6C8F4", "#C7A6F4"][i]} />
          <circle cx={bx - 6} cy={640 - (frame * 2 + i * 30) % 50} r={3} fill="#FFFFFF" opacity={bubble(i)} />
        </g>
      ))}
      {/* A corkboard with a scribbled diagram - set dressing, not a prop
          the camera needs to read. */}
      <rect x={800} y={420} width={260} height={180} rx={6} fill="#C9A876" />
      <circle cx={890} cy={490} r={26} fill="none" stroke="#6B4A2E" strokeWidth={3} />
      <path d="M930,530 L1000,480" stroke="#6B4A2E" strokeWidth={3} />
      {/* A small centered wall-mounted shelf with one beaker - a portrait
          Short's narrow crop misses the workbench and window entirely
          (they sit well off to either side for landscape's wider view),
          so this is the one lab prop guaranteed to still read there. */}
      <rect x={900} y={700} width={120} height={16} fill="#8A5A34" />
      <rect x={942} y={640} width={36} height={60} rx={5} fill="#EAF2FA" opacity={0.85} />
      <rect x={944} y={670} width={32} height={28} rx={3} fill="#A6C8F4" />
      <circle cx={956} cy={660 - (frame * 2) % 40} r={3} fill="#FFFFFF" opacity={0.3 + 0.5 * Math.abs(Math.sin(frame / 14))} />
      <HangingLamp x={960} frame={frame} glow="#FFE9A8" />
      <DustMotes frame={frame} tint="#FFFFFF" />
    </>
  );
}

function CaveInterior({ frame }: { frame: number }) {
  const flicker = 0.75 + 0.25 * Math.abs(Math.sin(frame / 6));
  return (
    <>
      <rect x={0} y={0} width={1920} height={1080} fill="#241B2E" />
      {/* Jagged rock walls close in from both sides, and stalactites hang
          from the ceiling - a cave reads as enclosed, not just dim. */}
      <path d="M0,0 L420,0 L300,260 L380,520 L220,760 L340,1080 L0,1080 Z" fill="#3C3242" />
      <path d="M1920,0 L1540,0 L1660,280 L1560,540 L1700,780 L1600,1080 L1920,1080 Z" fill="#3C3242" />
      {/* A portrait Short only ever shows the stage's center ~380px band
          (Scene.tsx's PORTRAIT_ZOOM crop) - the two outer wall paths above
          and most of this spread are for landscape's wider view, but at
          least one of each decoration also sits inside that band (x~960)
          so a Short cave scene isn't left with nothing but plain dark
          wall where the landscape version has its signature detail. */}
      {[180, 560, 980, 1360, 1720].map((x, i) => (
        <path
          key={x}
          d={`M${x - 36},0 L${x + 36},0 L${x},${90 + (i % 3) * 30} Z`}
          fill="#423752"
          stroke="#5A4D6E"
          strokeWidth={2}
        />
      ))}
      {/* Glowing embedded crystals - the cave's one spot of real color, and
          something whose pulse reads as alive without any camera move. */}
      {[{ x: 260, y: 520, c: "#8ED1E8" }, { x: 1640, y: 460, c: "#C79CF0" }, { x: 760, y: 150, c: "#8ED1E8" }, { x: 1080, y: 500, c: "#C79CF0" }].map((cr, i) => {
        const pulse = 0.5 + 0.5 * Math.abs(Math.sin(frame / 24 + i * 2));
        return (
          <g key={cr.x}>
            <polygon points={`${cr.x},${cr.y - 34} ${cr.x + 18},${cr.y} ${cr.x},${cr.y + 34} ${cr.x - 18},${cr.y}`} fill={cr.c} opacity={0.5 + pulse * 0.4} />
            <circle cx={cr.x} cy={cr.y} r={46} fill={cr.c} opacity={pulse * 0.18} />
          </g>
        );
      })}
      {/* Floor starts at y=900, matching Scene.tsx's GROUND_STAGE_Y - every
          other scenery kind's walkable surface lands there too, so a
          character's feet are pinned to the same pixel regardless of
          which backdrop is picked. */}
      <rect x={0} y={900} width={1920} height={180} fill="#2C2336" />
      {/* A small campfire - warm flickering light plus rising embers. */}
      <ellipse cx={960} cy={990} rx={160} ry={90} fill="#FF8A3D" opacity={0.25 * flicker} />
      <path d="M940,980 L960,920 L980,980 Z" fill="#FFB04D" opacity={flicker} />
      <path d="M948,980 L960,945 L972,980 Z" fill="#FFE07A" opacity={flicker} />
      {Array.from({ length: 8 }, (_, i) => {
        const x = 960 + Math.sin(frame / 15 + i) * 50;
        const y = 920 - ((frame * 2.4 + i * 60) % 420);
        return <circle key={i} cx={x} cy={y} r={2.5} fill="#FFC27A" opacity={Math.max(0, 1 - (920 - y) / 420)} />;
      })}
      <DustMotes frame={frame} tint="#FFC27A" />
    </>
  );
}

function RoomInterior({ frame, isNight }: { frame: number; isNight: boolean }) {
  return (
    <>
      <rect x={0} y={0} width={1920} height={860} fill={isNight ? "#3A2E3E" : "#E8D2AE"} />
      <rect x={0} y={840} width={1920} height={20} fill="#6B4A2E" opacity={0.5} />
      <rect x={0} y={860} width={1920} height={220} fill="#C98A50" />
      {/* Floor plank lines, a rug, a bookshelf and a potted plant - a
          lived-in room, not an empty box. */}
      {Array.from({ length: 10 }, (_, i) => (
        <line key={i} x1={0} y1={900 + i * 18} x2={1920} y2={900 + i * 18} stroke="#B07A42" strokeOpacity={0.4} strokeWidth={2} />
      ))}
      <ellipse cx={960} cy={990} rx={340} ry={70} fill="#D96A5C" opacity={0.75} />
      <ellipse cx={960} cy={990} rx={240} ry={48} fill="#E88A7A" opacity={0.6} />
      <RoomWindow x={1560} frame={frame} skyStops={isNight ? ["#171B33", "#3A2E6E"] : ["#FFE6C2", "#FFCDAE"]} />
      <g>
        <rect x={120} y={480} width={220} height={340} fill="#6B4A2E" />
        {[0, 1, 2].map((row) => (
          <rect key={row} x={132} y={496 + row * 108} width={196} height={96} fill="#8A5A34" />
        ))}
        {[["#D96A5C", 150, 520], ["#F6E08A", 190, 540], ["#8CD9C7", 230, 515], ["#A6C8F4", 270, 535]].map(([c, bx, by], i) => (
          <rect key={i} x={bx as number} y={by as number} width={26} height={70} fill={c as string} />
        ))}
      </g>
      <g transform="translate(420 760)">
        <ellipse cx={0} cy={110} rx={46} ry={12} fill="#00000022" />
        <path d="M-34,110 L-20,20 L20,20 L34,110 Z" fill="#C9A876" />
        <ellipse cx={0} cy={0} rx={44} ry={26} fill="#6FA86F" />
        <ellipse cx={-18} cy={-16} rx={22} ry={14} fill="#7FBE7F" />
        <ellipse cx={18} cy={-14} rx={22} ry={14} fill="#5E9A5E" />
      </g>
      <HangingLamp x={960} frame={frame} glow="#FFD98F" />
      <DustMotes frame={frame} tint="#FFFFFF" />
    </>
  );
}

function IndoorBackground({ kind, frame, isNight }: { kind: SceneryKind; frame: number; isNight: boolean }) {
  if (kind === "lab") return <LabInterior frame={frame} isNight={isNight} />;
  if (kind === "cave") return <CaveInterior frame={frame} />;
  return <RoomInterior frame={frame} isNight={isNight} />;
}

/**
 * A real layered backdrop (sky + sun/moon/stars + drifting clouds + ground
 * + scenery + weather particles) instead of a flat gradient, picked from the
 * script's environment/background text so each scene actually looks like
 * the place - and weather - it describes.
 */
export const SceneBackground: React.FC<BackgroundProps> = ({ environment, background, lighting, skyStops, showRainbow }) => {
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
      {INDOOR_SCENERY_KINDS.has(kind) ? (
        <IndoorBackground kind={kind} frame={frame} isNight={isNight} />
      ) : (
        <>
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              {skyStops.map((c, i) => (
                <stop key={i} offset={`${(i / (skyStops.length - 1)) * 100}%`} stopColor={c} />
              ))}
            </linearGradient>
          </defs>
          <rect x={0} y={0} width={1920} height={1080} fill="url(#sky)" />
          {isNight || kind === "space" ? (
            <>
              <Stars frame={frame} />
              {isNight && kind !== "space" && <Moon skyBottom={skyStops[skyStops.length - 1]} />}
            </>
          ) : (
            <Sun />
          )}
          <Clouds frame={frame} tint={isNight ? "#2E3568" : "#FFFFFF"} />
          {showRainbow && <RainbowArc frame={frame} />}
          <Ground kind={kind} frame={frame} />
          <Scenery kind={kind} frame={frame} />
          <WeatherFX kind={weather} frame={frame} />
        </>
      )}
    </svg>
  );
};
