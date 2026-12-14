#!/bin/sh
# Frames from the finished video side by side, to check motion:  sh tools/frames.sh name start step count [cols]
# start in seconds, step in frames. Writes out/name.png with each frame at 270x480 (the size the 3D is drawn at).
cd "$(dirname "$0")/.." && cols=${5:-8} && rows=$(( ($4 + cols - 1) / cols ))
ffmpeg -y -loglevel error -ss $2 -i out/final.mp4 -vf "select='not(mod(n\,$3))',scale=270:480:flags=neighbor,tile=${cols}x${rows}" -frames:v 1 -vsync 0 out/$1.png
