// Times the libraries inside Node.js with the default preset: SVGO, oxvg's WebAssembly package and
// fleam's npm package.
//   node bench/wasm.mjs [--rounds n] [--dir folder]
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { optimize as svgo } from 'svgo-main';
import { corpus, readFolder, root } from './lib.mjs';

const { values } = parseArgs({
  options: {
    rounds: { type: 'string', default: '3' },
    dir: { type: 'string', default: corpus },
  },
});
const files = readFolder(values.dir);
const require = createRequire(import.meta.url);

/** Loads a library and times it together with its first call. */
const load = (name, id, method) => {
  const start = performance.now();
  const library = require(id);
  library[method](files[0][1]);
  console.log(`${name}: load and first call ${(performance.now() - start).toFixed(1)} ms`);
  return library;
};
const fleam = load('fleam', path.join(root, 'npm/index.cjs'), 'optimize');
const oxvg = load('oxvg', '@oxvg/wasm', 'optimise');

const tools = {
  fleam: (text) => fleam.optimize(text).data,
  oxvg: (text) => oxvg.optimise(text),
  svgo: (text) => svgo(text).data,
};

const differ = files.filter(([, text]) => tools.fleam(text) !== tools.svgo(text));
console.log(`${files.length - differ.length}/${files.length} identical to SVGO`);
process.exitCode = differ.length ? 1 : 0;

const times = Object.fromEntries(Object.keys(tools).map((name) => [name, []]));
for (let round = 0; round < Number(values.rounds); round++) {
  for (const [name, run] of Object.entries(tools)) {
    const start = performance.now();
    for (const [, text] of files) {
      run(text);
    }
    times[name].push(performance.now() - start);
  }
}
for (const [name, list] of Object.entries(times)) {
  list.sort((a, b) => a - b);
  console.log(
    `${name}: median ${list[list.length >> 1].toFixed(0)} ms, fastest ${list[0].toFixed(0)} ms`,
  );
}
