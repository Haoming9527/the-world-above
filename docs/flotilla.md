# Reed Line and the Tamarind intake

Gannet waits at the floating landing with its saloon doors and starboard rail open. Cross the hinged plate, turn along the timber side deck and stop at the open bow. The boat leaves sideways, picks up speed through the two eastern crossings, slows in the turning basin and comes back to the same landing. The 3,205.66 m round trip takes 400.35 simulated seconds, plus the walks on and off.

The workboat Oriole lies at the screened intake to the west. Its folded hydraulic crane, hose reel, coiled lines, pushing knees and fenders explain the broad working deck. Heron, Egret, Ibis, Tern and two smaller pilot boats run on independent schedules. The passenger service is automated.

## Geometry and setting

Distances are metres. The [engineering notes](engineering.md) define arc position `s`, height `h` and axial position `z`. Heights below are relative to still water at `h = −2.5`, except where explicitly marked. The water radius is 2,562.5 m. Inside each vessel, +X points forward, +Z to starboard and +Y toward the axis.

| Class | Length | Beam | Draft | Air draft envelope | Close / middle / far triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Panoramic catamaran | 23.60 | 7.50 | 0.95 | 4.40 | 122,884 / 10,972 / 1,848 |
| Commuter catamaran | 23.60 | 7.50 | 0.95 | 4.40 | 93,336 / 10,520 / 1,878 |
| Intake tender | 11.50 | 4.30 | 1.05 | 4.48 | 59,658 / 7,724 / 376 |

Counts cover the hull, cabin, glass and fixed equipment. The rail, boarding plate, mooring lines, spray and occupants are separate. The eight vessels use three construction plans, each with three levels of detail. Each level batches solids and glazing independently. High quality switches at 83 and 435 m for the express, 69 and 318 m for the tender. Thresholds scale with the quality setting and include hysteresis. The catamarans retain transparent windows to at least 320 m. At that distance a broadside hull spans about 48 pixels on a 1,080-pixel-high portrait view with a vertical field of 79°. Beyond 4.2 km the vessel is culled.

Heron is the short-saloon commuter on the western circuit. It keeps the same two wet hulls, landing, grilles and jet outlets as the panoramic boats. Its forward maintenance station has a raised floor, a stepped port door, an overhanging visor and a reverse-raked screen. A 9.96 m saloon with 36 seats leaves an open afterdeck between two raft cradles. The roof includes two cooling units and a glazed hatch above the aisle. Heron is passing traffic. Gannet remains the passenger ride.

Egret, Gannet, Tern and Ibis have a 15.47 m saloon, curved ribs and an overhead strip of glazing. The eaves have adjacent bands of painted metal and brass. Both plans use separate port and starboard lettering. The boarding-side rail, plate and door leaves keep their original travel.

The static displacement check slices the generated plating at the design waterline, then integrates signed vertical prisms. At the finest level, the submerged volume is 68.678 m³ and the waterplane is 83.869 m². In nominal fresh water at 1,000 kg/m³, that volume corresponds to about 68.68 tonnes. Near this waterline an additional centimetre of even immersion corresponds to about 839 kg. The check excludes appendages, waves, water-surface curvature and powered trim. The running animation has its own heave and pitch model.

* The landing edge is at `z = −141`, centred on `s = 13`. The deck and pier are both at `h = −1.50`. Gannet is centred on `(s,z) = (13,−145.15)`, facing increasing arc position. The hull leaves a 0.40 m gap at the rubbing belt.
* The two contact shoes on the outer end of the 0.846 m plate bear on the pontoon. A hinge follows the vessel's heave and roll. The sliding rail locks and the step folds upward before the vessel translates 3.25 m sideways over 9.6 seconds. The end of the trip reverses that sequence.
* Oriole is centred on `(−114,−146.45)`. Its mooring lines lead to `(−122,−143.65)` and `(−106,−143.65)`. These lines have fixed sag in the local vessel frame. The model assumes a floating pontoon and omits rope dynamics.

## Source and integration

