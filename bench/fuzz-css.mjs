// Compares fleam with SVGO byte by byte on random style sheets.
//   node bench/fuzz-css.mjs [--count n] [--seed n] [--show n] [--plain] [--stray]
// --plain leaves out :is(), :where() and :not(), which fleam treats differently on purpose.
// --stray adds unmatched closing braces.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { optimize } from 'svgo-main';
import { attempt, runFleam, scratch, showDifference } from './lib.mjs';

const { values } = parseArgs({
  options: {
    count: { type: 'string', default: '2000' },
    seed: { type: 'string', default: '1' },
    show: { type: 'string', default: '2' },
    plain: { type: 'boolean', default: false },
    stray: { type: 'boolean', default: false },
  },
});
const count = Number(values.count);
let seed = Number(values.seed);

const rnd = (n) => {
  seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
  let t = Math.imul(seed ^ (seed >>> 12), 0x297a2d39);
  t ^= t >>> 15;
  return (t >>> 0) % n;
};
const pick = (l) => l[rnd(l.length)],
  many = (n, f, sep = '') => Array.from({ length: n }, f).join(sep),
  maybe = (p, f) => (rnd(100) < p ? f() : '');
const ws = () => pick(['', '', '', ' ', '\n  ']),
  sp = () => pick([' ', ' ', '  ', '\n']);
const len = () =>
  pick([
    '0',
    '0px',
    '1px',
    '0.50em',
    '-.5px',
    '+1px',
    '10%',
    '0%',
    '1.0',
    '2e1px',
    'auto',
    'inherit',
    '010px',
    '.0px',
    '1PX',
  ]);
const color = () =>
  pick([
    'red',
    'RED',
    '#ff0000',
    '#FF0000',
    '#f00',
    '#aabbcc',
    '#aabbccdd',
    'rgb(1,2,3)',
    'rgb( 255 , 0 , 0 )',
    'rgb(10%,20%,30%)',
    'rgba(0,0,0,.5)',
    'rgba(0,0,0,0)',
    'rgba(1,2,3,1)',
    'hsl(120,100%,50%)',
    'hsla(120, 50%, 50%, 0.5)',
    'black',
    'White',
    'currentColor',
    'transparent',
    'fuchsia',
    '#808080',
    'none',
    'yellow',
    'darkslategray',
    'rgb(300,-5,1.5)',
  ]);
const url = () =>
  pick([
    'url(#a)',
    'url("#b")',
    "url( 'a b.png' )",
    'url(data:image/png;base64,AA==)',
    'url("a(b).png")',
    'url()',
  ]);
