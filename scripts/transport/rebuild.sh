#!/usr/bin/env bash
# Rebuild from this directory alone, then exercise the actual executable.
# No project assets, Python packages, compiled kernels or network needed.
set -euo pipefail
if [[ $# -gt 2 ]]; then
    echo "Usage: bash rebuild.sh [cpu|cuda|optix] [output-executable]" >&2
    exit 2
fi
backend=${1:-cpu}
exe=${2:-./bake}
if [[ "$exe" != */* ]]; then exe="./$exe"; fi
src=$(cd -- "$(dirname -- "$0")" && pwd)
python=${PYTHON:-python3}
case "$backend" in
    cpu)
        CPU_ONLY=1 bash "$src/build.sh" "$exe"
        "$python" "$src/validate.py" "$exe" --cpu
        "$python" "$src/validate_tree.py" "$exe" --cpu
        "$python" "$src/validate_drape.py" "$exe" --cpu
        ;;
    cuda|optix)
        if ! command -v nvcc >/dev/null; then
            echo "The CUDA compiler nvcc is missing. Use the cpu backend or add it to PATH." >&2
            exit 1
        fi
        if [[ "$backend" == cuda ]]; then
            OPTIX_INCLUDE='' CPU_ONLY=0 bash "$src/build.sh" "$exe"
        else
            if [[ ! -f "${OPTIX_INCLUDE:-}/optix.h" ]]; then
                echo "For OptiX, set OPTIX_INCLUDE to the directory containing the SDK optix.h." >&2
                exit 1
            fi
            CPU_ONLY=0 bash "$src/build.sh" "$exe"
        fi
        "$python" "$src/validate.py" "$exe" --gpu --cross-check
        "$python" "$src/validate_tree.py" "$exe" --gpu
        "$python" "$src/validate_drape.py" "$exe" --gpu
        ;;
    *)
        echo "Unknown backend: $backend. Choose cpu, cuda or optix." >&2
        exit 2
esac
printf 'Verified %s build at %s\n' "$backend" "$exe"