The constructors live under `src/flotilla/`. The manifest in `models.js` selects a construction plan independently of the navigation class. Geometry is editable in `yard.js`, `hardware.js`, `gannet.js`, `heron.js` and `oriole.js`. Rounded boxes share matching edge samples. Cylindrical parts close their index rings at the first sample. The new commuter fits into a 16-bit index buffer per batch at every level. The route planner in `navigation.js` follows the project river survey. After correcting for the arc metric, it resamples lane offsets and eased turns at intervals up to 1.5 m. A forward and reverse speed pass limits acceleration and brakes ahead of bends. A rigid hull frame follows the local radius with small load, pitch, roll and chop terms. Steering and trim are authored approximations.

```js
import {createFlotilla} from './flotilla/index.js'

const fleet = await createFlotilla({
  scene, rig, renderer, survey: land.survey, river: view.river,
  clouds, shadows, landMap: land.ground.uniforms.uLand.value,
  civic: light.u, quality
})

// Once per frame, before updating the shared shadow atlas
rig.set(hour, elapsed)
const ride = fleet.update(elapsed, camera)
```

Use the same cumulative simulation time in seconds for `update` and `depart`. A speed control should advance that clock continuously. `setQuality(0…3)` changes detail, or the caller can pass a third argument to `update` for a single frame.

1. The player controller approaches an eye at `(s,h,z) = (13,0.12,−139.9)`, facing −Z. Pass `fleet.boardingPose(fraction, camera.position, camera.quaternion)` with the fraction rising from 0 to 1 in about 9.5 seconds. The 11.919 m path follows the side deck to an observation point above the bow.
2. Call `fleet.depart(elapsed)` once. It rejects duplicate departures until reset. Each subsequent update refreshes the stable `fleet.ride` object. Copy `ride.eye` into the camera position and multiply `ride.frame` by the visitor's local look quaternion, with forward −Z and up +Y. The visitor can look freely from this point in transit.
3. `ride.state` moves from `docked` through `closing`, `outbound`, `turning`, `inbound`, `opening` and `arrived`. Other live fields are `speed`, `distance`, `length`, `duration`, `remaining` and `progress`. After arrival, reverse the boarding path and call `fleet.reset()` once back on the pier.
4. Append the stable `fleet.passengers` array to the actors passed to the resident renderer after updating the fleet and camera. `cabin.js` assigns 14 seated actors with reserved IDs in 3000–3099, four aboard Gannet. The records have `id`, `matrix`, `seat: 1` and `walk: 0`. The gangway, aisle and visitor's observation deck stay clear.
5. The fleet registers `fleet.vessels` with the river once and updates those records in place. `fleet.dispose()` unregisters them and releases the fleet's resources. The host owns the pier, boarding prompts, time control, input, audio and shared resident renderer.

## Light, finishes and wake

`surface.js` shades linear reflectance with rough GGX highlights, view-dependent Fresnel, transmission through tinted glazing, and the same cloud, solar and air terms as the surrounding town. A shared local cube map supplies nearby reflections. In its absence the reflection ray intersects the cylindrical survey and endcaps, with a separate approximation for reflected water. This omits detailed offscreen reflections outside the probe. Windows use single-pass alpha blending without thick-glass refraction. The commuter has separate normal-incidence transmission targets for the grey saloon panes (44%) and the clear bridge screen (80%). Their quantised coefficients also attenuate rays in the diffuse bake. The panoramas retain about 59% transmission. At night, warm cabin fill uses the actual saloon limits so the open afterdeck remains outside the lit room.

`solar.js` keeps a separate light-space depth map of the closest detailed vessel. The cache depends on light direction in hull space, quality and the moving boarding hardware. Widths are 576, 768, 1,536 and 2,048 pixels. The common street atlas supplies shadows from banks, pylons and overhead spans. Moving craft within 180 m request a refresh every 0.175 simulated seconds. Distant cast shadows can lag between shared atlas updates. A precomputed diffuse transfer stores sky access and coloured interreflection through up to two opaque bounces, with transmission through each glass crossing. The bake shares a neutral livery and closed-door configuration across variants. Moving gates, passengers and transient spray are excluded.

Weathering follows use. Wet paint and biofilm concentrate near the waterline. Rubber abrasion follows the contact belts. Shelter, window seals and drainage affect the appearance of streaks. The deck has staggered joints, caulking and fasteners at physical scale. The tender uses rolled non-slip tread.

