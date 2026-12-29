#!/usr/bin/env bash
# From a local development server to a verified set of shipping plates.
# Omit the optional third path to leave every result in the scratch folder.
set -euo pipefail
cd -- "$(dirname -- "$0")/../.."
if [[ $# -lt 2 || $# -gt 3 ]]; then
    printf '%s\n' "Usage: bash scripts/peninsula/bake.sh SCRATCH_DIRECTORY TRANSPORT_EXE [OUTPUT_DIRECTORY]" >&2
    exit 2
fi
work=$1
tracer=$2
python=${PYTHON:-python3}
if [[ ! -x "$tracer" ]]; then
    printf '%s\n' "Build the transport executable first (see scripts/transport/README.md)." >&2
    exit 1
fi
mkdir -p -- "$work"
gpu=(--gpu)
if [[ "${PENINSULA_CPU:-0}" == 1 ]]; then gpu=(--cpu); fi
DIVISOR=1 node scripts/peninsula/export.mjs "$work"
"$python" scripts/peninsula/solve.py "$work" "$tracer" \
    --spp "${PENINSULA_SPP:-512}" --bounces "${PENINSULA_BOUNCES:-5}" --tree "${gpu[@]}"
"$python" scripts/peninsula/pack.py "$work" "$work/packed"
"$python" scripts/peninsula/validate.py "$work" "$work/packed"
if [[ $# -eq 3 ]]; then
    "$python" - "$work/packed" "$3" <<'PY'
from pathlib import Path
from tempfile import NamedTemporaryFile
import os
import sys

source, dest = map(Path, sys.argv[1:])
for filename in ['field.webp', 'compact/field.webp', 'field.json']:
    path = dest / filename
    path.parent.mkdir(exist_ok=True, parents=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as out:
        out.write((source/filename).read_bytes())
    try:
        os.chmod(out.name, 0o644)
        os.replace(out.name, path)
    finally:
        Path(out.name).unlink(missing_ok=True)
print('Installed verified outdoor light in', dest)
PY
fi
