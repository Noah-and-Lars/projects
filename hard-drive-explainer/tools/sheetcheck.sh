#!/bin/sh
# Renders the model sheets and joins them into contact sheets (out/sheets/check-1.png ...), six to a page.
cd "$(dirname "$0")/.." && { [ $# -gt 0 ] || rm -f out/sheets/*.png; } && node tools/render.js sheets "$@" | grep -v ReadPixels
cd out/sheets && rm -f check-*.png && set -- [0-9]*.png && i=1
while [ $# -gt 0 ]; do
  n=$#; [ $n -gt 6 ] && n=6; list=""; j=0; while [ $j -lt $n ]; do list="$list $1"; shift; j=$((j+1)); done
  while [ $j -lt 6 ]; do list="$list $(echo $list | awk '{print $NF}')"; j=$((j+1)); done
  sh ../../tools/tile.sh check-$i.png 3x2 $list; i=$((i+1))
done
