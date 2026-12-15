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
  /** True when this cutaway is the episode's reveal/climax beat (see
   * Scene.tsx's `isClimaxCutaway`) rather than a routine evidence shot. A
   * handful of illustrations (currently the clock) render a distinctly
   * different, higher-stakes variant when this is set, so re-using the
   * same object at the opening and the climax doesn't look like the exact
   * same shot twice. Illustrations with no climax variant simply ignore it. */
  climax?: boolean;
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

// A soft torn-paper edge instead of a perfectly straight border - the
// biggest single giveaway that the old Newspaper read as a flat template
// rather than an aged physical object.
function tornEdgePath(x: number, y: number, w: number, h: number, seed: number): string {
  const jag = 10;
  const pts: string[] = [`M ${x} ${y}`];
  const steps = 24;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const edge = t < 0.25 ? "top" : t < 0.5 ? "right" : t < 0.75 ? "bottom" : "left";
    const local = (t % 0.25) / 0.25;
    const wob = Math.sin(seed + i * 1.7) * jag;
    let px = x, py = y;
    if (edge === "top") { px = x + local * w; py = y + wob; }
    else if (edge === "right") { px = x + w + wob; py = y + local * h; }
    else if (edge === "bottom") { px = x + w - local * w; py = y + h + wob; }
    else { px = x - wob; py = y + h - local * h; }
    pts.push(`L ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  return pts.join(" ") + " Z";
}

function Newspaper({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  return (
    <g>
      <rect width={1920} height={1080} fill="#c9bb98" />
      <g transform={`translate(960 540) scale(${scale}) translate(-960 -540)`}>
        {/* A faint second, duller page peeking out from underneath gives
            the clipping actual depth instead of one flat rectangle. */}
        <path d={tornEdgePath(375, 85, 1180, 920, 11)} fill="#d8cca3" opacity={0.6} transform="rotate(1.2 960 540)" />
        <path d={tornEdgePath(360, 70, 1200, 940, 3)} fill="#ece2c6" stroke={INK} strokeWidth={6} transform="rotate(-1.5 960 540)" />
        <g transform="rotate(-1.5 960 540)">
          <text x={960} y={190} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={900} fontSize={64} fill={INK}>
            WARTA KOTA
          </text>
          <line x1={420} y1={225} x2={1500} y2={225} stroke={INK} strokeWidth={5} />
          {/* A recognizable photo silhouette (a figure against a horizon)
              instead of a plain dot-grid halftone block - reads as "this is
              really a newspaper photo", not a gray placeholder swatch. */}
          <g clipPath="url(#newsPhotoClip)">
            <rect x={420} y={260} width={430} height={300} fill="#b8ae94" />
            <rect x={420} y={430} width={430} height={130} fill="#9a9280" />
            <path d="M560 350 Q 620 250 690 350 L 690 560 L 560 560 Z" fill="#5c5546" />
            <circle cx={620} cy={330} r={34} fill="#5c5546" />
          </g>
          <clipPath id="newsPhotoClip">
            <rect x={420} y={260} width={430} height={300} />
          </clipPath>
          {Array.from({ length: 8 }).map((_, r) =>
            Array.from({ length: 11 }).map((_, c) => (
              <circle key={`${r}-${c}`} cx={440 + c * 38} cy={282 + r * 36} r={2.5} fill="#2c2718" opacity={0.25} />
            ))
          )}
          <rect x={420} y={260} width={430} height={300} fill="none" stroke={INK} strokeWidth={5} />
          {[300, 340, 380, 420, 460, 500].map((y, i) => (
            <rect key={i} x={890} y={y} width={560 - (i % 2) * 90} height={18} fill={INK} opacity={0.82} />
          ))}
          {Array.from({ length: 9 }).map((_, row) => (
            <rect key={row} x={420} y={600 + row * 34} width={1080 - (row % 3) * 120} height={14} fill={INK} opacity={0.55} />
          ))}
          {/* A coffee-ring stain breaks the flat, pristine-template look. */}
          <circle cx={1280} cy={720} r={70} fill="none" stroke="#5c3a1e" strokeWidth={10} opacity={0.22} />
        </g>
      </g>
      <DustMotes frame={frame} count={10} color="#3a3224" opacity={0.15} />
    </g>
  );
}

// Builds one handwritten "line" out of several variable-width word-shaped
// squiggles with gaps between them (instead of one continuous wavy path) -
// reads as actual cursive words at a glance rather than empty decoration,
// and a line can end early mid-row the way a real sentence would.
function handwrittenLine(x: number, y: number, maxWidth: number, seed: number): string {
  const segments: string[] = [];
  let cursor = x;
  let i = 0;
  while (cursor < x + maxWidth) {
    const wordWidth = 40 + ((Math.sin(seed + i * 2.3) + 1) / 2) * 90;
    if (cursor + wordWidth > x + maxWidth && i > 0) break;
    const bumps = Math.max(1, Math.round(wordWidth / 30));
    let d = `M ${cursor.toFixed(1)} ${y}`;
    for (let b = 1; b <= bumps; b++) {
      const bx = cursor + (wordWidth * b) / bumps;
      const by = y + (b % 2 === 0 ? -10 : 10) * (0.6 + 0.4 * Math.sin(seed + b));
      d += ` Q ${(cursor + (wordWidth * (b - 0.5)) / bumps).toFixed(1)} ${by.toFixed(1)} ${bx.toFixed(1)} ${y}`;
    }
    segments.push(d);
    cursor += wordWidth + 22;
    i++;
  }
  return segments.join(" ");
}

function HandwrittenNote({ frame, progress }: { frame: number; progress: number }) {
  const scale = kenBurnsScale(progress);
  const flicker = 0.85 + 0.15 * Math.sin(frame / 6);
  const lineYs = Array.from({ length: 13 }, (_, i) => 240 + i * 48);
  return (
    <g>
      <rect width={1920} height={1080} fill="#1c140c" />
      <g transform={`translate(960 540) scale(${scale}) translate(-960 -540)`}>
        <rect x={560} y={140} width={800} height={800} rx={6} fill="#efe3c4" stroke={INK} strokeWidth={8} transform="rotate(1 960 540)" />
        <g transform="rotate(1 960 540)" opacity={0.85}>
          {lineYs.map((y, i) => (
            <path
              key={i}
              d={handwrittenLine(610, y, i === lineYs.length - 1 ? 260 : 700, i * 7.1)}
              fill="none"
              stroke="#2c2416"
              strokeWidth={4}
              strokeLinecap="round"
              opacity={i === lineYs.length - 1 ? 0.5 : 0.9}
            />
          ))}
          {/* A crossed-out line - the narrator's subject changed their mind
              mid-sentence, a small human detail an empty wavy-line row
              never conveyed. */}
          <line x1={610} y1={lineYs[4] - 2} x2={1050} y2={lineYs[4] + 4} stroke="#2c2416" strokeWidth={5} opacity={0.75} />
          {/* An ink blot - physical wear, not a sterile template. */}
          <ellipse cx={1240} cy={720} rx={22} ry={16} fill="#1a1410" opacity={0.6} transform="rotate(-20 1240 720)" />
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
  // Clustered multi-tone blobs read as hills/city blocks at a glance,
  // giving the map actual terrain instead of a flat tan rectangle with
  // lines on it - and they sit at a slightly different parallax depth
  // (half the Ken Burns push) than the route/pins on top of them, which
  // is what makes it a layered environment rather than a basic diagram.
  const terrainScale = 1 + 0.07 * progress * 0.5;
  return (
    <g>
      <rect width={1920} height={1080} fill="#d9c79a" />
      <g transform={`translate(960 540) scale(${scale}) translate(-960 -540)`}>
        <path d={tornEdgePath(330, 90, 1260, 900, 5)} fill="#c9b588" opacity={0.7} />
        <rect x={340} y={100} width={1240} height={880} fill="#e8d9ae" stroke={INK} strokeWidth={6} />
        <g transform={`translate(960 540) scale(${terrainScale}) translate(-960 -540)`} opacity={0.45}>
          {[[520, 420, 90], [640, 480, 60], [1250, 380, 100], [1350, 460, 55], [780, 780, 70], [1050, 820, 50]].map(
            ([x, y, r], i) => (
              <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.55} fill={i % 2 === 0 ? "#b9a56f" : "#cdbb87"} />
            )
          )}
        </g>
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
        {/* A compass rose - the one prop that unmistakably reads "map", not
            "diagram with some lines on it". */}
        <g transform="translate(480 860)" opacity={0.85}>
          <circle r={55} fill="none" stroke={INK} strokeWidth={4} />
          <path d="M0 -50 L12 0 L0 50 L-12 0 Z" fill={INK} />
          <path d="M-50 0 L0 12 L50 0 L0 -12 Z" fill="#8a7a50" />
          <text x={0} y={-62} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={700} fontSize={22} fill={INK}>
            N
          </text>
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

function ClockIllustration({ frame, progress, climax }: { frame: number; progress: number; climax?: boolean }) {
  const scale = kenBurnsScale(progress);
  // Default (opening/mid-episode) behaviour: an ordinary ticking clock,
  // unchanged. Climax variant: the second hand visibly SLOWS and STOPS
  // dead partway through the shot instead of ticking the whole time -
  // "meaningful action" instead of a duplicated static ticking clock, and
  // visually distinct from an opening appearance of the same object.
  const stopProgress = Math.min(1, progress / 0.6); // fully stopped by 60% into the shot
  const secondAngle = climax
    ? (frame * 6 * (1 - stopProgress)) % 360
    : (frame * 6) % 360;
  const minuteAngle = 330 + progress * 10;
  const hourAngle = 20 + progress * 2;
  const isStopped = climax && stopProgress >= 1;
  // A crack spidering across the face and dust sifting down once stopped -
  // the kind of detail that reads as "something happened here", not a
  // repeated shot of the same prop.
  const crackOpacity = climax ? Math.max(0, (stopProgress - 0.5) * 2) : 0;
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
          <line
            x1={0}
            y1={40}
            x2={0}
            y2={-260}
            stroke={isStopped ? "#8a2f20" : "#c0392b"}
            strokeWidth={4}
            strokeLinecap="round"
          />
        </g>
        <circle r={14} fill="#cfc6e8" stroke={INK} strokeWidth={4} />
        {climax && (
          <path
            d="M 20 -40 L 70 -140 L 40 -220 L 110 -290"
            fill="none"
            stroke="#0b0812"
            strokeWidth={5}
            opacity={crackOpacity}
          />
        )}
      </g>
      <radialGradient id="clockVign" cx="50%" cy="45%" r="70%">
        <stop offset="45%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.7} />
      </radialGradient>
      <rect width={1920} height={1080} fill="url(#clockVign)" />
      <DustMotes frame={frame} count={20} opacity={isStopped ? 0.55 : 0.3} />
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

const CUTAWAY_RENDERERS: Record<CutawayKind, React.FC<{ frame: number; progress: number; climax?: boolean }>> = {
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

export const CutawayIllustration: React.FC<CutawayProps> = ({ kind, frame, progress, climax }) => {
  const Renderer = CUTAWAY_RENDERERS[kind] ?? GenericSpotlight;
  return (
    // "slice" (CSS object-fit: cover's SVG equivalent) crops to fill a
    // portrait Short's 1080x1920 canvas instead of the default "meet"
    // behavior, which would letterbox this 1920x1080-drawn illustration
    // with black bars top and bottom - invisible when cutaways were a rare
    // ~20% of scenes, but exactly the "poor footage" problem again once a
    // no-character script makes every single scene a cutaway.
    <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <Renderer frame={frame} progress={progress} climax={climax} />
    </svg>
  );
};
