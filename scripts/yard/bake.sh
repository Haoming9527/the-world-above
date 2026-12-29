#!/usr/bin/env bash
# Dense square probes with the same survey, objects and lights as the waterfront.
set -euo pipefail
cd -- "$(dirname -- "$0")/../.."
if [[ $# -lt 2 || $# -gt 3 ]]; then
    printf '%s\n' "Usage: bash scripts/yard/bake.sh SCRATCH_DIRECTORY TRANSPORT_EXE [OUTPUT_DIRECTORY]" >&2
    exit 2
fi
root=$1
tracer=$2
python=${PYTHON:-python3}
if [[ ! -x "$tracer" ]]; then
    printf '%s\n' "Build the solver first. See scripts/transport/README.md." >&2
    exit 1
fi
if [[ "${YARD_REUSE:-0}" != 1 ]]; then
    DIVISOR=1 YARD=1 node scripts/peninsula/export.mjs "$root"
fi
for file in tri.bin yard.bin world.json; do
    if [[ ! -s "$root/$file" ]]; then
        printf '%s\n' "Missing $file. Export the district first with YARD=1." >&2
        exit 1
    fi
done
cpu=()
if [[ "${PENINSULA_CPU:-0}" == 1 ]]; then cpu=(--cpu); fi
"$python" scripts/yard/validate_windows.py "$root" "$tracer"
"$python" scripts/yard/solve.py "$root" "$tracer" "${YARD_SPP:-384}" \
    --bounces "${YARD_BOUNCES:-5}" --district "${cpu[@]}"
"$python" scripts/yard/pack.py "$root" "$root/yard"
"$python" scripts/yard/validate.py "$root" "$root/yard" "$tracer"
if [[ $# -eq 3 ]]; then
    "$python" scripts/yard/install.py "$root" "$3"
fi
