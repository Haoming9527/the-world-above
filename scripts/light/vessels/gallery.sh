#!/usr/bin/env bash
# Solve Gallery 17 in its own frame, keeping 17D and the shops independent.
set -euo pipefail
cd "$(dirname "$0")/../../.."
D=${1:?Provide a fresh scratch directory}
EXE=${2:?Provide the offline transport binary}
HERE=scripts/light/vessels
export PYTHON=${PYTHON:-python3}
mkdir -p "$D"
node scripts/light/capture.mjs "$D" "${GALLERY_DENSITY:-56}" gallery
"$PYTHON" scripts/light/solve.py "$D" "$EXE" "${GALLERY_SPP:-1024}" "${GALLERY_BOUNCES:-5}"
"$PYTHON" scripts/light/pack.py "$D" "$D/packed" --denoise 1 --quality 96
node "$HERE"/anchors.mjs "$D"
"$PYTHON" "$HERE"/anchors.py "$D" "$EXE" "$D/finished"
"$PYTHON" scripts/light/validate_plates.py --root "$D/finished"
node "$HERE"/check.mjs "$D"
"$PYTHON" "$HERE"/install.py "$D/finished" --report "$D/verified.json"
