import React from "react";
import { pickCutaway, type CutawayKind } from "./cutaway-keywords";

export { pickCutaway };
export type { CutawayKind };

// Full-bleed "evidence" shots for a cutaway scene (see Scene.tsx) - a
// completely different kind of shot from the usual two-characters-talking
// composition: an old photograph, a newspaper clipping, a handwritten note,
// a map, a clock, and so on. Each is a self-contained 1920x1080 illustration
// (its own vignette/background included, not layered over SceneBackground)
// so a run of cutaways reads as genuinely varied footage, matching real
// documentary/mystery-video pacing instead of a slideshow of the same
// backdrop. All share the same bold-ink-outline comic style as
// Character.tsx (INK) so they still feel like one show.

const INK = "#17110c";

interface CutawayProps {
  kind: CutawayKind;
  frame: number;
  /** 0..1 across the scene's duration - drives the slow Ken Burns push so a
   * long cutaway doesn't sit perfectly static. */
  progress: number;
}

// A gentle, continuous push-in (never a pull-out - a cutaway is "look
// closer at this", not "look away from this"), eased so it's imperceptible
// frame-to-frame but unmistakable across the whole shot.
function kenBurnsScale(progress: number): number {
  return 1 + 0.07 * progress;
}

function DustMotes({ frame, count, color = "#FFFFFF", opacity = 0.35 }: { frame: number; count: number; color?: string; opacity?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const seed = i * 37.13;
        const x = ((seed * 53) % 1920);
        const baseY = (seed * 97) % 1080;
        const y = (baseY + frame * (0.3 + (i % 3) * 0.15)) % 1080;
        const r = 1.5 + (i % 3);
        return <circle key={i} cx={x} cy={y} r={r} fill={color} opacity={opacity * (0.4 + 0.6 * Math.sin((frame + i * 30) / 40))} />;
      })}
    </>
  );
}

