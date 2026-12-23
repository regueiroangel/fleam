#!/bin/bash
# Installs what the scripts in this folder compare against: SVGO, oxvg, resvg and hyperfine.
# Everything stays inside the project: bench/node_modules, vendor/svgo and tools/bin.
set -euo pipefail
cd "$(dirname "$0")/.."

SVGO=8b555c50e2e53be34d99afa1db61c6be5d9d1311

# The published SVGO brings the dependencies; the reference commit goes next to it as "svgo-main".
npm ci --prefix bench
if [ ! -d vendor/svgo ]; then git clone --filter=blob:none https://github.com/svg/svgo vendor/svgo; fi
git -C vendor/svgo checkout --quiet "$SVGO"
rm -rf bench/node_modules/svgo-main
mkdir -p bench/node_modules/svgo-main
cp -r vendor/svgo/{lib,plugins,bin,package.json} bench/node_modules/svgo-main/

[ -x tools/bin/oxvg ] || cargo install --root tools oxvg@0.0.11
[ -x tools/bin/resvg ] || cargo install --root tools resvg@0.51.0
[ -x tools/bin/hyperfine ] || cargo install --root tools hyperfine@2.0.0
