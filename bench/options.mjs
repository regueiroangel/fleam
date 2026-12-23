// Compares fleam with SVGO byte by byte over many configurations.
//   node bench/options.mjs [--jobs n] [--every n] [--dir folder] [--filter text]
// Two jobs take about ten minutes and 1.5 GB of memory; `--every 10` looks at one file in ten.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { optimize } from 'svgo-main';
import { attempt, corpus, readFolder, runFleam, scratch, showDifference } from './lib.mjs';

const { values } = parseArgs({
  options: {
    jobs: { type: 'string', default: '2' },
    every: { type: 'string', default: '1' },
    dir: { type: 'string', default: corpus },
    filter: { type: 'string', default: '' },
    // Set by this script for its own processes.
    job: { type: 'string' },
  },
});

// Every flag, flipped one at a time. A plus sign marks those that are off by default.
const flags = {
  cleanupAttrs: ['newlines', 'trim', 'spaces'],
  inlineStyles: ['onlyMatchedOnce', 'removeMatchedSelectors'],
  minifyStyles: ['restructure', '+forceMediaMerge', 'comments', 'usage'],
  cleanupIds: ['remove', 'minify', '+force'],
  cleanupNumericValues: ['leadingZero', 'defaultPx', 'convertToPx'],
  convertColors: ['+currentColor', 'names2hex', 'rgb2hex', 'convertCase', 'shorthex', 'shortname'],
  removeUnknownsAndDefaults: [
    'unknownContent',
    'unknownAttrs',
    'defaultAttrs',
    'defaultMarkupDeclarations',
    'uselessOverrides',
    'keepDataAttrs',
    'keepAriaAttrs',
    '+keepRoleAttr',
  ],
  removeUselessStrokeAndFill: ['stroke', 'fill', '+removeNone'],
  removeHiddenElems: [
    'isHidden',
    'displayNone',
    'opacity0',
    'circleR0',
    'ellipseRX0',
    'ellipseRY0',
    'rectWidth0',
    'rectHeight0',
    'patternWidth0',
    'patternHeight0',
    'imageWidth0',
    'imageHeight0',
    'pathEmptyD',
    'polylineEmptyPoints',
    'polygonEmptyPoints',
  ],
  removeEmptyText: ['text', 'tspan', 'tref'],
  convertShapeToPath: ['+convertArcs'],
  mergePaths: ['+force', '+noSpaceAfterFlags'],
  removeDesc: ['+removeAny'],
  removeDeprecatedAttrs: ['+removeUnsafe'],
  convertPathData: [
    'applyTransforms',
    'applyTransformsStroked',
    'makeArcs',
    'straightCurves',
    'convertToQ',
    'lineShorthands',
    'convertToZ',
    'curveSmoothShorthands',
    'smartArcRounding',
    'removeUseless',
    'collapseRepeated',
    'utilizeAbsolute',
    'leadingZero',
    'negativeExtraSpace',
    '+noSpaceAfterFlags',
    '+forceAbsolutePath',
    'floatPrecision',
  ],
  convertTransform: [
    'convertToShorts',
    'matrixToTransform',
    'shortTranslate',
    'shortScale',
    'shortRotate',
    'removeUseless',
    'collapseIntoOne',
    'leadingZero',
    '+negativeExtraSpace',
  ],
};

// Parameters that are not flags.
const extra = {
  removeComments: [
    { preservePatterns: false },
    { preservePatterns: ['Generator', '^\\s*[A-Z]\\w+'] },
  ],
  removeEditorsNSData: [
    { additionalNamespaces: ['http://purl.org/dc/elements/1.1/', 'http://www.w3.org/1999/xlink'] },
  ],
  inlineStyles: [
    { useMqs: ['', 'screen', 'media print', 'media screen'], usePseudos: ['', ':hover'] },
  ],
  minifyStyles: [
    { usage: { force: true, tags: false } },
    { comments: 'first-exclamation' },
    { usage: { classes: false, ids: false } },
  ],
  cleanupIds: [
    { preserve: ['a', 'path1', 'SVGID_1_'], preservePrefixes: ['linear', 'g'] },
    { preserve: 'a', preservePrefixes: 'S' },
  ],
  cleanupNumericValues: [0, 1, 2, 5, 8].map((floatPrecision) => ({ floatPrecision })),
  convertColors: [{ currentColor: '#000' }, { convertCase: 'upper' }],
  sortAttrs: [{ order: ['fill', 'd', 'id'] }, { xmlnsOrder: 'alphabetical' }],
  convertShapeToPath: [{ convertArcs: true, floatPrecision: 1 }],
  mergePaths: [0, 1, 5, 8].map((floatPrecision) => ({ floatPrecision })),
  convertPathData: [
    ...[0, 1, 2, 4, 6, 8, 12].map((floatPrecision) => ({ floatPrecision })),
    { transformPrecision: 2 },
    { makeArcs: { threshold: 5, tolerance: 2 } },
  ],
  convertTransform: [
    { degPrecision: 1 },
    { floatPrecision: 0 },
    { floatPrecision: 6, transformPrecision: 8 },
    { transformPrecision: 2 },
    { degPrecision: 5, floatPrecision: 1 },
  ],
};
/** One flag as parameters, set to the opposite of its default. */
const flip = (flag) => (flag[0] === '+' ? { [flag.slice(1)]: true } : { [flag]: false });

