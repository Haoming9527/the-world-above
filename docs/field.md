# Fine highlights in the walking camera

The lens has to show a pale wire on a dark bank, a glint at a feather and the water between them in the same exposure. It resolves linear light before meter gain, glare, print response, grain and quantization. The walking view uses one persistent pair of RGBA16F targets. Optical close inspection uses the separate pupil model described in the lens notes.

## Reference and scale

The ropework, roof tiles and fine foliage in the [Nikon D800 technical guide, pp. 15–17](https://cdn-4.nikon-cdn.com/en_US/o/Y6wrkA9OU_z04IreazIXl_22UII/PDF/D800_TechnicalGuide_En.pdf#page=17) informed the target. Narrow edges at f/8 retain structure across changes of background. The smaller f/22 aperture also softens the nearby timber. The [four split optical paths in Nikon’s filter diagram](https://nps.nikonimaging.com/technical_info/technical_solutions/d800_d800e_tips/d800e/) inform the independent reference. Widths are camera design assumptions in delivery pixel units. No photographs ship in the scene.

The reference used a one-pixel active gate, split ±0.221 pixel in both axes, with a residual near-axis Gaussian standard deviation of 0.252 pixel. Local frame studies integrated 8 × 8 evenly offset, single-sample native rasters in each of two moving views. The 3840 × 2160 loggia study used 6 × 6. The ordinary films, shadows, water, atmosphere and depth tests ran at the original projection. Subjects stopped only for the reference rays. Display comparisons held exposure, white point, grading and veiling light fixed. Tests reproduced all three original crop images byte for byte before the change. The independent grade reproduced the pre-quantization colour within 0.29 display code RMS of the 8-bit output.

## From a shifted ray to a film cell

Three samples per axis allow three equations. For a displacement x, the weights at -1, 0 and +1 are (s+x)/2, 1-s and (s-x)/2. The sum stays one, and their first moment is -x. The effective variance is s-x². Setting s to the larger of |x| and x²+σ² uses the optical width unless a wider distribution is needed for nonnegative weights. The equation applies separately to each wavelength’s offset. It prevents the movement of the image centre caused by normalizing an undersampled Gaussian. Width varies with field height. At the edge of the field the residual chromatic shift and width increase together.

The rasterizer also integrates coverage. A horizontal, vertical and diagonal aperture sweep in this Chrome host placed the two samples on one diagonal at ±0.25 pixel per axis. Four-sample coverage filled ±0.125 and ±0.375 on each axis. The shader selects width and shift amplitude by the active sample count, with no fixed assumption about sample orientation. Free motion can expose silhouettes after any phase. A cold start and any long frame have to resolve without relying on previous frames.

## Reusing a previous exposure

At an occluding edge the saved depth can differ greatly in metres even when it projects to the same point. The new test projects that difference to the prior film in pixels using the actual camera transform. The independent depth guard and the local radiance bounds still reject unrelated surfaces. Exposure also shortens with parallax across an edge. Fractional interpolation of a previously reconstructed image loses contrast most at a half-cell step. The exposure weight falls with the square of each axis’s interpolation variance during motion. This retains the reflections in moving water and the folds in the visible wing without negative spatial lobes. Independent object motion does not have its own velocity target.


## Reproduction

Use two terminals at the project root. Start the development server with `npm run dev` in the first. The browser harness in the second defaults to its local port. Set `WORLD_URL` to change that address, with a trailing slash. The tests use Chrome and Playwright Core. The Python measurements use NumPy, Pillow and SciPy. The route runs through the game's keyboard and touch controls. The generated images and half-float records go to the specified output directories. Supply a new folder for each run.

```sh
node --test tests/integration.test.mjs tests/samples.test.mjs tests/ray-disagreement.test.mjs
node tests/integration-field.mjs ../camera-impulses
node scripts/optics/native.mjs ../camera-native
node scripts/optics/native.mjs ../camera-native '{"devices":["print"],"reference":6}'
python scripts/optics/negative.py ../camera-native
node scripts/optics/phase.mjs ../camera-motion '{"single":true}'
python scripts/optics/phase.py ../camera-motion
node scripts/optics/resolve-time.mjs ../camera-times '{"devices":["touch","desktop","print"]}'
```

The reference calculation operates entirely on fresh captures. A dense grid renders the original view with subcell offsets in a single-sample framebuffer. A separate edge chart recovers supported coverage positions from 256 translated tests in each of four directions. The first Python command makes an independent sensor integration and checks the scene against it. For a paired study, record a second native walk with the same geometry and clock. A second run may use `"reference":0` to skip the dense grid. Pass both output directories to `negative.py`, with the dense reference first. It checks the camera matrices and time, then compares both resolves using the same light meter and glare.

The pan holds time, subjects, exposure and eye position fixed. Each frame turns about the optical centre. Eight measured exposures follow twelve settling frames. Reprojection onto identical rays uses the camera matrix with fifth-order spline interpolation. The phase study measures temporal variation, fine structure and broad contrast independently.

For an optional paired GPU comparison, place a compatible previous integration module beside the current one under a distinct name. Add `"compare":"/src/optics/previous.js"` to either the phase or timing options. The timing study shares each source plate between independent histories and reverses the order every frame. It records only the resolve draw through EXT_disjoint_timer_query_webgl2 and rejects disjoint measurements. The module itself never enters the application build. A developer’s comparison copy can also be passed as the final argument to `tests/integration-field.mjs` to measure the change in ray position and width.

## Measurement conventions

The contour test uses the second difference along the tangent of the reference image’s strongest fifth of gradients. It measures residual error at the neighbouring positions with bilinear interpolation. The detail column measures the ratio of fine luminance structure, subtracting a low pass of standard deviation 0.84 pixel from each input. Energy compares the mean of the pre-tone, scene-linear luminance to the independent sensor. The remaining columns use Rec. 709 luma weights on the displayed 0–255 codes. The impulse positions sample the centre and four off-axis sites across the three channels. A single injected sample has linear RGB (16, 2, 0.125).

## Validation on the calibrated walk

These comparisons isolate the change to the camera on the same geometry and lighting. Separate repairs to feather interpolation and to some wires came later. Each reference stratum reproduced the same radiance data before and after the camera change on the two native views and the 4K view. The freely running light meter differed by under 0.001 EV. The paired measurements below use one meter value.

| Native region | Luma RMS before → after | Contour before → after | Fine detail after, relative to reference | Mean energy error after |
| --- | ---: | ---: | ---: | ---: |
| 499 × 1080, landing roof | 10.05 → 9.14 | 21.62 → 19.09 | 0.957 | −12.15% |
| Low stone wall | 16.68 → 14.27 | 31.09 → 28.59 | 1.031 | −0.94% |
| Planter boxes | 11.16 → 9.92 | 25.84 → 23.81 | 0.998 | +0.27% |
| 1920 × 1080, whole bird | 3.91 → 3.51 | 11.77 → 10.12 | 1.033 | +0.84% |
| Crown edge | 6.94 → 5.65 | 23.14 → 18.34 | 0.995 | −0.42% |
| Tail | 4.50 → 3.92 | 13.70 → 11.18 | 1.100 | +1.40% |
| 3840 × 2160, whole bird | 3.41 → 3.04 | 8.77 → 7.88 | 1.054 | +0.12% |
| Head | 4.49 → 3.94 | 12.17 → 10.33 | 1.035 | −0.41% |
| Tail | 4.18 → 3.46 | 11.43 → 9.96 | 1.092 | +0.58% |

The landing roof crop includes the sun track on water. The peak rose from 32.66 to 38.73 in linear light, close to the reference’s 38.87, but adjacent very bright ripples remain undersampled. The lower lip alone averaged 0.2214 compared with 0.2201 in the reference. A separate gangway crop held one of the most persistent errors. Its contour value improved from 24.32 to 23.11, while luma RMS rose from 11.11 to 11.29. See the [subsequent gangway measurements](rail-footprint.md) for the projected width of the glass seat and the folded steel beneath it.

The impulse test used five chart positions, three channels, nine phases including a centred start and four framebuffer profiles. The fractional energy error in all 540 measurements stayed below 0.00091, including half-float conversion. The largest residual centroid distance dropped from 0.24831 to 0.00032 pixel. All measured weights were nonnegative. The displaced profiles broaden at some phases to satisfy that constraint.

### Stability in a turn

Each entry is RMS variation per ray, in display codes before → after. The heading gives the angular step in centre pixels per frame. These patches cover the lower landing and the loggia view with the moving craft held fixed for the test.

| Coverage | Stationary | 0.53 | 2.08 | 5.65 |
| --- | ---: | ---: | ---: | ---: |
| Four, desktop | 1.67 → 1.46 | 1.92 → 1.74 | 2.15 → 1.93 | 2.61 → 2.33 |
| Two, compact | 4.30 → 2.98 | 4.58 → 3.37 | 5.07 → 3.98 | 6.15 → 4.83 |
| Single, compact | 5.57 → 4.77 | 5.75 → 5.05 | 6.16 → 5.47 | 7.48 → 6.64 |

Broad contrast varied by under 0.45% across these pairs. Fine texture softened in the turn. At 0.53 centre pixel per frame, high-frequency RMS in the compact patch fell from 10.35 to 8.94. The stationary scene’s full landing crop measured 9.20 against a reference of 9.75. Thin details projected onto the same pixel still depend on phase and on each device’s coverage pattern.

## Runtime cost

Chrome on an NVIDIA GB10 ran 96 paired GPU draws at each resolution after 16 settling frames. Both histories received the same source and the order alternated. The median paired difference is computed on the individual pairs. These are costs of the full-screen resolve only. Compact uses mobile emulation on the same desktop GPU.

| Render size | Coverage | Earlier median, ms | Current median, ms | Current P95, ms | Median paired change, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 499 × 1080 | 2 | 0.07819 | 0.07371 | 0.07536 | −0.00469 |
| 1920 × 1080 | 4 | 0.28246 | 0.26699 | 0.30585 | −0.01586 |
| 3840 × 2160 | 4 | 1.09654 | 1.03126 | 1.19650 | −0.06382 |

Each exposure uses one draw, nine current texture reads and up to five previous image reads. The same two full-resolution half-float history buffers remain allocated. The field solution replaces the Gaussian exponentials with products, sums and bounded weights. The package adds no runtime assets. Reproduce the paired measurements with a compatible earlier module and the same browser, device and graphics drivers.

```sh
node scripts/optics/resolve-time.mjs ../paired-resolve '{"devices":["touch","desktop","print"],"pairs":96,"compare":"/src/optics/previous.js"}'
```

The same change also softened some stationary details. In the opening view from the bed, fine luminance RMS fell from 3.280 to 3.182 (−2.98%) while broad contrast rose 0.002%. In the sunlit floor patch the changes were −4.62% and −0.028%. For this comparison the fine signal subtracts a Gaussian of standard deviation 0.84 pixel. Broad contrast is the standard deviation after a 1.8 pixel Gaussian. The tradeoff was clearest on the timber. The narrow highlights and moving edges above made the wider response worthwhile.

The separate 100-ray full-screen interior test at 1920 × 1080 measured RGB RMS errors of 1.411 at the bed, 1.355 at the rail, 0.592 near the furniture and 0.702 facing inward. The corresponding single-sample errors were 4.088, 4.402, 1.745 and 2.138. The production build passed both approaching walks. The compatibility checks reached the bed, rail, square and pier on compact and desktop profiles using logarithmic depth.

```sh
node tests/footprint.mjs ../camera-room '{"n":10,"variants":{"live":{}}}'
```

## Sampling small displays

The [display controller](../src/view/performance.js) can now give the scene a finer raster than the output pixels. This matters at an oblique railing, where a few stationary coverage positions on one diagonal miss parts of the wood or the foot resting on it. A comparison with four coverage samples alone improved the perched bird but left much of the staircase in the brightest rail, pier and crossing.

The extra work applies to touch layouts on Lite and Balanced, on a normal half-float context reporting at least 8 GB and six logical processors with both two and four shared coverage samples available. On the 390 × 844 CSS test the scene uses 749 × 1620 four-sample pixels. The image, UI, lens history and reprojection still use 499 × 1080. No extra view of the world is drawn. Lite caps these allocations at 1,310,720 scene pixels, Balanced at 1,572,864. A timing deficit takes away the extra scene density as well as reducing the output resolution. Below 1.16 times the display density the renderer uses the native path. The same native path handles unknown memory, low-memory devices, unsupported multisampling and context recovery.

For each axis the [filter](../src/optics/integration.js) gathers four samples around the ray in scene coordinates. It is a cubic B-spline for a variance of one third of a square scene pixel. For other widths, let *f* denote the centre within the source cell and *v* the required variance after allowing for the raster coverage. The two outer weights sum to max(0, (*v* − *f* (1 − *f*)) / 2). The inner weights follow from the centre of mass and the unit total. Limiting the third moment keeps all four contributions positive or zero. The centred width on the final sensor is 0.458 pixel with the same off-axis increase as before. The eight ray offsets cover 75% of a scene pixel on this path. At display density the previous three weights per axis still apply.

A WebGL pinhole comb isolated all sixteen taps in 648 tests across RGB, phase, position, orientation and pitch. Maximum energy discrepancy was 0.00073, maximum centroid error 0.00013 pixel. Every measured weight was nonnegative. The geometry and lighting were held fixed while checking the scene below. The underlying 64-ray reference arrays were identical. Each comparison uses the same exposure, white balance and veiling light. The normal automatic meter changed by 0.00394 EV.

| Patch in the 499 × 1080 walk | Luminance RMS before → after | Contour before → after | Fine detail relative to 64-ray reference |
| --- | ---: | ---: | ---: |
| Sparrow | 9.89 → 5.07 | 16.56 → 9.90 | 0.966 |
| Feet | 10.07 → 5.95 | 18.37 → 13.56 | 0.992 |
| Upper rail | 8.20 → 4.62 | 9.95 → 6.35 | 0.982 |
| Vertical post | 8.38 → 5.64 | 14.99 → 8.61 | 1.027 |
| Bridge landing | 13.32 → 10.12 | 30.42 → 16.94 | 0.917 |
| Shelter roof | 8.80 → 6.33 | 18.06 → 13.04 | 0.965 |
| Pontoon | 9.92 → 6.99 | 19.40 → 13.85 | 0.928 |

At a 0.53 pixel per frame pan, registration on corresponding rays reduced standard deviation from 2.78 to 1.55 display levels on the bird, 4.38 to 2.15 at the bridge entrance and 4.04 to 2.48 at the roof. At 5.65 pixels per frame, the roof changed from 6.06 to 3.98. The feet can still merge with the narrow highlight. The rails at the bridge remain slightly soft. This procedure tests camera movement across a fixed world. Independent motion and the water require separate tests.

The memory ledger on a 414 × 896 CSS touch layout at DPR 2.75 measured 874.52 → 935.35 MiB for the first draw and 880.02 → 940.85 MiB on the balcony. Both runs peaked at 1482.80 MiB in Ultra. Two complete changes to Ultra and back to Lite left final Lite allocations within 0.86 MiB of the first Lite return. No additional shader program appeared on the trip outside the requested quality changes. Measurements use desktop Chrome with touch emulation on the GB10. A physical handset can have tighter bandwidth and thermal limits.

### Repeat the checks

```sh
node --test tests/samples.test.mjs tests/adaptive.test.mjs
node tests/area.mjs
node tests/integration-field.mjs ../scratch/native-impulse
node scripts/optics/native.mjs ../scratch/existing '{"devices":["touch"],"upper":true,"native":true}'
node scripts/optics/native.mjs ../scratch/filtered '{"devices":["touch"],"upper":true}'
python3 scripts/optics/negative.py ../scratch/existing ../scratch/filtered
node scripts/optics/phase.mjs ../scratch/rays-before '{"devices":["touch"],"native":true}'
node scripts/optics/phase.mjs ../scratch/rays-after '{"devices":["touch"],"single":true}'
python3 scripts/optics/phase.py ../scratch/rays-before ../scratch/rays-after
node tests/argon.mjs
node scripts/visitor/optics.mjs --compact --original-phase
node scripts/visitor/optics.mjs --compact
```

Use a new directory for each series. The native control selects the original paired profile on compatible hardware. The reference grid always uses the delivered raster and the original camera. On a finer raster the chart saves only the resolved frame at delivery size. Read the scene size from `status.json`. For the memory comparison, run the [memory ledger](memory.md) with `PROFILES=touch FRAMES=4 ASSERT_WARM=1` against each production bundle.
