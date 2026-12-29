#!/usr/bin/env bash
# From the complete local geometry to both verified residential textures.
# Without a third argument the results remain in the scratch folder.
set -euo pipefail
cd -- "$(dirname -- "$0")/../../.."
if [[ $# -lt 2 || $# -gt 3 ]]; then
    printf '%s\n' "Usage: bash scripts/peninsula/houses/bake.sh SCRATCH_DIRECTORY TRANSPORT_EXE [OUTPUT_DIRECTORY]" >&2
    exit 2
fi
root=$1
tracer=$2
python=${PYTHON:-python3}
if [[ ! -x "$tracer" ]]; then
    printf '%s\n' "Build the solver first. See scripts/transport/README.md." >&2
    exit 1
fi
cpu=()
if [[ "${PENINSULA_CPU:-0}" == 1 ]]; then cpu=(--cpu); fi
if [[ "${HOUSING_REUSE:-0}" != 1 ]]; then
    HOUSES=1 DIVISOR=1 node scripts/peninsula/export.mjs "$root"
fi
for f in tri.bin houses.bin world.json; do
    if [[ ! -s "$root/$f" ]]; then
        printf '%s\n' "Missing $f. Export the whole scene with HOUSES=1." >&2
        exit 1
    fi
done
tools=scripts/peninsula/houses
maps=$root/housing
node "$tools/samples.mjs" "$root"
"$python" "$tools/displays.py" "$root" "$tracer"
"$python" "$tools/solve.py" "$root" "$tracer" \
    --spp "${HOUSING_SPP:-384}" --bounces "${HOUSING_BOUNCES:-5}" "${cpu[@]}"
"$python" "$tools/pack.py" "$root" "$maps"
"$python" "$tools/validate.py" "$root" "$maps"
node "$tools/verify-stream.mjs" "$root" "$maps"
if [[ $# -eq 3 ]]; then
    "$python" "$tools/install.py" "$maps" "$3"
fi
