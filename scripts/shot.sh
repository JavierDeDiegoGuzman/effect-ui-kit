#!/usr/bin/env bash
# Screenshots of the demo page in light and dark: scripts/shot.sh <out-dir> [port]
# Starts the demo server, takes demo-light.png and demo-dark.png, then stops it.
set -euo pipefail
out=${1:?out dir}; port=${2:-4620}
mkdir -p "$out"
npx vite demo --host 127.0.0.1 --port "$port" --strictPort >"$out/vite.log" 2>&1 &
pid=$!
trap 'kill $pid 2>/dev/null || true' EXIT
for _ in $(seq 1 40); do curl -s -o /dev/null "http://127.0.0.1:$port/" && break; sleep 0.25; done
chrome=$(ls -d "$HOME"/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell | tail -1)
"$chrome" --headless --no-sandbox --hide-scrollbars --window-size=800,${SHOT_HEIGHT:-3400} --virtual-time-budget=8000 --screenshot="$out/demo-light.png" "http://127.0.0.1:$port/" >/dev/null 2>&1
"$chrome" --headless --no-sandbox --hide-scrollbars --force-dark-mode --blink-settings=preferredColorScheme=0 --window-size=800,${SHOT_HEIGHT:-3400} --virtual-time-budget=8000 --screenshot="$out/demo-dark.png" "http://127.0.0.1:$port/" >/dev/null 2>&1
echo "$out/demo-light.png $out/demo-dark.png"