function OldPhoto({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  return (
    <g>
      <rect width={1920} height={1080} fill="#241a12" />
      <g transform={`translate(960 540) scale(${scale}) translate(-960 -540)`}>
        <rect x={610} y={190} width={700} height={700} rx={10} fill="#6b4a2e" stroke={INK} strokeWidth={10} />
        <rect x={650} y={225} width={620} height={560} fill="#e8d4a8" />
        <rect x={672} y={248} width={576} height={514} fill="#d8c08a" filter="sepia(1)" />
        <circle cx={850} cy={420} r={110} fill="#8a7050" opacity={0.6} />
        <rect x={720} y={560} width={480} height={160} fill="#6b5436" opacity={0.55} />
        <rect x={672} y={248} width={576} height={514} fill="none" stroke="#b89968" strokeWidth={3} />
        {/* scratches/age marks */}
        <line x1={760} y1={300} x2={790} y2={700} stroke="#f6e8c6" strokeWidth={2} opacity={0.4} />
        <line x1={1050} y1={280} x2={1020} y2={600} stroke="#f6e8c6" strokeWidth={2} opacity={0.3} />
        <rect x={650} y={225} width={620} height={560} fill="none" stroke={INK} strokeWidth={6} rx={2} />
      </g>
      <radialGradient id="photoVign" cx="50%" cy="45%" r="70%">
        <stop offset="60%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.65} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#photoVign)" />
      <DustMotes frame={frame} count={16} opacity={0.25} />
    </g>
  );
}

function Newspaper({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  return (
    <g>
      <rect width={1920} height={1080} fill="#c9bb98" />
      <g transform={`translate(960 540) scale(${scale}) translate(-960 -540)`}>
        <rect x={360} y={70} width={1200} height={940} fill="#ece2c6" stroke={INK} strokeWidth={8} transform="rotate(-1.5 960 540)" />
        <g transform="rotate(-1.5 960 540)">
          <text x={960} y={190} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={900} fontSize={64} fill={INK}>
            WARTA KOTA
          </text>
          <line x1={420} y1={225} x2={1500} y2={225} stroke={INK} strokeWidth={5} />
          <rect x={420} y={260} width={430} height={300} fill="#9a9280" />
          <rect x={420} y={260} width={430} height={300} fill="none" stroke={INK} strokeWidth={5} />
          {Array.from({ length: 8 }).map((_, r) =>
            Array.from({ length: 11 }).map((_, c) => (
              <circle key={`${r}-${c}`} cx={440 + c * 38} cy={282 + r * 36} r={6} fill={(r + c) % 2 === 0 ? "#6b6454" : "#c7c0ac"} />
            ))
          )}
          {[300, 340, 380, 420, 460, 500].map((y, i) => (
            <rect key={i} x={890} y={y} width={560 - (i % 2) * 90} height={18} fill={INK} opacity={0.82} />
          ))}
          {Array.from({ length: 9 }).map((_, row) => (
            <rect key={row} x={420} y={600 + row * 34} width={1080 - (row % 3) * 120} height={14} fill={INK} opacity={0.55} />
          ))}
        </g>
      </g>
      <DustMotes frame={frame} count={10} color="#3a3224" opacity={0.15} />
    </g>
  );
}

function HandwrittenNote({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const flicker = 0.85 + 0.15 * Math.sin(frame / 6);
  return (
    <g>
      <rect width={1920} height={1080} fill="#1c140c" />
      <g transform={`translate(960 540) scale(${scale}) translate(-960 -540)`}>
        <rect x={560} y={140} width={800} height={800} rx={6} fill="#efe3c4" stroke={INK} strokeWidth={8} transform="rotate(1 960 540)" />
        <g transform="rotate(1 960 540)" opacity={0.85}>
          {Array.from({ length: 13 }).map((_, i) => (
            <path
              key={i}
              d={`M 610 ${240 + i * 48} q 60 -14 120 0 t 120 0 t 120 0 t 120 0 t 120 0`}
              fill="none"
              stroke="#2c2416"
              strokeWidth={4}
              strokeLinecap="round"
              opacity={i === 12 ? 0.5 : 0.9}
            />
          ))}
        </g>
      </g>
      <radialGradient id="candleLight" cx="35%" cy="55%" r="60%">
        <stop offset="0%" stopColor="#ffdf9a" stopOpacity={0.35 * flicker} />
        <stop offset="100%" stopColor="#ffdf9a" stopOpacity={0} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#candleLight)" />
      <radialGradient id="noteVign" cx="50%" cy="45%" r="75%">
        <stop offset="55%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.7} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#noteVign)" />
    </g>
  );
}

function MapIllustration({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const dashOffset = 400 - progress * 400;
  return (
    <g>
      <rect width={1920} height={1080} fill="#d9c79a" />
      <g transform={`translate(960 540) scale(${scale}) translate(-960 -540)`}>
        <rect x={340} y={100} width={1240} height={880} fill="#e8d9ae" stroke={INK} strokeWidth={8} />
        <path d="M400 200 Q700 500 500 800 T900 950" fill="none" stroke="#9c8a5e" strokeWidth={6} opacity={0.5} />
        <path d="M1400 180 Q1200 450 1450 700 T1300 950" fill="none" stroke="#9c8a5e" strokeWidth={6} opacity={0.5} />
        {[[520, 260], [1200, 320], [700, 700], [1150, 820]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`} opacity={0.6}>
            <circle r={60} fill="#b7a673" />
            <circle r={60} fill="none" stroke="#6b5f3e" strokeWidth={3} />
          </g>
        ))}
        <path
          d="M500 850 C 700 700, 850 650, 960 500 S 1250 300, 1380 220"
          fill="none"
          stroke="#c0392b"
          strokeWidth={8}
          strokeDasharray="22 16"
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
        <g transform="translate(1380 220)">
          <path d="M0 0 C -30 -20 -30 -60 0 -70 C 30 -60 30 -20 0 0 Z" fill="#c0392b" stroke={INK} strokeWidth={4} />
          <circle cx={0} cy={-45} r={10} fill="#fff" />
        </g>
      </g>
      <radialGradient id="mapVign" cx="50%" cy="45%" r="75%">
        <stop offset="55%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.55} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#mapVign)" />
    </g>
  );
}

function ClockIllustration({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const secondAngle = (frame * 6) % 360;
  const minuteAngle = 330 + progress * 10;
  const hourAngle = 20 + progress * 2;
  return (
    <g>
      <rect width={1920} height={1080} fill="#14101d" />
      <g transform={`translate(960 540) scale(${scale})`}>
        <circle r={340} fill="#1f1a2e" stroke={INK} strokeWidth={14} />
        <circle r={300} fill="#2a2440" />
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={Math.sin(a) * 270}
              y1={-Math.cos(a) * 270}
              x2={Math.sin(a) * 295}
              y2={-Math.cos(a) * 295}
              stroke="#cfc6e8"
              strokeWidth={6}
            />
          );
        })}
        <g transform={`rotate(${hourAngle})`}>
          <line x1={0} y1={20} x2={0} y2={-150} stroke="#cfc6e8" strokeWidth={14} strokeLinecap="round" />
        </g>
        <g transform={`rotate(${minuteAngle})`}>
          <line x1={0} y1={20} x2={0} y2={-230} stroke="#e8e2f7" strokeWidth={9} strokeLinecap="round" />
        </g>
        <g transform={`rotate(${secondAngle})`}>
          <line x1={0} y1={40} x2={0} y2={-260} stroke="#c0392b" strokeWidth={4} strokeLinecap="round" />
        </g>
        <circle r={14} fill="#cfc6e8" stroke={INK} strokeWidth={4} />
      </g>
      <radialGradient id="clockVign" cx="50%" cy="45%" r="70%">
        <stop offset="45%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.7} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#clockVign)" />
      <DustMotes frame={frame} count={20} opacity={0.3} />
    </g>
  );
}

function PhoneRadio({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const pulse = (n: number) => 0.5 + 0.5 * Math.sin(frame / 10 + n);
  return (
    <g>
      <rect width={1920} height={1080} fill="#1a1612" />
      <g transform={`translate(960 620) scale(${scale})`}>
        <rect x={-260} y={-160} width={520} height={320} rx={24} fill="#3a2e22" stroke={INK} strokeWidth={10} />
        <circle cx={0} cy={-20} r={120} fill="#55453270" stroke="#6b5640" strokeWidth={6} />
        {Array.from({ length: 10 }).map((_, i) => (
          <line
            key={i}
            x1={Math.cos((i / 10) * Math.PI * 2) * 60}
            y1={-20 + Math.sin((i / 10) * Math.PI * 2) * 60}
            x2={Math.cos((i / 10) * Math.PI * 2) * 110}
            y2={-20 + Math.sin((i / 10) * Math.PI * 2) * 110}
            stroke="#2a2018"
            strokeWidth={4}
          />
        ))}
        <rect x={-200} y={120} width={400} height={30} rx={8} fill="#2a2018" />
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={-120 + i * 120} cy={135} r={9} fill="#c0392b" opacity={pulse(i)} />
        ))}
      </g>
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          cx={960}
          cy={460}
          r={160 + i * 70 + 40 * pulse(i * 2)}
          fill="none"
          stroke="#8a7a60"
          strokeWidth={3}
          opacity={0.35 - i * 0.08}
        />
      ))}
      <radialGradient id="radioVign" cx="50%" cy="50%" r="75%">
        <stop offset="50%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.65} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#radioVign)" />
    </g>
  );
}

function CrowdSilhouette({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const positions = [-620, -420, -220, -40, 160, 360, 560];
  return (
    <g>
      <defs>
        <linearGradient id="crowdSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4a3f5e" />
          <stop offset="60%" stopColor="#8a6f5e" />
          <stop offset="100%" stopColor="#c99a6b" />
        </linearGradient>
      </defs>
      <rect width={1920} height={1080} fill="url(#crowdSky)" />
      <circle cx={960} cy={420} r={220} fill="#ffdca0" opacity={0.85} />
      <g transform={`translate(960 760) scale(${scale})`}>
        <rect x={-900} y={0} width={1800} height={320} fill="#1c1610" />
        {positions.map((x, i) => {
          const bob = Math.sin(frame / 20 + i) * 4;
          const h = 230 + (i % 3) * 20;
          return (
            <g key={i} transform={`translate(${x} ${bob})`}>
              <ellipse cx={0} cy={-h - 30} rx={34} ry={38} fill="#120d0a" />
              <path d={`M -55 0 Q 0 ${-h} 55 0 Z`} fill="#120d0a" />
            </g>
          );
        })}
      </g>
      <radialGradient id="crowdVign" cx="50%" cy="40%" r="75%">
        <stop offset="55%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.55} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#crowdVign)" />
    </g>
  );
}

function AbandonedHouse({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const flicker = 0.6 + 0.4 * Math.max(0, Math.sin(frame / 14));
  return (
    <g>
      <defs>
        <linearGradient id="hauntedSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d0a1a" />
          <stop offset="100%" stopColor="#2c2440" />
        </linearGradient>
      </defs>
      <rect width={1920} height={1080} fill="url(#hauntedSky)" />
      <circle cx={1500} cy={200} r={90} fill="#d9d2e8" opacity={0.9} />
      <circle cx={1500} cy={200} r={90} fill="#0d0a1a" opacity={0.15} />
      <g transform={`translate(960 760) scale(${scale})`}>
        <path d="M -340 0 L -340 -220 L -170 -340 L 0 -220 L 0 0 Z" fill="#120d0a" />
        <path d="M 0 0 L 0 -180 L 170 -280 L 340 -180 L 340 0 Z" fill="#1a130f" />
        <rect x={-260} y={-120} width={60} height={90} fill={`rgba(255,200,90,${flicker * 0.7})`} />
        <rect x={40} y={-90} width={55} height={80} fill={`rgba(255,200,90,${flicker * 0.4})`} />
        <rect x={-900} y={0} width={1800} height={60} fill="#0a0810" />
      </g>
      <DustMotes frame={frame} count={14} color="#e8e2f7" opacity={0.2} />
      <radialGradient id="houseVign" cx="50%" cy="45%" r="75%">
        <stop offset="55%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.6} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#houseVign)" />
    </g>
  );
}

function ForestPath({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const fogDrift = (frame / 4) % 300;
  return (
    <g>
      <defs>
        <linearGradient id="forestSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a2420" />
          <stop offset="100%" stopColor="#3c4a38" />
        </linearGradient>
      </defs>
      <rect width={1920} height={1080} fill="url(#forestSky)" />
      <g transform={`translate(960 540) scale(${scale})`}>
        <path d="M -200 540 L -40 -60 L 40 -60 L 200 540 Z" fill="#151e18" />
        {[-700, -480, 480, 700].map((x, i) => (
          <path key={i} d={`M ${x - 90} 540 L ${x - 30} -80 L ${x + 30} -80 L ${x + 90} 540 Z`} fill="#10160f" opacity={0.9} />
        ))}
      </g>
      <rect x={-100} y={620} width={300} height={200} fill="#cfd9c6" opacity={0.08} transform={`translate(${fogDrift} 0)`} />
      <rect x={1600} y={660} width={320} height={180} fill="#cfd9c6" opacity={0.06} transform={`translate(${-fogDrift} 0)`} />
      <DustMotes frame={frame} count={12} color="#dfe8d6" opacity={0.12} />
      <radialGradient id="forestVign" cx="50%" cy="48%" r="75%">
        <stop offset="50%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.65} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#forestVign)" />
    </g>
  );
}

function MirrorIllustration({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const glow = 0.3 + 0.2 * Math.sin(frame / 25);
  return (
    <g>
      <rect width={1920} height={1080} fill="#171226" />
      <g transform={`translate(960 540) scale(${scale})`}>
        <ellipse cx={0} cy={0} rx={300} ry={420} fill="#2a2440" stroke="#9a8a55" strokeWidth={16} />
        <ellipse cx={0} cy={0} rx={260} ry={380} fill="#120d1d" />
        <ellipse cx={0} cy={0} rx={260} ry={380} fill={`rgba(170,160,220,${glow})`} />
        <ellipse cx={-70} cy={-120} rx={70} ry={160} fill="#fff" opacity={0.08} />
      </g>
      <radialGradient id="mirrorVign" cx="50%" cy="45%" r="70%">
        <stop offset="45%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.7} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#mirrorVign)" />
      <DustMotes frame={frame} count={14} opacity={0.25} />
    </g>
  );
}

function GenericSpotlight({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const flicker = 0.85 + 0.15 * Math.sin(frame / 9);
  return (
    <g>
      <rect width={1920} height={1080} fill="#15110e" />
      <g transform={`translate(960 540) scale(${scale})`}>
        <polygon points="-40,-540 40,-540 420,540 -420,540" fill={`rgba(255,224,160,${0.16 * flicker})`} />
      </g>
      <circle cx={960} cy={540} r={260} fill={`rgba(255,224,160,${0.1 * flicker})`} />
      <DustMotes frame={frame} count={22} opacity={0.3} />
      <radialGradient id="genVign" cx="50%" cy="50%" r="75%">
        <stop offset="40%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.75} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#genVign)" />
    </g>
  );
}

const CUTAWAY_RENDERERS: Record<CutawayKind, React.FC<{ frame: number; progress: number }>> = {
  oldPhoto: OldPhoto,
  newspaper: Newspaper,
  handwrittenNote: HandwrittenNote,
  map: MapIllustration,
  clock: ClockIllustration,
  phoneRadio: PhoneRadio,
  crowd: CrowdSilhouette,
  abandonedHouse: AbandonedHouse,
  forestPath: ForestPath,
  mirror: MirrorIllustration,
  generic: GenericSpotlight,
};

export const CutawayIllustration: React.FC<CutawayProps> = ({ kind, frame, progress }) => {
  const Renderer = CUTAWAY_RENDERERS[kind] ?? GenericSpotlight;
  return (
    // "slice" (CSS object-fit: cover's SVG equivalent) crops to fill a
    // portrait Short's 1080x1920 canvas instead of the default "meet"
    // behavior, which would letterbox this 1920x1080-drawn illustration
    // with black bars top and bottom - invisible when cutaways were a rare
    // ~20% of scenes, but exactly the "poor footage" problem again once a
    // no-character script makes every single scene a cutaway.
    <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <Renderer frame={frame} progress={progress} />
    </svg>
  );
};
