// SVGO's own plugin tests, for the command and for the npm package.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { optimize } from '../npm/index.js';
import { folder, read, run } from './tools.mjs';

const dir = path.join(import.meta.dirname, 'fixtures');

for (const file of fs.readdirSync(dir)) {
  const name = file.split('.')[0];
  const items = read(dir, file)
    .trim()
    .split(/\s*===\s*/);
  const [input, expected, params] = (items.length === 2 ? items[1] : items[0]).split(/\s*@@@\s*/);
  const config = {
    plugins: [{ name, params: params ? JSON.parse(params) : {} }],
    js2svg: { pretty: true },
  };
  // SVGO also checks that a second run changes nothing, except here.
  const rounds = name === 'convertTransform' ? 1 : 2;

  test(`${file} in WebAssembly`, () => {
    let data = input;
    for (let i = 0; i < rounds; i++) {
      data = optimize(data, config).data;
      assert.equal(data.trim(), expected);
    }
  });

  test(`${file} on the command line`, (t) => {
    const cwd = folder(t, { 'c.json': JSON.stringify(config) });
    let data = input;
    for (let i = 0; i < rounds; i++) {
      const { stdout, stderr } = run(['--config', 'c.json', '-'], { input: data, cwd });
      assert.equal(stderr, '');
      data = stdout;
      assert.equal(data.trim(), expected);
    }
  });
}
