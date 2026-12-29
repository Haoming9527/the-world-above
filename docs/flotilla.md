# Reed Line and the Tamarind intake

Gannet waits at the floating landing with its saloon doors and starboard rail open. Cross the hinged plate, turn along the timber side deck and stop at the open bow. The boat leaves sideways, picks up speed through the two eastern crossings, slows in the turning basin and comes back to the same landing. The 3,205.66 m round trip takes 400.35 simulated seconds, plus the walks on and off.

The workboat Oriole lies at the screened intake to the west. Its folded hydraulic crane, hose reel, coiled lines, pushing knees and fenders explain the broad working deck. Heron, Egret, Ibis, Tern and two smaller pilot boats run on independent schedules. The passenger service is automated.

## Geometry and setting

Distances are metres. The [engineering notes](engineering.md) define arc position `s`, height `h` and axial position `z`. Heights below are relative to still water at `h = −2.5`, except where explicitly marked. The water radius is 2,562.5 m. Inside each vessel, +X points forward, +Z to starboard and +Y toward the axis.

| Class | Length | Beam | Draft | Air draft envelope | Close / middle / far triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Express catamaran | 23.60 | 7.50 | 0.95 | 4.40 | 129,328 / 12,544 / 1,512 |
| Intake tender | 11.50 | 4.30 | 1.05 | 4.48 | 59,658 / 7,724 / 376 |

Counts cover the hull, cabin, glass and fixed equipment. The rail, boarding plate, mooring lines, spray and occupants are separate. The two boats have three shared geometry levels. Each level batches solids and glazing independently. High quality switches at 83 and 435 m for the express, 69 and 318 m for the tender. Thresholds scale with the quality setting and include hysteresis. Beyond 4.2 km the vessel is culled.

* The landing edge is at `z = −141`, centred on `s = 13`. The deck and pier are both at `h = −1.50`. Gannet is centred on `(s,z) = (13,−145.15)`, facing increasing arc position. The hull leaves a 0.40 m gap at the rubbing belt.
* The two contact shoes on the outer end of the 0.846 m plate bear on the pontoon. A hinge follows the vessel's heave and roll. The sliding rail locks and the step folds upward before the vessel translates 3.25 m sideways over 9.6 seconds. The end of the trip reverses that sequence.
* Oriole is centred on `(−114,−146.45)`. Its mooring lines lead to `(−122,−143.65)` and `(−106,−143.65)`. These lines have fixed sag in the local vessel frame. The model assumes a floating pontoon and omits rope dynamics.

## Source and integration

The constructors live under `src/flotilla/`. Geometry is editable in `yard.js`, `hardware.js`, `gannet.js` and `oriole.js`. The route planner in `navigation.js` follows the project river survey. After correcting for the arc metric, it resamples lane offsets and eased turns at intervals up to 1.5 m. A forward and reverse speed pass limits acceleration and brakes ahead of bends. A rigid hull frame follows the local radius with small load, pitch, roll and chop terms. Steering and trim are authored approximations.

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

`surface.js` shades linear reflectance with rough GGX highlights, view-dependent Fresnel, transmission through tinted glazing, and the same cloud, solar and air terms as the surrounding town. A shared local cube map supplies nearby reflections. In its absence the reflection ray intersects the cylindrical survey and endcaps, with a separate approximation for reflected water. This omits detailed offscreen reflections outside the probe. Windows use single-pass alpha blending without thick-glass refraction.

`solar.js` keeps a separate light-space depth map of the closest detailed vessel. The cache depends on light direction in hull space, quality and the moving boarding hardware. Widths are 576, 768, 1,536 and 2,048 pixels. The common street atlas supplies shadows from banks, pylons and overhead spans. Moving craft within 180 m request a refresh every 0.175 simulated seconds. Distant cast shadows can lag between shared atlas updates. A precomputed diffuse transfer stores sky access and coloured interreflection through up to two opaque bounces, with transmission through each glass crossing. The bake shares a neutral livery and closed-door configuration across variants. Moving gates, passengers and transient spray are excluded.

Weathering follows use. Wet paint and biofilm concentrate near the waterline. Rubber abrasion follows the contact belts. Shelter, window seals and drainage affect the appearance of streaks. The deck has staggered joints, caulking and fasteners at physical scale. The tender uses rolled non-slip tread.

