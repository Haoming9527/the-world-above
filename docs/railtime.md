# Passenger railway

A train that passes the apartment window follows the same timetable as the departure board. Its cars stay on the rails through bends, changes of grade and the complete circuit overhead. A traveller can accelerate the clock or return to an earlier instant and find each vehicle, door and wheel at the corresponding position.

The [public ways guide](network.md) lists the station coordinates, survey credits and procedure to rebuild both alignments. This module reads the two distributed rail files directly. It generates the operating schedule and vehicle frames in memory. It adds no downloaded assets.

## Using the service

```js
import { createRailTime } from './railtime/index.js'

const net = createRailTime({ express, rim })  // parsed network JSON
const seconds = 11
const stop = net.next('rim', 'tamarind', +1, seconds, 2)
const later = stop.following
const ride = net.journey(stop.trainId, 'east', seconds)
const view = net.train(stop.trainId, seconds)
const lead = view.cars[view.leadIndex]

const cars = net.update(seconds, camera, { pinned: stop.trainId, maxCars: 96 })
transit.update(camera, cars)
```

`time` is an absolute number of simulation seconds. Run all queries on the same clock. During a fast trip, increase that clock by the scaled elapsed seconds. Clamp a large step to `ride.openAt` when a visitor wants to alight. The pure time lookup supports seeks, dropped frames and negative times. Journey times have no dependency on the sun angle.

* `net.next(route, stationId, dir, time, requireOpenSeconds = 0)` includes a train still at the platform. A positive last argument skips the train if insufficient fully open time remains. The maximum fully open interval is 16.55 s. Unknown platforms and impossible intervals return null. The result has `trainId`, `station`, `dir`, `next`, `arrival`, `departure`, `openAt`, `closeAt`, `terminal`, `dwelling`, `boardable`, `door`, `headway`, `seconds` and `distance`. Distance is the train's remaining travel to the platform in metres. A dwelling train has zero remaining distance. `following` is the next call on the same track, including its own distance and arrival.
* `net.journey(trainId, destinationId, time)` returns the first strictly future arrival at the requested stop, or null if unavailable. Pass null as the destination for the nearest upcoming stop. On the rim, choosing the present station gives the time of return after a complete circuit.
* `net.train(trainId, time, out = {})` gives a snapshot, including the full car array even when a train is distant. Supply an output object to reuse storage. `station` names the current platform during a stop and is null while travelling. `arrival` and `departure` describe the current call when stopped and the next call otherwise. `next`, `nextArrival`, `nextDeparture` and `distanceToNext` always describe the upcoming platform. `destination` is the express terminus or the local's next stop. A terminating express releases passengers and is unavailable for boarding. Its subsequent call is at the same station on the opposite track.
* `net.update(time, cameraOrPosition, options)` advances all 39 trains and returns a reused flat array of complete trains, closest first. `pinned` gives the selected train priority. `maxCars` sets the budget up to 96. Each train needs space for all its cars. The stable train IDs are in `net.ids`. After each update, `net.states` has every train's current position, speed and timetable. For a culled train, `visible` is false and `cars` is null.

| Route and direction | Service order | Trains | Cycle in s | Interval in s |
| --- | --- | --- | ---: | ---: |
| express, +1 then −1 | north → mills → east → orchard → terrace → south and back | E01–E17 | 2106.381 | 123.905 |
| rim, +1 | tamarind → east → orchards → market → silk → fields → quarry → groves → harbor → tamarind | R01–R11 | 1313.714 | 119.429 |
| rim, −1 | tamarind → harbor → groves → quarry → fields → silk → market → orchards → east → tamarind | L01–L11 | 1314.281 | 119.480 |

At the start of the simulation, R01 reaches Tamarind at 7 s, leaves at 30 s and reaches East at 80.876 s. E01 arrives at East at 8 s in the direction of Orchard. An express consists of five cars, a local of three. There are 151 cars in service. Express and rim share the interchange ID `east`. The separate IDs `orchard` and `orchards` belong to different lines.

