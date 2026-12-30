# Spindle Bridge

Two pear trees mark the far end of this crossing. Turn back between them to see the span against the opposite endcap. The brass plaques give a local date for the opening in 6118 and the renewal of the arch in 6296. One carries a diagram generated from the hanger positions in the model.

## Photographic references

Photographs by Lucas van der Wee of [ipv Delft’s bridge at Nigtevecht](https://ipvdelft.com/projects/nigtevecht-bicycle-bridge/) informed the proportions of the low bow. The diagonals are fine lines against the trees in the aerial view. Looking into the sun along the ramp, the top rail catches nearly continuous light and the mesh admits most of the sky. The [Simone de Beauvoir footbridge](https://divisare.com/projects/256496-dietmar-feichtinger-architectes-simone-de-beauvoir-footbridge) by Dietmar Feichtinger Architectes, including the night photography by David Boureau, informed the transverse timber deck and the light under the rolled rail. The [US Coast Guard Auxiliary’s bridge illustrations](https://wow.uscgaux.info/Uploads_wowII/013-04-03/Markings_on_Bridges.pdf#page=1) suggested separating the centre mark from the two channel limits. The markings here belong to the fictional canal.

The photographs are study references only. All bridge geometry, lettering layout, lighting functions and placement code were created for this project. The shared [architectural maps](surfaces.md) supply Jenelle van Heerden’s oak and ambientCG’s brushed steel. The [ground materials](fieldmats.md) supply Rob Tuytel’s mud and pale stone and Charlotte Baglioni’s cobbles. Those source maps are CC0. Trees, shrubs and grasses use the [district planting library](grove.md). The [geography credit](../scripts/geography/README.md) applies to the underlying survey and path data, ©swisstopo.

## Layout and construction

All dimensions below are in metres. Use the [public ways](network.md) chart and call `toXYZ(s,h,z)` for world positions. Station `t = −132 − z` increases towards the pear trees. The transverse coordinate is `x = s − 82.667`.

| Feature | Geometry |
| --- | --- |
| Footway | 200 long from z −132 to −332, clear width 5.64 between rails |
| Approach | h 0.119 at each end, peak longitudinal grade 8.28%, roll into the crest at h 5.0996 |
| South seam | A sealed transfer plate follows the proud stone coping for the first 0.625 |
| Bearings | t 16, 31, 46, 154, 169 and 184 on forked piers |
| Main span | 108 between bearings, 11.24 arch rise, 76 inclined hangers in separated planes |
| Surface | 125 mm timber courses, 11 mm crown to the drain, paired renewal strips and three movement joints |
| Northern landing | z −332 to −350. Half-width 8.258 to z −343.5, tapering to 2 at z −348 |
| Water | Still level h −2.5. The 42-wide primary fairway is centred at z −232 |

The [generator](../src/fold/index.js) builds the bridge at scene setup. Call `northBridge(app)` once after registering the ward and before committing the trees. Call `update(camera)` after camera movement and `setQuality(n)` when the graphics tier changes. The archive plates use a single canvas texture made at runtime. The bridge adds no texture downloads.

The [route](../src/fold/route.js) supplies elevation to both the player and the fabrication profiles. The far end meets the final measured profile of the sidewalk. Its paving UVs continue in survey metres. Each hanging socket is found by intersecting its diagonal with the curved rib. Folded cap rails shelter the light source. The lighting model integrates the line along the handrail and the shorter lamps under the benches. Material response includes sun, sky, shared reflections and rain. Local contact shading, tarnish, wake staining and lens shields are approximations. The structure is static. The checks below concern the simulation and exclude load, fatigue and vibration certification.

## Looking across the river

The distant [deck](../src/fold/deck.js) carries the same oak, drainage strip, crossfall and 125 mm caulking pattern as the walking surface. Its continuous texture chart uses the mean board tint. The [arch](../src/fold/span.js) retains the inclined faces and narrow crown at both detail levels. The rolled copper cap and round grip also keep their profiles. A flat substitute used to catch the morning light across its entire width.

The [guard](../src/fold/parapet.js) has two families of 4.3 mm round wire at 101 mm pitch, spaced 4.6 mm apart. Both the eye and the [deck illumination](../src/fold/weave.js) integrate the projected width of each family. For the deck, a ray from the sun meets the leaning guard above the local grade. The solar disc is approximated by a box of equal variance. This affects direct light on the timber. The cap, posts, grip and hangers still cast geometric shadows. A [local shadow blend](../src/fold/shade.js) favours the high-resolution solar map underfoot while checking the street atlas for obstructions beyond its reach.

The 44 mm [hangers](../src/fold/coverage.js) can subtend less than a fifth of a display pixel. Four-sample rendering uses the physical cylinders. Centroid interpolation evaluates the finish at a covered point even when the pixel centre lies outside a facet. The net distributes fractional coverage over samples and exposures.

With fewer samples, a translucent cable can block the water pass across its whole raster footprint. During normal HDR integration, the [film](../src/view/film.js) draws the two wire meshes once after water and clouds, before optical integration. The hanger shader integrates the actual diameter over a rectangular pixel. Only raster support grows. Resolved opaque depth rejects hidden fragments, and blending preserves the plate's axial depth. That depth follows the background through partially covered edges. The river reflection and glare estimates omit this small foreground contribution. High flights, mirrors and views without optical integration use the ordinary depth-tested surfaces.

## Reproduction and checks

From the project directory run the geometry and simulation checks with Node. No local browser session is required for this command.

```sh
node scripts/fold/check.mjs
```

The fixture samples the actual quay survey, resolves player movement with the game’s collision code and clips every triangle against the reserved waterway. It checks the 5.58 × 2.23 clear walking envelope, guard continuity and both ends of every diagonal. It also compares the distant mesh with the design profile and checks the two oak charts.

| Check | Measured result |
| --- | --- |
| Surface support | 6,366 radial probes on the bridge meshes, largest difference 2.25 mm or less. The adjoining quay coping is up to 8 mm proud at the transition |
| Cap and handrail | 6,380 lateral probes, peak offset 4.01 mm or less including sleeves |
| Hanger sockets | All 152 manufactured endpoints within 0.015 mm of the specified embedment |
| Distant shell | 160 grip probes within 1.11 mm and 80 arch probes within 7.03 mm of the design |
| Navigation envelope | Minimum soffit h 3.804 over z −280 to −181. Minimum h 4.729 over the primary lane |
| Moving boats | At least 2.789 m above the fitted box around the Gannet. The westbound crew boat stays at least 8.315 m outside the footprint |
| Player | 41,270 frames across walks and runs in both directions at 30 and 60 Hz, including 32 sliding contacts, 32 attempts to walk through end castings and 8 close passes |
| Flight | 24 successful landings onto the deck |
| Draw budget | 9 to 14 visible batches at the balcony, at most 23 nearby across the four quality tiers, before frustum rejection |

For browser checks, start Vite with `npm run dev -- --port 5178` and use a second terminal. Set `BASE` if the local server URL differs and `CHROME` to override the Chrome executable. These checks import the project’s editable modules from Vite.

```sh
node scripts/fold/observe.mjs --hdr --gpu
node scripts/fold/observe.mjs --hdr --touch --gpu
node scripts/fold/coverage.mjs
```

The browser check measures projected hanger diameters in display pixels, verifies the wire draw order with optical integration enabled and disabled, and checks that the wire colour changes leave every pixel of axial depth intact. At the fixed balcony test position the diameters span 0.099–0.146 px in portrait and 0.147–0.216 px in landscape. During the [opening walks](../tests/opening.mjs) the diameters span 0.104–0.175 px at touch frame 128 and 0.161–0.283 px at desktop frame 307.

The [silhouette check](../scripts/fold/coverage.mjs) isolates the 76 physical cylinders at those two walk positions. It compares integrated single-sample coverage with 64 opaque rays per pixel on the same grid. The fallback covered 192.69 versus 191.64 pixel areas in portrait and 485.65 versus 482.34 in landscape, both within 0.7%. This check measures the geometry independently of colour, exposure and glare.

Chrome on an NVIDIA GB10 passed the input, walking and tier changes. Each configuration checked 48 poses and lighting conditions across four half-float buffers. RGB was finite in all 192 reads. Tests included both reversed and logarithmic depth. The 390 × 844 touch viewport was emulated on desktop hardware. Its 499 × 1080 display used a 749 × 1620 four-sample scene when the device budget allowed, and a 499 × 1080 single-sample scene on the fallback path.

The table gives GPU query medians and 95th percentiles in milliseconds for one run per configuration. Each condition used 8 warm-up draws followed by 85 timed draws. Measurements include the target clear and any separate wire draws. They exclude shadow generation, trees, other city geometry, lens filtering and CPU time. The GPU was shared and the tails include substantial scheduling variation.

| View | Desktop draws | Desktop triangles | Desktop 4× | Touch 4× | Touch single |
| --- | ---: | ---: | ---: | ---: | ---: |
| Balcony | 14 | 33,902 | 0.351 / 0.938 | 0.249 / 0.826 | 0.064 / 1.927 |
| South approach | 20 | 82,816 | 0.693 / 1.115 | 0.583 / 0.962 | 0.178 / 2.103 |
| At the first hangers | 22 | 102,140 | 0.800 / 1.228 | 0.566 / 0.901 | 0.187 / 2.762 |
| Looking through the net | 17 | 102,632 | 0.566 / 1.140 | 0.413 / 0.757 | 0.143 / 2.934 |
| Northern landing | 20 | 83,000 | 0.973 / 1.595 | 0.575 / 0.800 | 0.445 / 4.910 |
| Towards a bench | 14 | 27,036 | 0.744 / 1.224 | 0.460 / 0.818 | 1.224 / 4.238 |

The median clear took 0.246–0.275 ms on desktop, 0.161–0.162 ms with four-sample touch rendering and about 0.004 ms with single-sample touch rendering.
