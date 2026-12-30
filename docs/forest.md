# The wooded rim

The [north bank survey](north-bank.md) details the additional white willow and pollard forms, optical checks, path clearances and rebuild instructions.

The outer slopes carry 1,074,662 individually located stems. Plane trees occupy the low terraces and mix with pine along the ridges. Willows follow damp margins. Flowering pears break into small groups at the edge of the fields. Under the canopy, suppressed trees, clipped shrubs and grasses occupy openings between older trees.

The planting follows the same terrain and easements as the roads and buildings. It leaves the neighbourhood between s −224 to 174 and z −132 to 152 for hand planting. The smaller orchard trees in that neighbourhood are handled separately.

## Photographic sources and rights

The relative density of an open woodland edge and the sheltered interior was studied in the [Bremgartenwald](https://www.komoot.com/guide/2713596/hiking-in-bremgartenwald). [ZHAW’s floodplain survey](https://www.zhaw.ch/de/ueber-uns/aktuell/news/detailansicht-news/event-news/biodiversitaetsbestimmung-im-auengebiet-mit-drohne-und-gummistiefel/), the [Häftli reserve](https://ala-schweiz.ch/index.php/reservate/haeftli) and [river photography by Flussreif](https://www.flussreif.ch/drohne) informed the taper of green belts along the water and the shadows between crowns. These photographs were used for observation only.

Two aerial views from the Helmholtz Centre for Environmental Research show [light on the upper canopy](https://www.ufz.de/index.php?de=42189) and [gaps between willows and the main woodland on the Elbe](https://www.ufz.de/export/data/2/78446_elbe_luftbild.jpg). The hanging shoots and uneven skirts were also studied in [Wilgenlicht by diezel](https://mp.reshift.nl/zoom/1bd2d1bf-217f-4002-94a0-581a44fe7094-wilgenlicht.jpg?w=1536). These are photographic references only.

The plot plan derives from **SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo**. Keep this attribution with redistributed data and published views. See the [geography guide](../scripts/geography/README.md), [public ways](network.md) and [open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices).

The planting at the edges of fields follows evidence in the Solothurn imagery and the low-angle shadows in the [Fribourg aerial photographs, page 46](https://www.kund.ch/uploads/publikationen/Freiburg_ein_Kanton_von_oben_betrachtet_k.pdf#page=46). Some channels carry long broken lines of trees. Most of the larger parcels stay open. The [canton of Solothurn’s Bucheggberg walk, page 15](https://so.ch/fileadmin/internet/vwd/vwd-awjf-wald/pdf/Waldwanderungen/3_Bucheggberg/WWSo_Nr_3_Postentafeln_16-30.pdf#page=15) and [Bern’s guide to hedgerow management, page 15](https://www.weu.be.ch/content/dam/weu/dokumente/lanat/de/umwelt/naturschutz/bauen-planen/planen-bauen/Heckenrichtlinie-4.1-210928-D.pdf#page=15) informed the arrangement of lanes, shrubs and herbaceous verges. These publications are references only. The fictional planting includes original additions to the transformed survey.

Trees use the [grove’s meshes, bark and leaf sources](grove.md). The leaf litter is a derivative of [Forest Leaves 03](https://polyhaven.com/a/forest_leaves_03), photographed by Dimitrios Savva and processed by Rob Tuytel. Poly Haven distributes this material under [CC0 1.0](https://polyhaven.com/license). The diffuse, ambient visibility and GL normal source digests are in [litter.py](../scripts/forest/litter.py).

## Rendering

Each occupied 4 × 4 area of the 1,792 × 2,048 planting chart has a distant representation. Of 174,697 instances drawn across the whole rim, 91,046 retain a single tree’s measured size, root, rotation and nursery variant. These include cells holding up to three trees, or eight where a field boundary or orchard crosses the cell. This preserves gates and open ground in the spaces between crowns. Larger stands share twelve measured group shapes.

Deep broadleaf, pine and mixed woods carry a second age variation on the scale of canopy gaps. A smooth field repeats across the angular seam and follows an oblique grain through the existing survey. Local younger growth has less height and spread and admits more light to the ground. The original planting and collision reservations stay fixed. Surveyed leaf age passes from the branch meshes to each projected crown. Distant groups retain the mean age of their actual members alongside the atlas row, without extra per-instance storage.

The shader uses the eye direction and local gravity to interpolate three side projections and one view from above. A software pass measures solar access through tree geometry and attenuates the light through neighbouring crown volumes. The renderer reconstructs the directional response under the moving relay, adds sky light and applies the habitat’s cloud and air models. It rejects stands outside the camera frustum before evaluating light transport. The bound includes the height of the tree, the farthest rotated corner of the projection and the rise of the terrain it spans.

Closer to the eye the groups resolve into individually rotated tree projections. Each gets its own elevation, width, height, tint, shadow and silhouette. A 64 × 64 cell cache retains recently used terrain sectors. A smaller pool streams the grove’s wind-responsive foliage and branch geometry in 32 × 16 cell patches. Understorey uses a separate 8 × 8 grid. The full and compact settings use the same stems. The two ends of each distance interval mark the limits of the transition.

| Quality | Detailed trees to individual crowns in m | Individual crowns to groups in m | Understorey fade in m |
| --- | --- | --- | --- |
| 0 | 84–121 | 420–660 | 29–43 |
| 1 | 106–153 | 601–877 | 35–55 |
| 2 | 138–190 | 784–1,176 | 48–72 |
| 3 | 162–223 | 987–1,460 | 54–83 |

The planted grove can use a 6 × 8 surface with depth sampled from the leaf views. The streamed survey projects its individual crowns on two triangles. Directional shadow samples distinguish the lit shoulders of a tree from the darker foliage beneath. The zenith light transfer and leaf depth control diffuse sky access. As individual crowns and wider groups turn from side to overhead projections, the angular light response accounts for the partial shade of neighbouring crowns. At larger distances, irregular growth at the crown can shift the projected tips by up to 1.02 m without shifting the root. The vertical remapping of the skirt is monotonic and fixes both ends.

Across open water inside the port survey, the existing shrubs under riverbank trees stay in a separate resident batch. Their outer fades are 234–320, 346–423, 444–534 and 509–618 m at levels 0 to 3 respectively. The screen size limit may fade a small shrub sooner. The ordinary close grass continues to stream from the smaller cells. No additional map or geometry download is required.

The two most distant levels approximate the depth of a tree or stand. At high magnification an individual crown can still look soft. Transitions between explicit branches and the intermediate surface can show fine stippling. The compact tier uses broader ground shadows and shorter plant ranges.

A single RGBA map supplies ground coverage, exact subcell positions and five packed channels of the 2.3 m litter scan. Pixels under the canopy interpolate filtered leaf colour and directional surface relief. The compact path averages cover over sets of four planting cells and retains the underlying soil shader. It skips the two litter files.

Light follows three scales. The near terrain samples the main lamp’s comparison depth texture with a nine-sample filter. Nearby branches outside the detailed camera pass contribute a bounded depth-only silhouette. Two wider receiver maps preserve shadows from distant trees and structures. From 170 to 855 m the renderer blends in a canopy transmission estimate for the wider landscape. It takes two to eighteen samples along the local sun direction between heights of 3.7 and 16.3 m. The number of samples increases at low solar elevations. The projected width of a pixel on the ground sets the filter level, so a distant field viewed through a scope can still resolve a row of trees. The [road pass](ways.md) uses the same light field.

The compact map reaches its full canopy contribution at 657 m. The individual crown shadow limit is 606, 674, 731 or 924 m for quality levels 0 through 3. These are upper bounds. Shadow atlas coverage and the size and material of a crown can shorten the reach.

The wider shadow estimate treats the terrain as locally tangent and the crowns as a distributed layer. It bounds the projected length under very low sun and cannot resolve individual branches or changes in ground slope along the light path. The finer shadows use actual geometry. The far stand shapes preserve overall canopy cover better than the exact outlines of densely overlapping trees. Air transmission and scattering vary smoothly between the sampled corners of each remote stand.

## Using the layer

The terrain shares one set of live shadow uniforms with other outdoor surfaces. Include `localSunGLSL` after `shadowGLSL` in receiving shaders. Use `localSunVisibility(point, normal)` in place of the wide-only visibility. In terrain, supply `uForestShade` and use `forestVisibility(uv, point, incident, orientation, albedo, light)` for the two additional visibility factors, sky and sun respectively. The fifth argument receives litter colour. The optional sixth argument carries the direct visibility already measured against the terrain and buildings. If it is zero the shader skips tracing the canopy for direct sun. The sunlight helper automatically follows shadow map reallocations.

```js
import {createForest} from './forest/index.js'

const forest = await createForest({grove, survey, ground, rig, assets, clouds, shadows, quality, sun, renderer})
scene.add(forest.group)

// Once per frame after the sun and camera have moved
grove.update(camera)
forest.update(camera)
shadows.update(camera)
```

`forest.query(s, z, radius, visit)` tests trunk circles in chart metres. It calls `visit(species, s, z, trunkRadius, height)` and returns the number of matches. Circumferential coordinates unwrap to the neighbourhood of the query. Use `forest.setQuality(n)` on settings changes. `forest.dispose()` detaches the layer and releases its share of the grove resources.

## Reproducing the assets

The five survey files under `public/forest` occupy 1,423,689 bytes. The separate [north bank mesh](north-bank.md#reproduce-the-geometry-and-physical-checks) brings the total to 1,912,706 bytes. Their build uses the aligned rasters and source watercourses from the [geography generator](../scripts/geography/README.md), the [network masks](network.md), the installed survey, estate and grove. After installing the project’s Node dependencies, run these commands from the application root. A complete geographical rebuild needs the storage and network access described in the geography guide.

```sh
python3.11 -m venv /tmp/forest-tools
source /tmp/forest-tools/bin/activate
python -m pip install -r scripts/grove/requirements.txt -r scripts/geography/requirements.txt -r scripts/network/requirements.txt
python -B scripts/geography/generate.py --work /tmp/forest-work
python -B scripts/network/generate.py --work /tmp/forest-work
python -B scripts/forest/field.py --aligned /tmp/forest-work/aligned --network /tmp/forest-work/network --out /tmp/base-forest
python -B scripts/forest/margins.py --aligned /tmp/forest-work/aligned --network /tmp/forest-work/network --base /tmp/base-forest --out /tmp/forest-build
python -B scripts/forest/stands.py --out /tmp/forest-build
python -B scripts/forest/litter.py --cache /tmp/forest-work/litter --out /tmp/forest-build
diff -qr public/forest /tmp/forest-build
node scripts/forest/verify.mjs /tmp/forest-build
python -B scripts/forest/terrain.py --folder /tmp/forest-build --aligned /tmp/forest-work/aligned --network /tmp/forest-work/network
python -B scripts/forest/margin_check.py --base /tmp/base-forest --target /tmp/forest-build --ledger /tmp/passages.json
node scripts/forest/passages.mjs /tmp/passages.json /tmp/forest-build/plots.bin
```

Omitting `--out` writes to the published directory. Keep the unaugmented 1,047,487-root plan from `field.py` for regenerating the estate and road verges. Once these are in place, `margins.py` checks their reservations, crop codes and published path widths. It adds 27,175 positions to empty cells and verifies that every existing stem retains its age and species code. The two canopy atlases are generated from the 144-pixel tree projections. Individual trees reuse the existing nursery textures, saving four rows in each atlas. The litter maps are unchanged.

For checks against the installed runtime data alone, use the following commands. The browser checks need a development server at `WORLD_URL`, defaulting to `http://127.0.0.1:5178/`. GPU timing also requires the WebGL 2 disjoint timer query extension.

```sh
node scripts/forest/verify.mjs
node scripts/forest/transmission.mjs
python -B scripts/forest/terrain.py
CHROME_PATH=/usr/bin/google-chrome node scripts/forest/profile.mjs /tmp/forest-captures
LOG_DEPTH=1 QUICK=1 node scripts/forest/profile.mjs /tmp/forest-log-depth
node scripts/forest/margins.mjs /tmp/field-web --limit --frames 19 --views loggia,east,west,farm,garden,walk
node scripts/forest/margins.mjs /tmp/field-compact --compact --limit
node scripts/forest/margins.mjs /tmp/field-canopy --coverage --limit --skip-images
node scripts/forest/margins.mjs /tmp/field-stands --stands --limit --skip-images
```

## Validation and performance

The independent terrain calculation found the nearest two roots 2.117 m apart in physical space. The smallest gap between conservative trunk envelopes was .977 m. Across the raster masks, roots remained at least 3.784 m outside transport reservations. Conservative crown envelopes remained at least 1.201 m outside building reservations. Projected roots also cleared the feet of the four transfer rings. These values describe this simulation and its sampled survey.

All 20,832 collision probes passed, including 3,188 across the angular seam. The maximum root position error in the full contact map was .041 m. The compact and full expansions produced identical stem and stand positions.

The new stems remain at least 5.136 m from the edge of a surveyed road, 10.903 m from estate walks and 1.570 m from a cultivated cell. The generator joins trees within 16 m of each other into groups. It checks for a straight 9 m pedestrian crossing through at least one gap in each group, accounting for adjacent low shrubs. Where the plants close every gap, it removes one of the younger trees and tests again. This left 4,388 groups of two or more stems. Individual pairs may still form dense, closed growth.

The JavaScript passage test reconstructed the actual planting at the two quality extremes. It sampled the ground and checked trunk clearance 162,356 times. With a 0.12 m allowance for shrub movement the narrowest measured passage was 1.151 m. The player walked each passage and ran back at 30 simulation steps per second, completing 8,776 traversals. The maximum lateral drift was 7 mm. This is a local terrain, trunk and shrub check. Some slopes reach 53% grade and an opening through the hedge does not imply a surfaced path leading to it.

The [handoff test](../scripts/forest/silhouette.js) forces individual crowns, distant stands and the actual blend at a fixed 941 m range. It measures the central 360 × 280 pixels of an isolated linear render before film processing. The area ratio compares distant coverage to individual coverage. The green ratio compares mean green radiance per covered sample. The blend ratio divides blended area by the mean of both endpoints.

| Test | Median mask intersection over union | Median area ratio | Median green ratio | Blend ratio range |
|---|---:|---:|---:|---:|
| Eight plantings, three angles each | 91.2% | 1.001 | 0.985 | 0.981–1.027 |
| Twelve dense woods, three angles each | 58.4% | 1.003 | 0.976 | 0.953–1.108 |

The denser plots include groups in early regrowth and exposed treetops. Viewed from above, one of these plots had 30.4% mask overlap and 24.2% more coverage at the far endpoint. At those angles the projection approximates the arrangement of individual gaps. The main contour and average light survive the transition more faithfully than the fine outlines.

The [sun transmission check](../scripts/forest/transmission.mjs) uses an isolated tree of 5 m crown radius on a tangent plane. It compares the paired sampling rule to an independent three-point Gaussian integral on each of the linear sections of the bilinear cover map. The product of cover and vertical density is at most fourth degree there, so the reference integral is exact up to rounding. Across 10,400 combinations of grid scale, heading, position and solar elevation, the absolute error in transmitted sunlight averaged 0.184 percentage points. The 95th percentile was 0.928 points and the maximum was 4.224. The test checks numerical integration of this model. It excludes actual foliage geometry, shadow map filtering, interpolation between mip levels and curved terrain.

Evaluating only the midpoint of each height interval overestimated leaf density on a uniformly covered site by up to 9.5%. The final formula integrates the weight of each interval and samples at its weighted centre. In the same uniform case the largest residual in double precision was below 4 × 10⁻¹⁶.

### Earlier field margin measurements

Two matched Chrome builds on the same NVIDIA GB10 used a 16-unit texture cap, an open balcony door and fixed viewpoints. The test alternated 27 whole-scene WebGL timer queries with 27 frames timing the affected draws separately. The affected draws comprise the terrain, paths, intermediate crowns and distant canopy. The numbers are median GPU milliseconds. The whole scene can include driver stalls. Level 2 used 1920 × 1080 pixels and level 0 used a 390 × 844 touch emulation on the same desktop hardware.

| View | Level | Original draws | Revised draws | Difference | Original scene | Revised scene |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Balcony | 2 | 4.039 | 4.575 | +0.536 | 13.547 | 13.912 |
| East scope | 2 | 0.911 | 1.309 | +0.398 | 5.149 | 5.641 |
| West scope | 2 | 1.412 | 1.709 | +0.296 | 5.673 | 6.144 |
| Farm flight | 2 | 3.348 | 3.824 | +0.476 | 4.963 | 5.469 |
| Field boundary | 2 | 4.660 | 4.864 | +0.204 | 6.969 | 7.262 |
| Wheel track | 2 | 5.728 | 5.930 | +0.202 | 8.735 | 9.144 |
| Balcony approach | 0 | 0.644 | 0.754 | +0.110 | 8.372 | 6.068 |
| Farm flight | 0 | 0.366 | 0.494 | +0.128 | 0.882 | 0.981 |
| Wheel track | 0 | 0.811 | 0.828 | +0.017 | 1.308 | 1.352 |

The 27-frame balcony run had a revised 90th percentile of 15.155 ms and a maximum of 15.466 ms for the complete draw. A second 37-frame run reversed the build order. Its balcony median for the affected draws rose from 4.045 to 4.501 ms. The complete draw rose from 13.779 to 14.436 ms. The two runs put the change in the affected draws near half a millisecond. The large swing in complete-scene time on the compact approach exceeds the change in the measured materials. It cannot establish a speedup on a physical phone.

The balcony view gained one distant road draw. Active geometry and instance arrays counted once across the affected materials grew by 2,038,268 bytes there. The wider road index needs another 172,032 bytes. Reusing the nursery silhouettes reduced the two RGBA8 stand textures from 512 × 2048 to 512 × 1536, saving 2,796,216 bytes including mip levels. This gives an estimated saving of 585,916 bytes across those GPU resources. It excludes transient buffers, driver alignment and general application memory.

These comparisons measure the field and canopy changes in one build. For example, the full-scene times include the lighting and architecture present at the time of the test. The standalone [camera replay](../scripts/forest/margins.mjs) fixes the morning exposure in stops to compare successive builds. The [opening walk](../tests/opening.mjs) separately tests the moving camera and actual exposure adaptation.

### Earlier planting measurements

For the river approach, a comparison of the original and revised streams from s −288 to 393 and z −471 to −184 preserved 195 surveyed trees, 377 shrubs and 1,066 grass clumps at the same positions. The browser passed through the tree detail changes in 79 frames between 201 and 37.2 m from a willow. Additional checks covered 61 lateral viewpoints and 37 smaller camera moves at a distance of 330 m.

An earlier shrub study at the balcony at 1920 × 1080 on the GB10 used 24 crown draws and two additional shrub draws. The shrubs submitted 31,320 triangles. Over 49 frames, the median GPU intervals measured separately were .127 ms for surveyed crowns and .069 ms for the retained shrubs. The original crown-only pass measured .088 ms. In a matched scene, the allocated woodland geometry and canopy array estimate grew by .76 MB. This estimate includes shared mesh arrays once and excludes driver overhead.

The isolated browser scene includes the survey, settlements, river, optical structures, clouds, main lighting and film passes. The desktop and touch-sized tests both ran on headless Chrome with an NVIDIA GB10 via ANGLE. The compact viewport is an emulation on the same GPU. A one-pixel readback waits for the GPU. The first four views moved gently for 40 measured frames each. The last crossed 600 m of forest at 300 m/s, 28 m above terrain.

| View | 1920 × 1080, quality 2, median and p95 ms | 480 × 854, quality 0, median and p95 ms |
| --- | --- | --- |
| Balcony location | 11.4 / 13.1 | 2.9 / 4.4 |
| Under the canopy | 18.2 / 20.1 | 4.2 / 5.4 |
| Over the hills | 10.9 / 12.7 | 3.9 / 5.0 |
| Near the shaft | 4.4 / 5.6 | 2.4 / 4.0 |
| Low flight | 19.5 / 24.8 | 6.2 / 8.1 |

This run took place during a reserved GPU window. Under the canopy and during low flight the desktop median exceeded 16.7 ms. Low flight peaked at 28.7 ms on desktop and 10.1 ms on the emulated compact viewport. An earlier run sharing the GPU saw one 625 ms desktop frame. The cause was unresolved and the spike did not recur in the reserved run. See the [paired planted district measurements](grove.md#planted-district-checks) for timed vegetation draws with the surrounding city loaded.

The first streaming implementation rebuilt nearby vegetation every 37 m and measured 4.9 ms for the desktop p95 update in an earlier flight test. With the patch pool in this run, the update alone took 0.5 ms at the median, 1.0 ms at the 95th percentile and 4.9 ms at peak. Reversed and logarithmic depth both passed the browser checks, including resizing the sun map, switching quality, crossing the seam, wind response, projected shadow change, daylight change and cleanup. No WebGL errors occurred in those runs.