Each call lasts 23 s. After 0.65 s the doors begin opening. They reach full travel at 2.45 s, begin closing at 19 s and lock at 21 s. The final 2 s are stationary with closed doors. Quintic travel gives zero velocity and acceleration at both ends of the door stroke. The train reports `arrived`, `opening`, `open`, `closing`, `ready`, `running`, `shunt` or `reverse` in `phase`. Check `boardable` at the instant of boarding.

## Frames and dimensions

All coordinates and distances use metres. In `net.lines.express` and `net.lines.rim`, `d` measures physical distance along the midpoint between the tracks, with zero at the first survey point. Total lengths are 21,244.459 m and 17,733.236 m respectively. The express clamps to its endpoints. The rim wraps. `line.distances[i]` converts a source vertex index to this distance. `line.stations` and `line.station(id)` include the original stop data, its `d` and centre `matrix`.

* `line.matrix(d, x = 0, target)` returns a Three.js world matrix at rail top, laterally offset by x. Local +Z follows increasing survey order, +Y follows the projected direction toward the habitat axis, and +X completes a right-handed basis. `line.point(d, x = 0, y = 0, target)` also accepts a local height. Both methods allocate a fresh result when a target is omitted.
* Direction +1 follows increasing d on the −2.15 m track and opens doors on the −X side. Direction −1 follows decreasing d on the +2.15 m track and opens the +X side. Each platform edge follows the alignment at x = −3.65 or +3.65 m, y = 1.10 m. Sample the curved edge throughout its length. A straight tangent departs from the rim by about 14 cm over 27 m.
* Offset tracks have separate physical odometers. `line.running[dir].distance(d)` yields running distance u and `.center(u)` converts it back, retaining lap counts around the rim. The two express service paths include their respective turnouts. Use `line.crossovers` to draw these branches between `d0` and `d1`. Each offers `matrix(d, target)` and `point(d, x, y, target)`. The continuous main tracks extend past the platforms. An empty express changes tracks on a 140 m crossover, stops 280 m beyond the terminal for 6 s and returns.
* The render array keeps the physical cars in increasing +Z order. A car such as `E01-1` retains its identity on reversal. `end` is −1, 0 or +1, `lead` is the active travel direction, `line` is express or local and `route` is express or rim. The two `doors` values correspond to −X and +X. `matrix` is the world transform at the car's centre. `bogies` holds the two world matrices in order of increasing Z. `meters` is signed wheel travel, positive toward +Z. The train's `odometer` accumulates forward distance in either direction.
* The [car dimensions](../src/transit/form.js) set a 1.435 m gauge, 18 m pitch, 17.4 m shell and 11.6 m pivot separation. Each body is placed on the chord between its bogies. A short Newton solve holds the rigid pivot spacing through curves. For a forward view use the leading car and local eye (0, 2.72, 7.32 × dir), facing local dir × Z. Retain the same physical car if observing an empty reversal.

## Motion and artificial gravity

The spline interpolates each three-dimensional survey knot with continuous first and second derivatives. A periodic solve closes the rim. The track tangent includes the derivative of the lateral offset, including the change in offset through a turnout. Five-point Gauss–Legendre integration measures each span. The inverse distance map uses quintic interpolation with endpoint positions, endpoint slopes and two interior samples. A midpoint check selects a quadrature and Newton fallback for doubtful spans. All switches use that fallback.

The speed planner samples both the grade and the curve along the full length of the consist. For track tangent T, velocity vT and curvature vector K, the support acceleration in the rotating frame is

```text
a = (dv/dt) T + v² K + 2 Ω × (v T) + |Ω|² r U
```

Here U points toward the axle and r is distance from it. Ω is the shell's angular velocity, √(9.80665 / 2560) rad/s about +Z. The limit on vertical bumps removes the inherent curvature of travel around the habitat. A prograde passenger still feels heavier and an opposing passenger lighter. The planner limits lateral acceleration and its rate of change, grade transitions, circumferential speed and longitudinal acceleration. A forward and backward speed pass reserves braking distance. Analytic integration of a 3.2 s sliding average of velocity preserves the exact station distance and limits acceleration and jerk to 0.96 m/s² and 0.60 m/s³.

