# LOOP Wheel Works

M. Chan’s courier is on the lift for a front rim check. Its numbered tag, the collection stub and the 09.45 entry in the day book all refer to job 0263. The pannier hangs by the apron, a spacer holds the empty front brake apart and the missing wheel sits in the truing stand by the left window.

## Placement

Call `await createWorkshop(depot, m, cycles)` from [the workshop entry point](../src/workshop/index.js). Pass the same surface library, architectural finishes and [cycle factory](cycles.md) used on the Quay. Align both groups to the local shop frame, nine metres to the right of the café. The positive Z axis points into the street.

* `room` includes the floor at zero elevation, walls, ceiling, jambs, furniture and mechanical assemblies. It spans X ±2.999 m, Y 0 to 4.096 m and Z −5.300 to −0.058 m. The exterior owns the arch, threshold transition, glazing, automatic doors and exterior collision surfaces.
* Run the fixed parts of `room` through the street light integrator once. The wheel, moving probe and pointer are children marked with `mobile()`. Calling `update(dt)` advances the mechanism by elapsed seconds. `running()` reports whether it is turning.
* `distant` is already batched. Around 45 m, swap to this simplified three-dimensional interior. It retains the missing front wheel, stand, counter, shelves, repair frame and lamps in three draws and 3,508 triangles.
* `blocks` are local [x, z, width, depth] rectangles. `staff` and `guest` each hold a list of [x, y, z, yaw] poses facing +Z at zero yaw. The promenade supplies the people.
* Connect `spin()` to a local action at `wheel`, centred on [−2.27, 1.364, −1.37] m. The test uses a 0.36 m target radius, 1.8 m reach and a local Z limit of −0.18 m to exclude the pavement. Transform the `inspect.eye` and `inspect.target` points and the local up vector with the same frame. The supplied inspection angles are 53° vertical and 45° horizontal.

## Mechanism and light

[The joint generator](../scripts/workshop/cuts.mjs) records the courier’s mesh boundaries and restores 52 vertices of the two tyre contact patches to their unloaded 353 mm radius. The two wheels are now off the ground. The hub turns around the fixed axle. The outer casing, valve, disc, spoke nipples and machined lip all rotate together.

A spin imparts 10.8 rad/s. A constant brake term of 0.68 rad/s² and viscous damping of 0.118 per second bring the wheel to rest after 8.947 s and 6.361 turns. Integrating both phase and speed analytically keeps the stopping angle independent of frame rate. The visitor starts a spin without an avatar hand or an adjustment to the spoke tension.

The rim has a small permanent lateral deviation. Two harmonics of 64 and 22 micrometres displace the machined lip and drive the feeler. The dial reads 0.01 mm per tick. The pedestal clears the turning wheel by 26.05 mm, the desk lamp by 75.63 mm. At speed each crossed spoke sweeps its own curved strip, weighted by the time its 2.06 mm wire covers a pixel over a 1/60 s shutter interval. At rest the solid wires are visible. The lowest mobile tier can undersample stationary wires.

The near room has 13 rigid draws and six visible moving meshes. Only the light strips and adjustable task lamp emit into the diffuse solve. The fixed courier uses a non-emitting bake coefficient so its tiny lamp texture cannot illuminate the entire bike. The curved brass bell, painted tools and metal edges use the street reflection probe.

## Rebuilding and testing

The nine compressed files in `public/workshop` total 609,844 bytes. With a single printed atlas size loaded, desktop uses 443,170 bytes and compact uses 211,634 bytes. These figures exclude shared finishes, the bicycle and the street’s lighting solution.

Run from the application root with the project dependencies installed. The first two commands reproduced the supplied files byte for byte with Node 24.15, Python 3.11.15, NumPy 2.4.6 and Pillow 13.0.0 with WebP support. Run the joint generator again if the courier changes.

```sh
node scripts/workshop/cuts.mjs
python3 scripts/workshop/marks.py
node scripts/workshop/check.mjs
```

The physical check traces the lip through 360 orientations. Its maximum disagreement with the indicator was 0.443 µm. All 1,801 near meshes examined, excluding the optical strips, connect into one assembly graph at 0.56 mm tolerance. The test checks the doorway, lamp normals, stock placement, body clearance, camera sightline, equal layout across texture sizes and independent stopping angles at several update rates. With two people and a 470 mm player diameter the occupied floor test found 13.40 m² of connected walkable area at 40 mm grid spacing.

