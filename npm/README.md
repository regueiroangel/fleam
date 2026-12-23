# fleam

[SVGO](https://github.com/svg/svgo)'s default preset in WebAssembly. The same `optimize()` and the same output, about eight times faster inside Node.js.

```js
import { optimize } from 'fleam';

const { data } = optimize(svg, { path: 'icon.svg', multipass: true });
```

`require('fleam')` works too. In a browser, import `fleam/browser`: it loads `fleam.wasm` from the folder it is in. Bundlers choose it through the `browser` condition.

## What works

- The 34 plugins of `preset-default`, alone or through the preset, with SVGO's parameters and `overrides`
- `multipass`, `floatPrecision`, `js2svg`, `datauri` and `path`
- `SvgoParserError`, with `reason`, `line`, `column` and `source`

## What does not

- Other SVGO plugins and custom plugins: they throw an error that names the plugin
- `loadConfig` and SVGO's other exports
- Regular expressions with lookaround, backreferences or `\p{…}`

[Full list of differences](https://github.com/regueiroangel/fleam/blob/main/docs/compatibility.md) · [Benchmarks](https://github.com/regueiroangel/fleam/blob/main/docs/benchmarks.md) · MIT license
