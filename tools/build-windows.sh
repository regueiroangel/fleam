#!/bin/bash
# Cross-compiles build/fleam.exe from Linux x86-64 (or another Unix with lld-link)
# using xwin's Windows CRT and SDK libraries. Publishes nothing.
#
# xwin downloads Microsoft's redistributable CRT and SDK, so running this accepts
# their license. Set XWIN to an existing xwin binary, WIN_LLD_LINK to an existing
# lld-link, or BLOOD_CPU to change the CPU baseline (generic by default).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
source env.sh
mkdir -p build/win-tools tools

xwin_bin=${XWIN:-}
if [ -z "$xwin_bin" ]; then
  if command -v xwin >/dev/null 2>&1; then
    xwin_bin=$(command -v xwin)
  elif [ -x tools/xwin-bin/xwin ]; then
    xwin_bin=$ROOT/tools/xwin-bin/xwin
  elif [ "$(uname -s)-$(uname -m)" = "Linux-x86_64" ]; then
    mkdir -p tools/xwin-bin
    curl -fsSL https://github.com/Jake-Shadle/xwin/releases/download/0.10.0/xwin-0.10.0-x86_64-unknown-linux-musl.tar.gz |
      tar -xzf - -C tools/xwin-bin --strip-components=1
    xwin_bin=$ROOT/tools/xwin-bin/xwin
  else
    echo "xwin was not found: install it and set XWIN to its path" >&2
    exit 1
  fi
fi

if [ ! -d tools/xwin/crt/lib/x86_64 ] || [ ! -d tools/xwin/sdk/lib/ucrt/x86_64 ]; then
  "$xwin_bin" --accept-license --arch x86_64 --cache-dir "$ROOT/tools/xwin-cache" splat --output "$ROOT/tools/xwin"
fi

lld_lib=""
if [ -n "${WIN_LLD_LINK:-}" ]; then
  real_lld=$WIN_LLD_LINK
elif [ -x tools/lld/usr/bin/lld-link ]; then
  real_lld=$ROOT/tools/lld/usr/bin/lld-link
  lld_lib=$ROOT/tools/lld/usr/lib64
elif command -v lld-link >/dev/null 2>&1; then
  real_lld=$(command -v lld-link)
else
  echo "lld-link was not found: install LLVM/LLD or set WIN_LLD_LINK" >&2
  exit 1
fi

ln -sf "$ROOT/tools/win-lld-link.sh" build/win-tools/lld-link
export PATH="$ROOT/build/win-tools:$PATH"
export FLEAM_LLD_LINK="$real_lld"
if [ -n "$lld_lib" ]; then
  export LD_LIBRARY_PATH="$lld_lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi

X=$ROOT/tools/xwin
export LIB="$X/crt/lib/x86_64;$X/sdk/lib/um/x86_64;$X/sdk/lib/ucrt/x86_64"
export INCLUDE="$X/crt/include;$X/sdk/include/ucrt;$X/sdk/include/um;$X/sdk/include/shared"
export BLOOD_CPU=${BLOOD_CPU:-generic}

blood build fleam.cli.main --release --opt 3 --lto full --target x86_64-pc-windows-msvc -o "$ROOT/build/fleam.exe"
