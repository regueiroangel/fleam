#!/bin/bash
# Builds the command, the WebAssembly module and the npm package. Publishes nothing.
set -euo pipefail
cd "$(dirname "$0")/.."
source env.sh
mkdir -p build

blood build fleam.cli.main -o build/fleam
blood build fleam.wasm.root --target wasm32-unknown-unknown --emit cdylib -o build/fleam.wasm

cp build/fleam.wasm LICENSE THIRD-PARTY-NOTICES.md npm/
node tools/commonjs.mjs