The [river](river.md) accepts three optional fields on each vessel. Gannet uses `demiOffset = 2.55`, `demiBeam = 2.036` and `entrance = 6.34` for half the separation, the full width of one demi-hull and the parallel-body setback. The shader separates the fine entries, reverses the wave slope on the inboard shoulders and spreads two streams of entrained air aft. Missing values retain a single hull. The river evaluates up to eight nearby vessels. Low quality retains moored contact patches and limits moving wakes to three. `spray.js` adds breaking sheets and small ballistic droplets on fast catamarans close to the eye at high and cinematic quality. The wake approximates finite-depth waves and advection. It does not solve the transient fluid flow of thrusters, turns and reflections off banks.

## Build and verification

Run from the project root after installing the project npm packages. The asset pipeline used Node 24, Three.js r188, a C++17 compiler with OpenMP, Chrome, Python 3, NumPy, SciPy and Pillow. The type rasterizer uses `CHROME` or `/usr/bin/google-chrome`. The transfer bake uses `g++` and defaults to six OpenMP threads. It traces 256 directions per detailed solid vertex, 128 at the middle level and 64 at the far level. Rebuild it whenever the solid geometry, vertex order or glazing changes.

```sh
python3 scripts/flotilla/finish.py
node scripts/flotilla/letters.mjs
node scripts/flotilla/bake.mjs 256
node scripts/flotilla/check.mjs
node scripts/flotilla/loadline.mjs
node scripts/flotilla/supports.mjs
python3 scripts/flotilla/clearance.py
node scripts/flotilla/passengers.mjs 32
python3 scripts/river/check.py
```

The three files under `public/flotilla/` total **631,423 bytes**. The 768² finish fields use 160,562 bytes, the 1,536 × 3,072 livery atlas uses 111,848 bytes and the gzip-compressed vertex transfer uses 359,013 bytes. Repeating the transfer bake with three and four threads produced identical bytes. The loader supports native `DecompressionStream` and the Three.js fflate fallback. The clearance test uses the geography rasters and the seating test uses the separate resident asset `public/residents/quay.bin`.

| Executable check | Measured outcome |
| --- | --- |
| Route at 20 Hz | 12.4 m/s top speed, 0.540 m/s² peak longitudinal and 0.521 m/s² peak lateral acceleration, 0.1581 rad/s peak heading rate |
| Animated crossing | 4,001 docking and folding samples, peak deployed slope 2.753°, tip registration within 0.05 mm in the ideal geometry |
| Boarding path | 0.3035 m minimum distance from the sampled vertical body centreline to the hull, plate, rail or windows |
| Detailed part contact | All 1,496 panorama parts and all 1,390 commuter parts connected at 3.2 mm tolerance with the doors open and closed. All 762 tender parts connected. This checks support proximity only |
| Static load line | The three catamaran meshes have 0.95 m nominal draft. Each side displaces half the volume. Volumes of 68.678, 68.622 and 68.229 m³ agree to within 0.66%. Waterplane areas agree within 0.23% |
| Trim at 10 Hz | 20,767 poses on the five catamarans. At least 0.901 m clearance under the deck edge to cylindrical still water. Keel station immersion ranged from 0.162 to 1.026 m |
| Hull clearance | 2.05 m minimum nominal under-keel distance on the express, 1.95 m west and 1.37 m east. Minimum lateral margins at the crossings were 10.19 m and 20.93 m |
| Moving traffic | 2.48 m minimum sampled separation beyond conservative circumscribing circles on independent routes |
| Seated residents | 84 vertical cushion contacts and 1,792 BVH comparisons using decoded skinning poses across both close geometry levels. Sole error below 0.05 mm, seat contact within 6.4 mm and zero unexpected contacts |

Clearance measurements use the surveyed bottom and specified clear spans. They are sampled geometric checks of a fictional transport system. The design makes no claim of structural, operational or passenger safety certification.

## Browser measurements

### Current construction plans

With the development server running at its default port, the following browser checks board Gannet from the stairs or ramp, ride to the basin and back, then leave by the other approach. The visitor watches for approaching residents in the two crossing legs. At 0.2-second intervals the script checks the predicted separation from each approaching pedestrian. It waits as long as the path is occupied, up to 12 seconds. The walking controls, collision response and 0.19 m endpoint tolerance are unchanged.

