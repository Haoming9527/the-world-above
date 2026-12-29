#!/usr/bin/env bash
set -euo pipefail
# Resample public-domain objects to their texel budgets. No imagery is used
# for the outside view. Work from the project root.
cache=${1:-../private/artwork}
mkdir -p public/home "$cache"
source_print() {
  local id=$1 digest=$2 source=$3
  if [ ! -f "$cache/$id.jpg" ]; then
    curl --fail --location --retry 3 "$source" --output "$cache/$id.jpg"
  fi
  echo "$digest  $cache/$id.jpg" | sha256sum --check
  ffmpeg -hide_banner -loglevel error -y -i "$cache/$id.jpg" -vf 'scale=800:-1:flags=lanczos,format=yuv420p' -q:v 87 -compression_level 6 "public/home/$id.webp"
}
source_print kamata b6d17528328385c863d1928e36b4d059cac085be8c3c7571c4b51bbc6ee62778 \
  'https://images.metmuseum.org/CRDImages/as/original/DP130157.jpg'
source_print kameido e95bb6a9232f4f5d1635fe3e3b1162f62abe991134326eb12fa54118d1a7b72c \
  'https://upload.wikimedia.org/wikipedia/commons/1/19/Ando_Hiroshige_-_Plum_Garden%2C_Kameido_-_Google_Art_Project.jpg'