The [river](river.md) accepts three optional fields on each vessel. Gannet uses `demiOffset = 2.55`, `demiBeam = 2.036` and `entrance = 6.34` for half the separation, the full width of one demi-hull and the parallel-body setback. The shader separates the fine entries, reverses the wave slope on the inboard shoulders and spreads two streams of entrained air aft. Missing values retain a single hull. The river evaluates up to eight nearby vessels, three on low quality. `spray.js` adds small ballistic droplets on fast catamarans close to the eye at high and cinematic quality. The wake approximates finite-depth waves and advection. It does not solve the transient fluid flow of thrusters, turns and reflections off banks.

## Build and verification

Run from the project root after installing the project npm packages. The asset pipeline used Node 24, Three.js r188, a C++17 compiler with OpenMP, Chrome, Python 3, NumPy, SciPy and Pillow. The type rasterizer uses `CHROME` or `/usr/bin/google-chrome`. The transfer bake uses `g++` and defaults to six OpenMP threads. It traces 256 directions per detailed solid vertex and 128 per middle-level vertex. Rebuild it whenever the solid geometry, vertex order or glazing changes.

```sh
python3 scripts/flotilla/finish.py
node scripts/flotilla/letters.mjs
node scripts/flotilla/bake.mjs 256
node scripts/flotilla/check.mjs
node scripts/flotilla/supports.mjs
python3 scripts/flotilla/clearance.py
node scripts/flotilla/passengers.mjs 32
python3 scripts/river/check.py
```

The three files under `public/flotilla/` total **551,860 bytes**. The 768² finish fields use 160,562 bytes, the 1,536 × 3,072 livery atlas uses 111,848 bytes and the gzip-compressed vertex transfer uses 279,450 bytes. A clean rebuild on the development machine reproduced all three byte for byte. The loader supports native `DecompressionStream` and the Three.js fflate fallback. The clearance test uses the geography rasters and the seating test uses the separate resident asset `public/residents/quay.bin`.

| Executable check | Measured outcome |
| --- | --- |
| Route at 20 Hz | 12.4 m/s top speed, 0.540 m/s² peak longitudinal and 0.521 m/s² peak lateral acceleration, 0.1581 rad/s peak heading rate |
| Animated crossing | 4,001 docking and folding samples, peak deployed slope 2.753°, tip registration within 0.05 mm in the ideal geometry |
| Boarding path | 0.3035 m minimum distance from the sampled vertical body centreline to the hull, plate, rail or windows |
| Detailed part contact | All 1,496 express parts connected at 3.2 mm tolerance with the doors open and closed. All 762 tender parts connected. This checks support proximity only |
| Hull clearance | 2.05 m minimum nominal under-keel distance on the express, 1.95 m west and 1.37 m east. Minimum lateral margins at the crossings were 10.19 m and 20.93 m |
| Moving traffic | 2.48 m minimum sampled separation beyond conservative circumscribing circles on independent routes |
| Seated residents | 1,792 BVH comparisons using decoded skinning poses across both close geometry levels. Sole error below 0.05 mm, seat contact within 6.4 mm and zero unexpected contacts |

Clearance measurements use the surveyed bottom and specified clear spans. They are sampled geometric checks of a fictional transport system. The design makes no claim of structural, operational or passenger safety certification.

## Browser measurements

An isolated WebGL 2 fixture used the project's land, river, clouds, lighting and camera pipeline with test pontoon and bridge geometry. Chrome 159 ran through ANGLE OpenGL on an NVIDIA GB10. A 20 Hz walk-through of the ride covered 8,008 intervals and all state changes, including the duplicate departure guard. At 60 Hz the maximum step between boarding camera positions was 22.23 mm. The maximum eye speed on the voyage was 12.415 m/s.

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
* [Damen Stan Tug 1004, MarineLink](https://www.marinelink.com/news/corps-van-vletterlieden-orders-damen-tug-482518) informed the pilothouse, work decks, pushing pads, continuous fenders and high-contrast service colours.
* Lettering uses [Manrope](https://github.com/googlefonts/manrope), copyright 2018 The Manrope Project Authors, and [Newsreader](https://github.com/productiontype/Newsreader), copyright 2020 The Newsreader Project Authors. Both are distributed under the SIL Open Font License 1.1. Their Fontsource packages include the full licences. Fleet assets contain raster lettering only.
