import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { folder, read, run } from './tools.mjs';

const RECT = '<svg><rect width="10" height="1.23456"/></svg>';
const SMALL = '<svg><path d="M0 0h10v1.235H0z"/></svg>';

test('reads standard input and writes standard output', () => {
  assert.deepEqual(run(['-'], { input: RECT }), { status: 0, stdout: SMALL, stderr: '' });
  assert.equal(run(['-i', '-', '-o', '-'], { input: RECT }).stdout, SMALL);
});

test('--string takes SVG or a data URI', () => {
  assert.equal(run(['-s', RECT]).stdout, SMALL);
  assert.equal(run([`--string=${RECT}`]).stdout, SMALL);
  const base64 = `data:image/svg+xml;base64,${Buffer.from(RECT).toString('base64')}`;
  const encoded = `data:image/svg+xml,${encodeURIComponent(RECT)}`;
  for (const uri of [base64, encoded, `data:image/svg+xml;charset=utf8,${RECT}`]) {
    assert.equal(run(['-s', uri]).stdout, SMALL);
  }
});

test('--datauri writes the three formats', () => {
  assert.equal(
    run(['-s', RECT, '--datauri', 'base64']).stdout,
    `data:image/svg+xml;base64,${Buffer.from(SMALL).toString('base64')}`,
  );
  assert.equal(
    run(['-s', RECT, '--datauri', 'enc']).stdout,
    `data:image/svg+xml,${encodeURIComponent(SMALL)}`,
  );
  assert.equal(run(['-s', RECT, '--datauri', 'unenc']).stdout, `data:image/svg+xml,${SMALL}`);
  const bad = run(['-s', RECT, '--datauri', 'zip']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /'base64', 'enc' or 'unenc'/);
});

test('rewrites its input by default and reports the change', (t) => {
  const cwd = folder(t, { 'a.svg': RECT, 'b.svg': RECT });
  const { status, stdout } = run(['a.svg', 'b.svg'], { cwd });
  assert.equal(status, 0);
  assert.equal(read(cwd, 'a.svg'), SMALL);
  assert.equal(read(cwd, 'b.svg'), SMALL);
  assert.match(stdout, /\na\.svg:\nDone in \d+ ms!\n0\.045 KiB - 15\.2% = 0\.038 KiB\n/);
});

test('--quiet reports nothing', (t) => {
  const cwd = folder(t, { 'a.svg': RECT });
  assert.equal(run(['-q', 'a.svg'], { cwd }).stdout, '');
});

test('--output names files, a folder or standard output', (t) => {
  const cwd = folder(t, { 'a.svg': RECT, 'b.svg': RECT, 'there/x': '' });
  run(['-i', 'a.svg', 'b.svg', '-o', 'new/deep/1.svg', '2.svg'], { cwd });
  assert.equal(read(cwd, 'new/deep/1.svg'), SMALL);
  assert.equal(read(cwd, '2.svg'), SMALL);
  run(['a.svg', 'b.svg', '-o', 'there'], { cwd });
  assert.equal(read(cwd, 'there/b.svg'), SMALL);
  assert.equal(run(['a.svg', '-o', '-'], { cwd }).stdout, SMALL);
  assert.equal(read(cwd, 'a.svg'), RECT);
});

test('--folder, --recursive and --exclude choose files', (t) => {
  const files = {
    'in/a.svg': RECT,
    'in/B.SVG': RECT,
    'in/skip-1.svg': RECT,
    'in/note.txt': RECT,
    'in/sub/c.svg': RECT,
  };
  const cwd = folder(t, files);
  assert.match(run(['-f', 'in', '-o', 'flat'], { cwd }).stdout, /Processing directory 'in':/);
  assert.deepEqual(fs.readdirSync(path.join(cwd, 'flat')).sort(), ['B.SVG', 'a.svg', 'skip-1.svg']);
  run(['-rq', '-f', 'in', '-o', 'deep', '--exclude', '^skip-\\d', 'B'], { cwd });
  assert.deepEqual(fs.readdirSync(path.join(cwd, 'deep'), { recursive: true }).sort(), [
    'a.svg',
    'sub',
    path.join('sub', 'c.svg'),
  ]);
  assert.equal(read(cwd, 'in/a.svg'), RECT);
});

