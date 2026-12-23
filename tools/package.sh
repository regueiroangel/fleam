#!/bin/bash
# Packs the built command and the npm package into dist/. Publishes nothing.
#   tools/package.sh 0.1.0
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."

version=${1:?usage: tools/package.sh VERSION}
for found in "$(build/fleam --version)" "$(node -p "require('./npm/package.json').version")"; do
  if [ "$found" != "$version" ]; then
    echo "The version is $found, not $version" >&2
    exit 1
  fi
done

name="fleam-$version-linux-x86_64"
rm -rf dist
mkdir -p "dist/$name"
cp build/fleam README.md LICENSE THIRD-PARTY-NOTICES.md "dist/$name/"
tar -C dist -czf "dist/$name.tar.gz" "$name"
rm -r "dist/$name"
if [ -f build/fleam.exe ]; then
  windows="fleam-$version-windows-x86_64"
  mkdir -p "dist/$windows"
  cp build/fleam.exe README.md LICENSE THIRD-PARTY-NOTICES.md "dist/$windows/"
  (cd dist && zip -qr "$windows.zip" "$windows")
  rm -r "dist/$windows"
fi
npm pack ./npm --pack-destination dist --silent
(cd dist && sha256sum -- *.gz *.tgz *.zip | tee SHA256SUMS.txt)
