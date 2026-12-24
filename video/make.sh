#!/bin/bash
# Builds the film: scene file, sound, check, render. Needs Arteria, numpy, ffmpeg and build/fleam.
#   ARTERIA=/path/to/arteria video/make.sh [master.mp4]
set -euo pipefail
cd "$(dirname "$0")"
A=${ARTERIA:-arteria}
M=${1:-../build/film.mp4}
python3 build_film.py       # the times of the sounds
python3 sound/score.py
python3 build_film.py       # the scene file, now with its sound
"$A" check data/film.json
"$A" render data/film.json -o "$M" --crf 17
# The copy in git is smaller than the one to post.
ffmpeg -v error -y -i "$M" -c:v libx264 -preset slow -tune animation -crf 26 -pix_fmt yuv420p -c:a copy -movflags +faststart fleam.mp4
ffmpeg -v error -y -ss 6.7 -i "$M" -frames:v 1 -vf scale=1280:-2 -q:v 3 poster.jpg
ls -l "$M" fleam.mp4 poster.jpg
