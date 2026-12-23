// What the comparison scripts share.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const root = path.join(import.meta.dirname, '..');
export const bin = process.env.BIN || path.join(root, 'build/fleam');
export const corpus = path.join(root, 'corpus/svg');

/** The .svg files of a folder as [name, text] pairs. */
export const readFolder = (dir) =>
  fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.svg'))
    .sort()
    .map((name) => [name, fs.readFileSync(path.join(dir, name), 'utf8')]);

/** A folder in memory where the system has one, removed on exit. */
export const scratch = () => {
  const parent = fs.existsSync('/dev/shm') ? '/dev/shm' : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(parent, 'fleam-'));
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

/** Optimizes `dir` with the command into `out`, which is emptied first. Returns what it printed. */
export const runFleam = (dir, out, config, ...options) => {
  const file = `${out}.json`;
  fs.writeFileSync(file, JSON.stringify(config));
  fs.rmSync(out, { recursive: true, force: true });
  const args = ['-q', '-f', dir, '-o', out, '--config', file, ...options];
  return spawnSync(bin, args, { encoding: 'utf8' }).stderr;
};

/** The text `run` returns, or its error as text. */
export const attempt = (run) => {
  try {
    return run();
  } catch (error) {
    return `ERROR ${error.message}`;
  }
};

/** Prints the first place where two outputs differ. */
export const showDifference = (name, svgo, fleam) => {
  let at = 0;
  while (svgo[at] === fleam[at]) {
    at++;
  }
  const near = (text) => JSON.stringify(text.slice(Math.max(0, at - 60), at + 80));
  console.log(`    ${name}\n      svgo  ${near(svgo)}\n      fleam ${near(fleam)}`);
};
