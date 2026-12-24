import type { CSSProperties } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { BONE, expoOut, SANS, tween } from './theme';

/** One line of words in the middle of the screen, in the time of the film. Each word comes into focus just after the one before. */
export const Line = ({
  of,
  at,
  until = 1e9,
  y = 540,
  size = 92,
  weight = 520,
  color = BONE,
  stagger = 0.06,
  style,
}: {
  of: string;
  at: number;
  until?: number;
  y?: number;
  size?: number;
  weight?: number;
  color?: string;
  stagger?: number;
  style?: CSSProperties;
}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  if (t < at || t >= until) return null;
  const drift = (t - at) * 0.006;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: y,
        height: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily: SANS,
        fontSize: size,
        fontVariationSettings: `"wght" ${weight}, "wdth" 100`,
        letterSpacing: '-0.03em',
        whiteSpace: 'pre',
        color,
        textShadow: '0 0 40px #000a, 0 2px 14px #0008',
        transform: `scale(${1 + drift})`,
        ...style,
      }}
    >
      {of.split(/(?<= )/).map((word, i) => {
        const p = tween(t, at + i * stagger, at + i * stagger + 0.42, 0, 1, expoOut);
        return (
          <span
            key={i}
            style={{
              opacity: Math.min(1, p * 1.6),
              filter: p < 0.995 ? `blur(${(1 - p) * 14}px)` : undefined,
              transform: `translateX(${(1 - p) * 34}px)`,
              display: 'inline-block',
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};