test(
  'accepts Windows separators in names and output folders',
  { skip: process.platform !== 'win32' },
  (t) => {
    const cwd = folder(t, { 'in/a.svg': RECT, 'in/sub/b.svg': RECT });
    assert.equal(run(['-rq', '-f', 'in', '-o', 'out\\'], { cwd }).status, 0);
    assert.equal(read(cwd, 'out/a.svg'), SMALL);
    assert.equal(read(cwd, 'out/sub/b.svg'), SMALL);
    assert.equal(run(['in\\a.svg', '-q', '-o', 'nested\\dir\\c.svg'], { cwd }).status, 0);
    assert.equal(read(cwd, 'nested/dir/c.svg'), SMALL);
  },
);

test('a folder without SVG files is an error', (t) => {
  const cwd = folder(t, { 'in/a.txt': '' });
  const { status, stderr } = run(['-f', 'in'], { cwd });
  assert.equal(status, 1);
  assert.match(stderr, /No SVG files have been found in 'in' directory/);
});

test('--precision applies to every plugin and stays between 0 and 20', () => {
  assert.equal(run(['-s', RECT, '-p', '1']).stdout, SMALL.replace('1.235', '1.2'));
  assert.equal(run(['-s', RECT, '-p0']).stdout, SMALL.replace('1.235', '1'));
  assert.equal(run(['-s', RECT, '-p', '-3']).stdout, SMALL.replace('1.235', '1'));
  assert.equal(run(['-s', RECT, '-p', '9']).stdout, SMALL.replace('1.235', '1.23456'));
  assert.equal(run(['-s', RECT, '-p', '99']).stdout, run(['-s', RECT, '-p', '20']).stdout);
  assert.equal(run(['-s', RECT, '-p', 'x']).status, 1);
});

test('--pretty, --indent, --eol and --final-newline shape the text', () => {
  assert.equal(
    run(['-s', RECT, '--pretty', '--indent', '1', '--eol', 'crlf']).stdout,
    '<svg>\r\n <path d="M0 0h10v1.235H0z"/>\r\n</svg>\r\n',
  );
  assert.equal(run(['-s', RECT, '--final-newline']).stdout, `${SMALL}\n`);
  assert.equal(run(['-s', RECT, '--eol', 'cr']).status, 1);
  assert.equal(run(['-s', RECT, '--indent', 'x']).status, 1);
});

test('--multipass repeats while the file shrinks', () => {
  const nested = '<svg><g><g fill="red"><g><path d="M0 0h1"/></g></g></g><g/></svg>';
  assert.ok(run(['-s', nested, '--multipass']).stdout.length <= run(['-s', nested]).stdout.length);
});

test('errors name the place and do not stop the other files', (t) => {
  const cwd = folder(t, {
    'bad.svg': '<svg>\n  <rect x="0" y="0" width=10" height="20" />\n</svg>\n',
    'good.svg': RECT,
  });
  const { status, stderr } = run(['bad.svg', 'good.svg'], { cwd });
  assert.equal(status, 1);
  assert.equal(
    stderr,
    'SvgoParserError: bad.svg:2:27: Unquoted attribute value\n\n  1 | <svg>\n> 2 |   <rect x="0" y="0" width=10" height="20" />\n    |                           ^\n  3 | </svg>\n  4 | \n\n',
  );
  assert.equal(read(cwd, 'good.svg'), SMALL);
  assert.match(run(['none.svg'], { cwd }).stderr, /no such file or directory 'none\.svg'/);
});

test('unknown options and missing values are errors', () => {
  assert.match(run(['--nope']).stderr, /unknown option '--nope'/);
  assert.match(run(['-z']).stderr, /unknown option '-z'/);
  assert.match(run(['--config']).stderr, /argument missing/);
  assert.equal(run(['--nope']).status, 1);
});

test('--version, --help and --show-plugins', () => {
  assert.match(run(['--version']).stdout, /^\d+\.\d+\.\d+\n$/);
  assert.match(run(['--help']).stdout, /--final-newline/);
  assert.match(
    run(['--no-color', '--show-plugins']).stdout,
    /^Currently available plugins:\n \[ removeDoctype \]/,
  );
});
