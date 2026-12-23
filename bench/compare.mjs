// Compares fleam with SVGO byte by byte over a folder, one plugin list at a time.
//   node bench/compare.mjs [--multipass] [--dir folder] [list ...]
// A list is plugin names joined by commas. Without lists it is preset-default.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { optimize } from 'svgo-main';
import { attempt, corpus, readFolder, runFleam, scratch, showDifference } from './lib.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    multipass: { type: 'boolean', default: false },
    dir: { type: 'string', default: corpus },
  },
});
const files = readFolder(values.dir);
const out = path.join(scratch(), 'out');
console.warn = () => {};

for (const list of positionals.length ? positionals : ['preset-default']) {
  const config = { plugins: list.split(','), multipass: values.multipass };
  const errors = runFleam(values.dir, out, config);
  const differ = [];
  let svgoBytes = 0;
  let fleamBytes = 0;
  for (const [name, text] of files) {
    const svgo = attempt(() => optimize(text, { ...config, path: name }).data);
    const fleam = attempt(() => fs.readFileSync(path.join(out, name), 'utf8'));
    svgoBytes += Buffer.byteLength(svgo);
    fleamBytes += Buffer.byteLength(fleam);
    if (svgo !== fleam) {
      differ.push([name, svgo, fleam]);
    }
  }
  const same = files.length - differ.length;
  const ratio = (fleamBytes / svgoBytes).toFixed(6);
  console.log(`${list}: ${same}/${files.length} identical, size ratio ${ratio}`);
  process.stderr.write(errors.slice(0, 600));
  differ.slice(0, 3).forEach((difference) => showDifference(...difference));
  if (differ.length) {
    process.exitCode = 1;
  }
}
