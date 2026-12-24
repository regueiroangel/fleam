# Benchmarks

Measured on 24 December 2026, on a Linux desktop with 16 hardware threads, with fleam's unreleased code after 0.1.1, oxvg 0.0.11 and SVGO's main branch at `8b555c5` on Node.js 26. Every tool runs its default preset, once per file. Times are medians.

## Speed

| Work | fleam | oxvg | SVGO |
| --- | ---: | ---: | ---: |
| 1290 files, 1 thread | 0.63 s | 3.53 s | 13.13 s |
| 1290 files, 16 threads | 0.10 s | 0.51 s | no threads |
| 3 maps, 73 MB, 1 thread | 1.46 s | 9.80 s | 37.17 s |
| 3 maps, 73 MB, 16 threads | 0.90 s | 5.47 s | no threads |
| 1290 files inside Node.js | 0.94 s | 4.30 s | 12.02 s |
| Loading the library in Node.js and the first file | 17 ms | 38 ms | not measured |
| One icon, from start to end of the command | 1.3 ms | 5.0 ms | 180 ms |

"Inside Node.js" compares the WebAssembly packages of fleam and oxvg with SVGO as a library. oxvg also has a native package for Node.js, which is not measured here.

The rows for loading the library and for one icon are from fleam 0.1.1. Later changes made no difference there that could be told from the noise.

oxvg's time for one icon changes a lot from run to run. With `-t 1` it stays between 5 and 8 ms.

## Memory

Peak resident memory of the command:

| Work | fleam | oxvg | SVGO |
| --- | ---: | ---: | ---: |
| 1290 files, 1 thread | 27 MB | 83 MB | 629 MB |
| 1290 files, 16 threads | 138 MB | 418 MB | no threads |
| 3 maps, 1 thread | 205 MB | 1073 MB | 2883 MB |
| 3 maps, 16 threads | 272 MB | 1347 MB | no threads |
| One icon | 3.5 MB | 14.5 MB | 95 MB |

## Size of the program

| | fleam | oxvg | SVGO |
| --- | ---: | ---: | ---: |
| Command | 1.33 MB | 34.66 MB | needs Node.js |
| Command, gzip | 0.68 MB | 10.17 MB | |
| WebAssembly | 0.78 MB | 8.84 MB | none |
| WebAssembly, gzip | 0.30 MB | 2.11 MB | |

oxvg does more: it has plugins outside the default preset, a linter and other tools. Part of its size is that.

## Size of the output

| | Before | fleam | oxvg | SVGO |
| --- | ---: | ---: | ---: | ---: |
| 1290 files | 63.67 MB | 25.80 MB | **25.59 MB** | 25.80 MB |
| 3 maps | 72.73 MB | 53.89 MB | **43.73 MB** | 53.89 MB |

oxvg wins here: 0.8% on the everyday files and 19% on the maps.

## Changed images

Each file is rendered with [resvg](https://github.com/linebender/resvg) at 512 pixels wide, before and after. A change counts as visible when a color channel moves by more than 32 of 255 and more than 0.1% of the pixels change.

| 1290 files | fleam | oxvg | SVGO |
| --- | ---: | ---: | ---: |
| Exactly the same pixels | 683 | 605 | 683 |
| Visible changes | 218 | 353 | 218 |

There is no file where fleam and SVGO give different pixels. resvg does not draw text whose font is not installed, so changes to that text are not counted.

## The files

`corpus/svg` has 1290 files. 526 are the W3C test suite, which is full of rare features. The other 764 are icons (Oxygen, Adwaita, Devicon, Bootstrap, Tabler, Simple Icons and others), flags, emoji, payment logos, GNOME's help images and a few from Wikimedia Commons. `corpus/large` has three maps from Wikimedia Commons.

The files are not in this repository, because each has its own license. [`corpus/manifest.tsv`](../corpus/manifest.tsv) lists the 1290 with their source and SHA-256. 100 of them come from `/usr/share` on a Fedora desktop, and the Wikimedia sample is taken live, so `corpus/fetch.sh` may not give exactly the same set. `git diff corpus/manifest.tsv` shows what changed.

## Repeating it

```sh
tools/build.sh
bench/setup.sh   # SVGO, oxvg, resvg and hyperfine, inside the project. Needs Cargo
corpus/fetch.sh  # about 2 GB
```

| Script | What it does |
| --- | --- |
| `node bench/speed.mjs` | Time, memory and sizes. `--plugins three` runs only `removeComments`, `cleanupNumericValues` and `convertPathData` |
| `node bench/wasm.mjs` | The three libraries inside Node.js |
| `node bench/visual.mjs --oxvg` | Pixels before and after |
| `node bench/compare.mjs` | Bytes against SVGO. Takes plugin lists, `--multipass` and `--dir` |
| `node bench/options.mjs` | Bytes against SVGO with 139 configurations |
| `node bench/fuzz-css.mjs --plain` | Bytes against SVGO with random style sheets |

`speed.mjs --save` writes [`bench/results.json`](../bench/results.json), and `node bench/chart.mjs` draws the chart in the README from it. SVGO needs about 3 GB of memory for the maps.
