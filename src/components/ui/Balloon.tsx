import { useEffect, useState } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (val: number, min = 0, max = 1) => Math.min(max, Math.max(min, val));

const SHARDS = [
  { angle: -155, dist: 120, size: 18, rot: -40 },
  { angle: -115, dist: 140, size: 14, rot: 25 },
  { angle: -70, dist: 130, size: 20, rot: 60 },
  { angle: -25, dist: 125, size: 15, rot: -20 },
  { angle: 15, dist: 135, size: 19, rot: 45 },
  { angle: 60, dist: 120, size: 14, rot: -55 },
  { angle: 110, dist: 130, size: 17, rot: 30 },
  { angle: 150, dist: 115, size: 16, rot: -15 },
];

interface BalloonProps {
  progress?: number;
  bursted?: boolean;
  width?: number;
  height?: number;
}

export default function Balloon({
  progress = 0,
  bursted = false,
  width = 360,
  height = 480,
}: BalloonProps) {
  const [popProgress, setPopProgress] = useState(0);

  useEffect(() => {
    if (!bursted) return;

    const duration = 450; // ms
    const start = Date.now();
    let frameId: number;

    const tick = () => {
      const p = clamp((Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setPopProgress(eased);

      if (p < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(() => {
      setPopProgress(0);
      frameId = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frameId);
  }, [bursted]);

  const t = clamp(progress);
  const scaleX = lerp(0.28, 1.2, t);
  const scaleY = lerp(0.32, 1.2, t);

  const shadowRx = lerp(18, 52, t);
  const shadowOpacity = bursted ? lerp(0.9, 0, popProgress) : lerp(0.3, 0.9, t);

  const sway = Math.sin(t * Math.PI * 2) * 10;
  const stringLen = lerp(45, 65, t);
  const stringPath = `M 0 0 Q ${6 + sway} ${stringLen * 0.3} ${-4 - sway * 0.6} ${stringLen * 0.65} T ${2 + sway * 0.4} ${stringLen}`;

  const glossOpacity = lerp(0.2, 0.45, t);

  const burstOpacity = 1 - popProgress;
  const shockwaveR = lerp(25, 135, popProgress);
  const flashScale = lerp(0.4, 1.5, popProgress);

  return (
    <Svg viewBox="0 0 300 360" width={width} height={height}>
      <Defs>
        <RadialGradient id="balloonGrad" cx="35%" cy="30%" r="70%">
          <Stop offset="0%" stopColor="#ff8a80" />
          <Stop offset="45%" stopColor="#ff3d3d" />
          <Stop offset="100%" stopColor="#b71c1c" />
        </RadialGradient>
        <RadialGradient id="shadowGrad" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#000000" stopOpacity="0.18" />
          <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </RadialGradient>
      </Defs>

      {/* Cień */}
      <Ellipse
        cx="150"
        cy="335"
        rx={shadowRx}
        ry="8"
        fill="url(#shadowGrad)"
        opacity={shadowOpacity}
      />

      {!bursted ? (
        <>
          {/* Sznurek */}
          <G x={150} y={275}>
            <Path
              d={stringPath}
              fill="none"
              stroke="#8d6e63"
              strokeWidth={2}
              strokeLinecap="round"
            />
          </G>

          {/* Balon skalowany wokół węzła */}
          <G x={150} y={275} scaleX={scaleX} scaleY={scaleY}>
            <Path d="M -9 0 L -5 -12 L 5 -12 L 9 0 Q 0 5 -9 0 Z" fill="#c62828" />
            <Path
              d="M 0 -10 C -58 -15, -92 -75, -88 -135 C -84 -195, -45 -235, 0 -235 C 45 -235, 84 -195, 88 -135 C 92 -75, 58 -15, 0 -10 Z"
              fill="url(#balloonGrad)"
            />
            <Ellipse
              cx="-38"
              cy="-160"
              rx="16"
              ry="34"
              rotation={-28}
              origin="-38, -160"
              fill="white"
              opacity={glossOpacity}
            />
            <Circle cx="-22" cy="-198" r="6" fill="white" opacity={0.35} />
          </G>
        </>
      ) : (
        <G x={150} y={152}>
          <Circle
            cx={0}
            cy={0}
            r={shockwaveR}
            fill="none"
            stroke="#ff8a80"
            strokeWidth={lerp(8, 1, popProgress)}
            opacity={burstOpacity * 0.8}
          />

          <G scaleX={flashScale} scaleY={flashScale} opacity={Math.max(0, 1 - popProgress * 1.4)}>
            <Polygon
              points="0,-58 14,-20 52,-32 24,0 54,28 16,22 0,60 -16,22 -54,28 -24,0 -52,-32 -14,-20"
              fill="#ffd54f"
            />
          </G>

          {SHARDS.map((shard, i) => {
            const rad = (shard.angle * Math.PI) / 180;
            const d = shard.dist * popProgress;
            const sx = Math.cos(rad) * d;
            const sy = Math.sin(rad) * d + popProgress * popProgress * 35;
            const rot = shard.rot * popProgress;
            const s = shard.size;

            return (
              <G key={i} x={sx} y={sy} rotation={rot} opacity={burstOpacity}>
                <Polygon
                  points={`0,${-s} ${s * 0.7},${s * 0.6} ${-s * 0.6},${s * 0.4}`}
                  fill={i % 2 === 0 ? '#ff3d3d' : '#c62828'}
                />
              </G>
            );
          })}
        </G>
      )}
    </Svg>
  );
}
