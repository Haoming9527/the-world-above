# Architectural finishes

The apartment and balcony use local, tiled WebP maps. All run-time files are included. UV distances are in metres, so one unit of U or V spans one metre of the actual surface.

## Sources and scale

The textures are adapted from [Poly Haven](https://polyhaven.com/license) and [ambientCG](https://docs.ambientcg.com/license/), under [Creative Commons CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Both publishers permit redistribution of these assets. The artwork credits below refer to the original materials. The stains, pigments, finish adjustments, map compression and resolution tiers are specific to this project.

| ID | Original asset | Artist | Repeat in metres | Use |
| --- | --- | --- | --- | --- |
| `floor` | [Wood Floor](https://polyhaven.com/a/wood_floor) | Dimitrios Savva | 1.70 × 1.70 | Nine staggered oak boards with satin finish, grain along V |
| `oak` | [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) | Jenelle van Heerden | 1.83 × 1.83 | Cabinet and furniture stock, grain along V |
| `ash` | [Ash Veneer](https://polyhaven.com/a/ash_veneer) | Jenelle van Heerden | 1 × 1 | Pale joinery, grain along V |
| `plaster` | [Plastered Wall 04](https://polyhaven.com/a/plastered_wall_04) | Rob Tuytel | 3.20 × 3.20 | Warm lime-colored finish with subtle trowel marks |
| `linen` | [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass and Rico Cilliers | 0.2707 × 0.2713 | Blue source dyed ivory |
| `weave` | [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) | colormass and Rico Cilliers | 0.2701 × 0.2757 | Warm grey upholstery |
| `concrete` | [Concrete Wall 009](https://polyhaven.com/a/concrete_wall_009) | Charlotte Baglioni | 1.805 × 1.805 | Cast concrete with form seams and tie marks |
| `clay` | [Terracotta Floor Tiles](https://polyhaven.com/a/terracotta_floor_tiles) | Dimitrios Savva | 2.08 × 2.08 | Nine by nine fired tiles with worn edges |
| `terrazzo` | [Terrazzo Tiles](https://polyhaven.com/a/terrazzo_tiles) | Amal Kumar | 2 × 2 | Neutral honed tiles with a 250 mm pitch |
| `steel` | [Metal 009](https://ambientcg.com/a/Metal009) | ambientCG | 0.50 × 0.50 | Brushed trim, grain along U |

The first nine use the publishers’ dimensions rounded to one tenth of a millimetre. The steel is a procedural source without a published physical width. Its repeat is a design choice. Broad industrial mottling was attenuated along the brushing direction to retain the fine tracks expected on interior hardware.

[Kinuta Terrace](https://normcph.com/project/kinuta-terrace/) by Norm Architects and Keiji Ashizawa Design, photographed by Jonas Bjerre-Poulsen, informed the low sheen of staggered floorboards, the contrast of warm wood against pale textiles and the scale of the wall finish. [Arago Apartment](https://homeworlddesign.com/arago-apartment-barcelona-miriam-barrio-studio/) by Miriam Barrio Studio, photographed by María Pujol, informed the relation between terracotta, pale joinery and lightly mottled terrace plaster. The photographs served as study references. No photographic backgrounds or pixels from those references are included.

## Working with the surfaces

```js
import { createSurfaces } from './src/surfaces/index.js';
const surface = createSurfaces(loader, { compact: false });
const fumedOak = surface('oak', { color: 0xa29387 });
const terrace = surface('clay');
```

Each material is independent. One factory shares its textures between materials. Dispose of individual materials normally, then call `surface.dispose()` once their shared maps are no longer needed. Color and roughness arguments multiply their maps. Place texture offsets in the geometry UVs to vary cuts across boards or slabs.

* **Color** uses the `-c.webp` suffix. The generator filters color in linear RGB and writes sRGB. The material exposes the decoded mean linear RGB multiplied by its initial color tint in `userData.albedo`. A diffuse baker should separately account for metalness.
* **Normal** uses `-n.webp`. OpenGL tangent-space vectors are filtered, renormalized and quantized before lossless encoding. The ash normal frame turns with the fibers. This prevents the red and green directional data from being blurred by lossy chroma subsampling.
* **Roughness** uses `-r.webp`. The generator filters squared roughness, then converts back to perceptual roughness. Three.js samples the green channel. These and the normal maps use linear data. Shadows and reflections are supplied by the scene.

| Complete set | File bytes | Base texels | Estimated RGBA8 storage including mipmaps |
| --- | ---: | ---: | ---: |
| Standard | 7,747,418 | 31,604,736 | 160.75 MiB |
| Compact | 804,110 | 4,694,016 | 23.87 MiB |

Only requested finishes in the selected tier load. Memory is a sum of mip dimensions for all ten sets. It excludes CPU copies and driver overhead.

## Reproduction and tests

The checked-in maps work without network access. To rebuild, run the following from the project directory with Python 3.11 or newer, Node.js and the project dependencies installed. The first command sequence downloads the CC0 source files to a reusable local cache and checks their SHA-256 values against [the source manifest](../scripts/surfaces/sources.json).

```sh
python3 -m venv ../surface-tools
../surface-tools/bin/python -m pip install -r scripts/surfaces/requirements.txt
../surface-tools/bin/python scripts/surfaces/build.py --cache ../surface-cache
../surface-tools/bin/python scripts/surfaces/audit.py --cache ../surface-cache
../surface-tools/bin/python scripts/surfaces/audit.py --cache ../surface-cache --compact
node scripts/surfaces/verify.mjs
node scripts/surfaces/verify.mjs --compact
```

Omit `--cache` on the audit commands to check the distributed maps offline. Pass `--jobs 1` to the build for a lower peak memory footprint. To select a local Chrome executable, set the `CHROME` environment variable. If needed, set `SURFACE_CHECK_DIR` to an external folder to retain diagnostic PNGs. The browser test uses intercepted local paths with no public server. Pass `--node-only` to check the loader and material metadata alone.

The map audit checks dimensions, decoded linear reflectance and alignment across 38 floor, clay and terrazzo joints per tier. It compares the signed normal slopes to the gradient across each dark joint and verifies that its roughness increases. With the source cache it also measures angular error against the filtered pre-encoding normal at the same resolution.

The WebGL2 test moves a distant light over a brushed steel sample, slides the camera parallel to it and varies surface roughness. A fixed unlit oak strip checks texture registration and exposure. These checks isolate material behavior. They do not measure world frame rate or certify the appearance of a finished view.

## A moving view of fine joinery

The staggered floor in 17D contains 290 pieces. Their faces stop 0.29 mm short of the long edges and 0.255 mm short at the ends. Both have 0.52 mm roundovers. The bake sees separate pieces. A narrow recess scatters much less light than the face and breaks a highlight. When a recess crosses only part of a pixel, a point test produced a line of bright and dark dots that jumped as the visitor moved.

The [board shader](../src/home/staves.js) takes derivatives of distances along and across each board. Projecting a square pixel onto one of those axes gives a trapezoid, with a flat section and two triangular ends. Integrating it across the central cut and the two shoulders gives the covered fractions for the diffuse and specular response. The shoulder loses more specular light than diffuse. This approach approximates the small overlap of two perpendicular joints as a product. The shader blends from actual resolved profile geometry to adjoining top faces according to angular scale. The room shadow camera sees the original profiles at every distance.

Run `node --test tests/staves.test.mjs` to check the gaps, shoulder widths and signed projected top areas after batching. All runs meet edge to edge. With the development server running on port 5178, `node tests/stave-profile.mjs` feeds 3,888 combinations of sampling pitch, phase and orientation through the actual WebGL shader. Exact polygon clipping of a pixel against an isolated stripe gave maximum absolute coverage differences of 0.00000031 for the cut and 0.00001252 for the extended stripe. The test covers footprints between 0.213 and 30 mm. It does not measure the BRDF or the corner approximation.

