[![BloodPkg](https://bloodpkg.org/badge/regueiroangel/fleam.svg)](https://bloodpkg.org/pkg/regueiroangel/fleam/)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
  <img src="assets/banner-light.png" alt="fleam — The output of SVGO, sixteen times faster." width="820">
</picture>

<br>

[![CI](https://github.com/regueiroangel/fleam/actions/workflows/ci.yml/badge.svg)](https://github.com/regueiroangel/fleam/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-d7263d)](LICENSE)

</div>

fleam makes SVG files smaller. It is a port of SVGO's default preset to [Blood](https://github.com/anomalyco/blood), as a command and as an npm package with the same `optimize()`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/benchmark-dark.svg">
  <img src="assets/benchmark-light.svg" alt="Time to optimize 1290 SVG files on one thread: fleam 0.63 seconds, oxvg 3.53 seconds, SVGO 13.13 seconds" width="700">
</picture>

[![A slab covered in SVG code, cut in two, with red letters bursting out of it, from the fleam film](video/poster.jpg)](video/fleam.mp4)

[Watch the film](video/fleam.mp4) (30 s, with sound). Music: ['Vanguard' by Scott Buckley](https://www.scottbuckley.com.au/library/vanguard/), CC-BY 4.0.

- **Same result.** The text matches SVGO's byte for byte on all 1293 files of the test corpus.
- **Fast.** 21 times faster than SVGO on one thread, 130 times on sixteen. A single icon takes under 2 milliseconds.
- **Small.** The command is a 1.3 MB file that does not need Node.js; the WebAssembly module is 0.30 MB gzipped.
- **Familiar.** It takes SVGO's options and reads `svgo.config.js`, without running it.

[Install](#install) · [Command](#command) · [Library](#library) · [Should you use it?](#should-you-use-it) · [Documentation](#documentation)

## Install

**Windows** (x86-64): download [fleam-windows-x86_64-setup.exe](https://github.com/regueiroangel/fleam/releases/latest/download/fleam-windows-x86_64-setup.exe) and open it, or paste this into PowerShell:

```powershell
irm https://raw.githubusercontent.com/regueiroangel/fleam/main/install.ps1 | iex
```

**Linux** (x86-64 with AVX2) and **macOS** (Apple silicon): paste this into a terminal:

```sh
curl -fsSL https://raw.githubusercontent.com/regueiroangel/fleam/main/install.sh | sh
```

Then run `fleam --help`. The files themselves are on the [Releases](https://github.com/regueiroangel/fleam/releases/latest) page, with `SHA256SUMS.txt`. The programs are not signed, so Windows SmartScreen may ask you to confirm the first run of the installer.

To uninstall: **Settings → Apps → Installed apps** on Windows, `rm ~/.local/bin/fleam` elsewhere.

fleam is not on npm or in any package manager yet. The npm package is in `npm/`: add it to a project with `npm install /path/to/fleam/npm`.

### Build from source

You need Linux or macOS, [Blood](https://github.com/anomalyco/blood) 0.0.19, Clang 19 or later, LLD and Node.js:

```sh
git clone https://github.com/regueiroangel/fleam
cd fleam
tools/build.sh
```

The command is then in `build/fleam`. To cross-compile `build/fleam.exe` for Windows x86-64 from Linux, run `tools/build-windows.sh`. It downloads the Windows CRT and SDK through [xwin](https://github.com/Jake-Shadle/xwin), which accepts Microsoft's license, and links the C runtime statically. The Windows build uses generic x86-64 code, so it also runs on CPUs without AVX2. The Windows installer is built from `tools/windows/fleam.iss` with [Inno Setup](https://jrsoftware.org/isinfo.php) 6:

```powershell
iscc /DMyAppVersion=0.1.0 tools\windows\fleam.iss
```

## Command

```sh
fleam icon.svg                   # rewrites the file
fleam icon.svg -o icon.min.svg   # writes another one
fleam -f icons -o dist -r        # a folder and the folders in it
fleam --multipass *.svg          # repeats while files get smaller
cat icon.svg | fleam - > out.svg # standard input and output
```

Like SVGO, fleam overwrites its input unless you give it `-o`.

<details>
<summary>All options</summary>

```
Usage: fleam [options] [INPUT...]

Optimizes SVG files with the plugins of SVGO's preset-default.

Arguments:
  INPUT                      Alias to --input

Options:
  -v, --version              output the version number
  -i, --input <INPUT...>     Input files, "-" for STDIN
  -s, --string <STRING>      Input SVG data string
  -f, --folder <FOLDER>      Input folder, optimize and rewrite all *.svg files
  -o, --output <OUTPUT...>   Output file or folder (by default the same as the input), "-" for STDOUT
  -p, --precision <INTEGER>  Set number of digits in the fractional part, overrides plugins params
  --config <CONFIG>          Custom config file: .js, .mjs, .cjs or .json, read without running JavaScript
  --datauri <FORMAT>         Output as Data URI string (base64), URI encoded (enc) or unencoded (unenc)
  --multipass                Pass over SVGs multiple times to ensure all optimizations are applied
  --pretty                   Make SVG pretty printed
  --indent <INTEGER>         Indent number when pretty printing SVGs
  --eol <EOL>                Line break to use when outputting SVG: lf, crlf
  --final-newline            Ensure SVG ends with a line break
  -r, --recursive            Use with '--folder'. Optimizes *.svg files in folders recursively.
  --exclude <PATTERN...>     Use with '--folder'. Exclude files matching regular expression pattern.
  -q, --quiet                Only output error messages, not regular status messages
  --show-plugins             Show available plugins and exit
  --no-color                 Accepted for compatibility: the output is always plain text
  --threads <INTEGER>        Number of files to optimize at once (all processors by default)
  -h, --help                 display help for command
```

</details>

## Library

```js
import { optimize } from 'fleam';

const { data } = optimize(svg, {
  path: 'icon.svg', // for error messages
  multipass: true,
  plugins: [
    {
      name: 'preset-default',
      params: { overrides: { cleanupIds: false } },
    },
  ],
});
```

`require('fleam')` works too. In code that uses SVGO's `optimize()` with the default preset, changing the import is enough. In a browser, import `fleam/browser`. It is WebAssembly, so nothing is compiled on installation.

## Configuration

fleam finds `svgo.config.js`, `.mjs` or `.cjs` as SVGO does:

```js
export default {
  multipass: true,
  plugins: [
    {
      name: 'preset-default',
      params: { overrides: { removeComments: false } },
    },
  ],
};
```

It reads the values in the file but **does not run it**. A file that imports, calls or computes something is refused, with the line and the reason:

```
svgo.config.js:1:29: `process`, which is not a constant this file defines above: the configuration is read without running JavaScript, so only constant values work here
```

[Configuration guide](docs/configuration.md)

## Should you use it?

**Yes,** if you use SVGO's default preset, with or without overrides, and want it faster or without Node.js.

**No,** if you need:

- **Other SVGO plugins,** such as `prefixIds`, `removeDimensions` or `removeViewBox`, or plugins of your own. fleam only has the 34 of the default preset.
- **The smallest files.** [oxvg](https://github.com/noahbald/oxvg) writes 0.8% less on the corpus, and 19% less on three very large maps. It also visibly changes more images: 353 of 1290, against 218 for SVGO and fleam.
- **A mature tool.** fleam is new, and tested on Linux x86-64 and Windows x86-64.
- **Safe SVG files.** fleam makes files smaller. It does not remove scripts.

## Compared

| | fleam | oxvg 0.0.11 | SVGO |
| --- | ---: | ---: | ---: |
| 1290 files, 1 thread | **0.63 s** | 3.53 s | 13.13 s |
| 1290 files, 16 threads | **0.10 s** | 0.51 s | no threads |
| Inside Node.js, 1290 files | **0.94 s** | 4.30 s | 12.02 s |
| Peak memory, 1290 files, 1 thread | **27 MB** | 83 MB | 629 MB |
| Program | **1.3 MB** | 34.7 MB | needs Node.js |
| WebAssembly, gzip | **0.30 MB** | 2.11 MB | none |
| Output, 1290 files (63.7 MB before) | 25.80 MB | **25.59 MB** | 25.80 MB |
| Files that look different after | **218** | 353 | **218** |

The three run their default preset on a 16-thread Linux machine. [Method, more numbers and how to repeat them](docs/benchmarks.md).

## Documentation

- [Configuration](docs/configuration.md): files, options and plugins
- [Compatibility with SVGO](docs/compatibility.md): what is checked, what is missing and what differs
- [Benchmarks](docs/benchmarks.md): numbers, method and scripts
- [How it works](docs/architecture.md): the code, for contributors
- [Contributing](CONTRIBUTING.md), [changelog](CHANGELOG.md) and [security](SECURITY.md)

## The name

A [fleam](https://en.wikipedia.org/wiki/Fleam) is an old blade for bloodletting. This one is written in Blood, and lets out what an SVG does not need.

## License

[MIT](LICENSE). fleam owes its behaviour to SVGO, CSSO and CSSTree: see the [third-party notices](THIRD-PARTY-NOTICES.md).
