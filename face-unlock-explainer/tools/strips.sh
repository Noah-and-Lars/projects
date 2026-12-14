#!/bin/sh
# Stills joined into contact sheets:  sh tools/strips.sh name t1 t2 ...   -> out/name.png (5 to a row)
cd "$(dirname "$0")/.." && name=$1 && shift && node tools/render.js at "$@" | grep -v "ReadPixels\|wrote"
in=""; n=0; for t in "$@"; do in="$in -i out/stills/t_$(printf '%05.2f' $t).png"; n=$((n+1)); done
rows=$(( (n + 4) / 5 ))
ffmpeg -y -loglevel error $in -filter_complex "concat=n=$n:v=1:a=0,scale=360:640:flags=neighbor,tile=5x$rows" -frames:v 1 out/$name.png
