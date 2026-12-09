#!/usr/bin/env bash
# Builds the demo inputs: reference.jpg (photo 1) and photo2.jpg (an angled photo of charcoal-sketch.jpg).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="${1:-tmp/demo}"
mkdir -p "$out"
cd "$out"

curl -sf -A "brush-and-blink-demo/1.0" -o reference.jpg \
  "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Meisje_met_de_parel.jpg/1280px-Meisje_met_de_parel.jpg"

# Photograph the sketch at an angle on a wooden table.
magick -size 1500x2000 xc:'#8a6a4a' -seed 7 -attenuate 0.6 +noise Gaussian -motion-blur 0x40+5 -modulate 100,70 table.png
magick "$here/charcoal-sketch.jpg" -resize 900x1053! -alpha set -virtual-pixel transparent -define distort:viewport=1500x2000+0+0 \
  -distort Perspective "0,0 260,230  900,0 1290,300  900,1053 1360,1790  0,1053 170,1720" sheet.png
magick sheet.png \( +clone -background black -shadow 50x18+20+25 \) +swap -background none -layers merge +repage shadowed.png
magick table.png shadowed.png -gravity northwest -geometry -20-25 -composite \
  \( -size 1500x2000 radial-gradient:white-'#b8b8b8' \) -compose multiply -composite -quality 88 photo2.jpg
