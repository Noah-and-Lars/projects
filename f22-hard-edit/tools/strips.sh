#!/bin/bash
# strips.sh [video] : every second frame of the video as contact sheets in out/strips/ (48 frames a sheet)
v=${1:-out/final.mp4}
rm -rf out/strips; mkdir -p out/strips
ffmpeg -y -loglevel error -i "$v" -vf "select='not(mod(n\,2))',scale=160:284:flags=neighbor,tile=12x4" -vsync vfr out/strips/s_%02d.png
ls out/strips
