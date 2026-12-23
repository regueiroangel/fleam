# How it works

```
text ── parse ── tree ── plugin ── plugin ── … ── stringify ── text
                  └────────── again with multipass ──────────┘
```

| Folder | Contents |
| --- | --- |
| `core/` | The optimizer. A library without access to files or the network |
| `cli/` | The command: options, files, threads, messages |
| `wasm/` | The WebAssembly boundary, a single function |
| `npm/` | The JavaScript around the module: `optimize()` and its types |
| `tests/` | Tests of the built command and package, in JavaScript |
| `bench/`, `corpus/` | Comparisons with SVGO and oxvg |

## The core

**The tree is flat.** `doc.blood` keeps nodes and attributes as small fixed-size records in vectors. They refer to each other by index, and to text as an offset and a length in one buffer. New text is added at the end of that buffer. Parsing a file therefore allocates a handful of vectors, not an object per node.

**Names are numbers.** SVGO's element, attribute and property names are in a table generated from its source by `tools/gen/names.mjs`. Comparing two names compares two integers.

**Paths are parsed once.** `convertPathData`, `mergePaths` and the shape plugins share a cache of parsed paths (`path_data.blood`).

**Storage is reused.** A `Worker` owns the tree, the caches and the output buffer. Each thread has one and uses it for all its files.

**Numbers must match JavaScript's.** `num.blood` prints and rounds as `Number.prototype.toString` and `toFixed` do, because the output depends on every digit.

**CSS has its own chain.** `css_token.blood` and `css_tree.blood` follow CSSTree. `minify_css.blood` follows CSSO. `css.blood` matches selectors against the tree and computes styles.

`optimize.blood` ties it together: the list of plugins, the order of the preset, and the passes.

## Configuration

`static_js.blood` reads the constant part of JavaScript into values, or says what it cannot read and where. `config.blood` turns those values into plugins. The npm package uses the same path: it writes the object as a JavaScript literal and hands over the text. Both ways of configuring fleam therefore share every check and message.

## WebAssembly

The module imports nothing and exports one function of its own, `fleam_optimize`, plus the allocator. The answer is the length of the output, with a high bit set for errors. After any trap the JavaScript side throws the instance away and starts a new one.
