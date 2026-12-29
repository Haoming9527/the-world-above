# The apartment garden

From the bed, the money tree breaks the bright window into layers. A smaller plant shares its shade. A prayer plant grows above a green glaze that pools darkly toward the foot of its pot. In the balcony garden the rosemary and chives have been left to grow tall, the periwinkles show signs of pruning and a tomato has three trusses ripening at different rates. Two loops of string join each tie to the cane.

## Build and test

Each visit requests five local files from `public/botany`. Compact devices request two smaller outdoor maps from its `compact` folder. No plant assets load from third parties during a visit. To run the checks or regenerate the files, start in the project root. The JavaScript tools use the project's locked dependencies. Regeneration also needs Python, curl and network access. The versions below match the production run.

```sh
npm ci
node scripts/botany/verify.mjs
CHROME_PATH=/usr/bin/google-chrome node scripts/botany/optics.mjs
CHROME_PATH=/usr/bin/google-chrome node scripts/botany/optics.mjs --compact

python3.11 -m venv /tmp/garden-tools
/tmp/garden-tools/bin/python -m pip install numpy==2.4.6 scipy==1.17.1 Pillow==13.0.0
/tmp/garden-tools/bin/python -B scripts/botany/build.py --cache /tmp/garden-sources --out /tmp/garden-output
node scripts/botany/verify.mjs /tmp/garden-output /tmp/garden-sources
diff -qr -x compact public/botany /tmp/garden-output
```

Omit `--out` to replace the shipped files. Omit `--cache` for a temporary download directory. The persistent cache allows additional tests on individual leaves and berries. The downloader checks SHA-256 digests against [the source manifest](../scripts/botany/sources.json). A second build from the checked scan files produced five byte-identical outputs on the production machine. Rebuild the [compact surface variants](../scripts/portable/README.md) if the two outdoor maps change.

## Construction

Call `createBotany()` once, add the object returned by `plant(id)` to a scene and call `update(elapsedSeconds, directionToSun)` as the day advances. Positions are in metres, +Y up, with each base centred at the origin. The troughs run along X and face +Z. Each unique plant uses one forward draw and one draw per shadow view in which it is visible.

| ID | Height in m | Triangles | Construction |
|---|---:|---:|---|
| `pachira` | 1.899 | 18,962 | Braided money tree with 90 curved leaflets, pale slip urn and saucer |
| `heart` | 0.841 | 12,065 | Variegated leaves, patterned terracotta, fresh soil |
| `calathea` | 0.767 | 10,348 | Two clumps of different ages in a celadon pot |
| `succulent` | 0.269 | 7,575 | Zebra rosette, gravel and white pot |
| `herbs` | 0.650 | 14,315 | Basil, rosemary, chives, fern and wood sorrel |
| `flower` | 0.705 | 18,148 | Periwinkles, ferns, wood sorrel |
| `tomato` | 1.343 | 18,324 | Bamboo cane, jute ties, 16 fruits, blossoms and a clay pot |

The library totals 99,737 triangles. Source file sizes total 4,977,448 bytes for a regular load and 4,218,996 bytes for a compact load. For memory planning, the two colour atlases and two packed normal and roughness maps occupy about 91 MiB when decoded as RGBA8 with full mip chains. The optional `createBotany({compact:true})` path halves both dimensions before upload, reducing the estimate to 23 MiB. Compact devices resize the room maps in the browser and load prefiltered outdoor maps. Instances of a species share their geometry and materials. Six-pixel gutters and extended pigment around cutout borders protect the edges in bilinear sampling.

- [Indoor plants](../scripts/botany/inside.py) deform bark and leaf stems together. The nursery scan of the succulent needed narrow tips restored at unresolved ends. [Containers](../scripts/botany/pots.py) have foot rings, turned lips, inner walls and a soil surface with partially buried clay chips. Both balcony trays measure 1.40 × 0.38 m.
- [Troughs](../scripts/botany/troughs.py) combine scanned clusters with individual bent shoots, curved blades, a flower funnel and opposing leaf pairs. [The tomato](../scripts/botany/tomato.py) grows compound leaves from a curved central vine. The truss angles leave space for wind deflection. Its largest red fruit sits close to the stalk while the younger crop above it remains green.
- [Material generation](../scripts/botany/atlas.py) models pinholes, slip drag, vertical glaze runs, low salt deposits on porous clay and the raised ribs of leaves. The [offline packer](../scripts/botany/pack.mjs) reduces geometry using UV and normal error, estimates diffuse visibility using 94 directions and alpha-aware ray tests, and stores 20 bytes per vertex before meshopt compression. The money tree also carries eight bytes per vertex for the room aperture and leaflet geometry. Position rounding is at most 0.031 mm per axis.
- The [material shader](../src/botany/leaf.js) adds green-weighted transmission to the diffuse response on the opposite side of the sheet. It receives the actual shadowed irradiance of each light. This is an RGB approximation. Surface highlights still use the standard rough dielectric model. The camera and depth materials share the same wind displacement. Static pots and the stake stay still. The room supplies local irradiance from its moving-object probes.

