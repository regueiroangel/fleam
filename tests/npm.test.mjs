// The npm package as a replacement for SVGO's optimize().
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import * as esm from '../npm/index.js';

const cjs = createRequire(import.meta.url)('../npm/index.cjs');
const { optimize, SvgoParserError } = esm;
const INPUT =
  '<svg viewBox="0 0 120 120"><desc>Created with love</desc><!--k--><circle fill="#ff0000" cx="60.444444" cy="60" r="50"/></svg>';

test('both module systems export the same API', () => {
  assert.deepEqual(Object.keys(esm).sort(), Object.keys(cjs).sort());
  assert.equal(cjs.optimize(INPUT).data, optimize(INPUT).data);
});

test('uses preset-default without a configuration', () => {
  const expected =
    '<svg viewBox="0 0 120 120"><circle cx="60.444" cy="60" r="50" fill="red"/></svg>';
  for (const config of [
    undefined,
    null,
    {},
    { plugins: undefined },
    { plugins: ['preset-default'] },
  ]) {
    assert.deepEqual(optimize(INPUT, config), { data: expected });
  }
});

test('takes precision, overrides, output options and data URIs', () => {
  const preset = (params) => ({
    plugins: [{ name: 'preset-default', params }],
    js2svg: { pretty: true, indent: 2 },
  });
  assert.match(optimize(INPUT, { floatPrecision: 1 }).data, /60\.4"/);
  assert.match(optimize(INPUT, preset({ floatPrecision: 4 })).data, /\n {2}<circle cx="60\.4444"/);
  assert.match(
    optimize(
      INPUT,
      preset({
        floatPrecision: 4,
        overrides: { cleanupNumericValues: { floatPrecision: 5 }, convertColors: false },
      }),
    ).data,
    /60\.44444.*#ff0000/,
  );
  assert.ok(optimize(INPUT, { datauri: 'base64' }).data.startsWith('data:image/svg+xml;base64,'));
  assert.ok(optimize(INPUT, { js2svg: { finalNewline: true, eol: 'crlf' } }).data.endsWith('\r\n'));
});

test('keeps what a RegExp matches', () => {
  assert.match(
    optimize(INPUT, {
      plugins: [{ name: 'removeComments', params: { preservePatterns: [/^K$/i] } }],
    }).data,
    /<!--k-->/,
  );
});

test('does not change the configuration', () => {
  const config = Object.freeze({
    plugins: Object.freeze([Object.freeze({ name: 'preset-default', params: Object.freeze({}) })]),
  });
  optimize(INPUT, config);
});

test('throws SvgoParserError with its details', () => {
  assert.throws(
    () => optimize('<svg>\n<g>é</svg>', { path: 'a.svg' }),
    (error) => {
      assert.ok(error instanceof SvgoParserError);
      assert.equal(error.name, 'SvgoParserError');
      assert.equal(error.message, 'a.svg:2:10: Unexpected close tag');
      assert.deepEqual([error.line, error.column, error.reason], [2, 10, 'Unexpected close tag']);
      assert.match(String(error), /> 2 \| <g>é<\/svg>\n {4}\| {10}\^/);
      return true;
    },
  );
});

test('refuses what it cannot do', () => {
  assert.throws(() => optimize(INPUT, 'x'), /Config should be an object/);
  assert.throws(() => optimize(INPUT, { plugins: {} }), /`plugins` property must be an array/);
  assert.throws(
    () => optimize(INPUT, { plugins: [{ name: 'mine', fn: () => ({}) }] }),
    /config\.plugins\[0\]\.fn is a custom plugin/,
  );
  assert.throws(() => optimize(INPUT, { plugins: ['prefixIds'] }), /"prefixIds" is not in fleam/);
  assert.throws(
    () => optimize(INPUT, { plugins: ['nope'] }),
    /Unknown builtin plugin "nope" specified/,
  );
  assert.throws(
    () => optimize(INPUT, { js2svg: { encodeEntity: (c) => c } }),
    /config\.js2svg\.encodeEntity is a function/,
  );
});

test('works after an error, on large input and when the output outgrows the input', () => {
  assert.throws(() => optimize('<svg'));
  const many = `<svg>${'<g fill="red"><path d="M0 0h1"/><path d="M5 5h1"/></g>'.repeat(20000)}</svg>`;
  assert.ok(optimize(many).data.length < many.length);
  const deep = `<svg>${'<g>'.repeat(200)}<a/>${'</g>'.repeat(200)}</svg>`;
  assert.ok(
    optimize(deep, { plugins: [], js2svg: { pretty: true, indent: 20 } }).data.length >
      deep.length * 10,
  );
});

test('keeps text outside ASCII', () => {
  assert.equal(
    optimize('<svg><text>日本 é 😀</text></svg>').data,
    '<svg><text>日本 é 😀</text></svg>',
  );
});
