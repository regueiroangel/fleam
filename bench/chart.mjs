// Draws bench/results.json as assets/benchmark-light.svg and assets/benchmark-dark.svg.
//   node bench/chart.mjs
import fs from 'node:fs';
import path from 'node:path';
import { root } from './lib.mjs';

const { time } = JSON.parse(fs.readFileSync(path.join(root, 'bench/results.json'), 'utf8'));
const seconds = time['corpus, 1 threads'];
const themes = {
  light: { text: '#1f2328', quiet: '#59636e', bar: '#aab4bf', own: '#d7263d' },
  dark: { text: '#f0f6fc', quiet: '#9198a1', bar: '#59636e', own: '#f0475c' },
};
const LEFT = 70;
const LONGEST = 540;
const most = Math.max(...Object.values(seconds));

for (const [name, theme] of Object.entries(themes)) {
  const rows = Object.entries(seconds).map(([tool, milliseconds], index) => {
    const y = 14 + index * 34;
    const width = ((milliseconds / most) * LONGEST).toFixed(1);
    const own = tool === 'fleam';
    const weight = own ? ' font-weight="600"' : '';
    return `  <g fill="${theme.text}"${weight}>
    <text x="${LEFT - 12}" y="${y + 13}" text-anchor="end">${tool}</text>
    <rect x="${LEFT}" y="${y}" width="${width}" height="18" rx="3" fill="${own ? theme.own : theme.bar}"/>
    <text x="${LEFT + Number(width) + 10}" y="${y + 13}">${(milliseconds / 1000).toFixed(2)} s</text>
  </g>`;
  });
  const label = Object.entries(seconds)
    .map(([tool, milliseconds]) => `${tool} ${(milliseconds / 1000).toFixed(2)} seconds`)
    .join(', ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="140" viewBox="0 0 700 140" role="img" aria-label="${label}" font-family="system-ui, sans-serif" font-size="14">
${rows.join('\n')}
  <text x="${LEFT}" y="130" font-size="12" fill="${theme.quiet}">Optimizing 1290 SVG files with the default preset on one thread. Less is better.</text>
</svg>
`;
  fs.writeFileSync(path.join(root, `assets/benchmark-${name}.svg`), svg);
}
