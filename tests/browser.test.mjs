// npm/browser.js in a real browser. Set CHROME to a Chrome or Chromium program to run it.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { folder, root } from './tools.mjs';

// The page sends its result back to the server that the test runs.
const PAGE = `<!doctype html><meta charset="utf-8"><script type="module">
let result;
try {
  const { optimize, SvgoParserError } = await import('/npm/browser.js');
  const { data } = optimize('<svg><text>é</text><rect width="10.0004" height="5" fill="#ff0000"/></svg>');
  result = { data };
  try {
    optimize('<svg>\\n<a');
  } catch (error) {
    result.line = error instanceof SvgoParserError && error.line;
  }
} catch (error) {
  result = { error: String(error) };
}
await fetch('/result', { method: 'POST', body: JSON.stringify(result) });
</script>`;
const TYPES = { '.js': 'text/javascript', '.wasm': 'application/wasm' };

const options = { skip: !process.env.CHROME && 'CHROME is not set', timeout: 60_000 };
test('runs in a browser', options, async (t) => {
  const { promise, resolve } = Promise.withResolvers();
  const server = http.createServer(async (request, response) => {
    if (request.url === '/') {
      response.setHeader('content-type', 'text/html');
      response.end(PAGE);
    } else if (request.url === '/result') {
      const parts = await request.toArray();
      response.end();
      resolve(JSON.parse(Buffer.concat(parts)));
    } else if (/^\/npm\/[\w.-]+$/.test(request.url) && fs.existsSync(root + request.url)) {
      response.setHeader('content-type', TYPES[path.extname(request.url)] ?? 'text/plain');
      response.end(fs.readFileSync(root + request.url));
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));

  const browser = spawn(
    process.env.CHROME,
    [
      '--headless',
      '--no-sandbox',
      `--user-data-dir=${folder(t, {})}`,
      '--remote-debugging-port=0',
      `http://127.0.0.1:${server.address().port}/`,
    ],
    { stdio: 'ignore' },
  );
  t.after(async () => {
    const closed = new Promise((done) => browser.on('close', done));
    browser.kill();
    await closed;
    server.closeAllConnections();
    server.close();
  });

  assert.deepEqual(await promise, {
    data: '<svg><text>é</text><path fill="red" d="M0 0h10v5H0z"/></svg>',
    line: 2,
  });
});
