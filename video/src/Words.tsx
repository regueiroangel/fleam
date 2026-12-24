import type { CSSProperties, ReactNode } from 'react';
import { expoIn, expoOut, SANS, tween, useTime } from './theme';

type Piece = string | { text: string; color: string };

/** A line of words. Each comes up from behind its own edge, a moment after the one before. */
export const Words = ({
  of,
  at,
  until = 1e9,
  size,
  weight = 700,
  width = 100,
  color,
  style,
  by = 'word',
  stagger = 0.055,
}: {
  of: Piece | Piece[];
  at: number;
  until?: number;
  size: number;
  weight?: number;
  width?: number;
  color: string;
  style?: CSSProperties;
  by?: 'word' | 'letter';
  stagger?: number;
}) => {
  const t = useTime();
  if (t < at || t > until + 0.3) return null;
  const parts = (Array.isArray(of) ? of : [of]).flatMap((p) => {
    const { text, color: own } = typeof p === 'string' ? { text: p, color } : p;
    return (by === 'word' ? text.split(/(?<= )/) : [...text]).map((s) => ({ s, own }));
  });
  return (
    <div
      style={{
        position: 'absolute',
        fontFamily: SANS,
        fontSize: size,
        fontVariationSettings: `"wght" ${weight}, "wdth" ${width}`,
        letterSpacing: '-0.025em',
        lineHeight: 1,
        whiteSpace: 'pre',
        ...style,
      }}
    >
      {parts.map(({ s, own }, i) => {
        const y =
          tween(t, at + i * stagger, at + i * stagger + 0.6, 108, 0, expoOut) -
          tween(t, until + i * 0.015, until + i * 0.015 + 0.22, 0, 112, expoIn);
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              overflow: 'hidden',
              padding: '0.12em 0.04em 0.22em',
              margin: '-0.12em -0.04em -0.22em',
            }}
          >
            <span
              style={{
                display: 'inline-block',
                color: own,
                transform: `translateY(${y * 1.2}%) rotate(${y * 0.05}deg)`,
                transformOrigin: '0 100%',
              }}
            >
              {s}
            </span>
          </span>
        );
      })}
    </div>
  );
};

export const Center = ({ y, children }: { y: number; children: ReactNode }) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      top: y,
      display: 'flex',
      justifyContent: 'center',
    }}
  >
    {children}
  </div>
);
