#!/bin/bash
# encode.sh <crf> [frames folder] [extra filter] [name ending] : frames + sound -> mp4
# Set FF if ffmpeg isn't on your PATH
cd "$(dirname "$0")"; FF="${FF:-ffmpeg}"
"$FF" -v error -y -framerate 30 -i "${2:-frames}/%04d.jpg" -i film.wav -vf "${3}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf $1 -profile:v high -level 4.1 -maxrate 6M -bufsize 9M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -c:a aac -b:a 160k -t 31.25 out_$1$4.mp4 && ls -la out_$1$4.mp4
