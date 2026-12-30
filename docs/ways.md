# Street surfaces, countryside and crossings

The walk from the apartment to the far bank passes over three kinds of ground. The waterfront has individually built streets and steps. The regional network follows a continuous surveyed surface that curls around the habitat. Each of the nine regional bridges then supplies a second walking surface above the river or the bank. The [northern footbridge](bridge.md) has a separate construction.

## Source and integration

[createWays](../src/ways/index.js) attaches its group to the scene and registers walking surfaces, barriers, place names, footstep materials and the East Bridge bench. Install it after [rail cuts](tracks.md) and private aprons. The street material shares the final terrain vertex shader and uniforms, including the texture that marks the tunnel openings. Update the terrain before the ways so both passes draw the same active patches.

```js
app.ways = await createWays(app, access)
app.land.update(app.camera)
app.ways.update(app.camera)
app.ways.setQuality(2)
```

The four quality levels run from 0 through 3. The return value exposes `group`, `stats`, `crossings`, `routes`, `roads` and `verge`. The group is already present in `app.scene`. Construction statistics distinguish time on the animation thread, time spent indexing in a worker and elapsed time including downloads. `stats.builds` records the last 40 on-demand bridge builds.

Coordinates on the unrolled cylinder are s along the circumference and z along the axis. Heights increase toward the optical spine. [Network points](network.md) are stored as [s, z, h]. The Three.js helper takes `toXYZ(s,h,z)`. The renderer uses the local radial vertical at every site.

### Crossings

[alignment.js](../src/ways/alignment.js) measures distance u from each route's first control point. Positive transverse offset q points along [−dz, ds]. `route.from(s,z)` gives [u,q], `route.h(u,q)` gives the walking height and `route.point(u,q,y)` gives a world-space point y metres above it. The end panels follow the two bank slopes. The deck crown takes rain toward the side channels.

At East, u = 160 corresponds to t = 0 in the [network guide](network.md). The transfer court occupies u = 344 to 360. A 3 m gap in the north rail at u = 351.5 to 354.5 opens onto the station ramp. The ramp descends to [485.2522, −38.84699, 3.16856]. The bench at the river centre has a seated view and a return action, registered as `east-river-seat`.

All crossings have a folded edge box, a clear navigation channel, steel bearings and drip edges. Weir, Lock, Garden and Nursery add tied arch ribs and hangers. The submerged piers carry fenders and a mineral splash band. Service conduits have their own inspection supports beneath the deck. Bronze lips, illuminated enamel signs, cast lights and masonry share the material system used on the quay. The near rail has 15 × 27 mm blades on a 120 mm pitch. Beyond their resolved range an integrated coverage calculation accounts for viewing angle and blade thickness. Geometry and collision remain separate so changing graphics level leaves the walking surface intact.

| Range in metres | 0 | 1 | 2 | 3 |
| --- | ---: | ---: | ---: | ---: |
| Crossing silhouette | 3,300 | 4,600 | 6,200 | 7,700 |
| Detailed bridge | 280 | 388 | 488 | 570 |
| Enamel lettering | 64 | 99 | 145 | 214 |
| Detailed path surface | 616 | 918 | 1,380 | 1,760 |
| Major routes and farm lanes | 4,920 | 5,290 | 6,190 | 7,700 |
| Raised kerbstones | 18 | 24 | 32 | 39 |

The bridge renderer can build approaching detail during idle time. It releases it 110 m beyond its detailed range. The bridge across the nearest river stays in its distant form while the visitor wakes indoors. Locally repeated railings and lamps share geometries.

### Streets and verges

The regional street data supply 57,723 segments. Sixteen bridge aprons and the ramp add 17 short connections. The two curved approaches to Nursery Bridge use 39 additional segments. The estate supplies 38,875 more via `public/estate/steps.bin`. Each estate record holds a one-byte class, a one-byte full width in decimetres, then four signed little-endian 16-bit coordinates sA, zA, sB and zB in thirds of a metre. The optional estate layer can be rebuilt separately.

| Class | Surface |
| --- | --- |
| 0 | Upland gravel path |
| 1 | Paved road with dressed edges on wider streets |
| 2 | Converted greenway |
| 3 | Public connector |
| 4 | Bridge approach |
| 5 | Stone walk at a front entrance |
| 6 | Gravel garden or service path |