```sh
node tests/ferry.mjs
node tests/ferry.mjs --ramp
node tests/ferry.mjs --touch
```

All three runs completed. The visitor waited 0.6 seconds at the stairs and 2.4 seconds on the return from the keyboard ramp route. The touch route waited 2.6 seconds on the return. Each trip covered 3,205.66 m, including the turn, with the gate closed underway and the visitor back at the correct street height.

The same keyboard and virtual-stick approach played from the bed to the rail. Positions, view angles, simulation time and field of view matched across 424 desktop frames and 214 portrait frames. At the loggia the boats are about 279 m and 309 m away. Heron spans roughly 96 pixels along its centreline in the 1,920 × 1,080 frame and 64 in the 499 × 1,080 frame.

A separate frozen-pose test kept the moving water, wet hull and solar maps in place and removed only Heron triangles entirely above +0.20 m from the camera pass. At the desktop balcony, 807 water pixels changed by over 0.01 in at least one linear colour channel where the input RGB was identical. Retaining the whole boat and removing just its shared solar caster changed 91 water pixels in a separate comparison. Matching repeat controls changed zero. These counts confirm a measurable contribution to water reflection and shading. They depend on the river implementation used for the test.

The following medians are GPU milliseconds for isolated fleets in the same Chrome 159 session on an NVIDIA GB10. Each view used 240 alternating pairs of WebGL timer queries after warming the two fleets. The timings include vessel updates, local shadow refreshes, draws into a clear HDR target and resolve. They exclude the street atlas update, residents, other scenery, water and postprocessing. The high setting used 1,920 × 1,080 with 4× coverage. The emulated compact setting delivered 499 × 1,080 from a 749 × 1,620 target with 4× coverage. These are desktop GPU timings. Handset performance remains unmeasured.

| View | High, previous | High, current | Compact, previous | Compact, current |
| --- | ---: | ---: | ---: | ---: |
| Loggia | 0.340 | 0.339 | 0.258 | 0.262 |
| Channel | 0.565 | 0.524 | 0.300 | 0.298 |
| Heron, port | 0.947 | 0.878 | 0.683 | 0.623 |
| Boarding | 2.643 | 2.603 | 1.155 | 1.148 |
| Heron, starboard | 0.878 | 0.786 | 0.733 | 0.647 |

In the high loggia view, the fleet draws 34,700 triangles in 11 calls, down from 39,868 in 11. Retaining glass at the compact loggia increases the fleet from 28,460 triangles in 9 calls to 35,254 in 12. The combined geometry and vertex transfer arrays for unique levels of the three construction plans occupy 10,435,668 bytes, up from 8,234,968 bytes. This excludes driver overhead, textures, landing equipment, spray and passengers.

### Earlier route and renderer measurements

Before the introduction of the short-saloon commuter, an isolated WebGL 2 fixture used the project's land, river, clouds, lighting and camera pipeline with test pontoon and bridge geometry. Chrome 159 ran through ANGLE OpenGL on an NVIDIA GB10. A 20 Hz walk-through of the ride covered 8,008 intervals and all state changes, including the duplicate departure guard. At 60 Hz the maximum step between boarding camera positions was 22.23 mm. The maximum eye speed on the voyage was 12.415 m/s.

Each desktop timing used 90 non-disjoint GPU queries after warm-up at 1,920 × 1,080, high quality, reversed depth and 4× MSAA. The measured pass includes the fleet update, any vessel shadow-map refresh, HDR target clear, vessel draws and resolve. Other geometry, occupants, the river and final camera processing are excluded. The shared GPU showed occasional stalls.

| View | Median GPU ms | 95th percentile GPU ms | Median CPU submission ms |
| --- | ---: | ---: | ---: |
| Apartment balcony | 0.294 | 2.890 | 0.3 |
| Landing | 1.052 | 1.537 | 0.3 |
| Open gangway | 1.649 | 1.989 | 0.2 |
| Forward observation deck | 0.541 | 2.002 | 0.4 |
| Intake crane | 0.720 | 1.007 | 0.3 |
| Two vessels underway | 0.703 | 1.012 | 0.3 |

