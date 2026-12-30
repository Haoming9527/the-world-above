# Ground light outside Tamarind

The residential grass and the equal-depth street overlay now share an estimate of visible sky and light reflected by the neighbouring walls. The existing solar maps already projected direct shadows from buildings and the moving vegetation. The old broad diffuse term on the grass sampled just the nearest lease within 4.787 m. Streets missed that term. The ordinary forest register also excludes the individual estate plantings.

## Scene data

`src/land/estate/diffuse.js` appends an index and four local lighting grids to the existing linear RGBA32F parcel texture. The runtime uses 36,760 building records with their original position, contracted plan dimensions, azimuth, sill height, wall height and linear cladding pigments. It samples the actual planting schedule and rejects the same roots as the scene when a courtyard blocks a planting. The current survey has 15,553 accepted estate trees and shrubs, including the [hillside groups](hillside.md). The bank has its own planting plan. The light grids update at runtime. The distant street pass shares this register with the terrain.

Each vertical face subtends a fraction of the cosine-weighted hemisphere above a horizontal receiver. For the perpendicular distance d, half-width w, signed offset x along the face and height h, define

```text
r     = sqrt(d² + h²)
A(t)  = atan2(2 w t, t² + x² - w²)
F     = (A(d) - d A(r) / r) / (2 pi)
```

At the centre of a long wall the limit at contact is one half. At a corner both exposed faces contribute. The calculation projects the cylindrical coordinates into the local tangent frame, contracts the arc and includes the leading curvature contribution to the height of the visible skyline. The search radius ranges from 18 to 188 m with a smooth falloff. Overlapping buildings use the first azimuthal moment of coverage to suppress stacked rows. A wall coefficient accounts for the lower diffuse reflectance of glazing and for the wall seeing only part of the sky. Weighted first and second moments of the wall normals preserve the direction of the sunlight reflected onto the ground at changing hours. The first moment gives the signed cosine. The root mean square approximates the mean absolute cosine. Together they estimate the mean positive cosine.

The canopy fit uses both full-detail meshes of each species and samples the opacity of each leaf. Pruning and changes in the pear and willow branches exposed more sky. The earlier approximation gave an RMS occlusion error of 0.03328 with those meshes. A shared radial transition at the trunk missed the distance at which light reaches the soil between the roots.

Each species now has a measured crown profile and its own flare around the trunk. The stored stem radius still determines the footprint in the soil. The fit uses 78 distances, 256 bearings and 256 cosine-weighted directions at each origin, or 51,118,080 paths. The solver rotates the directions at every bearing. A separate check at 18 different distances uses twelve bearings and 2,048 rays per bearing for 4,423,680 paths. The revised RMS error of the paired mean geometric occlusion was 0.00879 over the fit and 0.01363 on this check. The largest error on the check was 0.05251.

The [reference sampler](../scripts/estate/ground-light/canopy.py) reads the actual runtime coefficients and includes the outer fade used by the shader. The `--fit` option recomputes the coefficients from the dense set alone. The lighting model separately allows a small return from the wood and leaves. A near-root tint changes the exposed soil. Existing grass geometry, moving sun shadows, courtyard walls, rail shelter, agricultural treatments, road paint and the central quarter light maps keep their own responses. The central quarter remains protected by its surveyed boundary and a 9 m transition.

## Runtime

Call `land.city.lightGround?.(renderer,camera)` immediately after `land.update(camera)` before the reflection and view passes. The first frame populates all four grids. Each subsequent step updates only the grids whose centres have moved by a quarter of their span. Integer grid coordinates remain fixed in the world and wrap after a whole number of cells around the hull. The sampling regions crossfade before the edge of the overlap.

| Grid | Desktop pitch | Compact pitch | Transition ends |
| --- | ---: | ---: | ---: |
| Root | 0.123 m | 0.245 m | 10 m |
| Court | 0.491 m | 0.982 m | 40 m |
| Street | 1.963 m | 3.927 m | 160 m |
| Neighbourhood | 7.854 m | 15.708 m | 640 m |

Three byte channels fit exactly into a positive 24-bit integer in each float. The four packets carry sky RGB, wall RGB, two normal moments and soil tint. The vertex stage bilinearly samples that data and reconstructs sunlight from the live relay direction. Cloud and horizon visibility, nearby shadows and material response remain in the fragment stage. The prior near-wall term returns outside the field and when float rendering is unavailable. The grid size is chosen when the scene is built. Compact devices or an initial tier of zero use the smaller allocation.

| Additional GPU allocation | Desktop | Compact |
| --- | ---: | ---: |
| Sparse register | 2.578 MiB | 2.578 MiB |
| Four resident grids | 4 MiB | 1 MiB |
| Reusable work target | 1 MiB | 0.25 MiB |
| Total | 7.578 MiB | 3.828 MiB |

Before the hillside planting, registration took about 18–21 ms in Chrome during the verification runs. In a simulated 16-unit WebGL environment the terrain used 16 unique slots at tier 2 and 15 at compact tier 0. Streets used 15 in both cases.

## Independent physical checks