## Light through the money tree

The [crown generator](../scripts/botany/pachira.py) traces the pale ribs in the scanned colour atlas and maps them onto the original three-dimensional branches. Each of the 18 petioles thickens at the tip where five shorter stalks attach. Each blade has a tapered outline, an arched centreline, an individual twist and separate folds on either side of the midrib. Refer to the [Kwantlen Polytechnic University photographs](https://plantdatabase.kpu.ca/Plant/paaq), [Singapore NParks description](https://www.nparks.gov.sg/florafaunaweb/flora/3/0/3045) and [Flora de México measurements](https://efloramex.ib.unam.mx/cdm_dataportal/taxon/f16baf56-986f-455f-af20-ec26d3765cdf). Only the CC0 scan enters the assets.

Young tissue has a shorter optical path. Midrib coverage uses measured distance in metres, filtered over the pixel footprint. The normal map's local curvature supplies the smaller lateral ridges. A three-channel absorption estimate controls the transmitted colour. It approximates tissue variation without a species-specific spectral measurement.

The room probes supply ordinary indirect light. An additional [aperture estimate](../scripts/botany/flax.mjs) accounts for sunlight scattered by the west linen. At each vertex, 222 rays sample two parts of that curtain from the front and back of the sheet. The ray tests include the trunk, overlapping leaves and one partially transmitting layer. Runtime light follows incident solar power, elevation and curtain position. The visibility is baked at rest, so it follows the moving surface without tracing new paths for individual wrinkles or millimetres of leaf movement. The gallery copies use their own light. Recompute the aperture if the curtain, tree location or branching changes. The room's rigid lighting signatures can stay in place while only the terminal canopy changes within its current 5,784 vertices.

## Validation

The decoder check measures ground contact, normals, texture bounds, ambient visibility, culling bounds, anchoring and tray clearance over the wind envelope. Allowing for quantization and maximum motion in opposite directions, its conservative lower bound on fruit clearance is 4.79 mm to another fruit and 6.11 mm to a blade. These tests include the entire blade before cutouts and exclude the attached pedicels and calyces.

The browser check uses a 32 × 32 readback of a tomato leaf sample from a linear half-float render target. In Chrome WebGL 2 on an NVIDIA GB10, the measured green channel was 0.23178 with direct light and 0.13718 with backlighting. Transmission fell to zero with an opaque obstacle, zero tissue weight or no direct light. Enabling self-shadowing retained the backlit value. At a specular peak the smoother control yielded 0.54131 green and the rough control 0.16359. Advancing the clock by 0.78 s on the actual tomato changed 13,029 of 65,536 pixels. Returning to the start reproduced all four channels exactly. These values describe a controlled material study, independent of apartment exposure. Compact mode also passed the optical checks with 1,408 × 1,024 and 1,024 × 768 texture pairs.

The [crown check](../scripts/botany/pachira-check.mjs) runs with the optional build cache. It tests decoded triangles at rest and 32 wind phases. All 3,564 trunk and blade connections held, with no crossings between shoots or outside the 12 mm junction regions. The shortest and longest leaflets including their stalks measured 95 and 307 mm. The smallest triangle measured 4.27 mm². The minimum dot product between a triangle and its vertex normals was 0.707. The wind test samples the animation and cannot rule out every instant in between. A separate bound allows the full wind envelope at each vertex of the gallery copy. It leaves at least 17.17 mm to the east wall and its projecting trim.

On the same patch of Pachira pigment in Chrome, the green readback under reverse illumination measured 0.20545 for young tissue, 0.09331 for mature tissue and 0.18204 on the young midrib. An opaque screen or zero incident power returned zero. Compact mode returned 0.20646, 0.09377 and 0.18254. In a close view of the installed tree at 06:18, the scattered contribution from the linen averaged 0.00443 green radiance across 161,182 fully covered samples in the upper crown. Gathering the linen reduced that term to 0.000068 as direct light entered. The same scattering term was zero at midday and 22:00.

### Runtime cost

Start the project with `npm run dev`. From another terminal, run the browser measurements against the same process. Use a quiet GPU with `EXT_disjoint_timer_query_webgl2`.

```sh
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --aperture
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --sway
```

The [timing tool](../scripts/botany/timing.mjs) brackets the tree's forward and shadow draws in the operating renderer. The first pose matches opening frame 24. The second looks up through the canopy from 1.4 m away. Each pose warms for eight frames. The optional aperture check runs afterwards and reads the scattered term on the linear target before exposure. A fixed pose at a fixed instant reuses its shadow map. The `--sway` run advances wind by 1/60 second per frame to include shadow refreshes.

Under Chrome on an NVIDIA GB10 at 1,920 × 1,080, tier 2, 4× MSAA, the installed money tree measured the following GPU times. The figures include the entire plant and pot in their single forward draw. The shadow figures count only frames with a fresh map. They describe this desktop GPU and exclude the rest of the scene.

| Pose | Fixed forward median / p95 | Moving forward median / p95 | Shadow median / p95 | Shadow refreshes |
|---|---:|---:|---:|---:|
| Wake | 0.094 / 0.096 ms | 0.094 / 0.095 ms | 0.010 / 0.011 ms | 20 / 60 |
| Near | 0.173 / 0.182 ms | 0.172 / 0.179 ms | 0.010 / 0.012 ms | 20 / 60 |

A separate fixed comparison kept the previous room and changed only the money tree. Median forward cost from the bed went from 0.086 to 0.094 ms. Up close, it went from 0.185 to 0.173 ms. The new shader reads the normal texture at four adjacent points for lateral veins. The blade outlines use triangles, which removes alpha cutouts and their overdraw around the leaves.

## Asset credits

The following Poly Haven meshes and textures were adapted under [CC0 1.0](https://polyhaven.com/license). The manifest links the exact source files. All additional geometry, procedural maps, packing and wind code were made for this project.

- Rob Tuytel and Rico Cilliers made [Pachira Aquatica 01](https://polyhaven.com/a/pachira_aquatica_01), [Calathea Orbifolia 01](https://polyhaven.com/a/calathea_orbifolia_01) and [Fern 02](https://polyhaven.com/a/fern_02).
- Rico Cilliers made [Potted Plant 02](https://polyhaven.com/a/potted_plant_02) and [Shrub Sorrel 01](https://polyhaven.com/a/shrub_sorrel_01).
- James Ray Cock made [Potted Plant 04](https://polyhaven.com/a/potted_plant_04).
- Amal Kumar made [Periwinkle Plant](https://polyhaven.com/a/periwinkle_plant) and [Farm Soil](https://polyhaven.com/a/farm_soil).

## Photographic and optical studies

The photographs below were used for observation only and are absent from the distribution.

- The [Kinuta Terrace apartment](https://normcph.com/project/kinuta-terrace/) shows the large difference in brightness between overlapping leaves and a gauze curtain. [Kent East Hill Nursery](https://www.kenteasthillnursery.com/products/copy-of-pachira-aquatica-6-money-tree-braid) and [Y-Bonsai](https://www.y-bonsai.co.jp/shopdetail/000000015156/) show the narrowing braid and clusters at uneven heights. Inspect through the crown from both sides of the glass.
- [Plants for All Seasons](https://www.plantsforallseasons.co.uk/products/55-70cm-calathea-orbifolia-prayer-plant-17cm-pot) shows pale bands and a cupped margin turning into a bright edge. [Finest Green](https://finestgreen.de/products/mm-amm139) shows light falling away quickly between layered leaves. [NC State Extension](https://plants.ces.ncsu.edu/plants/haworthiopsis-attenuata/common-name/zebra-plant/) shows threadlike zebra plant tips and occasional dry copper ends.
- [Niimien’s balcony](https://www.niimien.com/blog/wp-content/uploads/2017/04/2.jpg), [Bloomfield](https://www.bloomfield.jp/sekou/01.html) and [YouYou Time](https://youyoutime.jp/articles/10010908) show trough lips catching hard light, foliage projecting above a rail and taller flowers rising from a lower mass. Check both trays from above and at the level of the soil.
- [Nemunoki’s planting record](https://ameblo.jp/nemunoki102028/entry-12680990251.html) shows the clearance left by a loose tie. [Kagome’s growing community](https://and.kagome.co.jp/talk/tomacomi/tomato_trouble/79712/) and [Mamagirl](https://mamagirl.jp/0000194452) show curved trusses, raised calyces and fruit at different stages.
- Stéphane Jacquemoud and Susan L. Ustin’s [Modeling Leaf Optical Properties](https://www.photobiology.info/Jacq_Ustin.html) separates reflection at the surface from internal scattering and transmission. This informed the distinction between the moving surface glint and the colour of the backlit leaf.

### Leaf optics in the room

The room's normal-map horizon suppresses a specular reflection when the geometric surface turns away from the key. The same rule applied to all diffuse light used to remove the separate transmitted response. The material now carries this contribution separately until it can be admitted from the other hemisphere. It samples the room's three-dimensional irradiance grid on both sides. Which side contributes through pigment, and which by reflection, changes when you walk behind the plant. The unpigmented parts of each supporting pot remain opaque.

A broad green maximum in both reflectance and transmittance is visible in Fig. 3 of [*Plant ecophysiological processes in spectral profiles*](https://pmc.ncbi.nlm.nih.gov/articles/PMC8245376/). This is a qualitative guide to the three-channel response. It does not calibrate a particular household cultivar.

Run `node tests/leaf-room.mjs` with the development server running. The 72 × 72 half-float fixture uses the production material, a flat normal and a uniform pigment swatch. In Chrome, with backlighting, mean green over the central 256 pixels was 0.22644 in the opening and 0.02908 under the west gauze. An opaque swatch returned zero. Illuminating only the far side from the probe grid produced 0.03528, versus 0.06482 on the near side. Reversing the observer and the light field together recovered the same RGB values. Both contributions together produced 0.10010 green. The test rejects lost transmission, leakage into the pot, an inverted back face and a nonadditive response. Compare both sides of the actual canopy, then draw and release the curtains.

