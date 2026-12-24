# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.2] - 2026-12-24

### Changed

- Improved speed on the corpus (0.70 s → 0.63 s single-threaded), large maps (1.70 s → 1.46 s) and Node.js WebAssembly (1.10 s → 0.94 s) by reading and writing numbers eight bytes at a time, keeping path coordinates in thousandths while `convertPathData` compares lengths, rounding arguments with SIMD and filling path items in place.
- Shrunk the command by 4% (1.40 MB → 1.33 MB) with `--opt 2`. The WebAssembly module stays at 0.78 MB. The output is still byte for byte the same.

## [0.1.1] - 2026-12-24

### Changed

- Lowered peak memory by 18%–76% (4.2× less RAM on large maps: 856 MB → 205 MB) by shrinking `PathItem` to 64 bytes, compacting `PathCache`, streaming `mergePaths` output directly to bytes with a flat point arena and 2-level AABB hierarchy, writing `d` updates in place, and releasing oversized per-worker scratch buffers after very large files.
- Improved speed across single-icon (3.72 ms → 1.33 ms), corpus (0.80 s → 0.70 s single-threaded), large maps (2.17 s → 1.70 s), and Node.js WebAssembly (1.22 s → 1.10 s) through O(1) `make_arcs` order skipping, fused path number rounding/formatting, O(1) CSS attribute bitmasks, faster `minifyStyles`/`convertTransform`, SIMD byte scanning in parsing, `cleanupAttrs`, and `stringify`, and reusable Wasm buffers with an empty-config fast path in the JS glue.
- Shrunk the WebAssembly module by 18% raw (956 KB → 786 KB) and 10% gzipped (334 KB → 301 KB) via compacted generated tables and `--opt s` for WebAssembly.

## [0.1.0] - 2026-12-23

First version, 0.1.0.

### Added

- The 34 plugins of SVGO's `preset-default`, with their parameters and order.
- The `fleam` command, with SVGO's most used options and `--threads`.
- The `fleam` npm package: `optimize()` in WebAssembly for Node.js and browsers.
- A single-file Windows x86-64 command, cross-compiled from Linux by `tools/build-windows.sh` with the C runtime linked statically, and a per-user Windows installer that adds `fleam` to `PATH` and appears in Installed apps.
- `svgo.config.*` files, read without running JavaScript.