const prop = () =>
  pick([
    () => `fill:${ws()}${pick([color, url])()}`,
    () => `stroke:${color()}`,
    () => `fill : ${color()}`,
    () => `color:${color()}`,
    () => `margin:${many(1 + rnd(4), len, ' ')}`,
    () => `margin-${pick(['top', 'left', 'right', 'bottom'])}:${len()}`,
    () => `padding:${many(1 + rnd(4), len, ' ')}`,
    () => `padding-${pick(['top', 'left', 'right', 'bottom'])}:${len()}`,
    () => `border:${pick(['none', '1px solid red', '0', 'none 0'])}`,
    () =>
      `border-${pick(['top', 'left', 'color', 'width', 'style'])}:${pick([color, len, () => 'none', () => 'solid'])()}`,
    () => `border-width:${many(1 + rnd(4), len, ' ')}`,
    () =>
      `font:${pick(['bold 12px/1.5 Arial', 'normal 10px a', '12px "Open Sans", sans-serif', 'italic normal 1em b'])}`,
    () => `font-weight:${pick(['bold', 'normal', '400', '700', 'BOLD'])}`,
    () =>
      `font-family:${pick(["'Open Sans', Arial", '"a"', 'Arial,Helvetica , sans-serif', "'a\\'b'"])}`,
    () => `font-size:${len()}`,
    () =>
      `background:${pick(['none', 'transparent', color(), `${url()} no-repeat 0 0`, 'none red'])}`,
    () => `opacity:${pick(['0', '.50', '1', '0.1', '1.0'])}`,
    () => `stroke-width:${len()}`,
    () =>
      `transform:${pick(['rotate(45deg)', 'translate( 10px , 0px )', 'scale(1 , 2)', 'matrix(1,0,0,1,0,0)'])}`,
    () => `display:${pick(['none', 'inline', 'block', '-webkit-flex', 'flex'])}`,
    () => `width:${pick([len(), 'calc( 100% - 10px )', 'calc(1px + 0px)', 'calc(2*3px)'])}`,
    () => `--x:${pick([' red', 'a  b', '{a:b}', ''])}`,
    () => `fill:var(--x${maybe(40, () => ', red')})`,
    () => `enable-background:${pick(['new', 'new 0 0 10 10', 'new 0 0 20 10', 'accumulate'])}`,
    () => `filter:${pick(['alpha(opacity=50)', 'url(#f)', 'none', 'blur(0px)'])}`,
    () => `*zoom:1`,
    () => `_height:1px`,
    () => `clip-path:${url()}`,
    () => `animation:x ${pick(['1s', '0s', '.5s'])} linear`,
    () => `marker:none`,
    () => `isolation:isolate`,
    () => `-webkit-box-shadow:0 0 0 ${color()}`,
    () => `content:${pick(['"a"', "'\\201C'", '""'])}`,
    () => `overflow:visible`,
    () => `line-height:${pick(['1', '0', '1.50'])}`,
    () => `unicode-range:U+26`,
  ])() + maybe(12, () => pick(['!important', ' ! important', ' !IMPORTANT']));
const block = (n) =>
  `{${ws()}${many(n ?? rnd(5), () => ws() + prop(), ws() + ';' + maybe(8, () => ';') + maybe(5, () => '/* c */'))}${maybe(50, () => ';')}${ws()}}`;
const simple = () =>
  pick([
    '.a',
    '.b',
    '.c',
    '.d',
    '.zz',
    '#a',
    '#b',
    '#q',
    'rect',
    'path',
    'g',
    'svg',
    'RECT',
    '*',
    '[fill]',
    '[fill=red]',
    '[class~="a"]',
    "[id^='a']",
    '[ data-x = "1 2" ]',
    '[href="a" i]',
    'rect.a',
    '.a.b',
    'g#b',
    '*.a',
    '.a\\:b',
    'a',
  ]);
const pseudo = () =>
  pick([
    ':hover',
    ':first-child',
    ':last-child',
    ':nth-child(2n+1)',
    ':nth-child( even )',
    ':nth-child(odd)',
    ':nth-child(2)',
    ':nth-last-child(-n+3)',
    ':not(.a)',
    ':not( .a , .b )',
    ':not(:hover)',
    '::before',
    ':before',
    ':root',
    ':focus',
    ':only-child',
    ':first-of-type',
    ':nth-of-type(1)',
    ':empty',
    ':is(.a,.b)',
    ':where(g)',
    ':link',
    '::selection',
    ':lang(en)',
  ]);
