# Compact surfaces

The compact profile uses the same texel dimensions as the previous in-browser resize. The browser now requests smaller files directly. Devices reporting the low dynamic range profile of `WEBGL_compressed_texture_astc` can also keep eleven mipmapped surfaces in GPU block storage.

## Rebuild

Use the application root as the working directory. Rebuild after changing one of the inputs below. Retain the original maps because desktop, asset generation and the numerical tests still use them.

| Inputs under `public/` | Compact image dimensions or use |
| --- | --- |
| `residents/cloth.webp`, `residents/weave.webp` | 1,536 × 1,440 and 768 × 720 |
| `grove/wood.webp`, `grove/wood-nr.jpg` | 640 × 640 |
| `grove/sprigs.webp`, `grove/sprigs-nr.webp` | 1,024 × 1,024 and 512 × 512 |
| `pear/orchard.webp`, `pear/orchard-nr.jpg` | 640 × 640 |
| `pear/spurs.webp`, `pear/spurs-nr.webp` | 640 × 640 and 320 × 320 |
| `botany/garden.webp`, `botany/garden-nr.jpg` | 1,024 × 768, outdoor planting only |
| `geography/cover.webp` | 2,049 × 2,049 in the terrain shader, 768 × 768 for identifying planting sites |
| `lido/faience-c.webp`, `lido/faience-n.webp`, `cycles/c.webp`, `civic/c.webp`, `civic/n.webp`, `civic/rm.webp` | 1,024 × 1,024, native block variants only |

The production run used Linux ARM64, Chromium 159.0.8154.112, Node 24.15, Pillow 13.0, NumPy 2.4.6 and Arm astcenc 4.7.0. Install project dependencies and [astcenc](https://github.com/ARM-software/astc-encoder). Set `CHROME` or `ASTCENC` if the executables differ from `/usr/bin/google-chrome` or `astcenc` on PATH. The installed geography Python environment also has both Python packages.

```sh
npm ci
python3 -m venv .portable-venv
.portable-venv/bin/python -m pip install Pillow==13.0.0 numpy==2.4.6
node scripts/portable/sample.mjs
.portable-venv/bin/python scripts/portable/pack.py
node --test tests/portable.test.mjs tests/pack.test.mjs
node tests/portable-pixels.mjs
npm run build
DIST=dist node tests/portable.mjs native
DIST=dist node tests/portable.mjs off
DIST=dist node tests/portable.mjs retry
```

The sampler puts its files in `.cache/portable` by default. Pass another directory as its first argument and use the same folder for `pack.py --work` to stage a rebuild elsewhere. `pack.py --output` accepts a separate destination for the resulting public tree. Its default is `public`. The optional `--block 5` choice is for studying alternate compression in a separate output directory. The shipping decoder accepts 6 × 6 blocks.

## Material treatment

- `sample.mjs` uses the high-quality Chromium resize path on the original colour and normal atlases. It reads the actual RGBA texels from an unlit WebGL texture, preserving colour under partial coverage. The planting mask follows the original canvas filter.
- `pack.py` keeps the resized alpha channel bit-exact. The clothing atlas rounds RGB independently within two byte values per component before lossless encoding to preserve fine red and neutral threads. Other compact WebP maps use quality 97. The numeric JPEG fallback uses 4:4:4 sampling so adjacent texels retain independent normal components. The program verifies alpha, clothing error and the lossless planting mask before returning.
- Block maps start from the original uncompressed samples. Colour mips filter in linear light. Numeric mips use separate linear channels. Compression weights prioritise the tangent slopes on normal maps and the roughness and metalness channels on the packed finish. Row orientation is prepared before encoding, because compressed WebGL uploads cannot flip rows. The packet begins with `ATC1`, little-endian 16-bit width and height, then one byte each for block width, mip count, sRGB flag and a reserved byte. The remaining payload is a complete level chain through 1 × 1. Each group of 6 × 6 texels uses 16 bytes. The stream is gzip compressed.
- Without the extension, compact devices load the image path. A failed or malformed packet also retries through the corresponding image while preserving the texture object held by the material. Desktop uses the original image assets. Sign graphics, terrain plot codes, solar horizon angles, foliage coverage thresholds and living-room materials retain their existing data.

## Checks and credits

The [memory notes](../../docs/memory.md#compact-architecture-and-surface-storage) describe the paired measurements, quality checks and fallback tests. `tests/portable.mjs` accepts an output directory as its second argument after the mode. It saves the touch screenshots, shader fingerprints, sampler counts and camera positions. To compare all shader sources against a previous build, pass the earlier `boot.json` as `REFERENCE` when testing the newer build.

These files are compact encodings of the original [credited project assets](../../docs/credits.md). The geographical cover and planting mask retain the [swisstopo attribution](../geography/README.md). No new source imagery was introduced. Arm's ASTC encoder is an Apache-2.0 build tool. It is not bundled with the browser application.