const cases = [];
for (const [name, list] of Object.entries(flags)) {
  for (const flag of list) {
    cases.push({ plugins: [{ name, params: flip(flag) }] });
  }
}
for (const [name, list] of Object.entries(extra)) {
  for (const params of list) {
    cases.push({ plugins: [{ name, params }] });
  }
}
const flipped = Object.fromEntries(
  Object.entries(flags).map(([name, list]) => [name, Object.assign({}, ...list.map(flip))]),
);
cases.push(
  {},
  { js2svg: { pretty: true } },
  { js2svg: { pretty: true, indent: 1, eol: 'crlf', finalNewline: true, useShortTags: false } },
  { js2svg: { pretty: true, indent: '\t' } },
  { js2svg: { indent: -1, pretty: true }, plugins: [] },
  { plugins: [], js2svg: { finalNewline: true } },
  { datauri: 'base64' },
  { datauri: 'enc' },
  { datauri: 'unenc' },
  ...[0, 1, 2, 4, 5, 6, 7].map((floatPrecision) => ({ floatPrecision })),
  { floatPrecision: 2, multipass: true },
  {
    plugins: [
      {
        name: 'preset-default',
        params: {
          floatPrecision: 1,
          overrides: {
            cleanupIds: false,
            convertPathData: { floatPrecision: 4 },
            removeComments: true,
          },
        },
      },
      'sortAttrs',
    ],
  },
  { plugins: ['preset-default', 'preset-default'] },
  { plugins: [{ name: 'preset-default', params: { overrides: flipped } }] },
  {
    plugins: [
      {
        name: 'preset-default',
        params: { overrides: { inlineStyles: { onlyMatchedOnce: false } } },
      },
    ],
    multipass: true,
  },
);

const chosen = cases.filter((config) => JSON.stringify(config).includes(values.filter));
const jobs = Number(values.jobs);

/** Runs every `jobs`-th configuration and returns how many differ. */
const compare = (job) => {
  const files = readFolder(values.dir).filter((_, index) => index % Number(values.every) === 0);
  const temporary = scratch();
  const input = path.join(temporary, 'in');
  const out = path.join(temporary, 'out');
  fs.mkdirSync(input);
  for (const [name, text] of files) {
    fs.writeFileSync(path.join(input, name), text);
  }
  console.warn = () => {};
  let bad = 0;
  for (const config of chosen.filter((_, index) => index % jobs === job)) {
    const errors = runFleam(input, out, config, '--threads', '2');
    const differ = [];
    for (const [name, text] of files) {
      const svgo = attempt(() => optimize(text, structuredClone(config)).data);
      const fleam = attempt(() => fs.readFileSync(path.join(out, name), 'utf8'));
      if (svgo !== fleam) {
        differ.push([name, svgo, fleam]);
      }
    }
    if (differ.length) {
      bad++;
      console.log(`${JSON.stringify(config).slice(0, 200)}: ${differ.length} differ`);
      console.log(errors.slice(0, 200));
      showDifference(...differ[0]);
    }
  }
  return bad;
};

if (values.job !== undefined) {
  process.exitCode = compare(Number(values.job));
} else {
  const start = (job) =>
    new Promise((resolve) => {
      const args = [
        '--max-old-space-size=1024',
        import.meta.filename,
        ...process.argv.slice(2),
        '--job',
        String(job),
      ];
      spawn(process.execPath, args, { stdio: 'inherit' }).on('close', (code) => resolve(code ?? 1));
    });
  const bad = await Promise.all(Array.from({ length: jobs }, (_, job) => start(job)));
  const total = bad.reduce((sum, count) => sum + count, 0);
  console.log(`${chosen.length - total}/${chosen.length} configurations identical`);
  process.exitCode = total ? 1 : 0;
}
