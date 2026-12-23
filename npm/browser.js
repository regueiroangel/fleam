import { bind, SvgoParserError, VERSION } from './glue.js';

const response = await fetch(new URL('./fleam.wasm', import.meta.url));
if (!response.ok) {
  throw Error(`Cannot load ${response.url}: ${response.status}`);
}

export const optimize = bind(await WebAssembly.compile(await response.arrayBuffer()), 'lf');
export { SvgoParserError, VERSION };
