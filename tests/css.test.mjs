// Style minification, with the results of CSSO, and matching, with those of css-select.
import assert from 'node:assert/strict';
import test from 'node:test';
import { optimize } from '../npm/index.js';

const attr = (css) =>
  /style="([^"]*)"/
    .exec(optimize(`<svg><g style='${css}'/></svg>`, { plugins: ['minifyStyles'] }).data)[1]
    .replaceAll('&quot;', '"');
const sheet = (css, body = '<g class="a b c d" id="x"/>', params = { usage: false }) =>
  /<style>(?:<!\[CDATA\[)?([^]*?)(?:\]\]>)?<\/style>/.exec(
    optimize(`<svg><style><![CDATA[${css}]]></style>${body}</svg>`, {
      plugins: [{ name: 'minifyStyles', params }],
    }).data,
  )?.[1];

const declarations = {
  'color:red;;fill:RED;fill:blue': 'color:red;fill:#00f',
  'margin:0% 0 0px': 'margin:0',
  'color:rgb(0%,10%,0%)': 'color:#001a00',
  'border:none;font:normal 12px/normal a': 'border:0;font:12px a',
  'fill:url(#a) red': 'fill:url(#a)red',
  'stop-color:Black': 'stop-color:Black',
  'font-family:"Open Sans","a b";x:url("a b.png");y:url( c.png )':
    'font-family:"Open Sans","a b";x:url(a\\ b.png);y:url(c.png)',
  'stroke-dasharray:0%, 0px': 'stroke-dasharray:0%,0',
  'box-shadow:0% 0 black': 'box-shadow:0 0#000',
  'stroke-width:0%': 'stroke-width:0%',
  'letter-spacing:0%': 'letter-spacing:0',
  'border-width:0% inherit': 'border-width:0%inherit',
  'content:"\\201C";quotes:""': 'content:"“";quotes:""',
  'COLOR:black': 'COLOR:#000',
  'color:black\\9': 'color:black\\9',
  'foo;color:red': 'foo;color:red',
};
for (const [from, to] of Object.entries(declarations)) {
  test(`minifies ${from}`, () => assert.equal(attr(from), to));
}

const sheets = {
  '.a{fill:red}.b{fill:red}.c{x:y}': '.a,.b{fill:red}.c{x:y}',
  '@media print{.a{x:y}}@media print{.b{x:y}}': '@media print{.a,.b{x:y}}',
  'a>b , c  d{e:f}': 'a>b,c d{e:f}',
  '/*! x */a{b:c}': '/*! x */\na{b:c}',
  // SVGO deletes these; dropping a rule because its query is new would change the image.
  '@media (width>=600px){.a{fill:red}}': '@media (width>=600px){.a{fill:red}}',
};
for (const [from, to] of Object.entries(sheets)) {
  test(`minifies ${from}`, () => assert.equal(sheet(from), to));
}

test('drops the selectors nothing uses', () => {
  assert.equal(sheet('.a{x:y}.zz{x:z}#x{x:w}#q{x:v}rect{x:u}', undefined, {}), '.a{x:y}#x{x:w}');
  assert.equal(sheet('.zz{x:y}', undefined, {}), undefined);
});

const inline = (css, body) =>
  optimize(`<svg><style>${css}</style>${body}</svg>`, { plugins: ['inlineStyles'] }).data;

test('inlines rules by specificity and drops what they matched', () => {
  assert.equal(
    inline('.a{fill:red}#i{fill:blue}', '<g id="i" class="a"/>'),
    '<svg><g style="fill:blue"/></svg>',
  );
  assert.equal(
    inline('.a{fill:red}.b{x:y}', '<g class="a b" style="fill:green"/><g class="b"/>'),
    '<svg><style>.b{x:y}</style><g class="b" style="fill:green"/><g class="b"/></svg>',
  );
  assert.equal(
    inline('g:first-of-type&gt;a:nth-child(2n){x:y}', '<g><a/><a/></g>'),
    '<svg><g><a/><a style="x:y"/></g></svg>',
  );
});

test('leaves rules for states and unknown selectors alone', () => {
  for (const css of [
    '.a:hover{x:y}',
    '@media print{.a{x:y}}',
    '.a::before{x:y}',
    '.a:foo(b){x:y}',
  ]) {
    assert.equal(inline(css, '<g class="a"/>'), `<svg><style>${css}</style><g class="a"/></svg>`);
  }
});

test('never takes :not(.a) for .a, as SVGO does', () => {
  const svg =
    '<svg><style>rect:not(.a){opacity:0}</style><rect class="a" width="1" height="1"/><g id="b"/></svg>';
  assert.match(optimize(svg, { plugins: ['removeHiddenElems'] }).data, /<rect class="a"/);
});
