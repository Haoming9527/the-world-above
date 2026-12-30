# Apartment culling

The production candidate is based on e2f513b. Four runtime files implement the optimization. Six JavaScript checks and a Python report exercise the release bundle. The main bundle grows by 1.75 kB after gzip compression. All 327 Node tests, physical checks, credit checks and the Vite build pass.

The visibility test treats both axial ends of 17D as fully open. The shell test ignores curtains, glass, grilles and door position. It clears at the near-plane guard before crossing either threshold. The new selection is restricted to reversed depth. With forced logarithmic depth, thin geometry produced isolated unstable samples, so that path retains its original draw stream. All 118 fallback comparisons have identical render counts and depth. A separate candidate repartitioned distant building and road buffers. Replaying the district selector revealed six extra updates during the walk, so those two files are unchanged.

At the 1080p tier 2 starting view, submissions drop from 6,296,811 to 4,854,134 triangles and 1,182 to 776 calls. The 390 × 844 touch layout at tier 0 drops from 4,224,877 to 3,426,990 triangles and 985 to 641 calls. At z = −3.628 m and on the balcony the new test is disabled.

In 713 production comparisons at four graphics tiers, including portrait, ultrawide, shifted-lens, 4K and fallback views, all 998,278,640 resolved depth samples matched. Of 880,966,560 display pixels, 568 changed by a single code. Repeating the control itself changed 573. The forward HDR maximum was two half-float codes.

Ray tests against the actual room geometry stopped 22,591 rejected rays. All 331,776 boxes with a point visible through an opening survived. The room and bath reflection cubemaps, mirror and three shadow targets match exactly over 620,355,584 channel or depth values. Independent baseline and release replays match on all 970 movement, door and exposure samples. Only 38 of 41,800,320 displayed pixels across the 32 replay images changed, by one code at most.

GL tracing during 639 frames of two first walks found no shader compilation or program linking after entry. Allocation and peak buffer update sizes at the release matched the original on both profiles. Touch results use Chrome emulation on the host GPU.

## Measured frame costs

Headless Chrome on NVIDIA GB10, OpenGL ANGLE, fixed render resolution. Each pair compares the same warmed production scene with culling off and on, in both orders. FPS uses the full elapsed time. GPU and CPU submission times are medians. The walk runs the normal movement update with fixed forward input. The timing harness calls the final approach at z = −3.38 m “track” and the outer balcony “rail”. Other checks use separate poses. The tier 2 render target is 1920 × 1080, tier 0 is 749 × 1620, both with four samples.

| Preset | Camera | n per mode | FPS | GPU ms | CPU ms | Frame p99 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 2 | bed | 200 | 60.0 → 60.0 | 12.53 → 11.68 | 14.3 → 11.1 | 16.8 → 16.8 |
| 2 | turn | 200 | 52.2 → 59.7 | 12.82 → 10.89 | 18.3 → 15.9 | 33.4 → 16.8 |
| 2 | stand | 200 | 55.6 → 60.0 | 13.26 → 11.98 | 17.4 → 15.2 | 33.4 → 16.8 |
| 2 | approach | 200 | 60.0 → 60.0 | 13.39 → 12.64 | 15.2 → 13.3 | 16.8 → 16.8 |
| 2 | track | 200 | 60.0 → 60.0 | 14.34 → 14.32 | 14.8 → 15.0 | 16.8 → 16.8 |
| 2 | walk | 612 | 57.9 → 59.9 | 13.82 → 12.92 | 15.8 → 14.3 | 33.4 → 16.8 |
| 2 | rail | 200 | 60.0 → 60.0 | 13.81 → 13.48 | 9.8 → 9.8 | 16.8 → 16.8 |
| 0 | bed | 188 | 60.0 → 60.0 | 7.28 → 6.69 | 11.0 → 9.4 | 16.8 → 16.8 |
| 0 | turn | 188 | 60.0 → 60.0 | 8.40 → 5.70 | 13.9 → 10.1 | 16.8 → 16.8 |
| 0 | walk | 306 | 60.0 → 60.0 | 9.87 → 10.42 | 12.8 → 10.7 | 16.8 → 16.8 |

