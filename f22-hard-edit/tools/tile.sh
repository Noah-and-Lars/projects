#!/bin/bash
# tile.sh out.png cols file1 file2 ...   -> a contact sheet of half-size pictures
out=$1; cols=$2; shift 2
n=$#; rows=$(( (n + cols - 1) / cols ))
args=(); for f in "$@"; do args+=(-i "$f"); done
ffmpeg -y -loglevel error "${args[@]}" -filter_complex "concat=n=$n:v=1:a=0,scale=${S:-405:720}:flags=neighbor,tile=${cols}x${rows}" -frames:v 1 "$out"
