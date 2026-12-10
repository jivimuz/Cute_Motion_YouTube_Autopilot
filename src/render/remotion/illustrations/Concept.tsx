import React from "react";

/**
 * Small animated diagrams that pop up over a scene when the script's text
 * mentions a concrete science concept, so an episode shows an actual
 * illustration of the idea being explained instead of only two characters
 * talking over a generic backdrop.
 */
export type ConceptKind =
  | "rainbow"
  | "waterCycle"
  | "magnet"
  | "plantGrowth"
  | "space"
  | "volcano"
  | "sound"
  | "shadow"
  | "none";

const CONCEPT_KEYWORDS: Record<Exclude<ConceptKind, "none">, string[]> = {
  rainbow: ["rainbow", "pelangi", "prism", "prisma"],
  waterCycle: [
    "water cycle",
    "siklus air",
    "evaporate",
    "evaporates",
    "evaporating",
    "evaporation",
    "condensation",
    "kondensasi",
    "uap air",
  ],
  magnet: ["magnet", "magnetic", "magnetik"],
  plantGrowth: ["seed", "seeds", "seedling", "benih", "germinate", "germinating", "tumbuhan", "bud", "budding", "kuncup", "berkecambah"],
  space: ["planet", "galaxy", "galaksi", "luar angkasa", "orbit", "satellite", "satelit", "comet", "komet"],
  volcano: ["volcano", "gunung berapi", "lava", "erupt", "erupts", "erupting", "erupted", "erupsi"],
  sound: ["sound wave", "gelombang suara", "echo", "gema", "getaran suara"],
  shadow: ["shadow", "bayangan", "silhouette"],
};

function hasKeyword(lowerText: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(lowerText);
}

export function pickConcept(text: string): ConceptKind {
  const lower = text.toLowerCase();
  for (const [kind, keywords] of Object.entries(CONCEPT_KEYWORDS) as [ConceptKind, string[]][]) {
    if (keywords.some((k) => hasKeyword(lower, k))) return kind;
  }
  return "none";
}

function RainbowDiagram({ frame }: { frame: number }) {
  const colors = ["#F25C54", "#F6A345", "#F4D35E", "#8FCB7A", "#5AA9E6", "#6C63FF", "#C86DD7"];
  const draw = Math.min(1, frame / 20);
  return (
    <g transform="translate(200 260)">
      {colors.map((c, i) => {
        const r = 150 - i * 16;
        const len = Math.PI * r;
        return (
          <path
            key={c}
            d={`M ${-r},0 A ${r},${r} 0 0 1 ${r},0`}
            fill="none"
            stroke={c}
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={len}
            strokeDashoffset={len * (1 - draw)}
          />
        );
      })}
      <circle cx={-170} cy={-40} r={14} fill="#FFE59A" />
      <line x1={-156} y1={-40} x2={-40} y2={-10} stroke="#FFE59A" strokeWidth={3} opacity={0.8} />
      <circle cx={-30} cy={-6} r={8} fill="#BFE4FF" opacity={0.9} />
    </g>
  );
}

function WaterCycleDiagram({ frame }: { frame: number }) {
  const t = (frame % 90) / 90;
  const riseY = 140 - t * 60;
  const riseOpacity = 1 - t;
  const fallY = 40 + t * 70;
  const fallOpacity = t;
  return (
    <g transform="translate(200 240)">
      <circle cx={-130} cy={-90} r={30} fill="#FFD166" />
      <ellipse cx={0} cy={-120} rx={70} ry={30} fill="#FFFFFF" />
      <ellipse cx={-30} cy={-130} rx={45} ry={24} fill="#FFFFFF" />
      <rect x={-90} y={60} width={180} height={40} fill="#6FB8E0" />
      {[-50, 0, 50].map((x, i) => (
        <line key={i} x1={x} y1={60} x2={x} y2={riseY} stroke="#6FB8E0" strokeWidth={4} opacity={riseOpacity} strokeLinecap="round" />
      ))}
      {[-40, 10, 60].map((x, i) => (
        <line key={i} x1={x} y1={-90} x2={x} y2={fallY} stroke="#4C8BF5" strokeWidth={4} opacity={fallOpacity} strokeLinecap="round" />
      ))}
    </g>
  );
}

function MagnetDiagram({ frame }: { frame: number }) {
  const pulse = 0.5 + 0.5 * Math.sin(frame / 10);
  return (
    <g transform="translate(200 240)">
      <path
        d="M-60,-100 L-60,20 A60,60 0 0 0 60,20 L60,-100 L20,-100 L20,10 A20,20 0 0 1 -20,10 L-20,-100 Z"
        fill="#B3B3B3"
      />
      <rect x={-60} y={-130} width={40} height={30} fill="#E63946" />
      <rect x={20} y={-130} width={40} height={30} fill="#457B9D" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={100 + i * 10} cy={40 - i * 8} r={5 - i} fill="#555" opacity={0.6 + pulse * 0.3} />
      ))}
    </g>
  );
}

