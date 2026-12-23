# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

First version, 0.1.0.

### Added

- The 34 plugins of SVGO's `preset-default`, with their parameters and order.
- The `fleam` command, with SVGO's most used options and `--threads`.
- The `fleam` npm package: `optimize()` in WebAssembly for Node.js and browsers.
- A single-file Windows x86-64 command, cross-compiled from Linux by `tools/build-windows.sh` with the C runtime linked statically, and a per-user Windows installer that adds `fleam` to `PATH` and appears in Installed apps.
- `svgo.config.*` files, read without running JavaScript.