The native tier 2 walk released culling on frames lasting 16.6 and 16.7 ms. The balcony submitted identical geometry in both modes. At the threshold the gain approaches zero and tier 2 CPU time rose 0.2 ms. Six additional tier 0 walks per mode confirmed 60 FPS and a 16.8 ms p99 in both modes. Their GPU median increased slightly from 9.87 to 10.07 ms while GPU p95 fell from 12.64 to 12.03 ms and CPU median fell from 12.3 to 11.1 ms.

With Chrome's frame cap removed, the five interior poses together delivered 60.9 → 66.6 FPS at tier 2 and 72.9 → 84.3 at tier 0. Tier 0 track throughput alone fell from 79.0 to 76.1 FPS. Uncapped walk throughput went from 61.0 to 65.0 at tier 2 and 83.8 to 98.6 at tier 0. These tests characterize reserve capacity on this host. They do not predict real phone performance.

In the tier 2 component test, bed, standing and approach averaged 62.5 FPS with full submission, 69.7 with mesh rejection, 71.5 adding foliage and 70.3 adding terrain. A follow-up of four paired rounds isolated terrain at 70.0 → 70.2 FPS. Terrain saves 60,000 triangles on average with no consistent speed benefit here. Most of the measured benefit comes from meshes and foliage.

Tier 3 at fixed 2560 × 1440 stayed below 60 FPS. The bed, turn and approach together improved from 39.95 to 42.35 FPS, with GPU median 21.88 → 20.57 ms. Eight completed runs yielded 19,772 measured frames with no disjoint or pending queries. An extra tier 1 timing run ended at the scheduled cutoff. Tier 1 is covered by 76 paired geometry and image checks, without a frame rate claim.

## Reproducing the comparison

Run these commands from the source root. For the exact baseline, use a separate e2f513b checkout with identical dependencies, then add the four runtime files only for the new build. Run npm test only on the candidate. The baseline uses the candidate harness for the input and allocation checks only. The tests write results beside the checkout. Set WORLD_URL in the test shell and use another shell for the preview server. Python 3.10+, NumPy and Pillow are needed for movement comparisons.

```bash
export WORLD_URL=http://127.0.0.1:5374/
npm test
npm run test:physical
npm run test:credits
./node_modules/.bin/vite build --configLoader native
./node_modules/.bin/vite preview --configLoader native --host 127.0.0.1 --port 5374 --strictPort
```

### Surfaces

```bash
node tests/apertures.mjs ../v4-desk '{"depth":true,"profile":true}'
node tests/apertures.mjs ../v4-phone '{"q":0,"width":390,"height":844,"touch":true,"dpr":2,"depth":true,"profile":true}'
node tests/apertures.mjs ../v4-mid '{"q":1,"width":1440,"height":900,"depth":true,"profile":true}'
node tests/apertures.mjs ../v4-wide '{"q":3,"width":2080,"height":872,"depth":true,"profile":true}'
node tests/apertures.mjs ../v4-hero '{"width":3840,"height":2160,"q":3,"depth":true,"ids":["bed","panes","rail","approach","track","balcony","entry","bath"],"hours":[6.3],"warm":2}'
node tests/apertures.mjs ../v4-focus '{"width":1440,"height":810,"q":2,"depth":true,"shift":[0.63,0.18],"fov":24,"random":60,"hours":[6.3],"warm":6,"seed":2023411}'
node tests/apertures.mjs ../v4-fallback '{"width":1366,"height":768,"q":2,"fallback":true,"depth":true,"random":40,"hours":[6.3,17.66],"warm":2,"seed":92851}'
node tests/aperture-aux.mjs ../v4-aux '{"q":2,"hours":[6.3,13.6,17.7,22.3]}'
node tests/aperture-aux.mjs ../v4-aux0 '{"touch":true,"q":0,"hours":[6.3,13.6]}'
node tests/apertures.mjs ../v4-tall '{"touch":true,"width":350,"height":950,"dpr":2,"q":0,"depth":true,"ids":["bed"],"ring":96,"warm":2,"hours":[6.3],"shift":[-0.37,0.11]}'
node tests/apertures.mjs ../v4-orbit '{"width":1920,"height":540,"q":2,"depth":true,"shift":[-0.47,-0.33],"random":40,"hours":[21],"warm":2,"seed":635,"ring":48}'
python3 tests/aperture-report.py surfaces ../v4-{desk,phone,mid,wide,hero,focus,fallback,tall,orbit,aux,aux0}
```

