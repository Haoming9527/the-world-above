# Cycling in Aster VIII

At street level, face a parked bicycle and press **E**. Try the charging shoes below the station or a courier parked by the seed garden. To bring your own bicycle, face an open stretch of ground outdoors and press **B**, then **E**. A second call moves that same bicycle. Bikes stay where you leave them during the current visit, including when you take a lift, fly or teleport away. Reloading restores the original fleet.

Use **W** to pedal, **Shift** to sprint, **A** and **D** to steer and **S** to brake. Release the pedals to coast. A bicycle at rest can turn in place with a foot down. **Space** hops, **R** rings the bell and **E** brakes to a stop before you step off. If the space beside you is blocked, move to a wider spot. You can borrow any complete, unoccupied [parked bicycle](civic.md#borrowing-bicycles). The moving traffic and the repair stand are separate.

The first ride opens at handlebar height. **C** switches to the following camera and back. Drag to look around independently of steering. The view recenters while the bicycle is moving. Reduced motion in Settings removes pedal bob, banking of the horizon, landing kick and speed zoom.

On a phone or tablet choose **Enter the world**. Tap a parked bike or the bicycle control, then use **Ride bicycle**. Push the left thumb forward to pedal, farther forward to sprint and back to brake. Steer sideways with that thumb and look with the other. The camera, bell, jump and dismount controls appear during a ride. A large WebGL 2 world can exceed a handheld browser’s memory budget. An ordinary reload returns to the invitation page.

## Construction

The [fleet survey](../src/riding/parking.js) indexes both rows at Market Avenue, municipal racks and estate parking. A borrowed bicycle leaves the original batch at every level of detail. Its charging shoe stays put. Moving bikes keep their paint and carried loads. The individual rig streams out past 200 m and returns near the visitor. The compact tier shares the same route and controls.

[Contact and clearance](../src/riding/terrain.js) use the actual terrain and the walking decks. Two independently sampled 350 mm loaded rolling radii sit 1.14 m apart. The swept tyre, pedal, handlebar and rider envelopes test against nearby barriers and moving people. The [motion solver](../src/riding/motion.js) limits substeps to 68 mm, handles slopes, rolling drag and braking, and checks the rear wheel’s landing before committing to a hop. Spinward speed changes apparent gravity. An airborne rider retains angular momentum about the habitat axis. This is a controlled balance model with automatic leaning, without a fall or injury simulation.

The [bicycle](../src/riding/model.js) reuses the original [Aster frames, atlas and materials](cycles.md). Wheel travel drives the 50/22 gear ratio while pedalling. Coasting disengages the crank. The [rider](../src/riding/character.js) follows the moving pedals, grips and brake levers. The bell, hub clicks, drivetrain, braking, landing and tyre sounds follow the [game audio field](../src/audio/riding.js). The camera uses the same world orientation and obstruction data as the ride. A [cycling photograph in Amsterdam](https://timesofindia.indiatimes.com/travel/destinations/cycling-in-amsterdam-is-set-to-get-even-more-fun/articleshow/69232366.cms) informed the handlebar composition. It is a reference only. The feature adds no external media or services.

## Repeating the checks

Run these commands from the repository after installing dependencies. The browser checks use a production build. The last command starts a development server for the full parking inventory and tests the sheltered mill exit with the controls.

```sh
npm run verify
node tests/riding.mjs
node tests/riding.mjs --touch
node tests/riding-world.mjs dist
node tests/riding-world.mjs
```

With matching Playwright browser binaries, run `node tests/riding-engines.mjs webkit` and `node tests/riding-engines.mjs firefox`. Set `TEST_BROWSER` to a local launcher if needed. WebKit runs the touch entrance and Firefox runs the desktop path. These are browser tests. Physical phone memory, battery and thermal limits need separate device checks.


For frame pacing, run `node tests/riding-perf.mjs` on an idle display. Pass `--ultra` for 1920 × 1080 Ultra or `--touch` for the compact 390 × 844 viewport on the same GPU. The test advances one 1/60 s simulation step per browser animation callback and times the actual intervals between them. It holds adaptive resolution off. It measures the street before and after a ride, with separate 206-frame samples in the cockpit and chase views. The recordings made for review use a fixed frame clock and are unsuitable for measuring live frame rate.

### Local frame timing

In Chrome on Linux ARM64 with ANGLE OpenGL and an NVIDIA GB10, each view timed 206 consecutive animation intervals after a warm-up on Spindle Bridge. The street view averaged 60.0 fps on High at the start and after returning from the ride. The rear camera covered a faster, later part of the crossing. The table describes these two stretches and does not isolate the cost of switching cameras.

| Quality and drawing buffer | First person, fps | Chase, fps | First person, 95th percentile interval | Chase, 95th percentile interval |
|---|---:|---:|---:|---:|
| High · 1600 × 900 | 60.0 | 60.0 | 19.6 ms | 17.6 ms |
| Ultra · 1920 × 1080 | 57.7 | 54.1 | 23.8 ms | 25.2 ms |
| Lite · 390 × 844, touch emulation on the same desktop | 59.7 | 60.0 | 17.8 ms | 17.4 ms |

The compact measurement checks layout and rendering on this GPU. It cannot predict phone performance or iPhone memory use. The first-person stretch covered 24.35 m and the chase stretch covered 35.68 m. The bike finished at 39.6 km/h. All three runs reported zero WebGL errors.
