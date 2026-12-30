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

For comparison, a 4× MSAA readback of the actual room material before exposure gave 410 square pixels of soil on desktop. In the portrait run it gave 210 square pixels on the intermediate target, equivalent to 93.3 at the output resolution. The two methods use different sampling patterns.

The packer appends the new crown after simplifying the actual stem, roots and container. It computes visibility with the assembled crown in place. Rebuild the [apartment lighting](planter-light.md) after changing geometry or occlusion. The surface positions, vertex order and local visibility all affect those records.

## Light through the money tree

See [foliage](foliage.md) for the current shoots, the companion arrowhead and their optical checks.

The [crown generator](../scripts/botany/pachira.py) traces the pale ribs in the scanned colour atlas and maps them onto the original three-dimensional branches. Each of the 19 petioles thickens at the tip where five shorter stalks attach. Each centreline bends by rotating successive segments, preserving length and the join at the stalk. A newly opened blade can stand nearly upright while the tip of an older, heavier one hooks downward. The wings unfold by different angles on either side of the rib. A turned margin catches the window from one side while the adjacent surface faces the floor.

The shape references include [Kwantlen Polytechnic University](https://plantdatabase.kpu.ca/Plant/paaq), [Singapore NParks](https://www.nparks.gov.sg/florafaunaweb/flora/3/0/3045) and [Flora de México](https://efloramex.ib.unam.mx/cdm_dataportal/taxon/f16baf56-986f-455f-af20-ec26d3765cdf). The [New York Botanical Garden photograph](https://www.nybg.org/planttalk/the-key-to-good-fortune-with-your-money-tree/) shows the sharp change in transmitted light where one blade crosses another. The [GreenSnap study](https://greensnap.co.jp/columns/rootrot_pachira) shows rolled edges and trailing points. Only the CC0 scan enters the assets.

Table 2 of [the irradiance study of two tropical species](https://www.scielo.br/j/brag/a/dY9qqGPgs5w6msZLqNFfqHP/?lang=en) reports about 143 µm of mesophyll and 30 µm of combined epidermis under partial light for *P. aquatica*. The shader starts at 173 µm, tapering toward the tip and margin. Younger tissue is thinner and contains less pigment. Midrib coverage uses measured distance in metres filtered over the pixel footprint. The local slopes in the scanned normal map change the spacing and strength of the smaller ridges. The pale bundles scatter more light on the lit face and attenuate it on the opposite face.

[The material](../src/botany/leaf.js) uses refraction through an effective index of 1.46 to increase the optical path at grazing angles. Diffuse scattering softens that angle dependence. Three baseline extinction coefficients of 24.5, 13.4 and 31.6 per millimetre give a transmission maximum in the green. Each RGB channel has a shared budget for diffuse reflection and hemispherical transmission with a reserve for surface reflection and losses. Weighting the forward lobe by the cosine of the viewing angle and integrating over a hemisphere gives a normal-incidence multiplier of 0.68, the value used for both room fields. The taper, pigment variation, index and extinctions are approximations. No spectral data were measured from this cultivar.

At close range the [backlit money tree photographed by Devin Cunningham](https://photo.devincunningham.com/p/WzaoD6Y7) shows pale conducting bundles, dark shoulders and another order of branching just inside the margin. The shader bends the secondary branches with the scanned relief. Where these branches approach the edge, they turn to meet their neighbours. Smaller channels follow boundaries between nearby groups of cells. The rounded primary bundle broadens near each branch. Its optical thickness differs from that of the green sheet.

The finer networks use irregular cell spacing in millimetres measured along and across the blade. Their scale follows the range of tertiary and smaller veins in [Sack and Frole’s study of ten tropical tree species](https://esapubs.org/archive/ecol/E087/026/appendix-A.htm). This is an analogy across broadleaf species. The living arrangement also contains blind endings and smaller structures below the scale resolved here. Only the larger loops and a subset of their fine connecting channels are explicit. The remaining tissue contributes to the average attenuation.

The [room probes](leaf-field.md) supply indirect light to both sides of the plant. An additional [aperture estimate](../scripts/botany/flax.mjs) accounts for sunlight scattered by the west linen. At each vertex, 222 rays sample two parts of that curtain from the front and back of the sheet. The ray tests include the trunk, overlapping leaves and one partially transmitting layer. Runtime light follows incident solar power, elevation and curtain position. The visibility is baked at rest, so it follows the moving surface without tracing new paths for individual wrinkles or millimetres of leaf movement. The gallery copies use their own light. Recompute the aperture if the curtain, tree location or branching changes. The room's rigid lighting signatures can stay in place while only the terminal canopy changes within its current 5,784 vertices.

## Validation

The decoder check measures ground contact, normals, texture bounds, ambient visibility, culling bounds, anchoring and tray clearance over the wind envelope. Allowing for quantization and maximum motion in opposite directions, its conservative lower bound on fruit clearance is 4.79 mm to another fruit and 6.11 mm to a blade. These tests include the entire blade before cutouts and exclude the attached pedicels and calyces.

The browser check uses a 32 × 32 readback of a tomato leaf sample from a linear half-float render target. In Chrome WebGL 2 on an NVIDIA GB10, the measured green channel was 0.23178 with direct light and 0.13718 with backlighting. Transmission fell to zero with an opaque obstacle, zero tissue weight or no direct light. Enabling self-shadowing retained the backlit value. At a specular peak the smoother control yielded 0.54131 green and the rough control 0.16359. Advancing the clock by 0.78 s on the actual tomato changed 13,029 of 65,536 pixels. Returning to the start reproduced all four channels exactly. These values describe a controlled material study, independent of apartment exposure. Compact mode also passed the optical checks with 1,408 × 1,024 and 1,024 × 768 texture pairs.

The [crown check](../scripts/botany/pachira-check.mjs) runs with the optional build cache. It tests decoded triangles at rest and 32 wind phases. All 3,762 trunk and blade connections held, with no crossings between shoots or outside the 12 mm junction regions. The shortest and longest leaflets including their stalks measured 95 and 307 mm. The smallest triangle measured 2.04 mm². The minimum dot product between a triangle and its vertex normals was 0.588. The [continuous wind checks](foliage.md#shape-at-the-window) also bound the separation between shoots and the contact at all 114 joints. The test for a leaf folding through itself still uses sampled instants. Under the full wind bound, the east gallery pair retains at least 30.31 mm of clearance between plants and 28.09 mm to the surrounding trim. The west pair retains 19.96 mm and 17.46 mm respectively.

On one patch of Pachira pigment under reverse illumination, green radiance measured 0.32206 in young tissue, 0.11805 in mature tissue and 0.18285 in the young midrib. An opaque screen or zero incident power returned zero. The compact maps returned 0.31452, 0.11844 and 0.18275. The [optics check](../scripts/botany/optics.mjs) also replaces the pigment with a known reflectance and compares a separate scalar calculation against 32 × 32 linear half-float measurements. It crosses three inclinations and three stages of development with edge and blade samples. The largest absolute error in the 54 RGB comparisons was 0.00024 on both tiers. In all nine pairs the thin margin transmitted more green than the centre of the lamina. These checks validate implementation of the model. They cannot establish an exact match to a living specimen.

The same fixture moves from a macro view to a coarser view of a known swatch. For 0.12, 0.27, 0.52 and 1.1 mm per pixel, the small channels change effective optical thickness by an average magnitude of 7.307, 4.195, 3.473 and 0.896 µm. The shader filters their contribution as the sampling area grows. At 1.7 and 3.8 mm per pixel the additional term measured exactly zero. The folds, colour scan, primary rib, wider secondary ridges and two-sided indirect light remain active.

The secondary veins start at slightly different places on either side of the primary rib. A pixel straddling that rib could average across unrelated branches. The shader now measures the rate of change within each half of the blade. To test this, the fixture moves one patch of uniform pigment by exactly one pixel. After alignment, the largest change in transmitted green across two ages and seven sampling distances was 0.000244. The largest sum of diffuse reflection and transmitted light in any colour channel of those patches was 0.55273 for a unit input.

The emerging fan folds between 73° and 92° across the five midribs. The older upper fan spans 43° to 75°. The largest change between successive stations along any midrib is 32.45°. The geometry test reports the individual angles. The canopy has 5,784 vertices and 8,676 triangles.

### Camellia light study

The Camellia study used the apartment’s original six-direction air grid. At 06:18 on the bedroom clock, the scattered light contributed an average green radiance of 0.00833 over 145,084 fully covered upper-crown pixels in the desktop study. With the curtain gathered by 37%, 68% and 100%, the means were 0.00521, 0.00141 and 0.000130. Total green radiance changed from 0.03492 to 0.09587 as direct light entered. The scattered solar term was zero at noon and at 22:00. To inspect the effect, look up under the folded fan, then turn back from the glass and gather the curtain.

### Runtime cost

Start the project with `npm run dev`. From another terminal, run the browser measurements against the same process. Use a quiet GPU with `EXT_disjoint_timer_query_webgl2`.

```sh
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --aperture
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --sway --repeat-fixed --macro --aperture
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --sway --repeat-fixed --macro --pots --frames
WORLD_URL=http://127.0.0.1:5178/ SAMPLES=60 node scripts/botany/timing.mjs --sway --repeat-fixed --macro --pots --frames --touch
```

The [timing tool](../scripts/botany/timing.mjs) brackets the forward and shadow draws of both window plants in the operating renderer. The first desktop pose matches opening frame 24. The canopy view looks up through the leaves from 1.4 m away. The optional `--macro` pose looks toward the midrib of an upper leaflet from 25 cm. Each pose warms for eight frames. The optional aperture check runs afterwards and reads the scattered term on the linear target before exposure. A fixed pose at a fixed instant reuses its shadow map. The `--sway` run advances wind by 1/60 second per frame to include shadow refreshes. Add `--repeat-fixed` to repeat each pose with the wind clock stopped.

Add `--pots` for a low inspection view of both planted vessels at an eye height of 821 mm. The `--touch` flag requests Chrome touch emulation at 390 × 844 CSS pixels, DPR 2 and tier 0, and reproduces opening frame 12. An off-screen plant can have zero forward draws. The `--frames` flag runs separate whole GPU frame queries. Presentation cadence needs an independent test such as [the frame profiler](../tests/perf.mjs).

### Paired bedroom measurements for Camellia

The test used production builds in Chrome 159.0.8154.112 on an NVIDIA GB10. The desktop run used tier 2 and a 1,920 × 1,080 target with 4× MSAA. The portrait run used touch emulation on the same GPU, tier 0 and a 749 × 1,620 target with 4× MSAA resolved onto 499 × 1,080 output pixels. These timings do not predict performance on a phone GPU.

We ran the earlier vessels and 18-petiole crown, then the revised plants twice, then the earlier version again. Both builds used the apartment’s original six-direction air grid and the same room plates. Each used rigid surface lighting traced on its own plant geometry. Every pass started a new browser and sampled 60 frames per pose and condition. Entries average the two launch statistics for each version.

Times below are GPU milliseconds. Each forward draw includes the leaves, stems and pot. Paired values give the median and 95th percentile. Shadows count only frames with fresh maps. Wind refreshed the tree shadow in 20 of 60 desktop frames and 15 of 60 portrait frames. A dash indicates a culled plant.

| View | Earlier moving tree, median | Revised fixed tree, median | Revised moving tree | Revised arrowhead | Revised tree shadow | Whole scene with wind |
|---|---:|---:|---:|---:|---:|---:|
| Desktop, bed | 0.0831 | 0.0898 | 0.0906 / 0.1197 | 0.0450 / 0.0500 | 0.0089 / 0.0103 | 14.64 / 17.23 |
| Desktop, pots | 0.2834 | 0.2797 | 0.2806 / 0.2831 | 0.1875 / 0.2125 | 0.0092 / 0.0131 | 11.47 / 12.78 |
| Desktop, canopy | 0.2619 | 0.2803 | 0.2780 / 0.3121 | — | 0.0096 / 0.0109 | 11.56 / 12.76 |
| Desktop, leaflet | 0.5216 | 0.4997 | 0.4952 / 0.5011 | — | 0.0101 / 0.0116 | 11.74 / 13.37 |
| Portrait, bed | 0.0315 | 0.0346 | 0.0350 / 0.0373 | — | 0.0065 / 0.0074 | 11.93 / 13.75 |
| Portrait, pots | 0.2150 | 0.2133 | 0.2133 / 0.2152 | 0.0515 / 0.0890 | 0.0056 / 0.0064 | 9.91 / 11.68 |
| Portrait, canopy | 0.3553 | 0.3829 | 0.3822 / 0.3900 | — | 0.0063 / 0.0073 | 6.16 / 7.43 |
| Portrait, leaflet | 0.3239 | 0.3237 | 0.3177 / 0.3285 | — | 0.0056 / 0.0069 | 6.84 / 8.49 |

The sum of the two forward draw medians changed from 0.1352 to 0.1356 ms at the bed and from 0.5022 to 0.4681 ms at the pots on desktop. At the pots in portrait, it changed from 0.2790 to 0.2648 ms.

The frame profiler ran separately for 120 browser animation frames per pose and launch, with fixed resolution and a small continuous change of gaze. The refresh rate can limit the number of frames presented. The final column averages the two 95th percentiles of the time between successive callbacks, including browser scheduling.

| View | Earlier frames/s | Revised frames/s | Revised GPU frame, median / p95 | Revised callback interval, p95 |
|---|---:|---:|---:|---:|
| Desktop, bed | 56.10 | 54.11 | 12.75 / 14.88 ms | 25.10 ms |
| Desktop, pots | 60.00 | 59.51 | 10.57 / 12.27 ms | 16.75 ms |
| Portrait, bed | 58.32 | 60.00 | 7.99 / 9.72 ms | 16.70 ms |
| Portrait, pots | 60.00 | 60.00 | 10.18 / 11.60 ms | 16.80 ms |

The desktop view from bed did not sustain 60 frames/s. The two launches with the revised garden averaged 57.15 and 51.07 frames/s respectively. The corresponding runs on the older build averaged 54.14 and 58.07 frames/s. Two runs per condition give limited precision for the whole frame.

A separate [playback check](../tests/playback.mjs) ran with sound, adaptive resolution and the ordinary animation clock. Keyboard and emulated touch input took the visitor to the rail. A final stop looked down at the two vessels from standing height. During the desktop walk the output shifted once to 1,801 × 1,013. The portrait canvas retained 499 × 1,080 pixels.

| Camellia playback | Bed | Walk | Balcony | Standing by pots |
|---|---:|---:|---:|---:|
| Desktop frames/s | 54.68 | 56.84 | 60.00 | 60.00 |
| Portrait frames/s | 59.16 | 59.83 | 60.00 | 60.00 |

To repeat the two scheduling tests on one production build, run `npm run build` and `npm run preview -- --port 5178` first. Stop the development server if it occupies that port. Each invocation opens a fresh browser.

```sh
node tests/perf.mjs '{"live":true,"frames":120,"width":1920,"height":1080,"q":2,"views":{"seat":null,"pots":[[-2.87,54,-1.858],0.2817120604494648,-0.5497667728820134,0.821]}}'
node tests/perf.mjs '{"live":true,"frames":120,"width":390,"height":844,"mobile":true,"q":0,"views":{"seat":null,"pots":[[-2.87,54,-1.858],0.2817120604494648,-0.5497667728820134,0.821]}}'
WORLD_URL=http://127.0.0.1:5178/ node tests/playback.mjs /tmp/garden-playback '{"bed":3500,"balcony":3400,"hold":3600,"settle":1400,"views":{"pots":[[-2.87,54,-1.858],0.2817120604494648,-1.0001689145164023,1.62]}}'
```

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

