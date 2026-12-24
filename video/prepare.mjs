// Writes what the film shows and does not draw itself: the flower as an SVG file, what fleam and SVGO make of it, and the
// letters of that file with the ones that go apart from the ones that stay. Needs build/fleam and bench/node_modules.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { optimize } from '../bench/node_modules/svgo-main/lib/svgo-node.js';
import { petals, shade } from './flower.mjs';

const here = (name) => new URL(name, import.meta.url).pathname;
const hex = (rgb) => `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
fs.mkdirSync(here('public'), { recursive: true });

// The way a drawing program saves it: a style on each path, an id on each object, eight decimals.
const lines = [
  '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
  '<!-- Created for the fleam film -->',
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" id="flower" width="1000" height="1000" viewBox="0 0 1000 1000">',
  '  <title id="title1">Flower</title>',
  '  <defs id="defs1"></defs>',
  '  <g id="layer1" style="display:inline;opacity:1">',
];
for (const { i, k, angle, start, long, wide } of petals()) {
  const at = (u, v) => {
    const [x, y] = [start + long * u, wide * v];
    return `${(500 + Math.cos(angle) * x - Math.sin(angle) * y).toFixed(8)},${(500 + Math.sin(angle) * x + Math.cos(angle) * y).toFixed(8)}`;
  };
  const right = `C ${at(0.8, 0.98)} ${at(0.28, 1.05)} ${at(0, 0)} Z`;
  const shapes = [
    [
      'whole',
      shade(k),
      `M ${at(0, 0)} C ${at(0.28, -1.05)} ${at(0.8, -0.98)} ${at(1, 0)} ${right}`,
    ],
    [
      'half',
      shade(Math.max(k - 0.3, 0), 0.92),
      `M ${at(0, 0)} C ${at(0.35, 0.1)} ${at(0.7, -0.06)} ${at(1, 0)} ${right}`,
    ],
  ];
  for (const [name, fill, d] of shapes) {
    lines.push(
      '    <path',
      `       id="petal-${i}-${name}"`,
      `       style="fill:${hex(fill)};fill-opacity:1;fill-rule:nonzero;stroke:none;stroke-width:1.00000000"`,
      `       d="${d}" />`,
    );
  }
}
const before = [...lines, '  </g>', '</svg>', ''].join('\n');
fs.writeFileSync(here('public/flower.svg'), before);
execFileSync(here('../build/fleam'), [
  '-q',
  here('public/flower.svg'),
  '-o',
  here('public/fleam.svg'),
]);
const after = fs.readFileSync(here('public/fleam.svg'), 'utf8');
const svgo = optimize(before, { path: here('public/flower.svg') }).data;
fs.writeFileSync(here('public/svgo.svg'), svgo);
if (svgo !== after) throw new Error('fleam and SVGO differ: the film says they do not');

// Which letters stay: the longest common subsequence of both files, found in halves (Hirschberg) to keep the memory small.
const a = Buffer.from(before.replace(/\s+/g, ' '));
const b = Buffer.from(after);
const stays = new Uint8Array(a.length);
/** The length of the best match of a[from..to] with each start of b[low..high], or with each end of it. */
const row = (from, to, low, high, back) => {
  const n = high - low;
  const best = new Uint16Array(n + 1);
  for (let i = 0; i < to - from; i++) {
    const c = a[back ? to - 1 - i : from + i];
    let corner = 0;
    for (let j = 1; j <= n; j++) {
      const above = best[j];
      best[j] =
        c === b[back ? high - j : low + j - 1]
          ? corner + 1
          : above > best[j - 1]
            ? above
            : best[j - 1];
      corner = above;
    }
  }
  return best;
};
const match = (from, to, low, high) => {
  if (from === to || low === high) return;
  if (to - from === 1) {
    if (b.subarray(low, high).includes(a[from])) stays[from] = 1;
    return;
  }
  const middle = (from + to) >> 1;
  const head = row(from, middle, low, high, false);
  const tail = row(middle, to, low, high, true);
  let cut = 0;
  for (let j = 0; j <= high - low; j++)
    if (head[j] + tail[high - low - j] > head[cut] + tail[high - low - cut]) cut = j;
  match(from, middle, low, low + cut);
  match(middle, to, low + cut, high);
};
// It takes half a minute, so it is only done for a new flower.
const known = fs.existsSync(here('src/letters.json'))
  ? JSON.parse(fs.readFileSync(here('src/letters.json'), 'utf8'))
  : {};
if (known.text === a.toString() && known.after === after.length) process.exit();
match(0, a.length, 0, b.length);
const go = stays.filter((s) => !s).length;
fs.writeFileSync(
  here('src/letters.json'),
  `${JSON.stringify({ before: before.length, after: after.length, text: a.toString(), stays: stays.join('') })}\n`,
);
console.log(`${before.length} -> ${after.length} bytes, ${go} of ${a.length} letters go`);
