# Close focus

The lens operates during close inspections. The visitor can lean over a ledger, magnify its handwriting and step back without changing walking visibility. At the young Snyder pear, the camera focuses on the anthers. The petals, leaves, supporting cane and distant grass each produce a different blur circle.

## Photographic target

The crossing stems, flower and point lights in [H. H. Nasse’s *Depth of Field and Bokeh*, pages 33–34](https://lenspire.zeiss.com/photo/app/uploads/2022/02/technical-article-depth-of-field-and-bokeh.pdf#page=33) show why a foreground silhouette expands over its background. Distant points broaden into images of the entrance pupil. The mushroom and insect photographs in [JuriaanM’s Nikkor 35 mm f/2.8 field test](https://phillipreeve.net/blog/nikon-nikkor-35mm-f-2-8/) informed the transition from fine texture through sloping surfaces into soft vegetation.

[GPU Gems 3, chapter 28](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-28-practical-post-process-depth-field) discusses a practical foreground approximation. [AMD’s depth of field overview](https://gpuopen.com/manuals/fidelityfx_sdk/techniques/depth-of-field/) discusses tile bounds and separate foreground and background fields. These are study references. The lens, shaders and validation scenes are original project code. The public world contains no photographs or external textures from this study.

## Prescription

The camera uses Three.js’s 35 mm film gauge. Its gate height `G` changes with the viewport aspect ratio. For an uncropped projection the sensor lies at distance `B = G × P[5] / 2`, where `P` is the current projection matrix. Distances `S` to the focus plane and `Z` to a visible surface are axial metres. All other physical lens dimensions here are millimetres.

```text
focal length     f = B / (1 + B / (1000 S))
pupil diameter   D = f / N
circle radius    r = H Bcrop D (1/S − 1/Z) / (2000 G)
```

`N` is the f-number and `H` is framebuffer height. The signed radius is in full-resolution pixels. A foreground surface produces a negative value. Pinching crops the image, so only `Bcrop` follows the extra magnification. At 1920 × 1080 the pear inspection resolves a 54.91 mm lens at f/8 focused 254.23 mm away. An infinitely distant point would cover a disk of radius 51.9 pixels.

An inspection may supply `optics: {distance, fStop}` or `optics: {point, fStop}`. Distance is measured from the inspection eye along its original aiming direction. A point is a world vector or a function returning one. During the approach, pan and return, the renderer reprojects that same anchor onto the instantaneous camera axis. It eases the aperture on entry and retraces that curve on exit. The automatic meter and white balance still use the original light field, which avoids an exposure jump during focus changes.

The default applies to subjects within 2.05 m with limited panning. Use `optics: false` to disable it. Walking, free flight and the telescope bypass the effect.

## Light transport and cost

1. Compose surface radiance, local contact shading and clouds in linear HDR. Decode the real reversed or logarithmic depth and store the signed radius in spare alpha.
2. Split each two-by-two source block into premultiplied layers. A guide stores radius integrals and coverage so fine branches stay distinct from the grass behind them.
3. Reduce coverage to 16 × 16 pixel bounds and dilate by the local projected pupil.
4. Gather the visible layers with a deterministic spiral over the aperture. The mip footprint follows the spacing between samples. Account for the portion of the aperture that each layer occludes.
5. Reconstruct small circles at full resolution and composite before the normal exposure, glare, tone and grain pass.

There are five additional draws while active. A one-time warmup prepares the shaders during loading. Desktop browsers with a fine hovering pointer and no touch contacts allocate at the display resolution on tiers 2 and 3 up to 3,145,728 pixels. Other supported configurations warm at 8 × 8 and allocate at full resolution on first use. Tier 0 and devices lacking floating-point attachments or four draw buffers bypass the effect. Tiers 1, 2 and 3 take up to 21, 40 and 68 samples per layer. The working textures use about 49 MiB at 1080p and 196 MiB at 4K. Switching to tier 0 releases their full-size allocations. Very large radii soften toward a cap of 36, 96 or 144 pixels by tier.

The bee’s membrane transmits light from the scene behind it. Its extra draw, active only nearby, records axial distance in the HDR scene alpha channel. It preserves the actual colour blend and opaque depth used by water and contact shadows. The depth estimator uses this value when a whole pixel is covered. Other clear surfaces generally retain the depth of the transmitted view.

### Limits

This single-view reconstruction estimates hidden radiance from nearby visible samples. Narrow foreground objects can reveal the wrong detail where a large area behind them is entirely hidden. Two overlapping transparent layers at different depths cannot be reconstructed independently. The defocus kernel assumes an ideal round pupil. The [collector response](photometry.md#lens) adds an approximate diffraction term for strong light and the [walking camera](field.md) accounts for lateral colour.

## Reproduction

Run the following from the project directory with the Vite server active. The browser checks use `WORLD_URL` or the default `http://127.0.0.1:5178/`. Set `CHROME` if necessary.

```sh
node --test tests/optics.test.mjs
node scripts/optics/check.mjs
SAMPLES=1 node scripts/optics/compare.mjs first-pear,tree-38,journal
WIDTH=1920 HEIGHT=1080 SAMPLES=227 BENCH=85 OUTPUT=../pupil-comparison node scripts/optics/compare.mjs first-pear,tree-47,pear-cluster,old-graft,tree-38,orchard-index,archive-book,journal,from-mei,breakfast
```

The unit suite independently refracts marginal rays and checks pan, zoom and reversal. The GPU chart compares analytic ray intersections over 513 points on the iris. With a prescribed 12 px radius the measured far and near disk radii were 11.92 and 11.85 px. The focused edge differed by at most one 8-bit level. The same chart passed with logarithmic depth and an odd-sized framebuffer.

The scene check freezes time and renders the actual geometry from independent points on the pupil. Off-axis frusta hold the focal plane stationary. The test averages linear light in 32-bit floating point, then uses the application’s presentation pass. This diagnostic requires float blending. Setting `SAMPLES=1` tests the central pinhole. At 1280 × 720 all three pinhole controls matched the ordinary sharp render exactly.

### Measured comparison

The following run used Chrome WebGL 2 on an NVIDIA GB10 at 1920 × 1080, quality 2. RMS is measured over all displayed RGB channels on a 0–255 scale against 227 sampled views. Timings compare the medians of 85 interleaved GPU timer pairs for the display pipeline alone. They exclude rendering the world and generating the reference.

| Subject | Pinhole RMS | Lens RMS | Added GPU ms |
|---|---:|---:|---:|
| First pear with bee | 23.87 | 3.32 | 1.10 |
| Snyder 47 | 18.83 | 2.04 | 0.81 |
| Pear cluster | 28.82 | 3.02 | 0.95 |
| Old graft | 15.54 | 1.88 | 0.80 |
| Amberfall 38 | 15.94 | 2.06 | 0.71 |
| Orchard guide | 4.76 | 1.62 | 0.58 |
| Observation book | 0.40 | 0.38 | 0.54 |
| Journal | 1.02 | 0.85 | 0.63 |
| Mei’s note | 1.98 | 1.09 | 0.62 |
| Breakfast | 2.47 | 1.30 | 0.70 |

The first active frame can cost more when a device defers texture allocation. At 1080p a separate cold-start test measured 43.9 ms for the first frame after a small warmup. At the same size the desktop allocation policy reduced this to 1.23 ms. A touch-enabled 1366 × 1024 browser and a 2480 × 1440 desktop browser both retained the 8 × 8 warmup. These figures describe the test system. The touch tests used browser emulation and cannot establish performance on physical phones or tablets.

The live controls were exercised on desktop with E, the scroll wheel, drag and Escape. Touch tests used tap, two-contact pinch, drag and tap to return in both orientations. A separate motion sweep entered nine inspections from positions within reach, panned, zoomed to 2.51× and returned to each starting pose. Across all nine runs the theoretical circle radius retraced the entry curve within 0.000001 pixel.

## Sampling a moving view

The walking lens keeps the full depth of the world legible. Each display cell has extent in two dimensions. A single central ray can skip a whole tripod leg or land on the brightest part of a water ripple. The [Nikon D800 filter diagram](https://nps.nikonimaging.com/technical_info/technical_solutions/d800_d800e_tips/d800e/) shows the separation of light in perpendicular directions before it reaches the sensor. The comparison program uses four offsets around each cell to test this effect. The separation is a design choice for this camera.

The live implementation in [integration.js](../src/optics/integration.js) samples eight balanced positions over successive frames. Its spatial filter works in linear light. It projects a ray through the previous eye and samples five bilinear groups with Catmull–Rom weights. The interpolation keeps depth independent of coloured ringing. Travel and change in depth limit the amount of previous light admitted. A line clip in square-root radiance keeps thin highlights close to the current neighbourhood.

At a boundary the near and far depths can disagree even when both views contain the same surface. The renderer projects both ends of that interval into the old camera and checks how far apart they land. A pure rotation keeps both depths along the same ray. Stepping around a door jamb can reveal several pixels of new background. Stale information is rejected in the latter case. A cut, resize or close-focus inspection clears the history.

[Amortized supersampling](https://www.hhoppe.com/proj/supersample/) and [Yang, Liu and Salvi’s survey of temporal antialiasing](https://www.leiy.cc/publications/TAA/TemporalAA.pdf) inform this implementation. Independent motion of a leaf, highlights in glass and ripples can exceed a single depth-based prediction. The colour and decay tests reduce persistence. They cannot infer hidden surfaces.

### Two independent measurements

The first experiment renders 100 actual positions on a 10 × 10 stratified grid with balanced offsets of ±0.221 pixel. It sums the scene, clouds, water and contact lighting in 32-bit linear light before the display transform. The reference uses the same fixed time and automatic meter. The second experiment moves the camera by 0.00046 radian per frame without advancing the weather, inhabitants or light. An independent perspective warp returns ten successive frames to the initial ray directions. Both runs below used 1920 × 1080 in Chrome at tier 3 in the first review build.

| Position | Single sample mean absolute error | Live mean absolute error | Single sample RMS error | Live RMS error |
| --- | ---: | ---: | ---: | ---: |
| Bed | 1.157 | 0.344 | 4.560 | 1.386 |
| Balcony | 1.833 | 0.514 | 4.420 | 1.394 |
| Table | 0.666 | 0.200 | 2.071 | 0.562 |
| Facing inside | 0.638 | 0.236 | 2.049 | 0.643 |

Each entry above compares all RGB channels against the 100-sample reference on a 0–255 scale. The next values are the RMS variation of luma in the rotating view after alignment. The last column checks that broad contrast survives the change. The window bar remained the most difficult of these regions.

| Patch | Single sample | Spatial filter | With history | Broad contrast, single → history |
| --- | ---: | ---: | ---: | ---: |
| Leaves | 6.246 | 3.964 | 2.003 | 66.551 → 65.516 |
| Rug | 3.032 | 2.179 | 0.782 | 37.024 → 36.851 |
| Window bar | 7.105 | 4.892 | 4.057 | 64.527 → 63.290 |
| Shore | 3.561 | 2.946 | 1.765 | 43.373 → 43.408 |
| Bridge | 7.291 | 5.567 | 2.002 | 47.549 → 48.760 |
| Water | 5.871 | 4.648 | 1.841 | 14.755 → 14.732 |

Run with the development server active and Python with NumPy and OpenCV. The 32-bit reference requires EXT_float_blend.

```sh
node --test tests/integration.test.mjs
node tests/footprint.mjs ../reference-pixels '{"n":10,"variants":{"live":{}}}'
node tests/integration.mjs ../turning '{"q":3,"frames":10,"full":true,"variants":["raw","spatial","film"],"only":["bed","rail"]}'
python scripts/optics/pan.py ../turning
```


### Watching the landing while turning on a phone

The gangway is a harder case than the broad river glitter. A single dark member can share a pixel with bright reflected sunlight several metres behind it. In [samples.js](../src/view/samples.js) the renderer queries support for the exact framebuffer formats. High and Ultra use four samples when possible, then two. On Lite and Balanced the renderer uses two only if the browser reports at least 8 GB of memory and six logical processors, and both attachments support two samples explicitly. Otherwise these tiers use the temporal filter alone when floating point is available.

The current [walking camera](field.md) matches the offset amplitude and central width to the active raster footprint. Four coverage samples use 90% of a pixel's sampling span and a central width of 0.391 pixel. Two use 57% and 0.414 pixel. The single-sample fallback uses the full span and 0.49 pixel. At 30 Hz these two tiers preserve more history for a surface that projects into the same place. Frame time over 1/30 second counts fully against the persistence budget.

The earlier measurements below used an 82% span with a 0.317 pixel central width for two coverage samples and a 0.399 pixel width for the fallback. An emulated touch moved the camera toward the balcony for 116 steps at 30 Hz. The test locked the light meter there and turned 0.000816 radian per frame. For each of ten views a separate render accumulated 64 stratified rays in linear light. This table gives the RMS error from that reference in 8-bit RGB levels. Change measures the RMS difference between the errors of consecutive frames.

| Region | Single ray | Prior filter | Earlier fallback | Earlier two-sample filter |
|---|---:|---:|---:|---:|
| Entire frame | 8.84 | 4.15 | 3.82 | 3.60 |
| Gangway | 40.07 | 21.94 | 20.96 | 14.32 |
| Rail | 13.88 | 4.92 | 4.05 | 5.20 |
| Gangway change | 37.75 | 24.41 | 21.65 | 15.54 |
| Rail change | 10.97 | 5.14 | 4.29 | 4.60 |
| Median GPU time per frame, ms | 5.14 | 5.26 | 5.46 | 5.87 |

The tradeoff is a slightly softer nearby rail and about 12.3 MiB of additional multisample attachments at 499 × 1080. These measurements used Chrome with a 390 × 844 CSS viewport at DPR 2 on an NVIDIA GB10 desktop. They measure this optical path and offer no estimate of a phone GPU's speed.

```sh
node tests/harbour-lens.mjs ../scratch/boarding '{"n":8,"frames":45,"captures":10}'
python scripts/optics/berth.py ../scratch/boarding
```

