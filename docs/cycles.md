# Aster Cycles at Tamarind Quay

The bicycles carry small brass rebuild plates. The market frame has an open step, an oak-floored wire basket and a sprung leather saddle. The courier has paired upper stays and a waxed pannier with a rolled mouth, hooks, stitched straps and adjustment holes. Rounded fork shoulders join the blades to the crown below the steering bearing. The decorative bands follow the taper of the head tube. Both have a rear wheel lock, crossed spokes, twin disc brakes, a belt drive and an internal gear hub. Six paint and upholstery combinations repeat across the fleet.

Both models have a red tail lamp below the rack and a passive prismatic reflector lower on the pressed mudguard. Rolled rubber flaps catch spray below the painted ends. The [rideable models](riding.md#construction) use an articulated chain in place of the fleet belt.

## References and scale

The [Gazelle Grenoble photographs](https://flyingdutchman.bike/products/gazelle-grenoble) informed the step-through silhouette, battery cover, reflective casing strip and rear lock. The 1,140 mm wheelbase falls inside the [Kona Dew geometry table](https://en-eu.konaworld.com/products/dew). The bicycle has 170 mm cranks and 42–622 tyres. Each loaded tyre has a 350 mm axle height, 353 mm unloaded radius and a flattened contact patch.

The [Brooks B67](https://www.brooksengland.com/en-row/products/saddles-leather-b67-brown-b427hs0a07205) informed the 260 × 205 mm saddle envelope, tensioned hide, exposed springs and rivet placement. The [120-tooth Gates belt](https://bikeknack.com.au/product/120-tooth-cdx-belt-black/) supplied a physical reference for pitch and width. The drive uses a 12 mm wide belt with an 11 mm pitch, a 50-tooth driving pulley and a 22-tooth driven pulley. The generator solves for the 459.38 mm centre distance that closes the straight tangent runs and both arcs at a total length of 1,320 mm.

[Altinnova’s charging stations](https://www.altinnova.com/en/products/cycle-parking-bike-racks-racks-and-cradles/electric-bike-charging-points/altao-parco-ebike/) suggested the protected pedestal, floor plates and connected bays. The short horizontal coupling is an original design for this setting. Its contact face meets the stationary right axle end, outside the rotating drum. The tyre rests against a stop roller with room on each side. Parked bikes have stationary controls, locks and battery indicators, with the headlamp switched off. The [moving road fleet](civic.md#moving-vehicles) uses these frames with articulated forks, wheels, saddles and pedals. Riders also switch on their lamps at dusk.

## Placement

```js
import { createCycles } from './src/cycles/index.js';

const { rack, bicycle } = await createCycles(assets, finishes(assets.surface));
const row = rack(5);
row.userData.slots.forEach((p, i) => {
  if (i === 1) return;
  const bike = bicycle(i);
  bike.position.fromArray(p);
  row.add(bike);
});
parent.add(row);
light.decorate(row);
```

* Each factory returns a fresh Three.js group. Use a single shared factory for all rows. The front tyre touches the ground at local (0, 0, 0), up is +Y, forward is −Z and the rear hub is at (0, 0.35, 1.14). The axle contact lies at (0.094, 0.35, 0).
* The rail is centred across X. Its bay pitch is 0.82 m. The exported `cycleSlot(i, count)` returns the same position as `row.userData.slots[i]`. A cycle spans at most ±0.328 m across the grips, leaving over 164 mm between adjacent pairs.
* A collision envelope for a parked row of `n` bays is X from −0.41n to +0.41n, Y from 0 to 1.15 m and Z from −0.46 to +1.54 m. A five-bay occupied row measures 4.099 × 1.122 × 1.983 m. Rotate the entire row onto the local tangent pad.
* Even indices select a market bike, odd indices a courier. The paint index wraps every six bikes. Use the same asset manager as the surrounding scene and wait for its maps before showing a newly loaded street.
* The civic lighting hook can decorate the whole row in one traversal. Local solar shadows track the visible detail level. Keep the alternate meshes out of fixed geometry merges. Each bicycle contributes one draw per pass. The entire rail contributes one instanced draw per pass.

## Meshes, light and material response

| Assembly | Close triangles | Street triangles | Distant triangles |
| --- | ---: | ---: | ---: |
| Market | 85,448 | 17,216 | 3,730 |
| Courier | 87,524 | 16,250 | 3,330 |
| One bay | 6,748 | 888 | 252 |

Desktop switches at 5.9 and 17 m, then hides the object at 86 m. Compact switches at 3.3 and 10 m and hides at 54 m. Three.js hysteresis delays a change back on approach. The browser builds small shapes first and yields to the event loop between construction steps. Matching bicycles share positions, normals, UVs and indices. Only their colour fields differ. Surface dirt accumulates around the running gear and low bag corners. Palm and saddle contact darkens the leather. Dirt on rotating casings follows the full circumference.

The [generator](../scripts/cycles/atlas.py) creates a material atlas with 16 padded swatches. The 1,024 px base colour and 256 px emission are sRGB. The 512 px normal map and 512 px roughness and metalness map use linear data. The latter packs roughness in green and metalness in blue. Disabling mipmaps on the small emission texture avoids glow leaking onto other parts. The baked attenuation uses cosine-weighted visibility rays over 238 mm with ground contact, using 32, 20 and 12 samples per vertex for the three levels. The sun and reflections remain live.

All five shared runtime files in `public/cycles` total 473,488 bytes. The normal and surface maps include brushed metal, leather pores and directional grain. The fitted riding gloves sample the same scanned leather as the saddle. With every level and colour of the stationary fleet drawn, the geometry buffers occupy about 7.81 MiB and the RGBA8 textures about 8.25 MiB including their mip levels. These estimates exclude the [rideable rig and close shadows](riding.md#construction), per-row transforms, CPU storage and driver overhead.

## Sources and rights

All geometry, markings and the fictional workshop identity were built for this project. The reference photographs served as visual studies. The following material sources are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) under the [Poly Haven terms](https://polyhaven.com/license) and [ambientCG terms](https://docs.ambientcg.com/license/).

* Rob Tuytel’s [Brown Leather](https://polyhaven.com/a/brown_leather) supplies colour variation, normal and roughness for the saddle, grips and straps. The [download manifest](../scripts/cycles/leather.json) pins all three checksums.
* The [apartment library](surfaces.md) supplies Jenelle van Heerden’s [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01), [Rough Linen](https://polyhaven.com/a/rough_linen) by colormass and Rico Cilliers, and ambientCG’s [Metal 009](https://ambientcg.com/a/Metal009).
* The [street library](fieldmats.md) supplies Rob Tuytel’s [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) and [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01) by Dimitrios Savva and Rico Cilliers.

The atlas generator rasterizes labels with [Pillow’s built-in Aileron Regular](https://pillow.readthedocs.io/en/stable/reference/ImageFont.html#PIL.ImageFont.load_default). [Dot Colon publishes Aileron with no rights reserved](https://dotcolon.net/fonts/aileron/). The cycle package contains only the rendered lettering.

## Reproduction and checks

The checked-in runtime files work offline. Run these commands in the project directory with the project’s Node dependencies and Python 3.11 or newer. Keep the standard `public/surfaces` and `public/fieldmats` files present for the atlas builder. The first build downloads the additional CC0 leather maps into the chosen cache.

```sh
python3 -m venv ../cycle-tools
../cycle-tools/bin/python -m pip install -r scripts/surfaces/requirements.txt
../cycle-tools/bin/python scripts/cycles/atlas.py --cache ../cycle-cache
node scripts/cycles/bake.mjs
node scripts/cycles/verify.mjs
CYCLE_CHECK_DIR=../cycle-views node scripts/cycles/render.mjs --civic --perf
CYCLE_CHECK_DIR=../cycle-small node scripts/cycles/render.mjs --civic --compact --perf
CYCLE_REFLECTION=off CYCLE_VIEWS=controls,rack,night node scripts/cycles/render.mjs --civic
```

Changes to the base frame, wheels and accessories can alter vertex order, contacts and workshop lighting. Refresh the dependent joints before launching the full site. Rebuild the caches with the following commands. The workshop steps use the development server on port 5178, Chrome, NumPy, Pillow, OpenCV and the [transport solver](../scripts/transport/README.md). The portable CPU solver and the optional OptiX solver take the same arguments.

```sh
node scripts/civic/joints.mjs
node scripts/workshop/cuts.mjs
node scripts/cycles/bake.mjs
node scripts/civic/bake.mjs
PYTHON=../cycle-tools/bin/python node scripts/civic/paving.mjs
node scripts/cycles/verify.mjs
node scripts/workshop/check.mjs
node scripts/civic/verify.mjs

../cycle-tools/bin/python -m pip install opencv-python-headless
mkdir -p ../workshop-cache
bash scripts/transport/rebuild.sh cpu ../workshop-cache/bake
node scripts/light/capture.mjs ../workshop-cache 58 workshop
../cycle-tools/bin/python scripts/light/solve.py ../workshop-cache ../workshop-cache/bake 384 5
../cycle-tools/bin/python scripts/light/pack.py ../workshop-cache public/light/workshop
```

The workshop cache for this revision has geometry hash `34906a4`, 1,384,884 receivers and 177,904 triangles. It used 384 samples per receiver, five diffuse bounces and four solar directions. Check both the full and compact packs with the [live street test](civic.md#reproduction). Node can supply the raw file as `assets.cycleOcclusion` and a stub texture loader for offline tests. The verifier checks every detail level for winding, finite normals, atlas bounds, contact cache length and disconnected parts. Its 0.55 mm assembly tolerance includes thin printed markings. Use `--fast` to skip only that connectivity pass. Direct triangle distances on the close meshes measured 0.35 mm between each rotor and caliper, 4.48 mm between tyre and dock guide, 6.19 mm between belt and rear stays, and 7.24 mm between wheel lock and rear rim or spokes. These are checks of the stationary geometry.

Set `CHROME` to select a browser executable. The WebGL2 fixture renders fourteen views on a paved test court with the project’s sun, shadows, exposure, contact shading and film. The `--civic` option adds the street shader, shadow atlas and local reflection cube. Omit it to test a filtered environment instead. On the desktop civic pass, disabling the local cube at fixed exposure reduced mean bell brightness from 181.82 to 173.52 on an eight-bit display scale. Moving the camera across the bars moved the highlight from −0.36 to +0.35 of the sample radius horizontally.

| Isolated Chrome WebGL2 sample on NVIDIA GB10 | Frame median | Frame p95 |
| --- | ---: | ---: |
| 1,536 × 960, empty court | 1.50 ms | 2.70 ms |
| 1,536 × 960, four bikes and five bays nearby | 2.25 ms | 5.70 ms |
| 1,536 × 960, same row at 8 m | 2.15 ms | 5.80 ms |
| 844 × 530 compact emulation, same row nearby | 1.10 ms | 2.80 ms |

These court timings predate the final fork joints and bands. For a later test on the complete street catalogue, see the [street measurements](civic.md#measurements). Each moving-camera run used eight warm-up frames followed by 36 timed frames with a synchronized one-pixel readback. The fixture refreshes the probe and town shadow before each run. These numbers cover the isolated court on one GPU. They do not estimate complete-world performance or physical handset speed. Construction changes reduced total local setup in a desktop sample from 282.2 to 177.2 ms and the longest gap between animation callbacks from 263.7 to 23.0 ms. All fourteen desktop captures were pixel-identical before and after the buffer and scheduling changes.