[The survey worker](../src/ways/survey.worker.js) constructs a 512 × 640 spatial index and a table of capsule axes. The combined integer texture occupies 4,562,944 bytes. Its busiest cell contains 49 references. The final map includes 2,775 segments of inspection trail and access at the rim bearings. Classes 7 through 12 describe verge objects and light pools. If module workers are unavailable, the same index builds locally. The exported `streetAt(app.ways.roads.map,s,z,margin)` returns the nearest covering street class, or −1 outside. The optional outward margin is limited to 0.78 m.

The street pass tests exact equality with terrain depth and replays only occupied terrain patches. It draws a single union through junctions. This avoids a raised sheet over the hills and allows the terrain to hide paths behind it. The main view uses the visible prefix of an instance buffer. Reflection cameras reuse the complete occupied set in reach.

At a distance, classes 0–3 use their actual widths and alignments with a filtered surface estimate. The shader measures a pixel across the road to avoid smearing a thin trail seen end-on. The visible fraction of the trail receives the same moving sunlight, cloud cover, [tree shadows](forest.md) and atmospheric scattering as the slope below. Paths blend into the overview as a pixel spans 6.1 to 13.8 m across the road.

This wider view shares the survey texture and elevation samples with the detailed view. The extra draw covers occupied patches beyond 62% of the detailed range. Its contribution accounts for the fraction of the pixel that remains visible after compositing the local paths. The filter can underrepresent compounded bends, paths narrower than a pixel and private entrances at long distances. The interactive survey and all physical road widths are independent of this filtering.

In rural areas the wider unsurfaced lanes have twin bands of packed aggregate. Tufts of grass colonise the margins and sheltered crown between them. The treatment fades in between full widths of 1.54 and 1.98 m. It leaves the narrow walking tracks, private paths, placement data and walking surface unchanged.

Surface changes follow traffic, drainage and repair. Wheel paths cross resurfaced aggregate, gravel wears through on walking lines, and fines collect down the sides of the road. Wider paved reaches have grated inlets at 18 m intervals and occasional access lids. The 865 × 135 mm limestone kerbs sit on an 873 mm pitch. The end stones taper at breaks beside paths and private entrances. Stones rise around 35–41 mm and fade down into the painted course at the edge of their range. The pedestrian simulation treats these small rises as flush.

[verges.py](../scripts/ways/verges.py) checks routes, station approaches, homes, slope, water and existing plantings. It produces 2,029 candidate positions. Entrance clearance and forest checks leave 1,876 cast lamps and survey pegs and 85 planted groups in this build. Positions use signed 32-bit quarter metres to cover the whole 20.48 km cylinder.

## Measured terrain

The [geography guide](../scripts/geography/README.md) lists all source tiles, survey transformations and regeneration commands. [groundcover.py](../scripts/ways/groundcover.py) removes the old photographed roofs and paving, then adds occupied plots and surveyed roads at distant scales. At eye level the live street pass and [private forecourts](civic.md) supply ground detail.

- The overview carries exact cultivation and mineral codes in its alpha channel. The 3,569 cultivated interiors use 63 possible cross-row bearings. A pair of tyre impressions straddles the machinery centre at a 1.672 m gauge, repeating on 18 or 24 m working widths. The same formula informs the [near vegetation](understory.md). Plot boundaries feather the wear without interpolating unrelated directions.
- Exposed rock, gravel and scree occupy 30,134 cells classified from **swissTLM3D ©swisstopo** land cover. Steep scarps expose rock as a function of actual slope. On gentler mapped benches, crushed mineral material and vegetation mix. A pasture can retain its turf all the way to the ridge.
- [soil.js](../src/land/soil.js) blends rock colour and tangent gradients across three metric projections. It corrects broad repetition in the grass photograph while preserving local grain. On the bank the capillary margin rises roughly 0.10 to 0.44 m above the water, varied by local deposits. Dampness reduces diffuse return and adds a broad GGX reflection with normal-incidence reflectance 0.0204. [The marsh](../src/riparian/silt.js) adds a second local deposit at the planted shoulders.
- The terrain uses one RG16F texture. Red stores the 2,049 × 2,049 valley survey. Green stores the 1,537 × 1,537 quay survey at its own scale. Both keep their original half-float samples and share a single sampler. This removes the array layer lookup that could put distant hills over the quay. The [vertex test](../tests/terrain-inset.mjs) checks pairs of heights that use the same texel address in both surveys.
- Fine patches interpolate four RG16F samples at full arithmetic precision. This keeps the ground, close plants and civic furniture on the same triangles. A 262,144-point GPU test measured maximum interpolation drift of 0.137 mm against the CPU calculation. Native half-float interpolation on the same device reached 250 mm in the highlands. These figures measure reconstruction of the stored elevations, whose survey precision is documented separately.
- The terrain and street shaders project each receiving triangle into the two solar shadow maps. They derive its slope from camera-relative coordinates and keep the smooth normal for shading. At low sun, metre-scale depth changes between neighbouring shadow samples can produce false bands across open fields. A bounded correction follows that slope and narrows the filter transition around the half-light contour to retain small contact shadows.
- The [surveyed fields](cultivation.md) reuse the elevation texture to read local slope. Devices with 16 or 17 texture units also combine the three measured normal maps into one array. In a capped browser run the terrain used 16 distinct units on desktop and 15 on compact, of which 15 and 14 were read in the fragment stage. With the cap removed, desktop used 18 units and read 17 in the fragment stage. All three runs used three vertex samplers, two of them shared with the fragment stage. The street material used 15 distinct units in each case. The distant path pass uses eight, including six in the fragment stage. The [hillside light model](hillside.md) reads the same lease texture as the terrain.

