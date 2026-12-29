#!/usr/bin/env bash
# Rebuild an isolated apartment and verify the exact pot, trough and shelf
# contacts without changing the running application or published files.
set -euo pipefail
cd "$(dirname "$0")/../../.."
D=${1:?Provide a fresh scratch directory}
EXE=${2:?Provide the offline transport binary}
HERE=scripts/light/vessels
export PYTHON=${PYTHON:-python3}
mkdir -p "$D"
node scripts/light/capture.mjs "$D" "${VESSEL_DENSITY:-58}"
"$PYTHON" scripts/light/solve.py "$D" "$EXE" "${VESSEL_SPP:-1024}" "${VESSEL_BOUNCES:-5}"
node "$HERE"/measure.mjs "$D"
"$PYTHON" "$HERE"/correct.py "$D" "$EXE"
node scripts/light/chair_receivers.mjs "$D"
"$PYTHON" scripts/light/seams.py "$D" "$EXE"
"$PYTHON" scripts/light/pack.py "$D/corrected" "$D/packed" --denoise 1 --quality 96
node "$HERE"/anchors.mjs "$D"
"$PYTHON" "$HERE"/anchors.py "$D" "$EXE" "$D/finished"
"$PYTHON" scripts/light/validate_plates.py --root "$D/finished"
"$PYTHON" "$HERE"/verify.py "$D"
node "$HERE"/check.mjs "$D"
