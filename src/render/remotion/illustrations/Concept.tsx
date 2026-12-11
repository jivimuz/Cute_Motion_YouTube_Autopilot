import React from "react";
import { pickConcept, type ConceptKind } from "./concept-keywords";

/**
 * Small animated diagrams that pop up over a scene when the script's text
 * mentions a concrete science concept, so an episode shows an actual
 * illustration of the idea being explained instead of only two characters
 * talking over a generic backdrop.
 */
export { pickConcept };
export type { ConceptKind };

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

function FlowerDiagram({ frame }: { frame: number }) {
  // A smooth, continuous health cycle (0 wilted .. 1 blooming) rather than
  // a one-shot animation, so the card still reads correctly no matter what
  // frame of the loop a still thumbnail happens to capture. The wilted and
  // healthy petals are the same shape at opposite opacities (crossfade)
  // instead of real color interpolation - same cheap-but-effective trick
  // as the other diagrams' opacity-based blends.
  const health = 0.5 + 0.5 * Math.sin(frame / 50);
  const stemBend = (1 - health) * 24;
  const dropT = (frame % 60) / 60;
  const dropY = -70 + dropT * 150;
  const dropOpacity = dropT < 0.82 ? 0.85 : 0;

  return (
    <g transform="translate(200 300)">
      <ellipse cx={0} cy={10} rx={70} ry={14} fill="#8A5A36" />
      <g transform={`rotate(${stemBend})`}>
        <line x1={0} y1={0} x2={0} y2={-130} stroke="#4A8F4A" strokeWidth={8} strokeLinecap="round" />
        <ellipse cx={-24} cy={-70} rx={26} ry={13} fill="#5AA95A" transform="rotate(-25 -24 -70)" />
        <ellipse cx={24} cy={-70} rx={26} ry={13} fill="#5AA95A" transform="rotate(25 24 -70)" />
        <g transform="translate(0 -130)">
          <g opacity={1 - health}>
            {[0, 72, 144, 216, 288].map((deg, i) => (
              <ellipse key={i} cx={0} cy={-6} rx={12} ry={16} fill="#B99A7A" transform={`rotate(${deg}) translate(0 10)`} />
            ))}
            <circle r={9} fill="#D8C39A" />
          </g>
          <g opacity={health}>
            {[0, 72, 144, 216, 288].map((deg, i) => (
              <ellipse key={i} cx={0} cy={-18} rx={14} ry={20} fill="#F25C96" transform={`rotate(${deg})`} />
            ))}
            <circle r={10} fill="#FFE07A" />
          </g>
        </g>
      </g>
      <circle cx={70} cy={dropY} r={8} fill="#6FB8E0" opacity={dropOpacity} />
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

function CatDiagram({ frame }: { frame: number }) {
  const twitch = Math.sin(frame / 12) * 4;
  const tailSwish = Math.sin(frame / 18) * 26;
  const blink = (frame % 90) > 85 ? 0.15 : 1;
  return (
    <g transform="translate(200 260)">
      <path d={`M-70,80 Q${-40 + tailSwish * 0.3},${20 - Math.abs(tailSwish)} ${-10 + tailSwish},40`} stroke="#F4A94C" strokeWidth={14} fill="none" strokeLinecap="round" />
      <circle cx={0} cy={0} r={78} fill="#F4A94C" />
      <polygon points="-62,-48 -30,-96 -8,-50" fill="#F4A94C" />
      <polygon points="62,-48 30,-96 8,-50" fill="#F4A94C" />
      <polygon points="-50,-50 -32,-78 -18,-48" fill="#F6C9A0" />
      <polygon points="50,-50 32,-78 18,-48" fill="#F6C9A0" />
      <ellipse cx={-26} cy={-6} rx={13} ry={16 * blink} fill="#2B2B2B" />
      <ellipse cx={26} cy={-6} rx={13} ry={16 * blink} fill="#2B2B2B" />
      <polygon points="-8,24 8,24 0,34" fill="#E88B9A" />
      {[1, -1].map((side) => (
        <g key={side}>
          <line x1={side * 10} y1={30} x2={side * 10 + side * 44 + twitch} y2={24} stroke="#5A3E22" strokeWidth={2} />
          <line x1={side * 10} y1={38} x2={side * 10 + side * 46} y2={38 - twitch} stroke="#5A3E22" strokeWidth={2} />
        </g>
      ))}
    </g>
  );
}

function DogDiagram({ frame }: { frame: number }) {
  const wag = Math.sin(frame / 8) * 24;
  const pant = 0.5 + 0.5 * Math.sin(frame / 10);
  return (
    <g transform="translate(200 260)">
      <path d={`M72,70 Q${110 + wag},${40 + wag * 0.4} ${100 + wag},90`} stroke="#B9895A" strokeWidth={16} fill="none" strokeLinecap="round" />
      <circle cx={0} cy={0} r={78} fill="#C99A63" />
      <ellipse cx={-58} cy={-30} rx={22} ry={40} fill="#A87843" transform="rotate(-20 -58 -30)" />
      <ellipse cx={58} cy={-30} rx={22} ry={40} fill="#A87843" transform="rotate(20 58 -30)" />
      <ellipse cx={0} cy={24} rx={44} ry={32} fill="#EFE0C8" />
      <circle cx={-24} cy={-10} r={11} fill="#2B2B2B" />
      <circle cx={24} cy={-10} r={11} fill="#2B2B2B" />
      <ellipse cx={0} cy={18} rx={14} ry={10} fill="#2B2B2B" />
      <path d="M0,28 L0,40" stroke="#2B2B2B" strokeWidth={3} />
      <ellipse cx={0} cy={44 + pant * 6} rx={10} ry={14 + pant * 6} fill="#E88B9A" />
    </g>
  );
}

function BirdDiagram({ frame }: { frame: number }) {
  const flap = Math.sin(frame / 7) * 22;
  return (
    <g transform="translate(200 260)">
      <ellipse cx={0} cy={10} rx={62} ry={74} fill="#5AA9E6" />
      <circle cx={0} cy={-62} r={34} fill="#5AA9E6" />
      <circle cx={10} cy={-68} r={6} fill="#2B2B2B" />
      <polygon points="40,-62 70,-54 40,-46" fill="#F4A94C" />
      <path d={`M-40,-10 Q${-90},${-10 + flap} -46,${40 + flap * 0.4}`} fill="#3E86C2" />
      <path d={`M40,-10 Q${90},${-10 - flap} 46,${40 - flap * 0.4}`} fill="#3E86C2" />
      <line x1={-14} y1={84} x2={-14} y2={104} stroke="#F4A94C" strokeWidth={5} />
      <line x1={14} y1={84} x2={14} y2={104} stroke="#F4A94C" strokeWidth={5} />
    </g>
  );
}

function FishDiagram({ frame }: { frame: number }) {
  const swish = Math.sin(frame / 10) * 16;
  const bubble = (seed: number) => {
    const t = ((frame + seed * 20) % 60) / 60;
    return { y: -t * 90, opacity: 1 - t, scale: 0.5 + t * 0.6 };
  };
  const bubbles = [bubble(0), bubble(1), bubble(2)];
  return (
    <g transform="translate(200 260)">
      <ellipse cx={-10} cy={0} rx={70} ry={48} fill="#5AA9E6" />
      <path d={`M-78,0 L${-130 + swish},-36 L${-130 + swish},36 Z`} fill="#3E86C2" />
      <polygon points="-10,-48 20,-78 30,-44" fill="#3E86C2" />
      <circle cx={34} cy={-8} r={9} fill="#2B2B2B" />
      <path d="M-40,20 L-24,24 M-10,22 L6,26" stroke="#3E86C2" strokeWidth={3} />
      {bubbles.map((b, i) => (
        <circle key={i} cx={70 + i * 10} cy={-40 + b.y} r={8 * b.scale} fill="#FFFFFF" opacity={b.opacity * 0.8} />
      ))}
    </g>
  );
}

function InsectDiagram({ frame }: { frame: number }) {
  const flap = Math.sin(frame / 6) * 18;
  const bob = Math.sin(frame / 14) * 6;
  return (
    <g transform={`translate(200 ${260 + bob})`}>
      <ellipse cx={0} cy={30} rx={18} ry={46} fill="#2B2B2B" />
      <circle cx={0} cy={-30} r={22} fill="#2B2B2B" />
      <path d={`M-6,-46 Q${-20},${-70 + flap * 0.2} -26,-78`} stroke="#2B2B2B" strokeWidth={4} fill="none" strokeLinecap="round" />
      <path d={`M6,-46 Q${20},${-70 + flap * 0.2} 26,-78`} stroke="#2B2B2B" strokeWidth={4} fill="none" strokeLinecap="round" />
      <ellipse cx={-34} cy={0 + flap} rx={30} ry={46} fill="#F6A5C0" opacity={0.9} transform={`rotate(${-18 + flap * 0.3})`} />
      <ellipse cx={34} cy={0 - flap} rx={30} ry={46} fill="#8FE3E0" opacity={0.9} transform={`rotate(${18 - flap * 0.3})`} />
    </g>
  );
}

const CONCEPT_COMPONENTS: Record<Exclude<ConceptKind, "none">, React.FC<{ frame: number }>> = {
  rainbow: RainbowDiagram,
  waterCycle: WaterCycleDiagram,
  magnet: MagnetDiagram,
  plantGrowth: PlantGrowthDiagram,
  flower: FlowerDiagram,
  space: SpaceDiagram,
  volcano: VolcanoDiagram,
  sound: SoundDiagram,
  shadow: ShadowDiagram,
  cat: CatDiagram,
  dog: DogDiagram,
  bird: BirdDiagram,
  fish: FishDiagram,
  insect: InsectDiagram,
};

export const ConceptIllustration: React.FC<{
  kind: ConceptKind;
  frame: number;
  progress: number;
  /** Overrides the default in-scene corner placement - used by the
   * Thumbnail, which has its own layout and isn't a progress-through-a-
   * scene context (callers there should also pass progress=0.5 so the
   * intro/outro slide-in math settles to a no-op scale/position). */
  style?: React.CSSProperties;
}> = ({ kind, frame, progress, style }) => {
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
        ...style,
      }}
    >
      <svg width="100%" height="100%" viewBox="0 0 400 400" style={{ overflow: "visible" }}>
        <rect x={0} y={0} width={400} height={400} rx={28} fill="#FFFFFF" opacity={0.78} />
        <Diagram frame={frame} />
      </svg>
    </div>
  );
};
