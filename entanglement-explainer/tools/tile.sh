#!/bin/sh
# Joins pictures into one contact sheet:  sh tools/tile.sh out/check.png 3x2 a.png b.png ...
out=$1; grid=$2; shift 2
n=$#; in=""; for f in "$@"; do in="$in -i $f"; done
ffmpeg -y -loglevel error $in -filter_complex "concat=n=$n:v=1:a=0,scale=360:640:flags=neighbor,tile=$grid" -frames:v 1 "$out"
