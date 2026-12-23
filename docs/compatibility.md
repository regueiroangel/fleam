# Compatibility with SVGO

The goal is the same text as SVGO, byte for byte. The reference is SVGO's main branch at [`8b555c5`](https://github.com/svg/svgo/commit/8b555c50e2e53be34d99afa1db61c6be5d9d1311), which calls itself 4.1.0.

## How it is checked

| Check | Result |
| --- | --- |
| Default preset over 1290 files, one pass and `multipass` | identical |
| Default preset over 3 maps, 73 MB together | identical |
| 139 configurations over the 1290 files: every flag flipped, precisions, output options | identical |
| SVGO's own tests for these plugins, in the command and in WebAssembly | all pass |
| Rendering with resvg before and after | no difference that SVGO does not also cause |

The 4.1.0 published on npm is slightly older than the reference. It gives different text for 10 of the 1290 files.

The scripts are described in [benchmarks.md](benchmarks.md).

## What is missing

- **Plugins outside `preset-default`:** `addAttributesToSVGElement`, `addClassesToSVGElement`, `cleanupListOfValues`, `convertOneStopGradients`, `convertStyleToAttrs`, `prefixIds`, `removeAttributesBySelector`, `removeAttrs`, `removeDimensions`, `removeElementsByAttr`, `removeOffCanvasPaths`, `removeRasterImages`, `removeScripts`, `removeStyleElement`, `removeTitle`, `removeViewBox`, `removeXlink`, `removeXMLNS` and `reusePaths`.
- **Custom plugins,** which are JavaScript functions.
- **Configuration files that compute something.** See [configuration.md](configuration.md).
- **Parts of regular expressions:** lookahead, lookbehind, backreferences and `\p{…}`. In exchange, matching takes linear time.
- **`js2svg` options that change the markup itself,** such as `tagOpenStart` or `attrEnd`.
- **SVGO's other exports:** `loadConfig`, `builtinPlugins`, `querySelector` and the rest.

All of these fail with a message. None is ignored silently.

## What differs on purpose

- **`:is()`, `:where()` and `:not()` in style sheets.** SVGO can take the selectors inside them for separate rules, and then hide or change the wrong elements. fleam does not.
- **Broken style sheets.** With an unmatched `}`, the style sheet stays as it is. An at-rule whose condition cannot be read is kept, not deleted.
- **Errors in style sheets.** Where SVGO throws on a style sheet or a selector, fleam leaves the CSS unchanged and optimizes the rest.
- **Malformed `%` sequences** in links are kept. SVGO throws.
- **An unfinished `<svg`** is an error. SVGO returns an empty string.
- **`--folder` with an existing `--output` folder** writes to that folder. SVGO's command overwrites the input in some of those cases.

One small difference is not on purpose. A rule whose selector ends in `[class~="…"]:empty` may be inlined where SVGO leaves it alone. Random testing finds it about once in 4000 style sheets.

## What fleam inherits

The same text means the same mistakes. SVGO's default preset visibly changes some images, most of them Oxygen icons with filters and gradients, and fleam changes them in the same way. The numbers are in [benchmarks.md](benchmarks.md#changed-images).
