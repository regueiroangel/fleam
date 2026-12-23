// Renders every file with resvg before and after optimizing, and compares the pixels.
//   node bench/visual.mjs [--dir folder] [--oxvg] [--tsv file]
// It fails when fleam changes an image that SVGO leaves alone, or changes it in another way.
// --oxvg also reports on oxvg's default preset. --tsv saves the numbers for every file.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import zlib from 'node:zlib';
import { corpus, root, runFleam, scratch } from './lib.mjs';

const WIDTH = '512';
/** A change counts as visible from this difference in a channel, in this share of the pixels. */
const VISIBLE = { channel: 32, share: 0.001 };

const { values } = parseArgs({
  options: {
    dir: { type: 'string', default: corpus },
    oxvg: { type: 'boolean', default: false },
    tsv: { type: 'string' },
  },
});
const temporary = scratch();
const folder = (name) => path.join(temporary, name);

runFleam(values.dir, folder('fleam'), {});
const svgo = path.join(root, 'bench/node_modules/svgo-main/bin/svgo.js');
fs.mkdirSync(folder('svgo'));
execFileSync('node', [svgo, '-q', '-f', values.dir, '-o', folder('svgo')]);
const tools = ['fleam', 'svgo'];
if (values.oxvg) {
  const args = ['optimise', '--quiet', '-e', 'default', '-o', folder('oxvg'), '-r', values.dir];
  execFileSync(path.join(root, 'tools/bin/oxvg'), args);
  tools.push('oxvg');
}

/** Renders to PNG. Resolves to an error message, or to nothing. */
const render = (from, to) =>
  new Promise((resolve) => {
    const child = spawn(path.join(root, 'tools/bin/resvg'), ['--width', WIDTH, from, to], {
      stdio: ['ignore', 'ignore', 'pipe'],
      timeout: 60_000,
    });
    let errors = '';
    child.stderr.on('data', (data) => (errors += data));
    child.on('close', (code) => resolve(code === 0 ? undefined : errors.trim() || 'failed'));
  });

const paeth = (left, up, corner) => {
  const estimate = left + up - corner;
  const byLeft = Math.abs(estimate - left);
  const byUp = Math.abs(estimate - up);
  const byCorner = Math.abs(estimate - corner);
  return byLeft <= byUp && byLeft <= byCorner ? left : byUp <= byCorner ? up : corner;
};

/** The pixels of an 8-bit PNG. */
const pixels = (file) => {
  const png = fs.readFileSync(file);
  const parts = [];
  let width;
  let height;
  let channels;
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[data[9]];
    } else if (type === 'IDAT') {
      parts.push(data);
    }
    at += length + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const data = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const from = y * (stride + 1) + 1;
    const to = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? data[to + x - channels] : 0;
      const up = y ? data[to + x - stride] : 0;
      const corner = x >= channels && y ? data[to + x - stride - channels] : 0;
      const guess = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter];
      data[to + x] = raw[from + x] + guess;
    }
  }
  return { width, height, channels, data };
};

/** The largest difference in a channel and the share of pixels that differ. */
const difference = (a, b) => {
  if (a.width !== b.width || a.height !== b.height || a.channels !== b.channels) {
    return { channel: 255, share: 1 };
  }
  let channel = 0;
  let count = 0;
  for (let at = 0; at < a.data.length; at += a.channels) {
    let most = 0;
    for (let k = 0; k < a.channels; k++) {
      most = Math.max(most, Math.abs(a.data[at + k] - b.data[at + k]));
    }
    count += most > 0;
    channel = Math.max(channel, most);
  }
  return { channel, share: count / (a.width * a.height) };
};

const names = fs
  .readdirSync(values.dir)
  .filter((name) => name.endsWith('.svg'))
  .sort();
const rows = new Map();
const compare = async (name) => {
  const before = folder(`${name}.before.png`);
  const failed = await render(path.join(values.dir, name), before);
  const original = failed ? undefined : pixels(before);
  const row = {};
  for (const tool of tools) {
    const after = folder(`${name}.${tool}.png`);
    const error = await render(path.join(folder(tool), name), after);
    row[tool] = error || failed ? { error: error ?? failed } : difference(original, pixels(after));
    fs.rmSync(after, { force: true });
  }
  fs.rmSync(before, { force: true });
  rows.set(name, row);
};
const queue = [...names];
await Promise.all(
  Array.from({ length: Math.min(4, os.availableParallelism()) }, async () => {
    while (queue.length) {
      await compare(queue.shift());
    }
  }),
);

const cells = ({ channel, share, error }) =>
  error ? ['error', error] : [channel, share.toFixed(6)];
if (values.tsv) {
  const head = ['file', ...tools.flatMap((tool) => [`${tool} channel`, `${tool} share`])];
  const lines = names.map((name) => [
    name,
    ...tools.flatMap((tool) => cells(rows.get(name)[tool])),
  ]);
  fs.writeFileSync(values.tsv, [head, ...lines].map((line) => `${line.join('\t')}\n`).join(''));
}
for (const tool of tools) {
  const list = names.map((name) => rows.get(name)[tool]);
  const same = list.filter(({ channel }) => channel === 0).length;
  const visible = list.filter(
    ({ channel, share }) => channel > VISIBLE.channel && share > VISIBLE.share,
  );
  const failed = list.filter(({ error }) => error).length;
  console.log(
    `${tool}: ${same} of ${names.length} without any change, ${visible.length} visible, ${failed} not rendered`,
  );
}
const own = names.filter((name) => {
  const { fleam, svgo } = rows.get(name);
  return cells(fleam).join() !== cells(svgo).join();
});
console.log(`${own.length} files where fleam and SVGO look different`, own.slice(0, 5));
process.exitCode = own.length ? 1 : 0;
