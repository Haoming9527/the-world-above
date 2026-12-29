# Spindle Bridge

Two pear trees mark the far end of this crossing. Turn back between them to see the span against the opposite endcap. The brass plaques give a local date for the opening in 6118 and the renewal of the arch in 6296. One carries a diagram generated from the hanger positions in the model.

## Photographic references

Photographs by Lucas van der Wee of [ipv Delft’s bridge at Nigtevecht](https://ipvdelft.com/projects/nigtevecht-bicycle-bridge/) informed the proportions of the low bow, the crossing diagonals and the way the fine guard wires merge in a long view. The [Simone de Beauvoir footbridge](https://divisare.com/projects/256496-dietmar-feichtinger-architectes-simone-de-beauvoir-footbridge) by Dietmar Feichtinger Architectes, including the night photography by David Boureau, informed the transverse timber deck and the light under the rolled rail. The [US Coast Guard Auxiliary’s bridge illustrations](https://wow.uscgaux.info/Uploads_wowII/013-04-03/Markings_on_Bridges.pdf#page=1) suggested separating the centre mark from the two channel limits. The markings here belong to the fictional canal.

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

The [guard mesh](../src/fold/parapet.js) uses two offset planes of round wire. The shader integrates projected wire width over the pixel. At low settings the 44 mm hanger cylinders also [integrate their own projected coverage](../src/fold/coverage.js). This prevents thin cables breaking into dotted fragments during movement. Depth stays available to the later water and cloud passes. The shadow pass retains the physical cylinders. A [local shadow blend](../src/fold/shade.js) gives priority to the finely resolved solar map around the walker. It checks the wider street atlas for obstructions beyond the reach of that camera. This avoids projecting a second stepped shadow onto the fine one at sunrise. Farther away, a reduced structural shell, culled hardware and instanced supports keep the outline of the crossing.

## Reproduction and checks

From the project directory run the geometry and simulation checks with Node. No local browser session is required for this command.

```sh
node scripts/fold/check.mjs
```

The fixture samples the actual quay survey, resolves player movement with the game’s collision code and clips every triangle against the reserved waterway. It checks the 5.58 × 2.23 clear walking envelope, guard continuity and both ends of every diagonal.

| Check | Measured result |
| --- | --- |
| Surface support | 6,366 radial probes on the bridge meshes, largest difference 2.25 mm or less. The adjoining quay coping is up to 8 mm proud at the transition |
| Cap and handrail | 6,380 lateral probes, peak offset 4.01 mm or less including sleeves |
| Navigation envelope | Minimum soffit h 3.804 over z −280 to −181. Minimum h 4.729 over the primary lane |
| Moving boats | At least 2.789 m above the fitted box around the Gannet. The westbound crew boat stays at least 8.315 m outside the footprint |
| Player | 41,270 frames across walks and runs in both directions at 30 and 60 Hz, including 32 sliding contacts, 32 attempts to walk through end castings and 8 close passes |
| Flight | 24 successful landings onto the deck |
| Draw budget | 7 to 13 visible batches at the balcony, at most 24 nearby across the four quality tiers, before frustum rejection |

For browser checks, start Vite with `npm run dev -- --port 5178` and use a second terminal. Set `BASE` if the local server URL differs and `CHROME` to override the Chrome executable. These checks import the project’s editable modules from Vite.

```sh
node scripts/fold/observe.mjs --hdr --gpu
node scripts/fold/observe.mjs --hdr --touch
```

Chrome 159 on an NVIDIA GB10 passed the route, input and tier changes in both configurations. At 1920 × 1080 with 4× MSAA and in a 390 × 844 emulated touch viewport without MSAA, each run checked 48 poses and light conditions across three half-float buffers. All RGB samples were finite. Touch emulation uses desktop hardware.

The table reports three runs of GPU timer queries for the bridge group in the viewer’s tier 2 HDR target at 1920 × 1080. Each sample includes the target clear. There are 8 warm-up draws and 85 timed draws per condition. Shadow-map generation, the rest of the city, the separately batched trees, post-processing and CPU work are outside this measurement. The empty target took 0.23–0.25 ms. Timings varied on the shared machine, particularly in the third run.

| View | Draws | Triangles | Median ms in runs 1, 2 and 3 | Range of 95th percentiles in ms |
| --- | ---: | ---: | ---: | ---: |
| Balcony | 13 | 27,206 | 0.283, 0.282, 0.294 | 0.297–2.804 |
| South approach | 21 | 80,832 | 0.593, 0.600, 2.807 | 0.987–3.189 |
| At the first hangers | 23 | 100,156 | 0.702, 0.683, 3.118 | 1.138–3.667 |
| Looking through the net | 17 | 100,136 | 0.515, 0.528, 0.564 | 0.887–5.574 |
| From the northern landing | 21 | 81,016 | 0.712, 0.706, 5.361 | 1.053–5.830 |
| Towards a bench | 14 | 25,628 | 0.592, 0.563, 0.596 | 1.010–5.643 |