An early gangway profile isolated excess solid overdraw. Closing the backs of exposed parts and culling solid back faces reduced the median in that build from 3.192 to 1.662 ms. The glazing remains double-sided.

The final twin-hull river pass alone measured 0.949 ms median from the balcony and 1.294–1.757 ms across four close views, 72 queries per view. A regression comparison with the three twin fields removed matched the previous monohull shader exactly in four 1080p frames. The fifth differed in three colour samples by one 8-bit code value each.

Low quality completed the course in emulated 430 × 932 portrait with logarithmic depth and 932 × 430 landscape with reversed depth. Landscape also tested the decompression fallback. Both orientations rendered the gangway, forward view, service vessel and moving wash without WebGL errors. These are desktop tests at mobile dimensions. Actual handset performance remains unmeasured.

## Research and credits

The hulls, hardware, livery, lighting, wake changes and finish fields were made for this project. Photographs were inspected as visual references only. No source photography is embedded in the geometry or distributed textures.

* [Damen Waterbus 2907 Electric](https://www.damen.com/vessels/ferries/city-ferries/waterbus-2907-electric), [SBF Low Wash River Cat](https://sbfms.com.au/vessel-designs/passenger/ferry/low-wash-river-cat/) and [Incat Crowther's 24 m electric catamaran](https://www.incatcrowther.com/ships/low-and-zero-emissions/ic24134/) informed proportions, short crossing times and the low-draft arrangement.
* [Batobus Dauphine on the Seine](https://www.picture-worl.org/paris-tourism-batobus-dauphine.html) informed roof curvature and spacing between the glass ribs. [Monsoon Clipper](https://www.simplonpc.co.uk/ThamesClippers_Monsoon.html) and [Venus Clipper](https://www.cruiseandferry.net/articles/wight-shipyard-co-delivers-newest-ship-to-mbna-thames-clippers) informed the two fine entries and the serviceable open transom. The [operator's underway photograph](https://www.thamesclippers.com/news/venus-clipper-arrives-in-london) informed the shoulder spray and mixing of the stern wakes.
* The [Incat Crowther 24 for the Parramatta River](https://www.incatcrowther.com/ships/ferries/commuter/ic22088/) and [Damen 2907 launch photographs](https://www.damen.com/insights-center/news/damen-unveils-first-fully-electric-ferry-waterbus-2907-electric) informed the compact bridge and enclosed bulwarks. The [Thames Clippers fleet](https://www.thamesclippers.com/whats-on-board/fleet) shows different cabin lengths and open stern arrangements within one service. [Batobus](https://www.batobus.com/en/general-information) and [TOPwindows](https://www.topwindows.uk/projects/condensation-free-double-glazing-for-lovers-electric-canal-boats) informed the panoramic roof and glazing frames.
* [Marinelite glass options](https://www.marinelitewindows.com/glass-options-specs) supplied reference transmittances. A [VIKING 25-person raft](https://www.viking-life.com/products/liferafts-and-accessories/liferafts/throw-overboard/liferaft-viking-25dkplus-throw-overboard-25-persons/) and [container dimensions](https://markogroup.com/en/ship-supply/viking-throw-overboard-liferaft-type-dk-25-for-25-persons/) informed the cradled canisters. The [Lewmar Ocean 70 flat-base dimensions](https://www.cactusnav.com/lewmar-ocean-hatch-size-flat-base-p-20643.html) informed the 694 mm coaming and 622 mm aperture. The in-world fittings are original approximations.
* [Damen Stan Tug 1004, MarineLink](https://www.marinelink.com/news/corps-van-vletterlieden-orders-damen-tug-482518) informed the pilothouse, work decks, pushing pads, continuous fenders and high-contrast service colours.
* Lettering uses [Manrope](https://github.com/googlefonts/manrope), copyright 2018 The Manrope Project Authors, and [Newsreader](https://github.com/productiontype/Newsreader), copyright 2020 The Newsreader Project Authors. Both are distributed under the SIL Open Font License 1.1. Their Fontsource packages include the full licences. Fleet assets contain raster lettering only.
