# The apartment garden

From the bed, the money tree breaks the bright window into layers. A smaller plant shares its shade. A prayer plant grows above a green glaze that pools darkly toward the foot of its pot. In the balcony garden the rosemary and chives have been left to grow tall, the periwinkles show signs of pruning and a tomato has three trusses ripening at different rates. Two loops of string join each tie to the cane.

## Build and test

A visit requests one local mesh file and two pairs of maps. Compact devices use smaller outdoor maps. The [texture loader](../src/base/loader.js) can substitute an ASTC block file for the compact outdoor normal and roughness map. No plant assets load from third parties during a visit. To run the checks or regenerate the files, start in the project root. The JavaScript tools use the project's locked dependencies. Regeneration also needs Python, curl and network access. The versions below match the production run.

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
| `pachira` | 1.902 | 19,551 | Braided money tree with 95 curved leaflets, exposed roots, speckled stoneware and saucer |
| `heart` | 0.841 | 11,486 | Variegated leaves, turned red earthenware, recessed compost |
| `calathea` | 0.767 | 10,348 | Two clumps of different ages in a celadon pot |
| `succulent` | 0.269 | 7,575 | Zebra rosette, gravel and white pot |
| `herbs` | 0.650 | 14,315 | Basil, rosemary, chives, fern and wood sorrel |
| `flower` | 0.705 | 18,148 | Periwinkles, ferns, wood sorrel |
| `tomato` | 1.343 | 18,324 | Bamboo cane, jute ties, 16 fruits, blossoms and a clay pot |

The library totals 99,747 triangles. The five local files total 4,940,269 bytes for the regular profile, 4,181,817 bytes for compact with JPEG and 4,039,787 bytes for compact with ASTC. For memory planning, the two colour atlases and two packed normal and roughness maps occupy about 91 MiB when decoded as RGBA8 with full mip chains. The optional `createBotany({compact:true})` path halves both dimensions before upload, reducing the estimate to 23 MiB. Compact devices resize the room maps in the browser and load prefiltered outdoor maps. Instances of a species share their geometry and materials. Six-pixel gutters and extended pigment around cutout borders protect the edges in bilinear sampling.

- [Indoor plants](../scripts/botany/inside.py) deform bark and leaf stems together. The nursery scan of the succulent needed narrow tips restored at unresolved ends. [Containers](../scripts/botany/pots.py) have foot rings, turned lips, inner walls and a soil surface with partially buried clay chips. Both balcony trays measure 1.40 × 0.38 m.
- [Troughs](../scripts/botany/troughs.py) combine scanned clusters with individual bent shoots, curved blades, a flower funnel and opposing leaf pairs. [The tomato](../scripts/botany/tomato.py) grows compound leaves from a curved central vine. The truss angles leave space for wind deflection. Its largest red fruit sits close to the stalk while the younger crop above it remains green.
- [Material generation](../scripts/botany/atlas.py) models pinholes, slip drag, vertical glaze runs, low salt deposits on porous clay and the raised ribs of leaves. The [offline packer](../scripts/botany/pack.mjs) reduces geometry using UV and normal error, estimates diffuse visibility using 94 directions and alpha-aware ray tests, and stores 20 bytes per vertex before meshopt compression. The money tree also carries eight bytes per vertex for the room aperture and leaflet geometry. Position rounding is at most 0.031 mm per axis.
- The [material shader](../src/botany/leaf.js) adds green-weighted transmission to the diffuse response on the opposite side of the sheet. It receives the actual shadowed irradiance of each light. This is an RGB approximation. Surface highlights still use the standard rough dielectric model. The camera and depth materials share the same wind displacement. Static pots and the stake stay still. The room supplies local irradiance through its moving-object probes and [rigid surface measurements](planter-light.md).

## The pots at the window

