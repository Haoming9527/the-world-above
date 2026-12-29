# Aster Rail • Quay Series

Both railways inherited the same cars from Aster's 6314 production run. The brass builder’s plate in the service lobby records a refit in 6338. Across the aisle a heron stands in the reeds. Visitors can find its stretch of water on the small window guide to the crossing between Tamarind Quay and East Station.

The **Meridian** express has five cars with 20 single seats apiece. Each half of the saloon faces its nearest end, with a table folded against each timber seat back. The **Rim Line** has three cars with 32 seats per car facing across the aisle. Poles flank the doors and 24 hand straps hang below the roof rails. The two variants share a bottle-green shell and ivory waist. The doors match the wool seats in each service, mulberry on the express and green on the local. Both ends have observation windows.

## Design references and credits

* The broad view over a low console, splayed mullions and longitudinal trim came from studying [Odakyu’s GSE observation car](https://www.odakyu.jp/romancecar/features/line_up/70000/). A [lead-car photograph from the Ebina–Shinjuku route](https://blog.livedoor.jp/tsudachie/archives/52019265.html) guided the low-sheen liners, access seams and defroster outlets. [Interior photographs](https://www.odakyu.jp/romancecar/navi/train_gse/) show the relationship between seat spacing, folded tables, patterned upholstery, window reveals and ceiling coves. The [GoldenPass Express design renderings](https://www.innova-design-team.de/en/stadler-mob-golden-pass-express) informed the transition from glazing to longitudinal trim overhead.
* The [TransLink Mark V photographs](https://buzzer.translink.ca/2024/05/photos-this-is-your-exclusive-first-look-inside-the-new-mark-v-skytrain/) show ceiling attachments, kick plates and how inward-facing seats leave an open passage. [IFE SmartSlide](https://www.ife-doors.com/en/products/door-leaves/ife-smartslide/) informed the dark gaskets and divided leaves below a powered header.
* [Nippon Sharyo](https://www.n-sharyo.co.jp/business/tetsudo/topics/tp180331.html) shows the fairing curving under the nose and the air springs between raised ends of the bogie frame. The dusty cable runs, brake assembly and gearbox in [figure 2 of TSB rail safety advisory 03/21](https://www.glengower.ca/wp-content/uploads/2021/11/R21H0121-RSA-03-21-Work-procedures-for-Ottawa-Light-Rail-Transit-vehicle-maintenance.pdf#page=2) informed the exposed running gear.

Vehicle geometry, insignia, drawings, lettering layouts and surface generators are original. No reference photographs or renderings ship with the vehicles. The [shared finishes](surfaces.md) supply two Poly Haven materials under [CC0](https://creativecommons.org/publicdomain/zero/1.0/), [Ash Veneer](https://polyhaven.com/a/ash_veneer) by Jenelle van Heerden and [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) by colormass and Rico Cilliers. Rasterized DejaVu Sans, Serif and Sans Mono lettering includes Bitstream Vera, © 2003 Bitstream, Inc., with DejaVu changes in the public domain. See the [font license](https://dejavu-fonts.github.io/License.html). No font files ship in the transit assets. Reflections sample the shared [land survey](../scripts/geography/README.md), ©swisstopo under its [open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices).

## Design dimensions

Use metres in a right-handed car frame. The origin is at the car’s centre projected to the running surface of the rails. +Y points up, toward the cylinder’s axis. +Z follows increasing survey distance even on a reverse service.

| Feature | Dimension |
| --- | --- |
| Car pitch, shell length, width, maximum height | 18, 17.4, 2.90, 3.78 |
| Floor above rail and nominal platform edge distance from track centre | 1.10 and 1.50 |
| Two openings per side | Z = ±4.25, 1.50 wide × 2.16 high |
| Leaf travel inside the wall pocket | 0.777 at X = ±1.372 |
| Bogie pivots, wheelbase, gauge, tread radius | Z = ±5.80, 2.10, 1.435, 0.355 |
| Eye at either end | (0, 2.72, ±7.32) facing the corresponding end |

The underframe carries three sealed inductive pickups above the primary strip between the rails, with three battery pans along each side. The wheels and ventilated discs turn together. Cast side frames carry axle boxes, dampers, hoses and air springs. The suspension is rigid in this simulation. The bridge between two cars takes its attitude halfway between their rotations and expands along the span between their actual sills. Rubber folds cover the joint, with a sliding apron at floor height. The motion checks concern the visible geometry. They provide no railway safety certification.

For a broader composition at 61° vertical field of view, move the camera back to Z = ±6.25. This brings the brass mullions and the edge of the low instrument shelf into frame. The roof, side and observation panes are transparent 3D surfaces. The wipers rest below the sightline. The glass shader integrates the coverage of three 1.22 mm copper heater traces over the pixel footprint.

## Integration

`railcar` and `createTransit` are exported by [the transit module](../src/transit/index.js). The factory loads the local WebP atlases and checks a geometry fingerprint against the light data. The group takes world matrices directly. Leave its transform at identity. Use the [timetable and frame solver](railtime.md) for complete trains, including every intermediate car, in order of increasing +Z. This allows each gangway to follow the actual attitude of its neighbours.

```js
const transit = await createTransit(depot, {
  uniforms: rig.uniforms, clouds, shadows, quality,
  landMap: land.ground.uniforms.uLand.value, maxCars: 96
})
scene.add(transit.group)

// After placing the camera and setting the clock for this frame
const cars = net.update(seconds, camera, { pinned, maxCars: 96 })
tracks.shade(cars)
transit.update(camera, cars, net.states)
people.update(camera, elapsed, [...pedestrians, ...transit.passengers])
```

* `matrix` places the body. `bogies` holds two world matrices at rail top. Their order runs from −Z to +Z. Signed `meters` drives wheel rotation around +X. `end` is −1 or +1 for an observation car and zero for an intermediate coach. `lead` selects white headlamps at the leading end and red markers at the rear. `doors` gives fractions from 0 to 1 for the −X and +X sides. `bore` attenuates daylight in the tunnels from 0 in the open to 1 under full cover. `boreDistance` locates each car on the tunnel centreline in metres. Call `tracks.shade(cars)` before `transit.update` for both values.
* The train ID joins each car to the current timetable state. Signs above the doors and passages show the next stop in motion, the present stop on arrival and the next stop again as doors begin closing. A terminating express retains the last stop until departure. During empty shunts and reversals it shows “Out of service” and carries no riders. Without `net.states` the signs welcome the passenger aboard. Their station and service names come from [the railway lexicon](../src/railtime/names.js). Rebuild the artwork after editing that file.
* `transit.passengers` is a reusable list for the shared residents renderer. It holds stable records with `id`, `matrix`, `seat: 1`, `walk: 0`, `travel: 0` and `bore`. Reserve IDs 1000–2999. Each participating car has two to six riders within 75 m, subject to visibility and cabin detail. The transform places the floor below the pelvis with local +Z forward. Vertical scale 1.065 fits the 45 cm seated rig to the higher railway cushion. Both observation bays and all four door landings remain unoccupied. These are seated travellers with idle motion. The asset does not animate them boarding or alighting.
* `setQuality(0…3)` changes the detail cutoffs. `stats` reports visible cars per level, vehicle draws and triangle counts before shadows and passengers. `dispose()` releases the group, geometry, owned textures and roster. The caller retains the shared rig, survey and people.

## Lighting and cost

The two interior layouts use four diffuse bounces at 2,048 paths per receiver. The baker traces 60,421 receiver samples for the express and 39,631 for the local. Five bytes per sample store RGB sky response, a lamp response and overhead and low-angle sun responses. The low-angle term averages three azimuths. Repeated seats and doors share representative samples. The bake assumes closed doors. Moving direct shadows, lamp state, specular response and glass remain live. The door opening and passengers have no moving contribution to the indirect bake.

The observation shelf has three low-gloss cork liners, four service catches and a pair of demisters under the windshield. In the tunnel the interior lighting rises to a fixed setting at any hour. The running shader reuses the [guideway transport volume](../src/tracks/radiance.js) to approximate reflected room light through the windows. It evaluates a moving pair of lamp rows at their surveyed spacing of 12 m. Each lamp includes two samples along its height. Direct light enters through approximate projections of the side windows, door panes and windshield. The response is interpolated between receiver vertices. Individual mullion shadows, moving occlusion by riders and reflection of the exact lamp shapes are omitted. Distant vehicles use the mean diffuse response. The residents shader adapts the clothing and skin lighting to the measured illumination at the seats.

The shader uses GGX highlights and Fresnel reflection. A reflected ray intersects the cylinder or its endcap and samples the land survey through the shared atmosphere. Interior panes use a moving analytic model of the floor, windows, roof ribs and lighting strips. These approximations omit reflections of individual riders and nearby moving objects. The view through the glass uses the live scene.

The library stores 38 shared indexed meshes across four levels of detail. It instances body shells, end sections, drives, portals, leaves and furniture. At quality 2 the base thresholds are 29, 138, 472 and 3,170 m, adjusted for field of view. Interior levels have 7.7% hysteresis. The closest vehicles also cull individual parts, retaining potential shadows along a 52 m light path. An observer aboard a car cannot see its running gear through the continuous floor. This allows omission of the hidden drive units. On a raised platform, the edge hides the details of the nearest drives through a 50 mm gap. A simpler mesh retains their shadows and silhouettes while both the car and the observer are inside the station limits. Far cars retain separate end shapes, line colour and running lights.

## Rebuild and verification

The four runtime files total 981,398 bytes. The two 960 × 960 surface atlases contain nine finish pairs. A 2,048 × 2,048 sheet holds the lettering and illustrations. The compressed light data is 178,136 bytes. The linoleum and brake dust combine two scales of the source finish. Streaks keep their vertical orientation. Successive seats use different cuts of wool and veneer, preserving the direction of the grain.

The shared geometry and light attributes occupy 4,253,684 bytes. The default capacity of 96 cars allocates another 1,733,376 bytes for instance data. Assuming RGBA8 storage with mipmaps, the atlases require 30.708 MiB. On compact devices the loader halves both axes before upload, reducing this estimate to 7.677 MiB. This excludes driver overhead and decoded images held by the browser.

The packaged files can be used directly. The following commands run from the root of the application. Rebuilding the artwork requires Node.js, Python with NumPy, SciPy and Pillow with WebP support, and the DejaVu TrueType fonts. The generator reads the path to these fonts near the top of the file. A second run reproduced all three maps byte for byte with Node 24.15, NumPy 2.4.6, SciPy 1.17.1 and Pillow 13.0.0. Give `finishes.py` a directory argument to compare the artwork without replacing it. Rebuild light data after changing vehicle geometry, lighting or surface response. The [transport baker](../scripts/transport/README.md) supports CPU, CUDA or OptiX.

```sh
mkdir -p ../work
python3 scripts/transit/finishes.py
bash scripts/transport/build.sh ../work/rt
node scripts/transit/bake.mjs ../work/rt ../work/aster 2048
node scripts/transit/check.mjs ../work/rail-rays
node scripts/transit/contact.mjs
node scripts/transit/passengers.mjs
node scripts/transit/exposure.mjs
BENCHMARK_RUNS=3 node scripts/transit/release.mjs ../work/rail-check
```

`release.mjs` builds a separate Vite production fixture and runs it on a temporary loopback port. It saves the browser captures, two probe reports, occupied and empty timing files and a timing summary. The optional run count defaults to one. Set `CHROME` to override the default executable at `/usr/bin/google-chrome`. To iterate against an existing Vite development server, run the component checks individually. The default address is `http://127.0.0.1:5178`, configurable through `BASE_URL`.

```sh
node scripts/transit/verify.mjs ../work/rail-images
node scripts/transit/profile.mjs ../work/occupied.json
EMPTY=1 node scripts/transit/profile.mjs ../work/empty.json
```

### Physical and image checks

* The geometry library contains 94,813 vertices and 94,090 indexed triangles before instancing. The checks validate 588 vertices against the printed atlas and sweep both sides of all four door openings at five positions. They trace 2,256 paths along the 1.10 m furniture clearance and through the windows. The observation view clears ±41° horizontally and ±21° vertically at Z = ±7.32. A seven-view scan through two linked cars found zero missing surfaces in 1,792,000 samples.
* A support test reconnects the indexed triangle surfaces across UV seams and follows their contacts to the eight wheels. It uses a 0.15 mm tolerance for physical joins and 1.55 mm for the printed faces of raised labels. Labels cannot support other parts. The first test exposed small unsupported gaps at the ceiling lights and trim. The updated geometry includes recessed mounting channels and rigid backing plates. All 1,879 express and 1,725 local components now connect to the wheels in the test configurations. These include closed, moving and open doors, and a 130 m radius bend. The test allows overlaps at mechanical joints.
* The no-slip test measures the velocity of the tread at contact against signed car travel. Its difference from zero was below 10⁻¹⁰ of the car speed. The active flange sits inside the gauge faces. Paired sills at 7,760 timetable samples and four synthetic bends retained at least 72 mm of apron overlap. For the more closely sampled vehicle and platform clearances see [the railway checks](railtime.md).
* The sign test follows 288 service states covering all 14 station names and eight motion phases. Across 151 cars the roster assigns 620 distinct passenger IDs. A pose test samples all eight resident models in all 32 seated poses at maximum clothing width. The lowest point under the pelvis is 473–481 mm above the floor. Soles meet the floor to within 1 mm. The armrest and back profiles retain 20 mm and 8 mm minimum clearance respectively. Feet leave at least 540 mm of clear central passage. Each open landing has at least 295 mm of additional clear length before the nearest seated figure.
* A rigid translation of a stationary camera and train originally changed up to 17,610 pixels by three or more RGB levels in a 1,600 × 900 image. The cause was rounding the observer and car positions independently to single precision before subtracting them near the cylinder’s ends. The application now subtracts them in double precision before upload, while shadow passes retain world matrices. A fixed-colour test through the production vertex shader moved the observer and car together to three offsets, including Z = 9,698.67 m. All 12 comparisons across four views were pixel identical on the test machine. This test excludes passengers and moving light.
* Chrome 159 on NVIDIA GB10 passed 36 views each at 1,440 × 900 and in 414 × 876 touch emulation. The checks cover all four graphics tiers, moving car frames, door travel, passenger attachment, changing signs and the reversal. Removing and restoring glazing, direct light, tunnel shading, roughness, lamp contribution and a station label changed the expected views. Each restoration returned exactly to the original image.
* The browser also evaluates the tunnel lighting shader at 602 receivers for each screen layout. With a single visible luminaire, direct light matched the integrated inverse-square calculation to an absolute error of 0.00000451. Test points behind solid panels received zero direct lamp light. Repeating the 12 m period 1,000 times made no change to the response. Moving 0.4 mm across a lamp index boundary changed it by at most 0.0000658. Rotating and translating each receiver’s object frame while preserving its physical position and normal changed the result by at most 0.0000259.

### Isolated performance

The measurements below come from the production fixture on Chrome 159, WebGL 2 via ANGLE and NVIDIA GB10. A GPU timer query covers the scene draw, including direct shadows and passengers where present. The fixture uses simple geometry around the train for exterior tests. The three timetable views use the runtime route transforms. It excludes the rest of the city and film processing. These measurements describe the vehicle workload only. The compact test used a touch viewport on the same desktop GPU. Performance on phone hardware remains unmeasured by this test.

Each entry is the median of three runs, each with 12 warm-up frames and 96 timed frames. Occupied and empty runs alternate order. The desktop used tier 2 at 1,600 × 900. The compact test used tier 0 at 414 × 896. Counts in the second column refer to desktop vehicle triangles per colour pass, excluding people. Timing columns are in milliseconds.

| View | Triangles | Empty desktop median | Occupied desktop median / p95 | Occupied compact median / p95 |
| --- | ---: | ---: | ---: | ---: |
| Near observation nose | 433,456 | 0.766 | 0.853 / 1.133 | 0.182 / 0.233 |
| Express seating | 94,966 | 0.749 | 0.947 / 1.352 | 0.220 / 0.285 |
| Looking out at Tamarind | 61,710 | 0.556 | 0.618 / 0.898 | 0.126 / 0.159 |
| Five cars from above | 308,624 | 0.723 | 0.819 / 1.131 | 0.137 / 0.176 |
| R01 crossing the river | 64,794 | 0.553 | 0.614 / 1.005 | 0.123 / 0.132 |
| E01 interior at 50 m/s | 247,760 | 0.735 | 0.866 / 1.255 | 0.227 / 0.371 |

Median CPU preparation took 0.1–0.3 ms for the occupied desktop views. In the Tamarind observation test, grouping the visible parts of 26 cars took 15 vehicle draws. Earlier versions submitted 129,808 triangles from the same position. Culling the hidden drives and individual parts brought the count to 61,710. GPU time is sensitive to contention. In a separate, heavily loaded run on the shared machine the occupied desktop medians ranged from 0.914 to 3.319 ms.

### Arrival in the running world

The following tests use the full running page and its real timetable. Start the Vite development server on port 5178 and run the commands from the application directory. The image checks compare the same camera in the tunnel by day and night and again after 350 ms of travel. The timing-only runs skip image capture.

```sh
node scripts/transit/live.mjs ../work/transit-live
python3 scripts/transit/metrics.py ../work/transit-live
PHONE=1 node scripts/transit/live.mjs ../work/transit-touch
python3 scripts/transit/metrics.py ../work/transit-touch
TIMING_ONLY=1 FRAMES=104 BENCHMARK_RUNS=3 node scripts/transit/live.mjs ../work/arrivals
python3 scripts/transit/metrics.py --timing-only ../work/arrivals
PHONE=1 TIMING_ONLY=1 FRAMES=104 BENCHMARK_RUNS=3 node scripts/transit/live.mjs ../work/arrivals-touch
python3 scripts/transit/metrics.py --timing-only ../work/arrivals-touch
```

R01 at 136 s gave a direct view of the tunnel ahead over the observation shelf. In the first version a central patch of that shelf measured zero in all three display channels. In the revised image its median encoded luma was 33.7 out of 255 at 1,440 × 844. The same region was unchanged between 09:18 and 22:06. The maximum difference elsewhere in that image was one display level. Moving forward by 350 ms changed the shelf by 10.59 levels per channel on average as a light passed. These checks concern display response, distinct from the untonemapped shader probes above.

The benchmark samples the arrival of R02 at Tamarind Platform 1, from 116.30 to 130.24 s, including braking, stopping and opening the doors. It visits 104 equally spaced times after 12 warm-up frames. The full-page frame rate comes from browser animation callbacks. It describes the cost of these sampled views. Simulation time advances faster than wall time in this test. A separate pass repeats the sequence on the same camera and HDR target with only the vehicles and their shadow draws. The isolated pass omits people and post-processing. Both passes use WebGL 2 timer queries for GPU time.

The table gives medians of three runs on Chrome 159 and NVIDIA GB10. Each timing pair is the median and the 95th percentile in milliseconds. Both viewports used the same computer at one device pixel per CSS pixel, with adaptive resolution disabled. These measurements do not establish phone performance.

| Viewport | Full scene fps | Full scene GPU | Vehicle GPU | Vehicle triangles | Vehicle draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1,440 × 844, tier 2 | 60.0 | 12.301 / 15.284 | 0.559 / 0.784 | 253,718 | 23 |
| 852 × 405 touch, tier 0 | 60.0 | 11.714 / 12.925 | 0.453 / 1.221 | 184,950 | 28 |

Five of six runs averaged 60 fps. One desktop run averaged 39.75 fps due to a single 899.9 ms gap between browser animation callbacks. Adjacent draws took 6.2 and 9.7 ms to submit. Their GPU times were 5.83 and 16.15 ms. The cause of that gap was unresolved. The 95th percentile frame interval over each run was 16.8 ms or less.

Two measured problems led to changes.

* The first detailed vehicle originally triggered a second program compilation for the linear colour space. A cold touch test spent 220.0 ms submitting that frame. The startup compiler now binds the same linear target as the forward pass. A matching test submitted the frame in 14.5 ms. All six timing runs retained the original three vehicle programs from start to finish. New scenes may still need texture uploads and shadow programs on first entry.
* Simplifying the drives behind the raised platform lowered the desktop median from 305,786 triangles and 25 draws to 253,718 triangles and 23 draws in a paired benchmark. Across eleven matching platform images, 241 of 13,368,960 pixels changed by one level in at least one channel. No channel changed by more than one level. The paired vehicle GPU medians were 0.591 and 0.583 ms. Variation between timing runs was larger than this difference.
