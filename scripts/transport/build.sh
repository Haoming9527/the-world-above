#!/usr/bin/env bash
set -euo pipefail
src="$(cd -- "$(dirname -- "$0")" && pwd)"
out="${1:-./bake}"
mkdir -p -- "$(dirname -- "$out")"
if [[ "${CPU_ONLY:-0}" != 1 ]] && command -v nvcc >/dev/null; then
    extra=()
    if [[ -n "${OPTIX_INCLUDE:-}" ]]; then
        tmp="$(mktemp -d)"
        clean_build_files() {
            for file in kernel.ptx device_ptx.h rt.o; do
                if [[ -f "$tmp/$file" ]]; then rm -- "$tmp/$file"; fi
            done
            rmdir -- "$tmp"
        }
        trap clean_build_files EXIT
        cuda_root="${CUDA_HOME:-$(dirname "$(dirname "$(readlink -f "$(command -v nvcc)")")")}"
        nvcc -std=c++17 -O3 -arch=compute_80 --ptx -I"$OPTIX_INCLUDE" "$src/rays.cu" -o "$tmp/kernel.ptx"
        {
            printf 'static const char raySource[] = R"PTX('
            cat "$tmp/kernel.ptx"
            printf ')PTX";\n'
        } > "$tmp/device_ptx.h"
        "${CXX:-c++}" -std=c++17 -O3 -Wall -I"$tmp" -I"$OPTIX_INCLUDE" -I"$cuda_root/include" \
           -c "$src/acceleration.cpp" -o "$tmp/rt.o"
        extra=(-DHARDWARE_RT "$tmp/rt.o" -ldl)
    fi
    nvcc -std=c++17 -O3 -arch="${CUDA_ARCH:-native}" \
      -Xcompiler=-ffp-contract=off,-fopenmp,-Wall \
      "$src/bake.cu" "${extra[@]}" -o "$out"
else
    "${CXX:-c++}" -std=c++17 -O3 -ffp-contract=off -Wall -Wextra -pedantic \
      ${OPENMP--fopenmp} -x c++ "$src/bake.cu" -o "$out"
fi