The [turned profiles](../scripts/botany/pots.py) are in millimetres. The main vessel rolls back into a well with a 391 mm nominal crest. Its foot bears on a separate saucer at 17 mm. Both bearing surfaces stay level as the walls drift slightly off centre. The red pot follows the scanned outline at 87% scale in the apartment. The [surface generator](../scripts/botany/kiln.py) maps relief along the length of each profile. A tilted dip in pale glaze leaves an exposed foot, a few heavier runs and small breaks at the ends of the finger marks. The fired surface carries its own roughness, so reflections narrow on the pale glaze and soften over iron specks and the exposed foot. Water marks interrupt the warm colour of the porous red clay. Its existing embossed band follows the curve below the lip.

Only the lower part of the braided trunk lengthens to meet the new planting height. Its normal transform includes the changing stretch. Five roots emerge from the swollen shoulders and one smaller branch follows the compost. A triangulated mound covers their tips. The loose grains have irregular ridges and open lower edges that follow the measured slope under each piece.

The [planter checks](../scripts/botany/planters.mjs) run against the compressed delivery geometry. They check bearing contact, gaps around the compost, intersections of all 177 fragments with the soil, burial of the open edges and attachment of the roots. The [gallery check](../scripts/botany/gallery-check.mjs) uses the installed transforms and includes the full motion bounds of both plants in each pair. After quantization the least measured recess at the outer edge of the soil was 16.1 mm in the stoneware and 16.3 mm in the installed red pot.

At a seated eye height of 928 mm, the old tall lip hid most of the planting. The check resets the player and lens, then casts 16 first-hit rays per output pixel into the resting model. The measurements describe geometric visibility before filtering, bloom or exposure. Each width below counts the columns where the viewer sees at least one pixel of fill between bark or roots and the front lip. The portrait view crops the tree at the left edge.

| Opening view | Previous soil | New soil | Raised grains | Width of exposed fill beneath the roots |
|---|---:|---:|---:|---:|
| Desktop, 1,920 × 1,080 | 7.2 px² | 411.4 px² | 51.3 px² | 57.75 px |
| Portrait, 390 × 844 CSS, 499 × 1,080 output | 2.8 px² | 93.8 px² | 7.6 px² | 14.25 px |

The packer appends the new crown after simplifying the actual stem, roots and container. It computes visibility with the assembled crown in place. Rebuild the [apartment lighting](planter-light.md) after changing geometry or occlusion. The surface positions, vertex order and local visibility all affect those records.

## Light through the money tree

See [foliage](foliage.md) for the current shoots, the companion arrowhead and their optical checks.

The [crown generator](../scripts/botany/pachira.py) traces the pale ribs in the scanned colour atlas and maps them onto the original three-dimensional branches. Each of the 19 petioles thickens at the tip where five shorter stalks attach. Each centreline bends by rotating successive segments, preserving length and the join at the stalk. A newly opened blade can stand nearly upright while the tip of an older, heavier one hooks downward. The wings unfold by different angles on either side of the rib. A turned margin catches the window from one side while the adjacent surface faces the floor.

