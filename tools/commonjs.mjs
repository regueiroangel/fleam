// Writes npm/index.cjs: glue.js and index.js as one CommonJS file.
import fs from 'node:fs';
import path from 'node:path';

const npm = path.join(import.meta.dirname, '../npm');
const read = (name) => fs.readFileSync(path.join(npm, name), 'utf8');

/** Replaces text that must be there, so that a change in the sources cannot go unnoticed. */
const swap = (text, pattern, replacement) => {
  if (typeof pattern === 'string' ? !text.includes(pattern) : text.search(pattern) < 0) {
    throw Error(`npm/index.js or npm/glue.js no longer has ${pattern}`);
  }
  return text.replace(pattern, replacement);
};

const glue = swap(read('glue.js'), /^export (const|class) /gm, '$1 ');

let index = read('index.js');
index = swap(index, /^import .* from '\.\/glue\.js';\n/m, '');
index = swap(index, /^import (\w+) from '(.*)';$/gm, "const $1 = require('$2');");
index = swap(
  index,
  "new URL('./fleam.wasm', import.meta.url)",
  "require('node:path').join(__dirname, 'fleam.wasm')",
);
index = swap(index, /^export const /m, 'const ');
index = swap(index, /^export \{(.*)\};$/m, 'module.exports = { optimize,$1};');

fs.writeFileSync(path.join(npm, 'index.cjs'), `'use strict';\n${glue}\n${index}`);
