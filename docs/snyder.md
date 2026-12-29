# East bank 07 • Snyder 47

An older cultivar survives on a new rootstock in the school's Row D. Its short flowering spur has six flower sites. The first white blossom is open beside five still-folded buds. The two growth axes meet along an oblique, thickened callus. A red mason bee visits in daylight, settling briefly between the petal tips and the anthers.

## Placement and timing

`src/seedgarden/index.js` owns the label, stake, planting bed, collision post, inspection and placement. `src/pear/snyder.js` supplies the plant, bee, named inspection coordinates and animation.

```js
import {createSnyder, SNYDER} from './pear/snyder.js'
const snyder = await createSnyder(depot, rig, {pears, quality, clouds, shadows, renderer})
scene.add(stock.align(snyder.group))
// After rig.set and camera placement
snyder.update(camera)
```

`stock` is the nursery frame at the soil surface. Local dimensions are metres. The closed stem is 8.2 mm wide where it supports the label tie at `(.006, 1.427, .018)`. The opening sits at `(.119, 1.244, .186)`. The local inspection eye is `(.168, 1.376, .403)`. The anther focal point is `(.11914, 1.2471, .18939)`, 254.23 mm from that eye. Apply the same frame to each point. The cane clears the 18 mm radius stake by more than 10.7 mm at rest across all three detail levels. The plant reaches 1.608 m with a maximum horizontal reach of 308 mm.

`setQuality(0…3)` selects detail distances and the blossom receiver resolution. After `update`, `snyder.stats.visiting` gates a visit. The transform of `snyder.bee` then supplies the bee position for spatial audio. `snyder.stats.wing` falls to zero while the wings are folded. For deterministic tests, set the simulated hour to 10.83 and elapsed time to 11.471 s. The visit lasts from 8.32 to 14.23 seconds in a 47.386 s cycle. The bee stays out of view at night and beyond its local viewing range. `dispose()` releases the plant's geometry, maps and receiver. Dispose the orchard after the plant because its bark and sprig textures are shared.

## Geometry and light

The geometry originates in millimetres. Each of five independent petal sheets curls and twists around the claw. Twenty separate filaments support paired crimson pollen sacs. Five central styles end in enlarged stigmas. The open corolla fits a 31.66 mm circle. Unopened flowers have overlapping cups, calyces, sepals and fine hairs. The visitor's wings, veins, six legs, antennae, three ocelli, compound eyes, brush, body hairs and a few flecks of pollen are modelled. Wind is continuous at the main spur and pinned at the label. The petal opening angle changes in the morning. The visit is authored motion with a folded and open wing envelope. At close range above the compact tier, the optical pass records wing distance in HDR alpha. This allows a membrane to stay sharp against the softly focused grass without overwriting its transparency or opaque depth.

The mesh streams use three separate origins. The largest quantization intervals are 25.55 µm on the cane, 1.64 µm on the spur and 0.20 µm on the insect. A bounding volume hierarchy estimates local sky access with up to 48 directions per vertex. The live shader shades the petals, velvety calyx, eyes, cuticle, membrane, wood and leaves separately. It samples the same solar, cloud, air and street shadows used by the garden. A directional 98 mm receiver is active near the flower in daylight. It packs linear depth and approximate transmission, resolving the shadows of the pollen sacs and visiting bee with a twelve-sample filter. Its footprint ranges from 0.255 mm per texel on tier 0 to 0.096 mm on tier 3. It approximates transmission from the first visible tissue. It does not solve full volumetric scattering.

## Regeneration and tests

Install the project's npm dependencies and the Python packages in `scripts/pear/requirements.txt`. From the app root, run

```sh
node scripts/pear/snyder/build.mjs
python -B scripts/pear/snyder/silk.py
node scripts/pear/snyder/verify.mjs
```

Each generator accepts an optional output directory. The Python generator accepts a second directory for a reusable cache. It validates the two source scan checksums from `scripts/grove/sources.json`. The packed mesh and two WebP maps total 977,224 bytes. The original build and an independent cold regeneration matched byte for byte. The verifier checks every decoded triangle, the stem and label clearances, blade and stem normals, organ counts by connected component and the focus point.

