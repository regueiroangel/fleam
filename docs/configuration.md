# Configuration

fleam takes the same configuration as SVGO. The npm package takes it as an object. The command reads it from a file.

## Which file

Without `--config`, the command looks for `svgo.config.js`, `svgo.config.mjs` and `svgo.config.cjs` in the working directory, then in each folder above it. `--config` names a file directly, and also accepts `.json`.

Options on the command line win over the file.

## What it may contain

**fleam never runs the file.** It reads the values that are written in it:

```js
const precision = 2;
const shared = { multipass: true };

/** @type {import('svgo').Config} */
export default {
  ...shared,
  floatPrecision: precision,
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          cleanupIds: false,
          removeComments: { preservePatterns: [/^!/, /license/i] },
        },
      },
    },
  ],
};
```

This works:

- `export default` or `module.exports =`, with an object
- strings, templates without `${…}`, numbers, booleans, `null`, `undefined`, arrays, objects and regular expressions
- `const` values defined above, and spreads of them
- comments and trailing commas

Anything that needs a JavaScript engine stops the command, with the place and the reason:

```
svgo.config.mjs:1:1: import: the configuration is read without running JavaScript, so only constant values work here
svgo.config.mjs:1:27: `process`, which is not a constant this file defines above: the configuration is read without running JavaScript, so only constant values work here
```

That covers imports, `require`, function calls, functions, operators, conditions, `process.env` and custom plugins. The npm package takes any object, so there you can compute the configuration as you like. It still refuses custom plugins.

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `plugins` | `['preset-default']` | Plugins, in the order they run |
| `multipass` | `false` | Repeat, up to 10 times, while the file gets smaller |
| `floatPrecision` | each plugin's own | Decimals to keep, for every plugin that rounds |
| `js2svg` | `{}` | `pretty`, `indent`, `eol`, `finalNewline`, `useShortTags` |
| `datauri` | none | `'base64'`, `'enc'` or `'unenc'` |

## Plugins

These are the plugins of `preset-default`, in order. Each takes the parameters that [SVGO documents](https://svgo.dev/docs/preset-default/).

1. `removeDoctype`
2. `removeXMLProcInst`
3. `removeComments`
4. `removeDeprecatedAttrs`
5. `removeMetadata`
6. `removeEditorsNSData`
7. `cleanupAttrs`
8. `mergeStyles`
9. `inlineStyles`
10. `minifyStyles`
11. `cleanupIds`
12. `removeUselessDefs`
13. `cleanupNumericValues`
14. `convertColors`
15. `removeUnknownsAndDefaults`
16. `removeNonInheritableGroupAttrs`
17. `removeUselessStrokeAndFill`
18. `cleanupEnableBackground`
19. `removeHiddenElems`
20. `removeEmptyText`
21. `convertShapeToPath`
22. `convertEllipseToCircle`
23. `moveElemsAttrsToGroup`
24. `moveGroupAttrsToElems`
25. `collapseGroups`
26. `convertPathData`
27. `convertTransform`
28. `removeEmptyAttrs`
29. `removeEmptyContainers`
30. `mergePaths`
31. `removeUnusedNS`
32. `sortAttrs`
33. `sortDefsChildren`
34. `removeDesc`

A plugin can be listed alone, more than once, or changed through the preset's `overrides`. Any other SVGO plugin stops the command and names the plugin.
