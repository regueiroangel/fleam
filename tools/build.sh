#!/bin/bash
# Builds the command, the WebAssembly module and the npm package. Publishes nothing.
set -euo pipefail
cd "$(dirname "$0")/.."
source env.sh
mkdir -p build

blood build fleam.cli.main --release --opt 3 --lto full -o build/fleam
blood build fleam.wasm.root --release --opt 3 --lto thin --target wasm32-unknown-unknown --emit cdylib -o build/fleam.wasm

cp build/fleam.wasm LICENSE THIRD-PARTY-NOTICES.md npm/
node tools/commonjs.mjs
