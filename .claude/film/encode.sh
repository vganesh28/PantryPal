#!/bin/bash
# encode.sh <quality, lower is better> [frames folder] : pictures + sound -> out.mp4. Set FF if ffmpeg isn't on your PATH.
cd "$(dirname "$0")"; FF="${FF:-ffmpeg}"
"$FF" -v error -y -framerate 24 -i "${2:-frames}/%04d.jpg" -i sound.wav -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf "$1" -g 48 -profile:v high -level 4.1 -maxrate 6M -bufsize 9M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -c:a aac -b:a 160k -shortest out.mp4 && ls -la out.mp4
