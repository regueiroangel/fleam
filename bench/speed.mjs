// Times the three commands with the same work, and measures memory, output and program size.
//   node bench/speed.mjs [--plugins preset|three] [--save]
// "three" runs removeComments, cleanupNumericValues and convertPathData only. --save writes
// bench/results.json, which bench/chart.mjs draws. Takes a few minutes; close other programs first.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import zlib from 'node:zlib';
import { bin, root, scratch } from './lib.mjs';

const { values } = parseArgs({
  options: {
    plugins: { type: 'string', default: 'preset' },
    save: { type: 'boolean', default: false },
  },
});
const three = values.plugins === 'three';
const tool = (name) => path.join(root, 'tools/bin', name);
const configs = path.join(root, 'bench/three-plugins');
const svgoBin = path.join(root, 'bench/node_modules/svgo-main/bin/svgo.js');
const out = scratch();
const icon = path.join(root, 'corpus/svg/bootstrap-app-indicator-7ed9c7.svg');

const fleamConfig = three ? ['--config', path.join(configs, 'svgo.config.mjs')] : [];
const oxvgConfig = three ? ['-c', path.join(configs, 'oxvg.json')] : ['-e', 'default'];

/** The command lines for a folder. SVGO has no threads. */
const folder = (dir, threads) => ({
  fleam: [bin, '-q', '-f', dir, '-o', `${out}/fleam`, '--threads', threads, ...fleamConfig],
  oxvg: [
    tool('oxvg'),
    'optimise',
    '--quiet',
    ...oxvgConfig,
    '-o',
    `${out}/oxvg`,
    '-t',
    threads,
    '-r',
    dir,
  ],
  ...(threads === '1' && {
    svgo: ['node', svgoBin, '-q', '-f', dir, '-o', `${out}/svgo`, ...fleamConfig],
  }),
});
const single = {
  fleam: [bin, '-q', icon, '-o', `${out}/icon.svg`, ...fleamConfig],
  oxvg: [tool('oxvg'), 'optimise', '--quiet', ...oxvgConfig, '-o', `${out}/icon.svg`, icon],
  svgo: ['node', svgoBin, '-q', icon, '-o', `${out}/icon.svg`, ...fleamConfig],
};

const median = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
};

/** Median time in milliseconds. */
const time = (command, runs, warmup) => {
  const file = `${out}/times.json`;
  const args = [
    '-N',
    '-w',
    String(warmup),
    '-r',
    String(runs),
    '--export-json',
    file,
    command.join(' '),
  ];
  execFileSync(tool('hyperfine'), args, { stdio: 'ignore' });
  const { measurements } = JSON.parse(fs.readFileSync(file, 'utf8')).results[0];
  return median(measurements.map((one) => one.time_wall_clock.value * 1000));
};

/** Peak memory in megabytes. */
const memory = (command) => {
  const { stderr } = spawnSync('/usr/bin/time', ['-f', '%M', ...command], { encoding: 'utf8' });
  return (Number(stderr.trim().split('\n').pop()) * 1024) / 1e6;
};

const bytes = (dir) =>
  fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.svg'))
    .reduce((sum, name) => sum + fs.statSync(path.join(dir, name)).size, 0);

const results = { plugins: values.plugins, time: {}, memory: {}, output: {}, size: {} };
const record = (kind, label, measure, commands) => {
  results[kind][label] = {};
  for (const [name, command] of Object.entries(commands)) {
    results[kind][label][name] = Number(measure(name, command).toPrecision(4));
  }
  console.log(kind, label, results[kind][label]);
};

for (const [label, dir] of [
  ['corpus', path.join(root, 'corpus/svg')],
  ['maps', path.join(root, 'corpus/large')],
]) {
  for (const threads of ['1', '16']) {
    const commands = folder(dir, threads);
    const measure = (name, command) =>
      name === 'svgo' ? time(command, 2, 0) : time(command, 5, 1);
    record('time', `${label}, ${threads} threads`, measure, commands);
    record('memory', `${label}, ${threads} threads`, (_, command) => memory(command), commands);
  }
  results.output[label] = { input: bytes(dir) };
  for (const name of ['fleam', 'oxvg', 'svgo']) {
    results.output[label][name] = bytes(`${out}/${name}`);
    fs.rmSync(`${out}/${name}`, { recursive: true });
  }
  console.log('output', label, results.output[label]);
}
record('time', 'one icon', (name, command) => time(command, name === 'svgo' ? 15 : 100, 3), single);
record('memory', 'one icon', (_, command) => memory(command), single);

for (const [label, file] of [
  ['fleam command', bin],
  ['oxvg command', tool('oxvg')],
  ['fleam WebAssembly', path.join(root, 'build/fleam.wasm')],
  [
    'oxvg WebAssembly',
    path.join(root, 'bench/node_modules/@oxvg/wasm/dist/node/oxvg_wasm_bg.wasm'),
  ],
]) {
  const data = fs.readFileSync(file);
  results.size[label] = { raw: data.length, gzip: zlib.gzipSync(data, { level: 9 }).length };
  console.log('size', label, results.size[label]);
}

if (values.save) {
  fs.writeFileSync(path.join(root, 'bench/results.json'), `${JSON.stringify(results, null, 2)}\n`);
}