The [Jerusalem Blue Line design criteria, page 21](https://jet.gov.il/wp-content/uploads/2021/10/Systemwide-Design-Criteria-JTMT.pdf#page=21) informed the lateral, jerk and vertical targets of 0.68 m/s², 0.40 m/s³ and 0.15 m/s². The [Indian Ministry of Housing and Urban Affairs rolling stock report, section 4](https://www.mohua.gov.in/upload/whatsnew/5ae177ce53876Final%20report%20of%20Rolling%20Stock%20Signaling%20Standardization%20-%2021.04.17.pdf#page=3) supplied service braking and jerk references. This fictional railway assumes dry running surfaces and distributed traction. It omits wheel slip, suspension compliance, signal failures and emergency operations. The measurements describe the simulation and carry no transport safety certification.

## Reproduction and measurements

Run from the application root with the project's installed dependencies.

```sh
node --test scripts/railtime/check.mjs
node scripts/railtime/physics.mjs
node scripts/railtime/clearance.mjs
node scripts/railtime/ride.mjs
node scripts/railtime/profile.mjs
CHROME_PATH=/usr/bin/google-chrome node scripts/railtime/profile.mjs --browser
```

The 20 automated checks cover survey positions, frame orientation, switches, distance inversion, movement derivatives, every call and door transition, reverse seeks, time jumps, event boundaries at wall-clock precision, train grouping and culling. At 31 interior samples per span the cached inverse agreed with numerical integration to within 10⁻⁹ m.

The physics test measures the centre and both ends at 16 Hz or finer. Independently rotating the sampled positions into an inertial frame and differentiating over 20 ms agreed with the support model within 0.003 m/s². The eye test follows both observation windows of each representative train at 60 Hz for a complete cycle. Its highest rotation rate was 0.0572 rad/s.

| Run | Peak m/s | Lateral m/s² | Lateral jerk m/s³ | Grade bump m/s² | Apparent load in g |
| --- | ---: | ---: | ---: | ---: | ---: |
| Express | 50 | 0.670 | 0.369 | 0.147 | 0.743–1.271 |
| Rim +1 | 25 | 0.645 | 0.317 | 0.142 | 0.953–1.321 |
| Rim −1 | 25 | 0.640 | 0.315 | 0.142 | 0.673–0.996 |

The clearance test steps at most 3 m or 0.5 s and checks each stop. Moving car bodies cleared platform edges by at least 42 mm. At door centres, the gap was at most 50.81 mm and the absolute step at most 3.58 mm. Maximum wheel tracking discrepancies were 0.70 mm vertically and 3.07 mm laterally. The half-width swept by a full-height rectangular car envelope reached 1.569 m. Adjacent car shells retained at least 412 mm of separation. The two rail levels at East differ by 12.5 m. A separate 8 Hz check over a complete service interval found at least 275 m centre separation in the express approach and shared-track test and 539 m on each rim track.

Five independent CPU runs per runtime on the ARM64 GB10 machine each used 250 batches of ten updates after 40 warm-up batches per setting. Each table entry is the median of the five corresponding per-run statistics. Each batch changes the camera position, periodically pins a train and advances the clock at 60 Hz. The test includes all 39 timetables, nearest-train selection, car frames and bogie matrices. It excludes asset decoding, drawing and the rest of the scene. A smaller budget reduces the number of vehicle frames computed.

| Car budget | Mean cars | Chromium 159 median / p95 ms | Node 24.15 median / p95 ms |
| ---: | ---: | ---: | ---: |
| 96 | 95.20 | 0.05 / 0.10 | 0.051 / 0.074 |
| 48 | 47.04 | 0.03 / 0.04 | 0.034 / 0.041 |
| 0 | 0 | 0.01 / 0.02 | 0.015 / 0.019 |

Browser construction from the parsed survey files took a median of 96.8 ms, ranging from 80.5 to 107.3 ms. In a paired development run, caching the inverse distance calculations reduced the 96-car browser median from 0.25 ms to 0.05 ms. All simulation code, measurements and schedules were created for this project. The source survey derivatives retain **©swisstopo** under the [open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices).
