# Contributing

Bug reports are the most useful contribution, above all these two:

- **fleam and SVGO give different text** and [compatibility.md](docs/compatibility.md) does not mention it.
- **An image looks different** after optimizing. If SVGO changes it in the same way, report it to SVGO too.

Attach the smallest SVG that shows it.

## Setting up

You need Linux on x86-64 (AVX2), [Blood](https://github.com/anomalyco/blood) 0.0.19, Clang 19 or later, LLD and Node.js 22 or later. LLD has to be on the `PATH` as `ld.lld`, `wasm-ld` and, for the Windows cross-build, `lld-link`: without the first, `blood test` cannot link.

```sh
tools/build.sh               # build/fleam, build/fleam.wasm and npm/
tools/build-windows.sh       # build/fleam.exe (downloads xwin on first run)
node --test tests/*.test.mjs # the command and the npm package
blood test core              # unit tests of the core
blood lint                   # must report nothing
npx prettier --write .       # JavaScript only
```

`tools/windows/fleam.iss` builds the Windows installer from `build/fleam.exe` with Inno Setup 6 (`iscc /DMyAppVersion=0.1.0 tools\windows\fleam.iss`). CI builds it and checks that it installs, registers in Installed apps, adds `fleam` to `PATH`, and uninstalls cleanly on Windows.

`source env.sh` puts Blood on the `PATH`. If `wasm-ld` has another name on your system, set `BLOOD_WASM_LD` to its path. Set `CHROME` to a Chrome or Chromium program to run the browser test too.

## Changing the output

SVGO's output is the specification. A change that makes the text shorter than SVGO's, or different, does not fit this project, even when it is an improvement. Propose it to SVGO first.

Before sending a change to a plugin, compare over the corpus:

```sh
bench/setup.sh          # once: SVGO, oxvg, resvg and hyperfine. Needs Cargo
corpus/fetch.sh         # once: about 2 GB
node bench/compare.mjs  # the default preset
node bench/options.mjs  # 139 configurations, a few minutes
node bench/visual.mjs   # pixels, with resvg
```

`node bench/compare.mjs mergePaths` checks one plugin. For CSS there is also `node bench/fuzz-css.mjs --plain`.

[architecture.md](docs/architecture.md) explains how the code is laid out.

## Following SVGO

To move to a newer SVGO, change the commit in `bench/setup.sh`, run it, regenerate the names with `node tools/gen/names.mjs vendor/svgo core/names_gen.blood`, copy the new plugin tests to `tests/fixtures`, and compare.

## Releasing

1. Set the version in `core/package.blood`, `cli/package.blood`, `wasm/package.blood`, `cli/main.blood`, `npm/package.json` and `npm/glue.js`.
2. Move the notes in `CHANGELOG.md` under the new version.
3. Push a tag such as `v0.1.0`. The release workflow builds it and leaves a draft release.
4. Review the draft and publish it. The `Install` workflow then tries `install.sh` and `install.ps1` against it. Publish the `.tgz` in it with `npm publish fleam-0.1.0.tgz`.