With the full app running locally, the following Chrome tests capture the actual inspection, test the return to walking, displace the light and breeze, isolate the petal shadow signal, follow the visitor, exercise all four quality tiers and verify both geometry transitions. Set `CHROME_PATH` if required. The output folders are disposable.

```sh
LOCAL_URL=http://127.0.0.1:5178 TEST=1 PERF=1 VIEWS=first-pear,visitor,daylight,first-light node scripts/pear/snyder/profile.mjs /tmp/snyder
LOCAL_URL=http://127.0.0.1:5178 COMPACT=1 TEST=1 PERF=1 VIEWS=first-pear,visitor node scripts/pear/snyder/profile.mjs /tmp/snyder-small
```

The ordinary three mesh levels have 94,677, 14,100 and 3,330 triangles respectively, plus 12,920 for an active visit. At close range the separate distance pass reuses the 2,208 wing triangles above tier 0. A fixed-frame comparison on the integrated school scene gave zero change on an unchanged redraw. Bypassing the blossom receiver brightened 11.1% of the central sample by more than six display levels in the desktop view. Trunk and tag clearance, backtracking, inspection selection at the centre of the screen, wind, landing, departure, night suppression, viewport changes and WebGL state checks passed.

| Camera | 1920 × 1080 tier 2 | 480 × 854 touch tier 0 |
| --- | ---: | ---: |
| Approach | 0.050 ms | 0.006 ms |
| Close daylight | 0.353 ms | 0.153 ms |
| Close with bee | 0.539 ms | 0.217 ms |

These are the median GPU times for this plant's draw calls over 21 draws of each frame, including local depth, shadows and reflection passes, measured via `EXT_disjoint_timer_query_webgl2` in Chrome on ANGLE and an NVIDIA GB10. The compact viewport used the same desktop GPU. These timings exclude other garden geometry, CPU work, optical blur and the rest of the frame.

## Sources and rights

All forms, the pollinator, shader code, animation and the petal vascular material are original project work. The lamina uses the colour and opacity scans of [Green Leaf 07 by cgbookcase](https://www.cgbookcase.com/textures/green-leaf-07), available under CC0 1.0. The remaining shared texture sources and their credits appear in [the Amberfall documentation](pear.md).

These references informed the scale and anatomy. Their photographs are absent from the distribution.

- [Flora of North America](https://www.efloras.org/florataxon.aspx?flora_id=1&taxon_id=200011186) and [VicFlora](https://vicflora.rbg.vic.gov.au/flora/taxon/5c23dcd0-187e-45f2-a6ac-6114afb1e96e) informed the pear's flower scale, styles, stamens and growth habit.
- [Pyrus communis in Prague](https://www.blanokridlivpraze.cz/rostliny/detail/?rosId=15), [European pear flower](https://commons.wikimedia.org/wiki/File%3AEuropean_Pear_flower.jpg) and [Giessen University phenology](https://www.uni-giessen.de/de/fbz/fb08/Inst/pflanzenoek/forschungseinrichtungen/UKL/PhaeGaLi/Beobachteranleitung/bluete/birne) informed the curved white petals, anther colour, calyx and bud sequence.
- [Hobbs Horticulture](https://hobbshorticulture.com/products/grafted-pear-trees), [Pépinière Kelly](https://www.kellypepiniere.com/poirier-b158525.html) and [a documented pear graft](https://growingfruit.org/t/grafting-and-callusing-explained-in-every-detail-tbud-pear-example/43249) informed the whip and graft union.
- [Wildbiene und Partner](https://wildbieneundpartner.de/pages/wildbiene-rostrote-mauerbiene) and [Polytec's bee photography](https://magazine.polytec.com/en/the-role-of-vibrations-in-finding-a-mating-partner-in-bees) informed the red mason bee and the posture of its wings.
