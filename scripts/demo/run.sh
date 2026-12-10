#!/usr/bin/env bash
# Rebuilds docs/images/demo.gif, crop.png, compare.png, and compare-diagram.png from scratch.
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$PWD/tmp/demo"
chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
export CDP_PORT=9334

scripts/demo/make-photos.sh "$out"
npm run build

npx vite preview --port 4174 --strictPort >"$out/preview.log" 2>&1 &
preview=$!
"$chrome" --headless=new --remote-debugging-port=$CDP_PORT --user-data-dir="$out/chrome-profile" --no-first-run about:blank >/dev/null 2>&1 &
browser=$!
trap 'kill $preview $browser 2>/dev/null || true' EXIT
for _ in $(seq 60); do
  curl -sf http://localhost:4174/brush-and-blink/ >/dev/null && curl -sf http://localhost:$CDP_PORT/json/version >/dev/null && break
  kill -0 $preview 2>/dev/null || { cat "$out/preview.log"; exit 1; }
  sleep 0.5
done

node scripts/demo/record.mjs http://localhost:4174/brush-and-blink/ "$out/reference.jpg" "$out/photo2.jpg" "$out"
python3 scripts/demo/build-gif.py "$out/frames" docs/images/demo.gif
magick "$out/crop.png" -resize 480x -strip docs/images/crop.png
magick "$out/compare.png" -resize 480x -strip docs/images/compare.png
magick "$out/compare-diagram.png" -resize 50% -strip docs/images/compare-diagram.png
ls -l docs/images