For an isolated browser study use the [transport baker](../scripts/transport/README.md). The study reconstructs the surrounding masonry with simplified blocks. Its scratch cache is separate from the integrated street. The test below includes the local light solve, camera, civic probes, colour response and a projected touch and gaze check. Set `CHROME` to the executable path when needed.

```sh
D=../work/loop
mkdir -p "$D"
bash scripts/transport/build.sh "$D/bake"
node scripts/workshop/proof.mjs "$D" 40
python3 scripts/light/solve.py "$D" "$D/bake" 192 4
python3 scripts/light/pack.py "$D" "$D/light"
export LOOP_CACHE="$D/light"
LOOP_CHECK_DIR="$D/desktop" node scripts/workshop/render.mjs --optics --perf
LOOP_CHECK_DIR="$D/compact" node scripts/workshop/render.mjs --compact --optics --perf
LOOP_CHECK_DIR="$D/portrait" node scripts/workshop/render.mjs --portrait --optics
```

On Chrome 159 and an NVIDIA GB10, the same angular pose covered about 16,300 pixels with sharp wires and 69,000 with motion exposure. A pixel counted when a colour channel changed by at least two digital levels. RMS contrast against the empty wheel fell from 4.19 to 2.29 digital levels. A change in camera position moved the brass bell’s highlight by 28% of the sample radius. With probe reflections enabled the bell patch peaked at 204 luma levels, versus 182 with ambient fallback. Desktop and 390 × 844 portrait inspections reached the target and returned to their initial eye positions with less than one micrometre of error.

The table reports ranges across two isolated WebGL 2 measurements in milliseconds. Each cell gives the median followed by the 95th percentile for 32 synchronized frames after eight warm-ups. A one-pixel readback includes GPU completion. Probe acquisition, texture loading and initial construction are outside the timed loop. Building the room took about 0.2 to 0.3 s including event loop yields, then about 0.09 to 0.15 s for chart assembly and batching. Compact and portrait checks used mobile viewports and touch emulation on the same desktop GPU. These measurements describe this fixture only.

| Viewport | Surroundings only | Parked wheel | Spinning wheel |
| --- | ---: | ---: | ---: |
| 1536 × 960 | 2.6–2.9 / 3.6–4.9 | 4.1–5.4 / 6.7–14.9 | 3.9 / 4.8–8.1 |
| 844 × 530 compact | 1.2–2.9 / 5.9–7.4 | 1.7–2.9 / 2.4–3.4 | 1.9–3.0 / 6.3–6.9 |

## References and rights

The open timber workbench and dark drawer cases draw on [Kevin Middelkoop’s photographs of Van Rijn Fietsen](https://kevinmiddelkoop.nl/en/2023-05-08_retail-interior-and-corporate-photography/). The tool spacing and stock hoppers draw on [3D Beta’s Pro Bike Roma project](https://www.3dbeta.it/en/progetti/pro-bike-roma/). The side display and counter take cues from [Standert Berlin by Deture](https://detureprojects.com/projects/stander-bicycles-shop-interior/) and [TANK’s RATIO&C in Tokyo](https://tank-tokyo.jp/works/ratioc/). Mechanical references include Park Tool’s [TS-2.3 truing stand](https://www.parktool.com/en-us/product/professional-wheel-truing-stand-ts-2-3), [dial indicator method](https://www.parktool.com/en-us/blog/repair-help/ts-2di-dial-indicator-use-in-wheel-truing) and [PRS-3.3-1 repair stand](https://www.parktool.com/en-us/product/single-arm-professional-work-stand-prs-3-3-1). These photographs informed the original geometry. They are absent from the runtime files.

The new enamel maps derive from Rob Tuytel’s [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) under [CC0](https://polyhaven.com/license). The shared [apartment](surfaces.md), [street](fieldmats.md) and [cycle](cycles.md) libraries document the remaining scan credits. The diagrams, markings, co-op emblem, gauge and printed stationery are original artwork generated by [the print script](../scripts/workshop/marks.py). Its raster lettering uses [Pillow’s built-in Aileron Regular](https://pillow.readthedocs.io/en/stable/reference/ImageFont.html#PIL.ImageFont.load_default), released by [Dot Colon](https://dotcolon.net/fonts/aileron/) with no rights reserved. The workshop assets contain only the rendered lettering.
