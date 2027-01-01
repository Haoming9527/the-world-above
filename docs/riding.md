# Cycling in Aster VIII

At street level, face a parked bicycle and press **E**. Try the charging shoes below the station or a courier parked by the seed garden. To bring your own bicycle, face an open stretch of ground outdoors and press **B**, then **E**. A second call moves that same bicycle. Bikes stay where you leave them during the current visit, including when you take a lift, fly or teleport away. Reloading restores the original fleet.

Use **W** to pedal, **Shift** to sprint, **A** and **D** to steer and **S** to brake. Release the pedals to coast. A bicycle at rest can turn in place with a foot down. **Space** hops, **R** rings the bell and **E** brakes to a stop before you step off. If the space beside you is blocked, move to a wider spot. You can borrow any complete, unoccupied [parked bicycle](civic.md#borrowing-bicycles). The moving traffic and the repair stand are separate.

The first ride opens at handlebar height. **C** switches to the following camera and back. Drag to look around independently of steering. The view recenters while the bicycle is moving. Reduced motion in Settings removes pedal bob, banking of the horizon, landing kick and speed zoom.

Look a little down and left and tap **R**. The left thumb uncurls from beneath the grip, swings around the bar and pushes the short black paddle. The other fingers keep their grip. A quick second tap rings again without restarting the reach. The index finger can hold the brake throughout.

On a phone or tablet choose **Enter the world**. Tap a parked bike or the bicycle control, then use **Ride bicycle**. Push the left thumb forward to pedal, farther forward to sprint and back to brake. Steer sideways with that thumb and look with the other. The camera, bell, jump and dismount controls appear during a ride. A large WebGL 2 world can exceed a handheld browser’s memory budget. An ordinary reload returns to the invitation page.

## Construction

The [fleet survey](../src/riding/parking.js) indexes both rows at Market Avenue, municipal racks and estate parking. A borrowed bicycle leaves the original batch at every level of detail. Its charging shoe stays put. Moving bikes keep their paint and carried loads. The individual rig streams out past 200 m and returns near the visitor. The compact tier shares the same route and controls.

[Contact and clearance](../src/riding/terrain.js) use the actual terrain and the walking decks. Two independently sampled 350 mm loaded rolling radii sit 1.14 m apart. The swept tyre, pedal, handlebar and rider envelopes test against nearby barriers and moving people. The [motion solver](../src/riding/motion.js) limits substeps to 68 mm, handles slopes, rolling drag and braking, and checks the rear wheel’s landing before committing to a hop. Spinward speed changes apparent gravity. An airborne rider retains angular momentum about the habitat axis. This is a controlled balance model with automatic leaning, without a fall or injury simulation.

The [bicycle](../src/riding/model.js) reuses the original [Aster frames, atlas and materials](cycles.md). Wheel travel drives the 50/22 gear ratio while pedalling. Coasting disengages the crank. The [rider](../src/riding/character.js) follows the moving pedals, grips and brake levers. The bell, hub clicks, drivetrain, braking, landing and tyre sounds follow the [game audio field](../src/audio/riding.js). The camera uses the same world orientation and obstruction data as the ride. A [cycling photograph in Amsterdam](https://timesofindia.indiatimes.com/travel/destinations/cycling-in-amsterdam-is-set-to-get-even-more-fun/articleshow/69232366.cms) informed the handlebar composition. It is a reference only. The feature adds no external media or services.

### Hands and hardware

The [bell mechanism](../src/riding/bell.js) drives the gesture, lever, chime and nearby pedestrians from the same simulation clock. In this animation the [thumb](../src/riding/thumb.js) first touches the paddle at 252 ms. The bell rings at 316 ms, the spring returns the lever by 414 ms and the thumb tucks back under the bar by 693 ms. Both cameras use the same deforming mesh.

The [hand model](../src/riding/phalanges.js) couples the rotation at the base to movement at the knuckle, then bends the last joint separately. [Measured thumb coordination](https://pubmed.ncbi.nlm.nih.gov/16643926/) and [hand proportions](https://elib.dlr.de/76346/1/ICRA2012_2075.pdf) informed the rig. The [thumbnail study](https://pmc.ncbi.nlm.nih.gov/articles/PMC4659990/) informed the curvature of the plate. These are modeling references. The pose and timings are specific to the bike.

The [contact solver](../src/riding/press.js) shapes the pad against the moving facets of the existing oval paddle. A [test](../tests/riding-character.test.mjs) clips the posed skin triangles against the actual button geometry to check for penetration and measure how the contact area grows during the stroke. It repeats the press in both camera modes while steering and braking.

The [gloves](../src/residents/mitt.js) share the fleet’s leather colour and roughness maps. The stitching, open cotton knit and moving folds follow the cloth in its original pose. Photographs of [crocheted riding gloves](https://en.zalando.de/gusti-leder-other-accessories-braun-gug54a000-o11.html) and a [brass thumb bell](https://snapklik.com/en-ca/product/classic-brass-bike-bell-vintage-style-golden-bicycle-ring-bell-for-adult-cruisers-and-beach-bikes-crisp-and-pleg-sound/0I4S4PZ7FJ9P5) informed the details. The game contains no copies of those photographs.

At close range the rolling assembly replaces the fleet belt with a [120-link chain](../src/riding/chain.js) using the same pitch path. A shared 16-bit geometry buffer holds both bicycle styles. The [saddle](../src/riding/saddle.js) moves 24 mm under load, with 17 mm of post travel and 7 mm of spring compression. The [head unit](../src/riding/computer.js) shows only the battery icon when parked and switches to speed in km/h when mounted. Its cover and the brass dome use the street reflection probe. The silver bar and satin brass pick up the moving hand from the same joint positions used to pose the rider.

The [local sun pass](../src/light/cycle-shadow.js) covers 2.64 m around the ridden bike or nearest bike the visitor has moved. It uses the same light direction as the district. The two shadow maps share visibility, so the same shadow cannot darken the surface twice. Lite skips this extra pass. At Ultra the single 1536 × 1536 target uses about 6.75 MiB for its red and 16-bit depth attachments, excluding driver overhead.

The [cloth fit](../src/riding/seams.js) joins the cut edges of the glove before posing the thumb. The sleeve takes up excess length above the cuff and the web of the glove folds under pressure. The [woven cuff reference](https://www.blueowl.us/products/herringbone-officers-shirt-in-sage) informed the weave and seam construction. The thumb has a short bound opening. The adjoining knit panel is fitted at rest and under load. Both colour and shadow passes keep the glove opaque where its local pattern coordinates cross transparent hair regions in the shared atlas. Tests check for open mesh edges, stretched stitches and separation along the seam.

The cuff follows the small slide of the wrist. The loose sleeve follows with a 41 ms time constant, so it still settles after the thumb returns. A shared fold profile moves the cloth, its shadow and the fine creases in the weave. Pausing holds the gesture. Getting off cancels any queued strike and releases the sleeve.

Each of the six finishes has a consistent [wear pattern](../src/cycles/service.js) across the racks, passing traffic and close model. Look for rubbed tyre tape, spray behind the rear reflector and two worn tracks under the load straps. The [brass reflection](../src/riding/brass.js) combines the environment probe with simplified local shapes for the moving rider, basket and controls. Small details outside those shapes cannot appear in the reflection.

The bell keeps the fleet’s satin brass finish. The screw recess and rolled edge retain their oxide. A separate [surface treatment](../src/riding/patina.js) puts oil between the chain plates and keeps the pins bright, flattens the grain on the saddle and darkens the grips where hands rest.

The [shutter](../src/optics/travel.js) uses the speed of the wheels and direction of travel to integrate movement on the nearby road. The final colour pass samples the existing depth buffer. A depth discontinuity at a hand, kerb or wheel excludes both taps of a sample pair. The effect falls to zero at 12 m from the camera or 14 cm above the road plane. It stays off when stationary, on foot, in reduced motion and on the fallback renderer.

On a full desktop start, [preflight](../src/view/preflight.js) prepares a single reusable close bicycle and fits the cyclist before the first ride. It leaves the scene and rack inventory untouched. Compact and streamed starts [defer this work](../src/riding/index.js) until requested to keep launch memory lower. On a cold graphics driver the first bicycle can take about a second to appear. Pressing **E** during that first summon queues a mount. Teleporting cancels the pickup and leaves the previous parking space intact.

## Repeating the checks

Run these commands from the repository after installing dependencies. The browser checks use a production build, except for `riding-world.mjs` without `dist`. That command starts a development server, checks every parking bay and tests the sheltered mill exit with the controls.

```sh
npm run verify
node tests/riding.mjs
node tests/riding.mjs --touch
node tests/riding-world.mjs dist
node tests/riding-world.mjs
node scripts/cycles/verify.mjs
node tests/riding-perf.mjs --bell
```

With matching Playwright browser binaries, run `node tests/riding-engines.mjs webkit` and `node tests/riding-engines.mjs firefox`. Set `TEST_BROWSER` to a local launcher if needed. WebKit runs the touch entrance and Firefox runs the desktop path. These are browser tests. Physical phone memory, battery and thermal limits need separate device checks.

For frame pacing, run `node tests/riding-perf.mjs --bell` on an idle display. It rings the bell every 48 frames during the ride. Add `--ultra` for 1920 × 1080 Ultra or `--touch` for the compact 390 × 844 viewport on the same GPU. The test advances one 1/60 s simulation step per browser animation callback and times the actual intervals between them. It holds adaptive resolution off. It measures the street before and after a ride, with separate 206-frame samples in the cockpit and chase views. The recordings made for review use a fixed frame clock and are unsuitable for measuring live frame rate.

### Local frame timing

On Linux ARM64 with Chrome, ANGLE OpenGL and an NVIDIA GB10, each view timed 206 consecutive animation intervals after a warm-up on Spindle Bridge. The stationary street view averaged 60.0 fps on High before the ride and 60.0 fps after returning. The chase camera covered a faster, later part of the crossing, so the figures include differences in scenery and speed.

| Quality and drawing buffer | First person, fps | Chase, fps | First person, 95th percentile interval | Chase, 95th percentile interval |
|---|---:|---:|---:|---:|
| High · 1600 × 900 | 60.0 | 60.0 | 21.2 ms | 20.2 ms |
| Ultra · 1920 × 1080 | 54.7 | 52.8 | 25.1 ms | 25.9 ms |
| Lite · 390 × 844 on the same desktop, touch emulation | 59.7 | 60.0 | 18.1 ms | 17.7 ms |

Local start times including browser launch were 15.0 s on High, 14.6 s on Ultra and 10.9 s on Lite. The first summon took 59 ms, 56 ms and 199 ms respectively before drawing the bike. Lite defers the close bicycle assets until the first request. The compact run checks layout and rendering on this GPU. Physical phone performance and memory use remain unmeasured.

The first-person stretch covered 24.35 m and the chase stretch covered 35.68 m. Including warm-up, the bell rang 6 times in first person and 5 times in chase view. The bike finished at 39.6 km/h. All three runs reported zero WebGL errors.
