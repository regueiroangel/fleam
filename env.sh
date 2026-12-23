# Source this file to put Blood and the tools in tools/bin on PATH.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export ROOT
export PATH="$HOME/.blood/bin:$ROOT/tools/bin:$PATH"
# A linker for WebAssembly kept with the project wins over the system's.
if [ -x "$ROOT/tools/bin/wasm-ld" ]; then export BLOOD_WASM_LD="$ROOT/tools/bin/wasm-ld"; fi