### The opposite bank

The opposite park has a one-metre horizontal run for a 5.5 m drop through the full depth of the channel. [Its retaining wall](../src/land/foreshore.js) follows the survey, with the coping at z = −332 m and a waterline at z = −331.545 m. Coarse patches previously rounded over that edge, leaving roots suspended over the water. In the four intermediate levels the mesh now samples the actual break lines. The two closest levels retain the original samples for walking and planting. At the bends the masonry steps down to gravel and a wet shoulder.

The stonework uses the existing limestone and alluvial scans. Each stretcher has independent mineral bedding, with filtered mortar edges, inclined joint normals and darkening from runoff, splash and algae. The same scans occupy two fewer texture units where device limits require layered normals. Near the bridge the broad atlas towpath fades into park turf under the actual walk. The wall face is continuous geometry. Individual joints and cap edges are shaded relief with no projecting collision lip.

[The original planting survey](../src/land/riverpark.js) traces the wet level across the curved grade. It reuses [bank stones and reedmace](riparian.md), [shrub and ivy meshes](grove.md) and the [meadow](understory.md). The placement envelope reserves ten metres on each side of the footbridge axis and tests surveyed roads, entrances, plots and barriers. Each toe stone centre lies below the water. The ivy roots sit just inside the crest. Reedmace occupy the shallow return. The ground above the stone courses drains into the meadow. The later [reed beds](riparian.md#reed-beds-on-the-north-towpath) have their own gravel fill, vegetation and timber edge. Both layers leave terrain elevations, water level and existing collision records untouched.

The [Aare at Solothurn](https://www.solothurn-city.ch/_Resources/Persistent/c29cf7a2ab216cb7f5cbf1888eb028971fd1a060/Krummturm_Aare-Ufer_Solothurn_TZ-1200x675.jpg) informed the contrast between low retaining courses and informal overhangs. The [Isar river works](https://iprpraha.cz/uploads/assets/dokumenty/prezentace.pdf#page=14) and [restoration photographs](https://www.ecrr.org/Portals/27/NiveditaMahida_session05_ECRR2013_Isar-Plan.pdf#page=25) informed the intermittent toe deposits and wet margins. The reference material is excluded from the distribution. The crest fit, local shader and planting code are original.

### Streaming the four detailed plates

All devices start from a 2,048 × 2,048 overview. Compact starts retain it. The desktop downloads each 4,096 × 4,096 quadrant once, retaining the WebP payload for later quality changes. With `EXT_texture_compression_bptc`, a worker produces 13 levels of sRGB BC7 mode 6 for each quadrant on levels 1 and 2. Mipmaps are averaged in linear light. The encoder fits a pair of RGBA endpoints per 4 × 4 block and orders them to respect the shortened anchor selector.

On level 3, unsupported GPUs or a failed worker, the renderer uses the original WebP colour through an asynchronous bitmap decode. Level 0 releases the detailed GPU maps. Changes during decoding discard superseded results. `await app.land.ground.pendingDetail` waits for the current stream. The four BC7 chains occupy 85.33 MiB, versus 341.33 MiB uncompressed. These figures exclude the shared overview. The encoder is original JavaScript. See [memory measurements](memory.md).

## Verification

Commands below run from the application root. For browser checks, run the development server on port 5527 and set `CHROME` to the installed Chromium executable if required. Use the Python environment from the [geography build](../scripts/geography/README.md) to regenerate the verge table.

```sh
.geo-venv/bin/python scripts/ways/verges.py
node --test tests/ways.test.mjs tests/riverpark.test.mjs
node scripts/ways/kerbs.mjs
npm run dev -- --port 5527
```

In another shell run the following checks. The fixture exercises the production terrain, rail cuts, settlement, forest, water, light, movement, interaction and ways modules. The `--main` checks open the complete application.

```sh
node scripts/ways/raster.mjs
node scripts/ways/receiver.mjs
node scripts/ways/folds.mjs
node scripts/ways/terrain.mjs
node scripts/ways/order.mjs
node scripts/ways/order.mjs --compact
node scripts/ways/samplers.mjs
node scripts/ways/samplers.mjs --main
node scripts/ways/albedo.mjs
node scripts/ways/stream.mjs
node scripts/ways/travel.mjs
node scripts/ways/travel.mjs ../private/travel-touch.json '{"query":"q=0&cold&forest&tracks&limited&fallback","w":390,"h":844,"touch":true}'
node scripts/ways/shadowfield.mjs http://127.0.0.1:5527/ --main
node scripts/ways/shadowfield.mjs http://127.0.0.1:5527/ --main --compact
node scripts/ways/capture.mjs ../private/ways-captures
node scripts/ways/measure.mjs ../private/ways.json '{"query":"q=2&cold&forest&tracks&detail","frames":48}'
```

| Check | Measured result |
| --- | --- |
| Navigation envelope | 759,416 hardware vertices checked. Minimum passage height 6.271 m above the water, maximum approach grade 4.811% |
| Deck and walking surface | 1,800 raycasts, maximum difference 10.13 mm |
| Distant roads | 346,324 filtered shoulder probes on both sides of the 57,723 segments, including seam checks. The query for walking kept its original width. |
| Walking, running and flight | 22 walks covering 5.84 km per profile, ten airborne landings, 30 LOD transitions and a sit, look and stand cycle |
| Potential kerb runs | 298,326 stones, 15,588 tapered ends, 5,369,868 edge probes. Minimum clearance 0.359 m from parcels and 0.514 m from other paths |
| Lamp and peg foundations | 134,774 lowest vertices on 1,876 installed castings. All embedded at least 25 mm in the fine surface |
| Survey registration | 6,560,770 raw heights and 4,194,304 overview codes compared, zero mismatches. Maximum river discrepancy 3.79 mm against the separate reference grids |
| Rock and moisture | 65,536 angular comparisons, no wrap error and no dry-to-wet reversals. The integrated water-film reflection stayed below 0.088 at the four tested angles |
| Solar coverage | 16,800 observer poses per profile at five hours, including every tall tower and climbing terrain. No observer crossed the near atlas blend edge |
| Low-angle projection | 176 configurations per filter across four tiers, 11 incidence angles, two elevations and two box heights. Worst mean darkening on fully illuminated test patches fell from 53.06% to zero at 8-bit readback precision |
| Grazing projection | A further 128 configurations per filter from 0.69° to 1.43° incidence above the receiving plane. Worst mean false shade below 0.1% on open patches with the terrain filter |
| Slopes and cast shadows | 576 configurations per mode across 12 profiles, three facet lengths, four bearings and four quality levels. Encoding a second slope cut worst mean darkening on fully lit folds from 11.04% to 0.252% |
| Texture quality | All 52 mip levels tested in each mode. Full detail matched the original WebP upload. BC7 level-zero RMS difference was 1.03–1.17 sRGB code values out of 255 |

Before the distant road extension, a 48-frame fixture run on Chrome with ANGLE OpenGL and an NVIDIA GB10 at 1,440 × 810 measured 19 additional main-view draws from the balcony, 34 at the bridge, three on a road and one in flight. The corresponding median GPU times for the whole fixture were 3.09, 3.60, 4.65 and 1.47 ms. Before first presentation the ways module used 29.1 ms of main-thread setup and 21.7 ms in its worker. Elapsed load time including transfers was 114.1 ms. The 390 × 844 touch profile used 10, 30, one and one additional calls in the same views. The touch test ran on the desktop GPU. Mobile hardware rates and final application performance require separate measurements.

### Opposite bank and traversal

The first layer of the opposite park added 712 toe stones, 82 fans of reedmace, 700 shrubs and 68 curtains of ivy. Every centre was consistent across desktop and compact. These batches add 356,136 bytes of colour and matrix buffers and 84,992 bytes of shadow matrices. This excludes CPU bookkeeping and driver allocations. They reuse the loaded geometry and textures. The two vegetation systems share an exclusion list at ground level. The [subsequent shore measurements](riparian.md#timing-the-planted-shore) cover the new reed beds separately.

The [GPU survey test](../scripts/ways/raster.js) samples 625 sections at six grid spacings from 2.5 m to 0.078125 m. All 3,750 sections retained a continuous lip and monotone vertex order, with no measurable drift of the water crossing or surface samples. The [ivy contact test](../tests/riverpark.test.mjs) also checks the compressed stems at both fine levels. The shallowest of 39,168 root probes sat 28.47 mm inside the ground. These results describe the straight reach. On curves the mesh approximates the sampled turn, and individual blocks have no physical displacement. The [bank tests](riparian.md) check contact on both sides and walking on the two soft margins.

[The traversal benchmark](../scripts/ways/order.mjs) renders the ground alone, alternating between fixed quadrant order and visiting the closest child first. The same terrain, shader, sun, camera, and per-tile samples are used in both draws. Nearer terrain can reject covered fragments before they incur material and shadow lookups. On a shared NVIDIA GB10 with Chrome WebGL 2, 24 alternating pairs at each view gave the following median changes in GPU milliseconds. Negative values mean a saving. The touch viewport was emulated on the desktop. Whole-scene rates and thermal limits cannot be inferred from these measurements.

| View | 1920 × 1080, tier 2 | 390 × 844, tier 0 |
| --- | ---: | ---: |
| Sunrise balcony | −0.60 | +0.015 |
| Mid-channel | −2.04 | +0.042 |
| At the wall | −12.02 | −0.498 |
| Grass at the crest | −5.02 | −0.150 |
| Bend | −2.54 | +0.013 |
| High flight | +0.001 | +0.002 |
| Hills | +0.24 | −0.003 |

Across 17 full-size views, changing only traversal order altered 174 of 35,251,200 output pixels. The largest channel difference was 4 of 255. Ten compact views showed 16 changed pixels with a maximum difference of 1. The test covers near, elevated and distant cameras. It does not establish pixel identity on every GPU.

### Shadow limits

[receiver.js](../scripts/ways/receiver.js) compares the live solar map with ray intersections on a tilted plane. Each configuration reads 512 × 256 visibility samples. Full-sun and full-shade checks exclude a 1.375-texel border around the expected edge. Some projected shadows are too narrow to contain such an interior. For incidence angles from 1.6° to 70° above the ground, the 0.59 m box leaked at most 0.069% mean direct light in full shade and 1.57% in the first 10 cm of contact.

Over the same angular range, the script integrates the full filtered shadow down its centre line. The 3.64 m box produced 95–111% of the analytic length across all tiers, tightening to 98–102% at level 3. The 0.59 m box ranged from 65–132%, with a measured minimum of 64.7% at level 1 when its geometric shadow was only 22 cm long. Level 3 narrowed that range to 91–111%. Very low sun can still leave faint fringes across abrupt changes of hillside slope, particularly during flight at the lowest tier. The plane tests cannot represent every curved or self-occluding surface.

At more grazing incidence, the compact profile can represent the 0.59 m box with little more than one texel. The eight low-angle probes include cases where mean leakage was 10.9% under this box and 1.1% under the tall one. The compact short shadow measured 58–133% of its analytic length. Level 3 tightened that range to 97–103%. Very shallow angles can therefore show a faint soft edge or short shadow in the distance.

When a filter sample falls across a fold, the receiving plane alone can place it in shadow. The terrain caster writes the depth gradient along the vertical axis of the solar map into the spare alpha channel. A square-root encoding leaves more precision for shallow gradients. The receiver checks both projected depths and limits the difference to 17 m along the grazing ray. All other casters retain unit alpha. The 24-bit distance and number of texture lookups stay unchanged.

[folds.js](../scripts/ways/folds.js) tests the correction on ridges with 7, 12 and 23 m faces. The test rotates each profile through 0°, 25°, −45° and 55° and compares the ray height at every intervening ridge. Among 432 configurations that include reverse slopes, 392 had a measurable interior cast shadow. The worst mean leakage there was 1.56% with and without the correction. A narrow filtered transition can cover an entire small shadow. When this transition is included the worst mean leakage was 31.1% in the lowest tier. The model approximates slopes running obliquely across the map.

[terrain.mjs](../scripts/ways/terrain.mjs) isolates the terrain draw on devices with WebGL timer queries. The script alternates three shader variants and reads one pixel outside each timed section. It uses ten warm-up iterations and 54 timed draws per variant at each angle. The table shows median milliseconds on Chrome with an NVIDIA GB10. The scene prepares the shared solar atlas before timing. Atlas generation, the other scene elements and the film pass are excluded. The touch dimensions use desktop GPU emulation.

| View | 1,440 × 810 plane only | 1,440 × 810 fold correction | 390 × 844 plane only | 390 × 844 fold correction |
| --- | ---: | ---: | ---: | ---: |
| Dawn | 3.022 | 2.945 | 0.286 | 0.287 |
| Pasture flight | 1.993 | 2.000 | 0.314 | 0.317 |
| Gravel | 3.548 | 3.511 | 0.556 | 0.558 |
| Bank | 6.170 | 6.201 | 0.596 | 0.607 |

The largest observed increase in median time was 0.031 ms on desktop and 0.011 ms at the touch dimensions. Several differences were smaller than the variation between repeated draws. These timings describe the isolated ground pass. A complete frame includes additional work in the simulation and renderer.

## Sources and rights

SWISSIMAGE, swissALTI3D and swissTLM3D **©swisstopo** supply the measured ground, built footprints, exposed mineral polygons and transport references. Retain that credit under the [open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices). The bridge designs, geometry, shaders, street fitting and texture encoder were authored for this project. The [materials catalogue](fieldmats.md), [architectural surfaces](surfaces.md) and [vegetation notes](understory.md) document the shared photographic textures. Signs use the project's Newsreader and Manrope fonts under the SIL Open Font License.

Visual references informed proportions and construction details. [Lille Langebro](https://wilkinsoneyre.com/projects/lille-langebro) informed the changing depth of the folded edge. [Hammersmith Bridge](https://historicengland.org.uk/listing/the-list/list-entry/1080793/) informed the painted metal and gilded joints. [Hams Way Footbridge](https://steelconstruction.info/case-studies/bridges/hams-way-footbridge/) informed the relation of ribs, ties and bearings. Drainage and wear draw on the [ECCS design guide](https://www.sbi.se/wp-content/uploads/2023/11/ECCS-Design-Guide-Weathering-Steel-Bridges.pdf#page=76) and the [FHWA pavement distress manual](https://infopave.fhwa.dot.gov/InfoPave_Repository/Reports/A20%20-%20Program%20Documentation/A20_10%20-%20Data%20Collection%20Guidelines/A20_10_30%20-%20Distress/LTPP_DIM_052014.pdf#page=36). Bridge and route tests measure clearances in the simulation. Structural load capacity remains outside their scope.

The [ADAS farm-trial guide](https://yen.adas.co.uk/sites/default/files/2019-10/ADAS%20Guide%20to%20Farm%20Trials.pdf#page=4) and [soil traffic research](https://bsssjournals.onlinelibrary.wiley.com/doi/full/10.1111/sum.13158) informed agricultural traces. The [restored Isar](https://www.innovation-academy.de/en/restoration-of-the-isar-river/) informed the sorted river margins. Studies of [wet surfaces](https://pubmed.ncbi.nlm.nih.gov/18231193/) and [moisture-dependent reflectance](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0112151) informed the optical response. Reference images are excluded from the distribution.

The compression path follows the [Khronos BPTC specification](https://registry.khronos.org/OpenGL/extensions/ARB/ARB_texture_compression_bptc.txt), the [BC7 mode table](https://learn.microsoft.com/en-us/windows/win32/direct3d11/bc7-format-mode-reference) and the [WebGL BPTC API](https://developer.mozilla.org/en-US/docs/Web/API/EXT_texture_compression_bptc).
