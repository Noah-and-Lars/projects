#!/bin/sh
# Three pictures side by side at half size, for a quick look:  sh tools/contact.sh out.png a.png b.png c.png
out=$1; shift
ffmpeg -y -loglevel error -i "$1" -i "$2" -i "$3" -filter_complex "[0][1][2]hstack=3,scale=1350:800:flags=neighbor" "$out"