const selector = () => {
  let s;
  do s = selector0();
  while (values.plain && /:(not|is|where)\(/.test(s));
  return s;
};
const selector0 = () =>
  many(
    1 + (rnd(3) ? 0 : 1 + rnd(2)),
    () => (rnd(9) ? simple() : '') + maybe(18, pseudo) || '.a',
    pick([' ', ' > ', '>', ' + ', '~', '  ']),
  );
const rule = () =>
  `${many(1 + (rnd(3) ? 0 : rnd(3)), selector, ws() + ',' + ws())}${ws()}${block()}`;
const media = () =>
  pick([
    'screen',
    'print',
    'screen and (max-width: 100px)',
    'all',
    'screen , print',
    'not all',
    '(min-width:0px)',
    'only screen and (min-width : 1px) and (max-width:2px)',
    '(prefers-color-scheme: dark)',
  ]);
const at = () =>
  pick([
    () => `@media ${media()}${ws()}{${many(rnd(4), rule, ws())}}`,
    () => `@font-face${block(2)}`,
    () =>
      `@keyframes ${pick(['x', 'y'])}{${pick(['from', '0%'])}${block()}${pick(['to', '100%', '50%, 100%'])}${block()}}`,
    () => `@import ${pick(['"a.css"', 'url(a.css) screen', 'url("a.css")'])};`,
    () => `@charset "utf-8";`,
    () => `@supports (display: grid) and (not (display:inline-grid)){${rule()}}`,
    () => `@-webkit-keyframes x{0%${block()}}`,
    () => `@page :first${block()}`,
    () => `@namespace svg url(http://www.w3.org/2000/svg);`,
  ])();
const sheet = () =>
  many(
    1 + rnd(7),
    () =>
      maybe(10, () => pick(['/* a */', '/*! keep */', '<!--', '-->'])) +
      ws() +
      (rnd(6) ? rule() : at()) +
      maybe(values.stray ? 3 : 0, () => '}'),
    ws(),
  );
const attr = () =>
  maybe(35, () => ` class="${many(rnd(3) + 1, () => pick(['a', 'b', 'c', 'd', 'a:b']), ' ')}"`) +
  maybe(25, () => ` id="${pick(['a', 'b', 'q', 'z'])}"`) +
  maybe(
    25,
    () =>
      ` style="${many(rnd(4), prop, ';').replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')}"`,
  ) +
  maybe(20, () => ` fill="${pick(['red', 'blue'])}"`) +
  maybe(10, () => ' enable-background="new 0 0 10 10"') +
  maybe(5, () => ' data-x="1 2"');
const uniq = (s) => {
  const seen = new Set();
  return s.replace(/ id="(.)"/g, (m, i) => (seen.has(i) ? '' : (seen.add(i), m)));
};
const el = (d) => {
  const n = pick(['rect', 'path', 'g', 'g', 'a', 'mask', 'use']);
  return `<${n}${attr()}>${d ? many(rnd(3), () => el(d - 1)) : ''}</${n}>`;
};
const doc = () =>
  uniq(
    `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"${attr()}>${maybe(20, () => '<filter id="f"/>')}${many(
      1 + rnd(2) * rnd(2),
      () => {
        const c = sheet();
        return rnd(3)
          ? `<style${maybe(15, () => ' type="text/css"')}${maybe(5, () => ' media="print"')}>${c.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</style>`
          : `<style><![CDATA[${c}]]></style>`;
      },
    )}${many(1 + rnd(4), () => el(2))}</svg>`,
  );

const temporary = scratch();
const input = path.join(temporary, 'in');
const out = path.join(temporary, 'out');
fs.mkdirSync(input);
const files = Array.from({ length: count }, (_, index) => [`${index}.svg`, doc()]);
for (const [name, text] of files) {
  fs.writeFileSync(path.join(input, name), text);
}
console.warn = () => {};

const lists = [
  ['cleanupEnableBackground'],
  ['minifyStyles'],
  ['inlineStyles'],
  [{ name: 'inlineStyles', params: { onlyMatchedOnce: false } }],
  ['preset-default'],
];
for (const plugins of lists) {
  const errors = runFleam(input, out, { plugins });
  let differ = 0;
  let threw = 0;
  for (const [name, text] of files) {
    const svgo = attempt(() => optimize(text, { plugins: structuredClone(plugins) }).data);
    const fleam = attempt(() => fs.readFileSync(path.join(out, name), 'utf8'));
    if (svgo.startsWith('ERROR')) {
      // Where SVGO throws, any output will do.
      threw++;
      if (!fleam.startsWith('ERROR')) {
        continue;
      }
    }
    if (svgo !== fleam && differ++ < Number(values.show)) {
      console.log(text);
      showDifference(name, svgo, fleam);
    }
  }
  console.log(`${JSON.stringify(plugins)}: ${differ} of ${count} differ, SVGO threw on ${threw}`);
  process.stderr.write(errors.slice(0, 300));
  if (differ) {
    process.exitCode = 1;
  }
}
