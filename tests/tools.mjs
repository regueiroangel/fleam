import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const root = path.join(import.meta.dirname, '..');
export const bin =
  process.env.BIN || path.join(root, `build/fleam${process.platform === 'win32' ? '.exe' : ''}`);

/** Runs the command; `input` goes to its standard input. */
export const run = (args, { input, cwd } = {}) => {
  const { status, stdout, stderr } = spawnSync(bin, args, { input, cwd, encoding: 'utf8' });
  return { status, stdout, stderr };
};

/** A folder holding `files`, removed when the test ends. */
export const folder = (t, files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fleam-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
};

export const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8');
