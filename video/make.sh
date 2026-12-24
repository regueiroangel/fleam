#!/bin/bash
# Builds the film: its data, its sound, the render. Needs Node.js, ffmpeg, curl, Python with numpy, build/fleam, and
# bench/node_modules (bench/setup.sh).
#   video/make.sh [master.mp4]
set -euo pipefail
cd "$(dirname "$0")"
M=${1:-../build/film.mp4}
[ -d node_modules ] || npm ci
node prepare.mjs
# 'Vanguard' by Scott Buckley, released under CC-BY 4.0. www.scottbuckley.com.au
SONG=../build/vanguard.mp3
if [ ! -f "$SONG" ]; then
  curl -fsSL -o "$SONG.part" https://www.scottbuckley.com.au/library/wp-content/uploads/2023/07/Vanguard.mp3
  mv "$SONG.part" "$SONG"
fi
echo "e3eaf7e0e8727f06db9ceb6b93324bee73cf37f44370a1228da516800bffadff  $SONG" | sha256sum -c --quiet
python3 sound/score.py
npx tsc
npx remotion render fleam "$M" --codec=h264 --crf=19 --color-space=bt709 --audio-bitrate=320k --concurrency="${JOBS:-6}"
# The copy in git is smaller than the one to post.
ffmpeg -v error -y -i "$M" -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart fleam.mp4
ffmpeg -v error -y -ss 4.35 -i "$M" -frames:v 1 -vf scale=1280:-2 -q:v 3 poster.jpg
ls -l "$M" fleam.mp4 poster.jpg