These controls alternate geometry on one running scene after the clock and camera settle. The raw forward plate is read before river processing and the display image after film. Eye depth and the actual directional depth map are copied through a single-texel shader preserving the float bit pattern. A non-comparison sampler reads PCF without changing the game's texture. The auxiliary test also forces both room probes, a fresh mirror when in view, and municipal shadow updates. The repeated control runs only at poses where a difference is detected.

### Input and allocations

Run the following on the untouched build with `variant=original` and `label=base`, then the candidate with `variant=candidate4` and `label=final`.

```bash
OUT=../movement/$variant node tests/wake.mjs
OUT=../movement/$variant node tests/wake.mjs --touch
OUT=../movement/$variant node tests/wake.mjs --run
OUT=../movement/$variant node tests/wake.mjs --touch --run
node tests/aperture-uploads.mjs ../$label-desktop '{"q":2}'
node tests/aperture-uploads.mjs ../$label-touch '{"q":0,"touch":true}'
```

```bash
python3 tests/aperture-report.py motion ../movement/original ../movement/candidate4
python3 tests/aperture-report.py uploads ../base-desktop ../final-desktop
python3 tests/aperture-report.py uploads ../base-touch ../final-touch
```

The four clean-process replays exercise the actual keyboard and synthetic touch listeners. The separate GL trace uses a fixed forward input for 7.1 seconds. It intercepts allocations, subdata, compilation and linking without taking frame timings. The 11-frame GL trace window is centered on z = −3.52 m.

### Frame cost

Run these one at a time on an idle GPU. The main benchmark alternates full submission and culling. Each run then reverses its order on the same warmed page. The terrain follow-up keeps mesh and foliage filtering on in both modes. Each pose gets a warmup and a fixed number of measured frames. The walk runs for 5.1 s of simulation at a fixed cadence. The camera follows an identical path in both directions of comparison. The adaptive resolution controller is disabled to keep the pixel workload comparable. Native tests use Chrome's ordinary animation frame cadence. Fast tests disable Chrome's frame limit and GPU vsync. They measure throughput. The parts and terrain controls use the uncapped mode too. The browser records disjoint timer queries, CPU submission time, animation frame intervals and renderer counters. A test only includes GPU times for completed valid queries.

```bash
node tests/apertures-rate.mjs ../native2 '{"frames":100,"rounds":2,"warm":28,"unlimited":false,"track":["bed","turn","stand","approach","track","rail","walk"]}'
node tests/apertures-rate.mjs ../fast2 '{"frames":108,"rounds":2,"warm":28,"unlimited":true,"track":["bed","turn","stand","approach","track","rail","walk"]}'
node tests/apertures-rate.mjs ../native0 '{"frames":94,"rounds":2,"warm":28,"unlimited":false,"track":["bed","turn","stand","approach","track","rail","walk"],"touch":true}'
node tests/apertures-rate.mjs ../fast0 '{"frames":94,"rounds":2,"warm":28,"unlimited":true,"track":["bed","turn","stand","approach","track","rail","walk"],"touch":true}'
node tests/apertures-rate.mjs ../repeat0 '{"frames":94,"rounds":6,"warm":28,"unlimited":false,"track":["walk"],"touch":true}'
node tests/apertures-rate.mjs ../parts2 '{"unlimited":true,"frames":86,"rounds":2,"warm":24,"track":["bed","stand","approach"],"variants":{"full":{"enabled":false},"objects":{"trees":false,"terrain":false},"canopy":{"terrain":false},"cut":{"enabled":true}}}'
node tests/apertures-rate.mjs ../native3 '{"frames":80,"rounds":2,"warm":28,"unlimited":false,"track":["bed","turn","approach","rail"],"q":3,"width":2560,"height":1440}'
node tests/apertures-rate.mjs ../terrain2 '{"unlimited":true,"frames":59,"rounds":4,"warm":17,"track":["bed","stand","approach"],"variants":{"canopy":{"terrain":false},"cut":{"enabled":true}}}'
python3 tests/aperture-report.py timing ../native2 ../fast2 ../native0 ../fast0 ../repeat0 ../parts2 ../native3 ../terrain2
```
