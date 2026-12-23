#!/bin/bash
# Downloads the sources of the corpus to corpus/raw and picks the sample with select.mjs.
# About 2 GB. The files keep their own licenses and are not part of this repository.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p raw/suite raw/npm raw/wm

# SVGO's regression suite: W3C tests, Oxygen and Charm icons, Wikimedia maps.
if [ ! -f raw/suite.tgz ]; then
  curl -fsSL -o raw/suite.tgz https://svg.github.io/svgo-test-suite/svgo-test-suite.tar.gz
fi
tar xzf raw/suite.tgz --strip-components=1 -C raw/suite

cp packages.json raw/npm/package.json
npm install --prefix raw/npm --ignore-scripts

if [ -z "$(ls -A raw/wm)" ]; then node fetch-wikimedia.mjs raw/wm; fi

node select.mjs