The shape references include [Kwantlen Polytechnic University](https://plantdatabase.kpu.ca/Plant/paaq), [Singapore NParks](https://www.nparks.gov.sg/florafaunaweb/flora/3/0/3045) and [Flora de México](https://efloramex.ib.unam.mx/cdm_dataportal/taxon/f16baf56-986f-455f-af20-ec26d3765cdf). The [New York Botanical Garden photograph](https://www.nybg.org/planttalk/the-key-to-good-fortune-with-your-money-tree/) shows the sharp change in transmitted light where one blade crosses another. The [GreenSnap study](https://greensnap.co.jp/columns/rootrot_pachira) shows rolled edges and trailing points. Only the CC0 scan enters the assets.

Table 2 of [the irradiance study of two tropical species](https://www.scielo.br/j/brag/a/dY9qqGPgs5w6msZLqNFfqHP/?lang=en) reports about 143 µm of mesophyll and 30 µm of combined epidermis under partial light for *P. aquatica*. The shader starts at 173 µm, tapering toward the tip and margin. Younger tissue is thinner and contains less pigment. Midrib coverage uses measured distance in metres filtered over the pixel footprint. The local slopes in the scanned normal map change the spacing and strength of the smaller ridges. The pale bundles scatter more light on the lit face and attenuate it on the opposite face.

[The material](../src/botany/leaf.js) uses refraction through an effective index of 1.46 to increase the optical path at grazing angles. Diffuse scattering softens that angle dependence. Three baseline extinction coefficients of 24.5, 13.4 and 31.6 per millimetre give a transmission maximum in the green. Each RGB channel has a shared budget for diffuse reflection and hemispherical transmission with a reserve for surface reflection and losses. Weighting the forward lobe by the cosine of the viewing angle and integrating over a hemisphere gives a normal-incidence multiplier of 0.68, the value used for both room fields. The taper, pigment variation, index and extinctions are approximations. No spectral data were measured from this cultivar.

At close range the [backlit money tree photographed by Devin Cunningham](https://photo.devincunningham.com/p/WzaoD6Y7) shows pale conducting bundles, dark shoulders and another order of branching just inside the margin. The shader bends the secondary branches with the scanned relief. Where these branches approach the edge, they turn to meet their neighbours. Smaller channels follow boundaries between nearby groups of cells. The rounded primary bundle broadens near each branch. Its optical thickness differs from that of the green sheet.

The finer networks use irregular cell spacing in millimetres measured along and across the blade. Their scale follows the range of tertiary and smaller veins in [Sack and Frole’s study of ten tropical tree species](https://esapubs.org/archive/ecol/E087/026/appendix-A.htm). This is an analogy across broadleaf species. The living arrangement also contains blind endings and smaller structures below the scale resolved here. Only the larger loops and a subset of their fine connecting channels are explicit. The remaining tissue contributes to the average attenuation.

The room probes supply ordinary indirect light. An additional [aperture estimate](../scripts/botany/flax.mjs) accounts for sunlight scattered by the west linen. At each vertex, 222 rays sample two parts of that curtain from the front and back of the sheet. The ray tests include the trunk, overlapping leaves and one partially transmitting layer. Runtime light follows incident solar power, elevation and curtain position. The visibility is baked at rest, so it follows the moving surface without tracing new paths for individual wrinkles or millimetres of leaf movement. The gallery copies use their own light. Recompute the aperture if the curtain, tree location or branching changes. The room's rigid lighting signatures can stay in place while only the terminal canopy changes within its current 5,784 vertices.

## Validation

The decoder check measures ground contact, normals, texture bounds, ambient visibility, culling bounds, anchoring and tray clearance over the wind envelope. Allowing for quantization and maximum motion in opposite directions, its conservative lower bound on fruit clearance is 4.79 mm to another fruit and 6.11 mm to a blade. These tests include the entire blade before cutouts and exclude the attached pedicels and calyces.

The browser check uses a 32 × 32 readback of a tomato leaf sample from a linear half-float render target. In Chrome WebGL 2 on an NVIDIA GB10, the measured green channel was 0.23178 with direct light and 0.13718 with backlighting. Transmission fell to zero with an opaque obstacle, zero tissue weight or no direct light. Enabling self-shadowing retained the backlit value. At a specular peak the smoother control yielded 0.54131 green and the rough control 0.16359. Advancing the clock by 0.78 s on the actual tomato changed 13,029 of 65,536 pixels. Returning to the start reproduced all four channels exactly. These values describe a controlled material study, independent of apartment exposure. Compact mode also passed the optical checks with 1,408 × 1,024 and 1,024 × 768 texture pairs.

The [crown check](../scripts/botany/pachira-check.mjs) runs with the optional build cache. It tests decoded triangles at rest and 32 wind phases. All 3,762 trunk and blade connections held, with no crossings between shoots or outside the 12 mm junction regions. The shortest and longest leaflets including their stalks measured 95 and 307 mm. The smallest triangle measured 2.04 mm². The minimum dot product between a triangle and its vertex normals was 0.588. The [continuous wind checks](foliage.md#shape-at-the-window) also bound the separation between shoots and the contact at all 114 joints. The test for a leaf folding through itself still uses sampled instants. Under the full wind bound, the east gallery pair retains at least 30.31 mm of clearance between plants and 28.09 mm to the surrounding trim. The west pair retains 19.96 mm and 17.46 mm respectively.

On one patch of Pachira pigment under reverse illumination, green radiance measured 0.32206 in young tissue, 0.11805 in mature tissue and 0.18285 in the young midrib. An opaque screen or zero incident power returned zero. The compact maps returned 0.31452, 0.11844 and 0.18275. The [optics check](../scripts/botany/optics.mjs) also replaces the pigment with a known reflectance and compares a separate scalar calculation against 32 × 32 linear half-float measurements. It crosses three inclinations and three stages of development with edge and blade samples. The largest absolute error in the 54 RGB comparisons was 0.00024 on both tiers. In all nine pairs the thin margin transmitted more green than the centre of the lamina. These checks validate implementation of the model. They cannot establish an exact match to a living specimen.

The same fixture moves from a macro view to a coarser view of a known swatch. For 0.12, 0.27, 0.52 and 1.1 mm per pixel, the small channels change effective optical thickness by an average magnitude of 7.307, 4.195, 3.473 and 0.896 µm. The shader filters their contribution as the sampling area grows. At 1.7 and 3.8 mm per pixel the additional term measured exactly zero. The folds, colour scan, primary rib, wider secondary ridges and two-sided indirect light remain active.

The secondary veins start at slightly different places on either side of the primary rib. A pixel straddling that rib could average across unrelated branches. The shader now measures the rate of change within each half of the blade. To test this, the fixture moves one patch of uniform pigment by exactly one pixel. After alignment, the largest change in transmitted green across two ages and seven sampling distances was 0.000244. The largest sum of diffuse reflection and transmitted light in any colour channel of those patches was 0.55273 for a unit input.

The emerging fan folds between 73° and 92° across the five midribs. The older upper fan spans 43° to 75°. The largest change between successive stations along any midrib is 32.45°. The geometry test reports the individual angles. The canopy has 5,784 vertices and 8,676 triangles.

### Earlier room measurement

These irradiance readings were made with the earlier 18-petiole crown.

At 06:18 in the installed room, the scattered contribution from the linen averaged 0.00718 green radiance across 154,027 fully covered samples in the upper crown. At 37%, 68% and full gathering the means were 0.00450, 0.00122 and 0.000116. Total green radiance rose from 0.03154 to 0.08621 between the two extremes as direct light entered. The scattered solar term was zero at midday and 22:00. Compare the five blades from the wake pose and just below the fan, looking along their edges. Turn back from the glass to inspect the pale underside of the folded midribs. Check the silhouette of the upper shoot and the tree's floor contact before and after moving the linen.

### Runtime cost

Start the project with `npm run dev`. From another terminal, run the browser measurements against the same process. Use a quiet GPU with `EXT_disjoint_timer_query_webgl2`.

```sh
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --aperture
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --sway --repeat-fixed --macro --aperture
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --sway --repeat-fixed --macro --pots --frames
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --sway --repeat-fixed --macro --pots --frames --touch
```

The [timing tool](../scripts/botany/timing.mjs) brackets the forward and shadow draws of both window plants in the operating renderer. The first pose matches opening frame 24. The canopy view looks up through the leaves from 1.4 m away. The optional `--macro` pose looks toward the midrib of an upper leaflet from 25 cm. Each pose warms for eight frames. The optional aperture check runs afterwards and reads the scattered term on the linear target before exposure. A fixed pose at a fixed instant reuses its shadow map. The `--sway` run advances wind by 1/60 second per frame to include shadow refreshes. Add `--repeat-fixed` to repeat each pose with the wind clock stopped.

Add `--pots` for a closer view of both planted vessels. The `--touch` flag requests Chrome touch emulation at 390 × 844 CSS pixels, DPR 2 and tier 0, and reproduces opening frame 12. An off-screen plant can have zero forward draws. The `--frames` flag runs separate whole GPU frame queries. Presentation cadence needs an independent test such as [the frame profiler](../tests/perf.mjs).

### Earlier timing series

The following measurements used the earlier 18-petiole crown and the taller pot.

Under Chrome on an NVIDIA GB10 at 1,920 × 1,080, tier 2, 4× MSAA, the installed money tree measured the following GPU times. The figures include the entire plant and pot in their single forward draw. The shadow figures count only frames with a fresh map. They describe this desktop GPU and exclude the rest of the scene.

| Pose | Fixed forward median / p95 | Moving forward median / p95 | Shadow median / p95 | Shadow refreshes |
|---|---:|---:|---:|---:|
| Wake | 0.0821 / 0.0889 ms | 0.0826 / 0.0844 ms | 0.0099 / 0.0204 ms | 20 / 60 |
| Near | 0.2614 / 0.2670 ms | 0.2589 / 0.2647 ms | 0.0114 / 0.0530 ms | 20 / 60 |
| Macro | 0.5151 / 0.5199 ms | 0.5155 / 0.5220 ms | 0.0110 / 0.0133 ms | 20 / 60 |

We ran the original build, the revised build twice, then the original again. The figures average the two medians and 95th percentiles for each version. Each launch used a new browser with 60 frames per condition and pose. The earlier moving tree took 0.0889 ms from bed, 0.1728 ms at 1.4 m and 0.2486 ms at 25 cm by the same median measure. At a distance, the shader uses a single sample of the existing leaf relief for the lateral bundles. It resolves the small channels only where their projected size warrants it. The update adds no texture, sampler or draw call and keeps the same vertex storage.

A separate pair used the same desktop, cameras and Chrome viewport, with the compact assets and tier 0. The internal target was 1365 × 768. Moving forward draws from bed, near the tree and at 25 cm respectively took 0.0521, 0.1384, 0.2679 ms. The earlier geometry and material took 0.0467, 0.0833, 0.1253 ms. This test includes reduced resolution and smaller atlases. Phone GPUs may have very different limits.

## Asset credits

The following Poly Haven meshes and textures were adapted under [CC0 1.0](https://polyhaven.com/license). The manifest links the exact source files. All additional geometry, procedural maps, packing and wind code were made for this project.

- Rob Tuytel and Rico Cilliers made [Pachira Aquatica 01](https://polyhaven.com/a/pachira_aquatica_01), [Calathea Orbifolia 01](https://polyhaven.com/a/calathea_orbifolia_01) and [Fern 02](https://polyhaven.com/a/fern_02).
- Rico Cilliers made [Potted Plant 02](https://polyhaven.com/a/potted_plant_02) and [Shrub Sorrel 01](https://polyhaven.com/a/shrub_sorrel_01).
- James Ray Cock made [Potted Plant 04](https://polyhaven.com/a/potted_plant_04).
- Amal Kumar made [Periwinkle Plant](https://polyhaven.com/a/periwinkle_plant) and [Farm Soil](https://polyhaven.com/a/farm_soil).

## Photographic and optical studies

The photographs below were used for observation only and are absent from the distribution.

- [Epic Gardening](https://www.epicgardening.com/money-tree-plant/) shows rough pale collars, green upper bark and winding surface roots among the white grains. A [Greenex nursery photograph](https://www.greenex.com/media/4t3dirrc/pachira-aquatica-assortment-2019-2020.pdf#page=2) shows the separate swollen trunks approaching the soil line.
- [Clay Beehive](https://claybeehive.com/products/rustic-textured-speckled-planters) shows iron specks, the uneven edge of a glaze dip and clay exposed on the edges of the finger marks. [Wakefield Handmade](https://www.wakefieldhandmade.com/blogs/news/patina) shows mineral deposits, raised rims and irregular bands left by the wheel. A [43 × 35 cm planter](https://www.rhsplants.co.uk/product/_/indoor-outdoor-terracotta-pot-with-glazed-saucer-large/classid.2000046523/) provided a scale comparison for the ceramic and saucer.
- The [Kinuta Terrace apartment](https://normcph.com/project/kinuta-terrace/) shows the large difference in brightness between overlapping leaves and a gauze curtain. [Kent East Hill Nursery](https://www.kenteasthillnursery.com/products/copy-of-pachira-aquatica-6-money-tree-braid) and [Y-Bonsai](https://www.y-bonsai.co.jp/shopdetail/000000015156/) show the narrowing braid and clusters at uneven heights. Inspect through the crown from both sides of the glass.
- [Plants for All Seasons](https://www.plantsforallseasons.co.uk/products/55-70cm-calathea-orbifolia-prayer-plant-17cm-pot) shows pale bands and a cupped margin turning into a bright edge. [Finest Green](https://finestgreen.de/products/mm-amm139) shows light falling away quickly between layered leaves. [NC State Extension](https://plants.ces.ncsu.edu/plants/haworthiopsis-attenuata/common-name/zebra-plant/) shows threadlike zebra plant tips and occasional dry copper ends.
- [Niimien’s balcony](https://www.niimien.com/blog/wp-content/uploads/2017/04/2.jpg), [Bloomfield](https://www.bloomfield.jp/sekou/01.html) and [YouYou Time](https://youyoutime.jp/articles/10010908) show trough lips catching hard light, foliage projecting above a rail and taller flowers rising from a lower mass. Check both trays from above and at the level of the soil.
- [Nemunoki’s planting record](https://ameblo.jp/nemunoki102028/entry-12680990251.html) shows the clearance left by a loose tie. [Kagome’s growing community](https://and.kagome.co.jp/talk/tomacomi/tomato_trouble/79712/) and [Mamagirl](https://mamagirl.jp/0000194452) show curved trusses, raised calyces and fruit at different stages.
- Stéphane Jacquemoud and Susan L. Ustin’s [Modeling Leaf Optical Properties](https://www.photobiology.info/Jacq_Ustin.html) separates reflection at the surface from internal scattering and transmission. This informed the distinction between the moving surface glint and the colour of the backlit leaf.

### Leaf optics in the room

The room's normal-map horizon suppresses a specular reflection when the geometric surface turns away from the key. The same rule applied to all diffuse light used to remove the separate transmitted response. The material now carries this contribution separately until it can be admitted from the other hemisphere. It samples the room's three-dimensional irradiance grid on both sides. Which side contributes through pigment, and which by reflection, changes when you walk behind the plant. The unpigmented parts of each supporting pot remain opaque.

A broad green maximum in both reflectance and transmittance is visible in Fig. 3 of [*Plant ecophysiological processes in spectral profiles*](https://pmc.ncbi.nlm.nih.gov/articles/PMC8245376/). This is a qualitative guide to the three-channel response. It does not calibrate a particular household cultivar.

Run `node tests/leaf-room.mjs` with the development server running. The 72 × 72 half-float fixture uses the production material, a flat normal and a uniform pigment swatch. In Chrome, with backlighting, mean green over the central 256 pixels was 0.22644 in the opening and 0.02908 under the west gauze. An opaque swatch returned zero. Illuminating only the far side from the probe grid produced 0.03528, versus 0.06482 on the near side. Reversing the observer and the light field together recovered the same RGB values. Both contributions together produced 0.10010 green. The test rejects lost transmission, leakage into the pot, an inverted back face and a nonadditive response. Compare both sides of the actual canopy, then draw and release the curtains.