function PlantGrowthDiagram({ frame }: { frame: number }) {
  const grow = Math.min(1, frame / 40);
  const stemHeight = 140 * grow;
  const leafScale = Math.min(1, Math.max(0, (frame - 15) / 20));
  const bloomScale = Math.min(1, Math.max(0, (frame - 35) / 20));
  return (
    <g transform="translate(200 300)">
      <ellipse cx={0} cy={10} rx={70} ry={14} fill="#8A5A36" />
      <line x1={0} y1={0} x2={0} y2={-stemHeight} stroke="#4A8F4A" strokeWidth={8} strokeLinecap="round" />
      <g transform={`translate(0 ${-stemHeight * 0.55}) scale(${leafScale})`}>
        <ellipse cx={-26} cy={0} rx={28} ry={14} fill="#5AA95A" transform="rotate(-20)" />
        <ellipse cx={26} cy={0} rx={28} ry={14} fill="#5AA95A" transform="rotate(20)" />
      </g>
      <g transform={`translate(0 ${-stemHeight}) scale(${bloomScale})`}>
        {[0, 72, 144, 216, 288].map((deg, i) => (
          <ellipse key={i} cx={0} cy={-18} rx={14} ry={20} fill="#F6A5C0" transform={`rotate(${deg})`} />
        ))}
        <circle r={10} fill="#FFE07A" />
      </g>
    </g>
  );
}

function SpaceDiagram({ frame }: { frame: number }) {
  const spin = frame * 0.8;
  const twinkle = (seed: number) => 0.4 + 0.6 * Math.abs(Math.sin(frame / 15 + seed));
  return (
    <g transform="translate(200 240)">
      <circle r={70} fill="#6C63FF" />
      <ellipse rx={64} ry={110} fill="#8FE3E0" opacity={0.25} />
      <circle cx={-110} cy={-90} r={4} fill="#fff" opacity={twinkle(0)} />
      <circle cx={100} cy={-110} r={3} fill="#fff" opacity={twinkle(2)} />
      <circle cx={130} cy={60} r={4} fill="#fff" opacity={twinkle(4)} />
      <circle cx={-120} cy={70} r={3} fill="#fff" opacity={twinkle(6)} />
      <g transform={`rotate(${spin})`}>
        <circle cx={130} cy={0} r={18} fill="#D9D9D9" />
      </g>
    </g>
  );
}

function VolcanoDiagram({ frame }: { frame: number }) {
  const puff = (seed: number) => {
    const t = ((frame + seed * 20) % 60) / 60;
    return { y: -t * 90, opacity: 1 - t, scale: 0.6 + t * 0.8 };
  };
  const puffs = [puff(0), puff(1), puff(2)];
  return (
    <g transform="translate(200 300)">
      <polygon points="-90,20 0,-140 90,20" fill="#8B5E3C" />
      <polygon points="-30,-80 0,-140 30,-80" fill="#E63946" />
      {puffs.map((p, i) => (
        <circle key={i} cx={0} cy={-150 + p.y} r={22 * p.scale} fill="#AAA7B8" opacity={p.opacity} />
      ))}
    </g>
  );
}

function SoundDiagram({ frame }: { frame: number }) {
  const ring = (seed: number) => {
    const t = ((frame + seed * 15) % 45) / 45;
    return { r: 20 + t * 110, opacity: 1 - t };
  };
  const rings = [ring(0), ring(1), ring(2)];
  return (
    <g transform="translate(200 240)">
      <path d="M-40,-20 L-10,-20 L20,-50 L20,50 L-10,20 L-40,20 Z" fill="#457B9D" />
      {rings.map((r, i) => (
        <circle key={i} cx={30} cy={0} r={r.r} fill="none" stroke="#8FE3E0" strokeWidth={5} opacity={r.opacity} />
      ))}
    </g>
  );
}

function ShadowDiagram({ frame }: { frame: number }) {
  const t = 0.5 + 0.5 * Math.sin(frame / 40);
  const shadowLength = 40 + t * 90;
  return (
    <g transform="translate(200 300)">
      <circle cx={-110} cy={-150 + t * 40} r={26} fill="#FFD166" />
      <rect x={-6} y={-90} width={12} height={90} fill="#5A4632" />
      <circle cx={0} cy={-100} r={16} fill="#5A4632" />
      <ellipse cx={shadowLength * 0.5} cy={6} rx={shadowLength} ry={10} fill="#00000055" />
    </g>
  );
}

const CONCEPT_COMPONENTS: Record<Exclude<ConceptKind, "none">, React.FC<{ frame: number }>> = {
  rainbow: RainbowDiagram,
  waterCycle: WaterCycleDiagram,
  magnet: MagnetDiagram,
  plantGrowth: PlantGrowthDiagram,
  space: SpaceDiagram,
  volcano: VolcanoDiagram,
  sound: SoundDiagram,
  shadow: ShadowDiagram,
};

export const ConceptIllustration: React.FC<{ kind: ConceptKind; frame: number; progress: number }> = ({
  kind,
  frame,
  progress,
}) => {
  if (kind === "none") return null;
  const Diagram = CONCEPT_COMPONENTS[kind];
  const intro = Math.min(1, progress / 0.12);
  const outro = progress > 0.88 ? Math.max(0, (1 - progress) / 0.12) : 1;
  const opacity = Math.min(intro, outro);
  const scale = 0.82 + 0.18 * intro;
  const slideX = (1 - intro) * 36;
  const rotate = (1 - intro) * 6;

  return (
    <div
      style={{
        position: "absolute",
        top: 130,
        right: 70,
        width: 360,
        height: 360,
        opacity,
        transform: `translateX(${slideX}px) rotate(${rotate}deg) scale(${scale})`,
        transformOrigin: "top right",
      }}
    >
      <svg width="100%" height="100%" viewBox="0 0 400 400" style={{ overflow: "visible" }}>
        <rect x={0} y={0} width={400} height={400} rx={28} fill="#FFFFFF" opacity={0.78} />
        <Diagram frame={frame} />
      </svg>
    </div>
  );
};
