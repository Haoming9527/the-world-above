# Ground, riverbank and street materials

## Photographic targets

* [Lauterbrunnen valley, Nick Gray](https://commons.wikimedia.org/wiki/File:Valley_of_Lauterbrunnen,_Switzerland.jpg) shows fine yellow-green stems against much darker tree cover. The exposed face behind them has cool grey shelves separated by warm vertical fractures. Keep the fracture direction upright on a cliff and put the grass map beneath actual tufts and larger plants.
* The [restored Isar in Munich](https://www.innovation-academy.de/en/restoration-of-the-isar-river/) has pale dry bars above charcoal wet stone and a narrow fringe of finer sediment. The bank finish has a darker base and a broader range of roughness than the dry trail. Use its transition at the local waterline.
* In the [Getty Museum courtyard, Wgreaves](https://commons.wikimedia.org/wiki/File:J._Paul_Getty_Museum_courtyard.jpg), travertine has a warm sunlit face, a cool shaded face and visible seams in both. The light stone finish has quiet veins and a low sheen. Illumination supplies the change of color in shade.
* The [weathering steel facade, KDB-Fassaden](https://commons.wikimedia.org/wiki/File:Corten-Stahl-Plattenfassade.jpg) has a continuous oxide layer interrupted by recessed joints and flashings. Keep panel boundaries in the geometry, with a subdued oxide texture across each face.

These photographs informed the design. The distributed texture data comes from the assets below.

## Original materials and rights

All twelve sets derive from [Poly Haven assets](https://polyhaven.com/license) under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). They may be modified and redistributed. The [source manifest](../scripts/fieldmats/sources.json) records each original download, artist and SHA-256 checksum. Dimensions are publisher measurements rounded to 0.1 mm. A single number in the table denotes a square repeat.

| ID | Source | Artist | Metres | Surface and orientation |
| --- | --- | --- | ---: | --- |
| `meadow` | [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni | 2 | Low grass, leaves, twigs and exposed earth |
| `trail` | [Rocky Trail 02](https://polyhaven.com/a/rocky_trail_02) | Amal Kumar | 2 | Compact dry ochre gravel |
| `cliff` | [Marble Cliff 04](https://polyhaven.com/a/marble_cliff_04) | Amal Kumar | 12.6565 × 12.6564 | Grey fractured stone, V upward |
| `bank` | [Brown Mud Rocks 01](https://polyhaven.com/a/brown_mud_rocks_01) | Rob Tuytel | 1.3 | Damp mud and pebbles |
| `asphalt` | [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | 3 | Aggregate and splits, V along the road |
| `paving` | [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) | Charlotte Baglioni | 2.5 | Brown-grey stone setts with narrow joints |
| `limestone` | [Floor Tiles 02](https://polyhaven.com/a/floor_tiles_02) | Rob Tuytel | 4 | Pale honed paving adapted from a marble tile scan |
| `moss` | [Concrete Moss](https://polyhaven.com/a/concrete_moss) | Rob Tuytel | 3 | Established growth on sheltered concrete |
| `corten` | [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01) | Dimitrios Savva and Rico Cilliers | 2.2 | Oxide on weathering steel |
| `alloy` | [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) | Rob Tuytel | 2.5 | Scuffed blue paint on steel, seams along V |
| `stucco` | [White Stucco 02](https://polyhaven.com/a/white_stucco_02) | Dimitrios Savva | 1.8 | Pitted warm white exterior render |
| `brick` | [Brick Wall 11](https://polyhaven.com/a/brick_wall_11) | Rob Tuytel | 4 | Fired infill, 48 courses across V |

Both steel finishes model the opaque outer coating as a dielectric. For exposed brushed metal and bare formwork concrete use `steel` and `concrete` from the [architectural library](surfaces.md).

## Use in Three.js

```js
import { createFieldSurfaces, fieldCatalog } from './src/fieldmats/index.js';
const field = createFieldSurfaces(loader, { compact });
const paving = field('paving', { normalScale: 0.85 });
const meadowColor = field.texture('meadow', 'c');
const { map, normalMap, roughnessMap } = field.maps('bank');
const dimensions = fieldCatalog.bank.meters;
```

Supply unwrapped UVs in metres. Each factory returns independent `MeshStandardMaterial` instances and caches maps per channel. `field.texture(id, suffix)` fetches only the requested map. `field.maps(id)` fetches all three. Place variation between cuts in the mesh UVs since the maps are shared. Dispose materials normally and call `field.dispose()` once all borrowers have gone.

* `-c.webp` stores sRGB base color. The generator adjusts pigment and filters in linear RGB. Wrapped low-frequency filtering reduces repeating brightness bands on grass, mud, gravel and moss. Terrain-scale variation belongs to the larger survey.
* `-n.webp` stores linear OpenGL tangent-space normals. The generator filters and renormalizes vectors before quantizing and encoding them losslessly.
* `-r.webp` stores linear perceptual roughness in the green channel. Filtering averages squared roughness before converting it back. The shader supplies highlights and shadows.

The catalog stores linear means of decoded color maps in `albedo` and `compactAlbedo`. Each material exposes its tier's mean multiplied by the initial tint in `userData.albedo`. A Node lighting bake may use `{ load: () => new THREE.Texture() }` as its loader.

### Terrain shaders

Apply `map.matrix` to metric UVs or divide by `fieldCatalog[id].meters` once. Use the optional `fieldGLSL` fragment include for broad areas of loose terrain at close range. It chooses offsets at the vertices of a triangular lattice and blends samples using the same weights for each channel. Explicit gradients preserve mip selection across cell boundaries. Three reads per channel make this a foreground option. Keep rigid grids such as brick, asphalt joints and paving on their original UVs.

```glsl
FieldUV p = fieldUV(worldXZ / repeatMetres);
vec3 base = fieldColor(uColor, p, uLinearMean);
vec3 tangentNormal = fieldNormal(uNormal, p);
float roughness = fieldRoughness(uRoughness, p);
```

Use the corresponding untinted catalog mean for `uLinearMean`, then apply any surface tint after sampling. Compute `fieldUV` before nonuniform branches so the fragment derivatives are defined.

## Data budget

| Tier | Four terrain sets | Eight street sets | Total file bytes | Estimated RGBA8 with mipmaps |
| --- | ---: | ---: | ---: | ---: |
| Standard | 2,902,258 | 3,185,916 | 6,088,174 | 110.71 MiB |
| Compact | 460,232 | 419,108 | 879,340 | 15.90 MiB |

All 72 maps total 6,967,514 bytes. The four terrain base colors alone cost 1,516,510 bytes standard or 196,262 compact. The memory estimate sums mip levels for the entire tier and excludes CPU copies and driver overhead. The application can defer street finishes until first use.

## Rebuilding and verification

The checked-in map tiers work offline. Rebuilding uses the shared Python image processing helpers in `scripts/surfaces`. From this project directory, use Python 3.11 or newer, Node and the installed project dependencies.

```sh
python3 -m venv ../field-tools
../field-tools/bin/python -m pip install -r scripts/surfaces/requirements.txt
../field-tools/bin/python scripts/fieldmats/build.py --cache ../field-cache
../field-tools/bin/python scripts/fieldmats/audit.py --cache ../field-cache
node scripts/fieldmats/verify.mjs
node scripts/fieldmats/verify.mjs --compact
```

The first build downloads the pinned CC0 sources. Pass `--jobs 1` to reduce peak memory or direct output elsewhere with `--out` and `--catalog`. The audit checks both tiers. Omit its `--cache` argument for offline checks without comparisons to source files. Set `CHROME` to the browser executable and `FIELD_CHECK_DIR` to an external directory to retain diagnostic images. Use `--node-only` for loader checks alone.

The source audit found zero registration shift after encoding. The largest per-map 95th percentile normal error relative to the filtered source was 1.079° or less in either tier. Chrome WebGL2 on NVIDIA GB10 loaded and released 36 maps per tier with no GL errors. A custom fragment shader and Three.js agreed at every sampled pixel for metric paving UVs. Moving the light across blue lacquer reduced the standard-tier left probe from 130 to 41 display levels and raised the right probe from 37 to 152. The unlit control stayed at 110. A camera slide moved the highlight relative to the painted surface. These measurements isolate the materials from world lighting, interaction and frame-rate tests.

The optional terrain sampler was checked across three trail repeats. Directly averaging tangent-space normals reduced tangent RMS to 0.104 near triangle centers versus 0.181 at the corners. Correcting the weighted slope variance brought these values to 0.164 and 0.185. The compact tier improved from 0.090 and 0.156 to 0.143 and 0.159. The test uses the same positions and source image for both blends.
