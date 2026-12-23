// Configuration files, which are read without running them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { folder, run } from './tools.mjs';

const INPUT = '<svg><!--a--><desc>b</desc><rect id="k" width="1" height="1.23456"/></svg>';
const apply = (t, name, text, args = ['--config', name]) =>
  run([...args, '-s', INPUT], { cwd: folder(t, { [name]: text }) });

const good = {
  'an ES module': ['x.mjs', `export default { plugins: ['removeComments'] };`],
  'a CommonJS module': ['x.cjs', `'use strict';\nmodule.exports = { plugins: ['removeComments'] }`],
  JSON: ['x.json', `{ "plugins": ["removeComments"] }`],
  'constants, spreads, comments and trailing commas': [
    'x.js',
    `// one\nconst names = ["removeComments",];\nconst extra = { multipass: !1 }, pretty = false;\n/** @type {import('svgo').Config} */\nconst config = ({ ...extra, js2svg: { pretty, }, 'plugins': [...names, ], });\nexport default config;\n`,
  ],
  'numbers, escapes and templates': [
    'x.js',
    `export default { floatPrecision: 0x3, plugins: [\`remove\\x43omments\`, { name: "clean\\u0075pNumericValues", params: { floatPrecision: +1_0 } }] }`,
  ],
  'a regular expression': [
    'x.js',
    `export default { plugins: [{ name: 'removeComments', params: { preservePatterns: [/^B/i, /[/]x{2,3}$/] } }] }`,
  ],
};
for (const [what, [name, text]] of Object.entries(good)) {
  test(`reads ${what}`, (t) => {
    const { stdout, stderr } = apply(t, name, text);
    assert.equal(stderr, '');
    assert.ok(stdout.startsWith('<svg><desc>b</desc><rect id="k"'), stdout);
  });
}

const refused = {
  'an import': [
    `import x from 'y';\nexport default {}`,
    /^x\.js:1:1: import: the configuration is read without running JavaScript/,
  ],
  'an arrow function': [
    `export default {\n  plugins: [{ name: 'a', fn: () => ({}) }] }`,
    /^x\.js:2:30: a function:/,
  ],
  'an arrow function with parameters': [
    `export default { plugins: [{ name: 'a', fn: (a, { b }) => 1 }] }`,
    /^x\.js:1:45: a function:/,
  ],
  'a method': [
    `export default { plugins: [{ name: 'a', fn() {} }] }`,
    /^x\.js:1:41: a function \(`fn`\):/,
  ],
  'a function': [`export default { plugins: [{ name: 'a', fn: function () {} }] }`, /a function:/],
  'an environment variable': [
    `export default { multipass: process.env.CI }`,
    /^x\.js:1:29: `process`, which is not a constant this file defines/,
  ],
  'a call': [`const a = { b: 1 };\nexport default a()`, /^x\.js:2:17: a call:/],
  require: [`module.exports = require('./y')`, /`require`/],
  'a member': [`const a = { b: {} };\nexport default a.b`, /reading a member of a value/],
  'an operator': [`export default { floatPrecision: 1 + 1 }`, /an operator/],
  'a template with an expression': [
    "const a = 'b';\nexport default { plugins: [`${a}`] }",
    /a template with an expression/,
  ],
  'a computed key': [`const a = 'b';\nexport default { [a]: 1 }`, /a computed key/],
  'a later change': [
    `const c = {};\nc.multipass = true;\nexport default c`,
    /^x\.js:2:1: a statement that is not a constant or an export:/,
  ],
  'a missing export': [`const a = 1`, /nothing is exported/],
  'an export that is not an object': [`export default []`, /Invalid config file/],
  'broken syntax': [`export default { a: 1 b: 2 }`, /^x\.js:1:23: expected , or \}/],
  'a plugin outside the preset': [
    `export default { plugins: ['removeViewBox'] }`,
    /"removeViewBox" is not in fleam/,
  ],
  'an unknown plugin': [
    `export default { plugins: ['nope'] }`,
    /Unknown builtin plugin "nope" specified/,
  ],
  'a wrong value': [
    `export default { plugins: [{ name: 'cleanupNumericValues', params: { floatPrecision: 'a' } }] }`,
    /cleanupNumericValues: `floatPrecision` must be a whole number from 0 to 20/,
  ],
  'an unsupported regular expression': [
    `export default { plugins: [{ name: 'removeComments', params: { preservePatterns: [/(?=a)/] } }] }`,
    /lookahead/,
  ],
  'custom output': [
    `export default { js2svg: { attrStart: '=' } }`,
    /`attrStart` cannot be changed/,
  ],
};
for (const [what, [text, message]] of Object.entries(refused)) {
  test(`refuses ${what}`, (t) => {
    const { status, stdout, stderr } = apply(t, 'x.js', text);
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.match(stderr, message);
  });
}

test('finds the closest svgo.config.* above the working directory', (t) => {
  const cwd = folder(t, {
    'svgo.config.mjs': `export default { plugins: ['removeComments'] }`,
    'a/b/x': '',
    'c/svgo.config.cjs': `module.exports = { plugins: [] }`,
    'c/d/x': '',
  });
  assert.ok(!run(['-s', INPUT], { cwd: `${cwd}/a/b` }).stdout.includes('<!--'));
  assert.equal(run(['-s', INPUT], { cwd: `${cwd}/c/d` }).stdout, INPUT);
});

test('the command line wins over the file', (t) => {
  const cwd = folder(t, {
    'svgo.config.js': `export default { floatPrecision: 4, plugins: ['cleanupNumericValues'] }`,
  });
  assert.match(run(['-s', INPUT], { cwd }).stdout, /1\.2346/);
  assert.match(run(['-s', INPUT, '-p', '1'], { cwd }).stdout, /"1\.2"/);
});

test('warns about overrides outside the preset, as SVGO does', (t) => {
  const { status, stderr } = apply(
    t,
    'x.js',
    `export default { plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }] }`,
  );
  assert.equal(status, 0);
  assert.match(stderr, /removeViewBox which is not part of preset-default/);
});

test('--config takes only the formats it can read', (t) => {
  assert.match(apply(t, 'x.ts', 'export default {}').stderr, /only \.js, \.mjs, \.cjs and \.json/);
  assert.match(run(['--config', 'none.js', '-s', INPUT]).stderr, /no such file/);
});
