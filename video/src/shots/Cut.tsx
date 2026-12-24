import { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, random } from 'remotion';
import { dead, PAINTING, slit, useSheet } from '../canvas';
import { Shader, useFonts } from '../gl';
import { expoIn, INK, inOut, line, RED, tween, useTime } from '../theme';
import { Words } from '../Words';

const CX = 455;
const CUT = 1.5;
// When each dead letter lets go of the cloth: the cut travels, the ones beside it go first.
const falls = dead.map((p, i) => ({
  ...p,
  off:
    CUT + 0.05 + Math.abs(p.x - CX) / 1500 + Math.max(0, p.y + 400) / 3200 + random(`o${i}`) * 0.28,
  vx: (random(`x${i}`) - 0.5) * 260,
  vy: -60 - random(`y${i}`) * 260,
  spin: (random(`s${i}`) - 0.5) * 13,
  turn: 3 + random(`t${i}`) * 9,
  near: 1 + random(`n${i}`) ** 5 * 3.2,
  red: random(`r${i}`),
}));

export const Cut = () => {
  const t = useTime();
  const ready = useFonts();
  const sheet = useSheet(ready);
  const ref = useRef<HTMLCanvasElement>(null);
  const run = tween(t, CUT - 0.02, CUT + 0.15, 0, 1, line);
  const open = tween(t, CUT + 0.03, CUT + 0.75, 0, 1) + tween(t, 2.2, 4.4, 0, 0.12, line);
  const dive = tween(t, 4.2, 5, 0, 1, expoIn);
  const zoom =
    (1.04 + t * 0.012) * (1 + dive * 34) +
    tween(t, CUT, CUT + 0.07, 0, 0.03, line) -
    tween(t, CUT + 0.07, CUT + 0.5, 0, 0.03);
  const focus = [
    tween(t, 4.0, 4.9, 0, slit(-60, { cx: CX, run, open }).mid, inOut),
    tween(t, 4.0, 4.9, 0, -60, inOut),
  ];

  useLayoutEffect(() => {
    const g = ref.current!.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 1920, 1080);
    if (!ready || dive > 0.6) return;
    g.font = '700 20px "JetBrains Mono"';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const p of falls) {
      const age = t - p.off;
      const { mid, wide } = slit(p.y, { cx: CX, run, open });
      const s = p.x - mid;
      let [x, y] = [p.x + Math.sign(s) * wide * Math.exp(-Math.abs(s) / 150) * 0.75, p.y];
      const bled = tween(t, 0.35 + p.red * 0.7, 0.55 + p.red * 0.7, 0, 1, line);
      let [size, spin, flip] = [1, 0, 1];
      if (age > 0) {
        x += p.vx * age;
        y += p.vy * age + 1750 * age * age;
        if (y > 800) continue;
        size = 1 + (p.near - 1) * Math.min(1, age * 2.2);
        spin = p.spin * age;
        flip = Math.cos(p.turn * age);
      }
      const behindWords = p.x < 60 && Math.abs(p.y + 10) < 245 && age <= 0 ? 0.17 : 1;
      const cos = Math.cos(spin) * zoom * size;
      const sin = Math.sin(spin) * zoom * size;
      const [px, py] = [960 + (x - focus[0]) * zoom, 540 + (y - focus[1]) * zoom];
      if (age > 0) {
        // Its shadow slides away over the cloth.
        g.globalAlpha = Math.max(0, 0.22 - age * 0.3);
        g.fillStyle = '#2a0a10';
        g.setTransform(cos, sin, -sin * flip, cos * flip, px + age * 90, py + age * 110);
        g.fillText(p.c, 0, 0);
      }
      g.globalAlpha = (0.62 + 0.36 * bled) * behindWords;
      g.fillStyle = `rgb(${50 + 150 * bled},${30 - 26 * bled},${32 + 6 * bled})`;
      g.setTransform(cos, sin, -sin * flip, cos * flip, px, py);
      g.fillText(p.c, 0, 0);
    }
  });

  return (
    <AbsoluteFill style={{ background: '#1a0207' }}>
      <Shader
        code={PAINTING}
        uniforms={{
          sheet,
          t,
          run,
          open,
          zoom,
          focus,
          cx: CX,
          wet: Math.max(0, t - CUT - 0.1),
          quiet: 1,
          print: ready ? 1 : 0,
          night: dive,
        }}
      />
      <canvas ref={ref} width={1920} height={1080} style={{ position: 'absolute', inset: 0 }} />
      <Words
        of="SVGs carry"
        at={0.12}
        until={1.52}
        size={168}
        weight={640}
        color={INK}
        style={{ left: 118, top: 356 }}
      />
      <Words
        of={{ text: 'dead weight.', color: RED }}
        at={0.3}
        until={1.55}
        size={168}
        weight={640}
        color={RED}
        style={{ left: 118, top: 530 }}
      />
      <Words
        of="fleam"
        at={2.02}
        until={4.12}
        size={330}
        weight={800}
        width={112}
        color={INK}
        style={{ left: 104, top: 290 }}
        by="letter"
        stagger={0.035}
      />
      <Words
        of="cuts it out."
        at={3.0}
        until={4.18}
        size={104}
        weight={520}
        color={RED}
        style={{ left: 126, top: 640 }}
      />
    </AbsoluteFill>
  );
};
