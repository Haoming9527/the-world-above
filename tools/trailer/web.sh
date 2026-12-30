#!/bin/bash
set -euo pipefail
# A two-pass AVC copy for watch links and messaging. Leave the native UHD
# master alone. Avoid putting a 700 MB file on the path to a web session.
movie="${MOVIE:-../Deliverables/The-World-Above.mp4}"
cover="${COVER:-../Deliverables/Photographs/02-The-World-Above.png}"
out="${TARGET:-public/film}"
score="${SCORE:-../private/trailer/score.wav}"
audio=(-map 0:v:0 -map 0:a:0)
if [[ -f "$score" ]]; then audio=(-i "$score" -map 0:v:0 -map 1:a:0); fi
[[ "$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$movie")" == 2460 ]]
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
video=(-vf scale=1920:1080:flags=lanczos+accurate_rnd -c:v libx264 -threads 10
  -preset slow -b:v 2180k -maxrate 4900k -bufsize 7800k -pix_fmt yuv420p -g 60
  -profile:v high -level:v 4.1 -colorspace bt709 -color_primaries bt709 -color_trc bt709
  -passlogfile "$tmp/twa")
ffmpeg -v error -y -threads 6 -i "$movie" "${video[@]}" -pass 1 -an -f null /dev/null
ffmpeg -v error -y -threads 6 -i "$movie" "${audio[@]}" "${video[@]}" -pass 2 \
  -c:a aac -b:a 168k -movflags +faststart -metadata title="The World Above" "$tmp/show.mp4"
test "$(wc -c < "$tmp/show.mp4")" -lt 25000000
mv "$tmp/show.mp4" "$out/the-world-above.mp4"
ffmpeg -v error -y -i "$cover" -vf scale=2400:1350:flags=lanczos -frames:v 1 \
  -quality 91 -compression_level 5 "$out/sunrise.webp"
