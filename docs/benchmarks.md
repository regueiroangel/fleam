# Benchmarks

Measured on 23 December 2026, on a Linux desktop with 16 hardware threads, with fleam 0.1.0, oxvg 0.0.11 and SVGO's main branch at `8b555c5` on Node.js 26. Every tool runs its default preset, once per file. Times are medians.

## Speed

| Work | fleam | oxvg | SVGO |
| --- | ---: | ---: | ---: |
| 1290 files, 1 thread | 0.80 s | 3.39 s | 12.77 s |
| 1290 files, 16 threads | 0.12 s | 0.50 s | no threads |
| 3 maps, 73 MB, 1 thread | 2.17 s | 9.68 s | 36.94 s |
| 3 maps, 73 MB, 16 threads | 1.46 s | 5.42 s | no threads |
| 1290 files inside Node.js | 1.21 s | 4.24 s | 11.85 s |
| Loading the library in Node.js and the first file | 18 ms | 46 ms | not measured |
| One icon, from start to end of the command | about 4 ms | 5 to 22 ms | 165 ms |

"Inside Node.js" compares the WebAssembly packages of fleam and oxvg with SVGO as a library. oxvg also has a native package for Node.js, which is not measured here.

oxvg's time for one icon changes a lot from run to run. With `-t 1` it stays between 5 and 8 ms.

## Memory

Peak resident memory of the command:

| Work | fleam | oxvg | SVGO |
| --- | ---: | ---: | ---: |
| 1290 files, 1 thread | 33 MB | 83 MB | 552 MB |
| 1290 files, 16 threads | 184 MB | 394 MB | no threads |
| 3 maps, 1 thread | 856 MB | 1072 MB | 2877 MB |
| 3 maps, 16 threads | 815 MB | 1346 MB | no threads |
| One icon | 3.6 MB | 14.8 MB | 95 MB |

On very large files fleam's advantage over oxvg is small: 20%.

## Size of the program

| | fleam | oxvg | SVGO |
| --- | ---: | ---: | ---: |
| Command | 1.39 MB | 34.66 MB | needs Node.js |
| Command, gzip | 0.69 MB | 10.17 MB | |
| WebAssembly | 0.96 MB | 8.84 MB | none |
| WebAssembly, gzip | 0.33 MB | 2.11 MB | |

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
