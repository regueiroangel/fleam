// Everything the Node.js and browser entry points share: turning a configuration into text the
// WebAssembly module reads, calling it, and shaping errors as SVGO does.

export const VERSION = '0.1.0';

const PRESET_DEFAULT = new Set(
  'removeDoctype removeXMLProcInst removeComments removeDeprecatedAttrs removeMetadata removeEditorsNSData cleanupAttrs mergeStyles inlineStyles minifyStyles cleanupIds removeUselessDefs cleanupNumericValues convertColors removeUnknownsAndDefaults removeNonInheritableGroupAttrs removeUselessStrokeAndFill cleanupEnableBackground removeHiddenElems removeEmptyText convertShapeToPath convertEllipseToCircle moveElemsAttrsToGroup moveGroupAttrsToElems collapseGroups convertPathData convertTransform removeEmptyAttrs removeEmptyContainers mergePaths removeUnusedNS sortAttrs sortDefsChildren removeDesc'.split(
    ' ',
  ),
);

const PARSE_ERROR = 1n << 62n;
const CONFIG_ERROR = 1n << 61n;

/** Memory never shrinks, so an instance that has grown past this is replaced after its call. */
const LARGE_MEMORY = 256 * 1024 * 1024;

export class SvgoParserError extends Error {
  constructor(message, line, column, source, file) {
    super(message);
    this.name = 'SvgoParserError';
    this.message = `${file || '<input>'}:${line}:${column}: ${message}`;
    this.reason = message;
    this.line = line;
    this.column = column;
    this.source = source;
  }

  toString() {
    const lines = this.source.split(/\r?\n/);
    const startLine = Math.max(this.line - 3, 0);
    const endLine = Math.min(this.line + 2, lines.length);
    const width = String(endLine).length;
    const startColumn = Math.max(this.column - 54, 0);
    const endColumn = Math.max(this.column + 20, 80);
    const code = lines
      .slice(startLine, endLine)
      .map((line, index) => {
        const slice = line.slice(startColumn, endColumn);
        const before = startColumn === 0 ? '' : startColumn > line.length - 1 ? ' ' : '…';
        const after = endColumn < line.length - 1 ? '…' : '';
        const number = startLine + 1 + index;
        const gutter = ` ${String(number).padStart(width)} | `;
        if (number !== this.line) {
          return ` ${gutter}${before}${slice}${after}`;
        }
        const pad = (before + line.slice(startColumn, this.column - 1)).replace(/[^\t]/g, ' ');
        return `>${gutter}${before}${slice}${after}\n ${gutter.replace(/[^|]/g, ' ')}${pad}^`;
      })
      .join('\n');
    return `${this.name}: ${this.message}\n\n${code}\n`;
  }
}

/**
 * Writes a configuration value as a JavaScript literal, which can say more than JSON: regular
 * expressions and undefined.
 */
const toLiteral = (value, path, parents) => {
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'number':
      return Number.isNaN(value) ? 'undefined' : String(value);
    case 'boolean':
    case 'undefined':
      return String(value);
    case 'object':
      break;
    default:
      throw Error(
        path.endsWith('.fn')
          ? `${path} is a custom plugin: fleam cannot run JavaScript plugins, use SVGO for them`
          : `${path} is a ${typeof value}: fleam configurations only take plain values`,
      );
  }
  if (value === null) {
    return 'null';
  }
  if (value instanceof RegExp) {
    return String(value);
  }
  if (parents.includes(value)) {
    throw Error(`${path} refers to itself`);
  }
  const inside = [...parents, value];
  if (Array.isArray(value)) {
    return `[${Array.from(value, (v, i) => toLiteral(v, `${path}[${i}]`, inside)).join()}]`;
  }
  return `{${Object.keys(value)
    .map((key) => `${JSON.stringify(key)}:${toLiteral(value[key], `${path}.${key}`, inside)}`)
    .join()}}`;
};

/** Prints the warnings SVGO prints about a configuration. */
const warn = (config) => {
  if (!Array.isArray(config.plugins)) {
    return;
  }
  if (config.plugins.some((plugin) => plugin == null)) {
    console.warn(
      'Warning: plugins list includes null or undefined elements, these will be ignored.',
    );
  }
  for (const plugin of config.plugins) {
    if (plugin?.name !== 'preset-default') {
      continue;
    }
    for (const name of Object.keys(plugin.params?.overrides ?? {})) {
      if (!PRESET_DEFAULT.has(name)) {
        console.warn(
          `You are trying to configure ${name} which is not part of preset-default.\n` +
            `Try to put it before or after, for example\n\n` +
            `plugins: [\n  {\n    name: 'preset-default',\n  },\n  '${name}'\n]\n`,
        );
      }
    }
  }
};

/**
 * Makes `optimize()` out of a compiled module.
 *
 * @param {WebAssembly.Module} module
 * @param {string} eol Default for `js2svg.eol`.
 */
export const bind = (module, eol) => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let wasm;

  const start = () => {
    wasm = new WebAssembly.Instance(module, {}).exports;
    wasm.__wasm_call_ctors();
  };

  const call = (input, config) => {
    if (wasm == null) {
      start();
    }
    const size = input.length * 3 + 16;
    const from = wasm.blood_alloc(size, 16) >>> 0;
    const { written } = encoder.encodeInto(input, new Uint8Array(wasm.memory.buffer, from, size));
    const configBytes = encoder.encode(config);
    const configSize = configBytes.length + 16;
    const configAt = wasm.blood_alloc(configSize, 16) >>> 0;
    new Uint8Array(wasm.memory.buffer, configAt, configSize).set(configBytes);
    let room = written + 1024;
    for (;;) {
      const to = wasm.blood_alloc(room, 16) >>> 0;
      const answer = BigInt.asUintN(
        64,
        BigInt(wasm.fleam_optimize(from, written, configAt, configBytes.length, to, room)),
      );
      const length = Number(answer & (CONFIG_ERROR - 1n));
      const fits = length <= room;
      const text = fits ? decoder.decode(new Uint8Array(wasm.memory.buffer, to, length)) : '';
      wasm.blood_free(to, room);
      if (!fits) {
        room = length;
        continue;
      }
      wasm.blood_free(configAt, configSize);
      wasm.blood_free(from, size);
      if (wasm.memory.buffer.byteLength > LARGE_MEMORY) {
        wasm = undefined;
      }
      return { text, answer };
    }
  };

  const optimize = (input, config) => {
    if (config == null) {
      config = {};
    }
    if (typeof config !== 'object') {
      throw Error('Config should be an object');
    }
    const { path, plugins, multipass, floatPrecision, js2svg, datauri } = config;
    warn(config);
    const literal = toLiteral(
      { plugins, multipass, floatPrecision, js2svg: { eol, ...js2svg }, datauri },
      'config',
      [],
    );
    const source = String(input);
    let result;
    try {
      result = call(source, literal);
    } catch (error) {
      // The instance may be left halfway through anything.
      wasm = undefined;
      throw Error(`fleam failed on ${path || '<input>'}: ${error.message}`, { cause: error });
    }
    if (result.answer & PARSE_ERROR) {
      const [, line, column, reason] = /^(\d+) (\d+) ([^]*)$/.exec(result.text);
      throw new SvgoParserError(reason, Number(line), Number(column), source, path);
    }
    if (result.answer & CONFIG_ERROR) {
      throw Error(result.text);
    }
    return { data: result.text };
  };

  return optimize;
};
