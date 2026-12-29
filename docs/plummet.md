# The Falling Minute

## A visit to Pine Prospect

Take the straight path north of the old surge tank and follow the benches toward its circular footing. The brass lever sits to the left of the path as you face the tower. Its green lamp means the next drop can be brought forward. **Press E or tap once**, then look up. The next automatic drop comes one minute after the release.

The small golden bob holds still. Watch where the larger sphere lands in relation to it. The brass plaque at the other end of the court can be read seated or standing. Approach it and press **E** or tap to read it closely. The operator and plaque can both be used without flying. The main views are never moved or locked during a drop.

In the story, the fitters of Quay Works No. 6 installed the machine in 6284. A plate inside the chamber records a new maple face fitted to the hammer on 19 May 6338. Oxide streaks have had 57 years to develop beneath the folds in the steel, while the maple face has seen just three years of use. The much older circular tank seats have been incorporated into the paving.

## Why the sphere misses the plumb line

The rim radius is 2,560 metres. Its angular speed is `sqrt(9.80665 / 2560)`, about 0.061893 radians per second. Spin is toward increasing arc coordinate. A sphere held nearer the axis moves more slowly than a point on the floor. Once released, its inertial tangent carries it behind the faster floor. The direction agrees with [Hall’s analysis of rotating habitats](https://spacearchitect.org/pubs/SSI-1991-Hall.pdf).

The mast stands on a rigid frame tangent at the release arc. Its plumb wire is straight at local x = 0. The surrounding walk uses the exact cylinder mapping at each mesh vertex. The wire is offset in depth to keep it out of the carriage. It shares the release position in the transverse plane.

[The dynamics module](../src/plummet/dynamics.js) implements the following analytical vacuum limit. Here x is tangent to the rim, y points toward the axis, s denotes a signed arc length at the rim and h is elevation above it.

```text
a = Ω t
s = s0 + R (atan(a) − a)
h = R − (R − h0) sqrt(1 + a²)
```

The chamber contains co-rotating air. The simulation assumes 1.198 kg/m³ density and 18.15 μPa·s dynamic viscosity. Local acceleration includes the pressure gradient, the two Coriolis terms and velocity-dependent drag. It uses [NASA’s description of a sphere’s drag crisis](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-of-a-sphere/) and the drag correlation in [Morrison, 2013](https://galileoandeinstein.phys.virginia.edu/more_stuff/Applets/Projectile/DataCorrelationForSphereDrag2013.pdf). A fourth-order Runge–Kutta integration runs at 120 Hz when the module loads, with a terminal bisection to the landing elevation. Cubic Hermite interpolation uses both positions and velocities.

| Quantity | Predicted value |
|---|---:|
| Mass of the hollow, brass-finished magnetic shell | 12 kg |
| Diameter | 0.310 m |
| Release arc, elevation, axial position | −133.508 m, 15.778 m, 118.100 m |
| Elevation at first contact | 1.778 m |
| Flight in vacuum | 1.697297 s |
| Flight in air | 1.703911 s |
| Arc drift in air | −0.983531 m |
| Tangent ruler reading | 982.848 mm |
| Speed at the first touch | 16.4243 m/s |
| Incidence relative to plumb | 6.024° |
| Available energy after buoyancy | 1,639.31 J |
| Energy dissipated by air | 20.77 J |
| Kinetic energy at capture | 1,618.54 J |

The straight rule reads 983 mm to the nearest millimetre. The engraved plate rounds to the nearest centimetre. The distinction between a tangent measurement and an arc measurement is small here but is included throughout.

## Capture, sound and lift

The saddle axis points into the incoming velocity. The padded cradle moves 630 mm in 76.72 ms under approximately constant retardation. The implied average force on the sphere, allowing for gravity along the stroke, is about 2.69 kN. The model treats the moving cradle as light in comparison. Its relief valve vents energy to oil and the lower catch holds while the pressure settles. An accumulator returns the assembly to pickup height. The lower part of the stroke and the guide sit inside the curb.

A separate 90 g striker presents a maple cap with a 16 mm radius at 2 m/s. It uses about 0.18 J. It touches the hanging bronze bar 52 ms after the cradle catches the sphere. The 560 × 72 × 23.5 mm bar hangs on cords 22.4% of the length from either end, close to its first [free-bar bending nodes](https://www.pas.rochester.edu/~sybenzvi/courses/phy103/2016f/phy103_bars_and_bells.pdf). The [acoustics solver](audio.md#the-falling-minute) shares the [bar and carriage dimensions](../src/plummet/measure.js). In the integrated audio test at the operator, the release-to-catch interval was 1.70216 s and the catch-to-tone interval was 51.602 ms after the distinct propagation delays.

| Elapsed time from release | Event |
|---|---|
| −1.42 s | Interlock starts the amber warning |
| 0 s | Field shoe lets go of the sphere |
| 0.17–2.03 s | Empty shoe traverses to the catch axis |
| 1.704–1.781 s | Oil damper takes the impact |
| 2.25–12.65 s | Drive returns down the rear guides |
| 13.49–29.30 s | Pickup lifts the ball to the upper station |
| 29.30–32.10 s | Traverse returns to plumb |
| 33.12–58.58 s | A visitor may request an early drop |
| 60 s | Automatic release |

The return drive is fed by bus bars and runs at the pitch velocity of an 18-tooth, 72 mm pitch-radius pinion. The visible toothed detail is simplified. The motion model does not solve gear forces or backlash. Raising the ball costs at least 1.64 kJ per cycle, about 104 W averaged over the lifting leg before carriage, motor and electrical losses. The relief valve must also handle roughly 1.7 kJ of heat per automatic cycle, about 28 W averaged over the full minute. The mechanism uses a sealed viewing bay with a solid curb, laminated guarding, an acoustic grille and a release interlock. These precautions and the hydraulic model are visual and mechanical assumptions for the artwork. No real equipment has been rated or certified.

## Geometry and light

[The builder](../src/plummet/index.js) registers a 20 m square at −144…−124 m around the rim and 102…122 m along the axis. North, east and west 3.32 m approaches match the height of the connecting paths at 58 mm above the nominal ground. It supplies the group, resident sockets, regulator, camera stops, quality selection and frame update. The regulator uses elapsed simulation seconds. Changing the solar hour leaves the sequence intact.

The fixed structure has indexed material batches, three detail ranges and two further distance reductions. The machine uses local rigid transforms. Its sphere receives the live district environment reflection and a view-dependent approximation of the four narrow emitters that are much closer to the sphere than to that probe. A directional ray–sphere test produces a moving soft shadow inside the local assembly. Gloss and tilt on the low-reflection viewing glass follow [laminated anti-reflective display glazing](https://www.guardianglass.com/gb/en/our-glass/guardian-clarity).

The indirect light table covers 127,913 receivers, including six-direction probe samples along the lift. It contains cosine-integrated sky, four independently weighted solar bounces, spill from 352 luminous triangles and two colour channels. The shipped table used 1,536 paths per receiver and five diffuse bounces. A local OptiX trace took 6.1 seconds on an NVIDIA GB10. The encoded light table had 3.50 codes RMS round-trip error. The emitters span 2.88585 m². The integrated linear luminance times area was 71.961 in both the local and district solves. The fixed solve excludes moving visitors and the shared grove instances. Live light, reflections and shadow maps provide time-varying detail.

## Reproduction

Use the project root as the working directory. The engraving and ground builders need Python, NumPy, SciPy, Pillow and URW Base35. The shared light table packer also imports OpenCV. Set `URW_BASE35` to the local OpenType directory if necessary. The [tracer](../scripts/transport/build.sh) can run on CPU or an available NVIDIA backend.

```sh
python scripts/plummet/etch.py
python scripts/plummet/litter.py
node scripts/plummet/export.mjs ../private/plummet/light
python scripts/plummet/bake.py ../private/plummet/light /path/to/rt --spp 1536
python scripts/plummet/photometry.py ../private/plummet/light
node --test tests/plummet.test.mjs
node scripts/plummet/check.mjs
```

For browser tests start the project’s Vite server. Set `WORLD_URL` for another origin. The default is `http://127.0.0.1:5178/`. Set `OUT` to select an output directory.

```sh
node scripts/plummet/live.mjs
node scripts/plummet/live.mjs --touch
node scripts/plummet/benchmark.mjs
node scripts/plummet/benchmark.mjs --compact
```

## Verification

- The drag-free solve matched the analytical tangent at 322 checkpoints within 10 nm. A separate 12,763-step inertial-frame integration reproduced the air-loaded trajectory to within 0.1 μm and its drag work to within 20 μJ.
- A sweep of 972 mechanism poses tested the sphere against the actual triangles of the moving cradle, shoe, carriage and nearby fixed pieces. Contact occurs at the poles with under 0.005 mm discrepancy. A separate four-axis tooth clearance check sampled 501 phases of a rack pitch.
- All 50,434 path samples retained the specified deck datum and full walking clearance. The largest difference in 387 seam-ray tests was 0.0021 mm.
- Across 2,184 sight rays the projected disk stayed visible throughout the stroke. From the principal approach 99.6% of test rays were clear, and from the switch 98.4% were clear. The two side approaches have partial occlusion as the ball passes a guard post. At the switch a vertical field of view of 54° includes the whole stroke. Farther east at arc −118.25 m and axial coordinate 113.20 m the near guard is out of the way. That view cleared 98.9% of 1,071 rays to 51 positions on the trajectory.
- The running integrated browser scene passed 13 event and view checks with keyboard input and again using an emulated 407 × 868 touch viewport. They included double activation rejection, release, compression, pickup, inspection, inspection exit, and an autonomous repeat. No WebGL or asset request errors were reported. Eight further 3840 × 2160 captures came directly from the browser at quality 3, including the east path, operator, pickup, nighttime chamber and brass inscription.

## Browser timing

The benchmark uses the live scene camera, lights, shadow data and 1920 × 1080 HDR target. It isolates the public artwork group and interleaves 34 GPU queries per mode after warming the shaders. The table reports the difference between median full and empty passes. The host was an NVIDIA GB10 through Chrome, ANGLE and OpenGL 4.5. Quality 2 used four samples per pixel. Quality 0 used the same desktop GPU without multisampling. This is a rendering cost estimate for the artwork alone. The shared grove, residents, district and post-processing are outside the timed group.

| View | Calls | Submitted triangles | Quality 2 | Quality 0 |
|---|---:|---:|---:|---:|
| Switch with full stroke | 23 | 121,574 | 0.393 ms | 0.230 ms |
| Operator close-up | 21 | 113,772 | 0.680 ms | 0.441 ms |
| Catch at walking height | 16 | 112,730 | 0.885 ms | 0.676 ms |
| East edge | 22 | 121,142 | 0.492 ms | 0.286 ms |
| Brass inscription | 16 | 112,730 | 0.757 ms | 0.484 ms |

Another browser shared the GPU during the quality 2 test. The moving assemblies and call mechanism added 0.035–0.056 ms to the corresponding fixed pass. The animation and visibility update averaged 0.0008–0.0054 ms on the CPU. The two approach views met the approximate 0.6 ms artwork budget. Closer views went over it.

Coverage of the frame by lit stone, metal and glass was the main cost. The renderer now draws inscriptions before their carriers and limestone before the concealed bedding. It uses one local ray test for the sphere instead of invalidating the district shadow atlas for every frame of the stroke. Shared GPU load materially changes these measurements. Other browser work took the catch close-up to 1.20 ms in another run. During a simultaneous offline OptiX lighting solve the median difference rose to 2.93 ms. Raw GPU queries are saved by the benchmark.

## Asset credits

- The lettering, plaque, numerals, clock face, inlaid scale, geometry, controls and procedural lighting data are original work for this project. The [engraving generator](../scripts/plummet/etch.py) uses P052, Nimbus Sans and Nimbus Mono PS from [URW Base35](https://github.com/ArtifexSoftware/urw-base35-fonts), copyright URW Software and (URW)++ Design & Development. The typefaces are distributed under AGPL 3 with the upstream font exception. The shipped images contain rasterized lettering. No font programs are included.
- Rob Tuytel’s [Forest Ground 03](https://polyhaven.com/a/forrest_ground_03) is distributed by Poly Haven under [CC0 1.0](https://polyhaven.com/license). [The source manifest](../scripts/plummet/source.json) identifies the exact normal, diffuse and roughness maps and their checksums. The [ground builder](../scripts/plummet/litter.py) uses the shared field material pipeline and preserves the two-metre repeat.
- The assembled place also uses existing [field textures](fieldmats.md), [furniture and steel finishes](surfaces.md), [clump and shrub geometry](grove.md) and [spatial sound](audio.md). See those records for the shared asset licenses.
- The nine local WebP files total 1,972,192 bytes. The standard profile requests 1,577,764 bytes and the compact profile requests 683,190 bytes. The two profiles share the same light table.

## Photographic studies

The inclined, weathering-steel forms in [Atelier Scale’s forest monument](https://mooool.com/the-king-kong-monument-in-the-forest-by-atelier-scale.html) and the [sculptures at Kulautuva](https://kaunaspilnas.lt/italiskos-skulpturos-kulautuvoje-netiketa-istorija-apie-kauno-rajono-muziejaus-praturtejima/) informed the joint depths and rain-sheltered cavities. [Sarah Thompson Moore’s Windtower](https://www.sarahthompsonmoore.com/windtower.html) influenced the narrow crown against the trees. The [Paris Panthéon photographs](https://www.paristickets.com/fr/pantheon/inside/) and the [Smithsonian pendulum archive](https://www.si.edu/object/foucault-pendulum-national-museum-history-and-technology%3Asiris_arc_398143) were useful studies of the fine wire and turned brass. [George Rhoads’ ball machines](https://georgerhoads.com/wp-content/uploads/2023/06/GR_Ball-Machine-Brochure.pdf) supplied a working precedent for legible mechanical sequencing. A [wood sorrel photograph from the Sylva River](https://www.plantarium.ru/page/image/id/751155.html) guided the shape of the little trifoliate leaves. These reference images are not distributed.

