import fs from 'node:fs';
import os from 'node:os';
import { bind, SvgoParserError, VERSION } from './glue.js';

const bytes = fs.readFileSync(new URL('./fleam.wasm', import.meta.url));

export const optimize = bind(new WebAssembly.Module(bytes), os.EOL === '\r\n' ? 'crlf' : 'lf');
export { SvgoParserError, VERSION };
