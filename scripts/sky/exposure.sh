#!/bin/sh
set -eu
# Run at the project root. C++17, OpenMP, Python 3 and Pillow.
WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT
node scripts/sky/exposure.mjs "$WORK_DIR/parts.txt"
${CXX:-c++} -std=c++17 -O3 -fopenmp scripts/sky/exposure.cpp -o "$WORK_DIR/trace"
"$WORK_DIR/trace" "$WORK_DIR/parts.txt" "$WORK_DIR/transfer.ppm" "${SAMPLES:-512}"
python3 scripts/sky/exposure.py "$WORK_DIR/transfer.ppm" "${DEST:-public/sky}"