`reference.mjs` exports the real estate solid profiles, foundations, pitched roofs, building setbacks and equipment using the native geometry and construction records. The reference omits leaves and fine façade openings to isolate the buildings. The three-bounce variant adds a sampled terrain surface and effective diffuse reflectances for the occupied walls. Each sample receives 8,192 paths per run. The CPU implementation of the angular model is evaluated before spatial filtering. Camera exposure, primary sun and the short-range foundation contact are excluded from the error comparison.

| Site | Receivers | Old sky-cut MAE | New sky-cut MAE | Three-bounce sky RGB MAE |
| --- | ---: | ---: | ---: | ---: |
| Shore | 1,050 | 0.15685 | 0.01826 | 0.01502 |
| Ridge | 1,060 | 0.11201 | 0.01104 | 0.01072 |
| Heights | 1,369 | 0.10655 | 0.01906 | 0.01669 |
| Town | 1,349 | 0.06099 | 0.00576 | 0.00522 |

The largest site mean absolute RGB error across three unit-irradiance solar directions was 0.00413. That test compares the model with unattenuated solar access against reflected paths occluded by the neighbouring structures. It checks magnitudes and directionality. It does not validate every moving shadow. The terrain model uses a horizontal receiver, coarse distant sampling, an approximate overlap of façades, and the principal lease envelope for stepped towers. Foliage represents average diffuse obstruction over the two mesh variants. Individual leaves still cast their own direct shadows.

## WebGL verification

Desktop Chrome on the GB10 ran the actual scene at fixed camera exposure. Each control was re-rendered after the enabled shot. No control drift exceeded one 8-bit code. The central quarter showed no change above the 1.05-code luminance threshold.

At the original market frontage, isolating the regional estimator covered 19.53% of the 1920 × 1080 frame with a mean change of −13.01 codes. With the [denser waterfront field](waterworks.md) in place only 0.19% of that same view changed. In the 896 × 448 compact view those numbers were 18.35% and 0.23% respectively. The test keeps the same camera for each measurement. It disables the dense field on the road and terrain in the last triplet to expose the regional treatment beneath it.

The following figures are median paired GPU-time differences in milliseconds across 16 pairs per camera. The order alternates each pair. They measure the extra terrain and street draws' shader work without the occasional grid updates. The API was WebGL 2 with timer queries on the NVIDIA GB10. Compact means touch emulation on that desktop GPU. Physical phone timings remain unknown.

| View | 1920 × 1080 tier 2 | 896 × 448 compact tier 0 |
| --- | ---: | ---: |
| Frontage | +0.052 | +0.008 |
| Beside trunk | +0.028 | +0.025 |
| Near bank | +0.023 | +0.018 |
| At footway | +0.008 | +0.004 |
| Balcony | +0.037 | +0.045 |
| Central quarter | +0.034 | +0.024 |

The timing distribution is noisy. The 95th percentile paired difference at the frontage reached 1.059 ms during a large change in baseline draw time. With a 135 m camera traversal in 180 steps, the separate grid update averaged 0.017 ms on desktop and 0.010 ms in the compact configuration. The most expensive single step in that walk took 0.164 and 0.101 ms respectively. The largest four-level relocation measured 0.448 and 0.347 ms. At each of the four lattice boundaries the two overlapping sky and wall packets were read directly from the GPU. All 1,179,648 desktop channel comparisons and 294,912 compact comparisons were identical.

An earlier direct integration in the fragment shader cost 3.74 ms extra at the frontage and 7.72 ms beside the stem. Re-evaluating on terrain vertices reduced that to roughly 0.62 and 1.08 ms. The landed cache preserves the physical calculation while avoiding those per-frame loops.

## Reproduce

Run from the application directory with the project dependencies installed. The numeric tests use Python 3, Pillow and NumPy. Re-fitting the canopy coefficients uses SciPy. Set `OPENMP=no` on a compiler without OpenMP support. The reference can use the CPU or the OptiX executable from `scripts/transport/README.md`.

```sh
S=scripts/estate/ground-light
node "$S/check.mjs"
python3 "$S/canopy.py"
python3 "$S/canopy.py" --fit
bash scripts/transport/rebuild.sh cpu ../work/transport
bash "$S/reference.sh" ../work/transport ../work/estate-reference --cpu
```

Run the following against a Vite server on port 5178. Use `--base` for a different development URL. The ordinary capture test fixes the meter to the baseline exposure and saves a control, an enabled frame and a repeated control. The timing test swaps the receiving shader against a version with the added lighting code removed. It uses GPU elapsed-time queries around the actual terrain and street draws and checks the grid update separately.

```sh
node "$S/verify.mjs" --travel --output ../work/estate-desktop
python3 "$S/masks.py" ../work/estate-desktop
node "$S/verify.mjs" --q 2 --limited --views front,foot,quarter --output ../work/estate-limit
node "$S/verify.mjs" --travel --touch --q 0 --limited --width 896 --height 448 --output ../work/estate-touch
python3 "$S/masks.py" ../work/estate-touch
node "$S/verify.mjs" --travel --timing --count 16 --views front,stem,near,foot,open,quarter --output ../work/estate-time
node "$S/verify.mjs" --travel --timing --count 16 --views front,stem,near,foot,open,quarter --touch --q 0 --limited --width 896 --height 448 --output ../work/estate-time-touch
```
