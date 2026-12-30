#!/usr/bin/env bash
# Export twice to catch order or placement instability before solving.
# Write the release only when a third output path is supplied.
set -euo pipefail
cd -- "$(dirname -- "$0")/../../../.."
if [[ $# -lt 2 || $# -gt 3 ]]; then
    printf '%s\n' 'Usage: bash scripts/estate/strand/light/bake.sh SCRATCH_DIRECTORY TRANSPORT_EXE [BASIN_OUTPUT]' >&2
    exit 2
fi
root=$1
tracer=$2
py=${PYTHON:-python3}
spp=${STRAND_SPP:-512}
cpu=()
if [[ "${PENINSULA_CPU:-0}" == 1 ]]; then cpu=(--cpu); fi
if [[ ! -x "$tracer" ]]; then
    printf '%s\n' 'Build the solver first. See scripts/transport/README.md.' >&2
    exit 1
fi
if [[ "${STRAND_REUSE:-0}" != 1 ]]; then
    STRAND=1 HOUSES=0 YARD=0 DIVISOR=1 node scripts/peninsula/export.mjs "$root"
    STRAND=1 HOUSES=0 YARD=0 DIVISOR=1 node scripts/peninsula/export.mjs "$root/repeat"
fi
for f in tri.bin receivers.bin houses.bin world.json; do
    cmp "$root/$f" "$root/repeat/$f"
done
tools=scripts/peninsula/houses
maps=$root/housing
node "$tools/samples.mjs" "$root"
"$py" "$tools/solve.py" "$root" "$tracer" --spp "$spp" --bounces 5 --tiers full "${cpu[@]}"
"$py" "$tools/pack.py" "$root" "$maps" --channels 4 --tiers full
"$py" "$tools/validate.py" "$root" "$maps"
node "$tools/verify-stream.mjs" "$root" "$maps"
"$py" scripts/peninsula/solve.py "$root" "$tracer" --spp "$spp" --bounces 5 --no-furniture-pass "${cpu[@]}"
"$py" scripts/estate/strand/light/pack.py "$root"
if [[ $# == 3 ]]; then
    cp "$root/basin.bin" "$3"
    cmp "$root/basin.bin" "$3"
fi
