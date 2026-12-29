#!/usr/bin/env bash
# Usage from the application root
# PYTHON=python3 bash scripts/estate/ground-light/reference.sh /path/to/tracer ../work/ground-light --cpu
set -eu
solver=${1:?path to the transport executable}
root=${2:?path to a scratch directory}
backend=${3:---cpu}
samples=${SAMPLES:-8192}
here=$(dirname "$0")
export OMP_NUM_THREADS=${OMP_NUM_THREADS:-4}
export OPENBLAS_NUM_THREADS=${OPENBLAS_NUM_THREADS:-2}
node "$here/reference.mjs" "$root"
for label in shore ridge heights town; do
  p="$root/$label"
  "$solver" "$p-blocks.bin" "$p-samples.bin" "$p-plain.bin" "$backend" \
    --spp "$samples" --sky 1 1 1 --bounces 0
  "$solver" "$p-all.bin" "$p-samples.bin" "$p-global.bin" "$backend" \
    --spp "$samples" --sky 1 1 1 --bounces 3 --sun .1 .29 -1 --sun -.1 .43 1 --sun 0 1 0
done
"${PYTHON:-python3}" "$here/compare.py" "$root"
