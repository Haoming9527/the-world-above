# What moves with the linen

From the bed, watch the overlap between the left curtain and the living room floor. The clear band of direct light follows the wandering hem. Light returning from that floor also reaches the pots and the wall. Gathering the panels shifts both parts of the light. On the opposite side of the slider the tripod still shades the fabric.

The [window photographs](photography.md#photographic-reference-study) at Kinuta Terrace informed the change from very bright cloth to darker overlapped folds. All the light data here come from the two simulated panels and the furnished room.

## Separating the two paths

The [moving material](../src/home/fabric.js) supplies the beam transmission used by the [direct-light pass](../src/light/window-filter.js). An orthographic view along the chief ray writes a pair of values, the blocked fraction and its first depth moment. The depth buffer picks the first visible fold. The material already includes loss through the folded return. A receiver reconstructs the mean blocking depth so the linen cannot darken the terrace in front of it. The same fraction attenuates the direct diffuse and specular terms. Opaque objects keep their own shadow maps.

The two-channel map covers an 8 × 3.2 m window plane. Full detail uses 1,280 × 512 texels and compact uses 640 × 256. The footprint grows with the projected solar disc and screen pixel. With the slider, hour and gathering held fixed, wind refreshes the map at up to 30 or 20 Hz. Larger changes force an update. There is no beam pass when the sun sits behind the apartment.

A single scale factor on indirect sunlight had a different problem. Keeping all the geometry fixed and tracing 4,096 paths at each of 20,480 selected sites, the old estimate for spread cloth at dawn missed 54.7% of the reference in relative RGB RMS. Between spread and gathered, averaging the endpoints still missed 25.4% of the halfway response. This is error in reflected sunlight alone, before sky, lamps, direct light and exposure.

## Measuring, tracing and packing

1. Measure mean radiance per unit beam and mean transmission in WebGL against black. Use the same geometry, folds, wind, UV coordinates, absorption and material code as the live view. Each panel and face is separate. Sample two light directions at decimal hours 6.3 and 7.93. For each of three gatherings, sample a 17 × 17 grid of yaw and pitch from −80° to 80°. Encode the four outputs of each of 6,936 measurements as square roots.
2. Check the fitted table at 10,240 other views. Offset both angles by five degrees, advance the wind from 1.625 to 9.62 s, raise the calibration image from 320 to 384 pixels square and add the quarter and three-quarter folds. Weight by solid angle and projected panel area. Across the two faces and measured or interpolated folds, the largest relative RMS was 4.09% for a colour channel and 8.20% for transmission. Maximum absolute relative bias was 1.38%. Encoding alone gave an absolute RMS below 0.000149.
3. Use the measured response at each intersection with a mean fabric surface bounded by the real tracks and a curved edge. A blocked path from the fabric to the collector loses its solar contribution. The remainder of the incoming path sees the world through the cloth. The [transport solver](../scripts/transport/drape.h) shares visibility and scattering paths between three positions and both early suns. The other two solar directions, 11.8 and 17.7, come from the base solve.
4. Reuse the actual [pot and furniture survey](planter-light.md). The additional solve traced 7,540,205,568 primary paths with up to five diffuse bounces. It used 2,048 paths per point with denser passes at the pots, pullover and cushions. Pool the 132,550 records on 43,279 groups of coincident vertices with weights proportional to their path counts.
5. Fit twelve nonnegative intensities at each receiver. Each has an RGB response at each of eight states. Fit the spectra on 49,152 active sites and reserve 16,384 others for checking. Keep one component exclusive to the far collector so a bright morning cannot leak into evening. Each frame, interpolate the spectra between adjacent curtain states and times, then send the four 3 × 3 matrices to the [material](../src/light/panels.js).
6. Use the original sun and auxiliary maps for the first six intensities. Two pages side by side in `fold.webp` carry the other six. The additional image occupies one sampler. Use full-resolution square-root codes rounded to multiples of three and lossless WebP to prevent colour conversion across unrelated coefficients. The [compact filter](../scripts/light/linen/reduction.py) starts with linear area averages and makes five bounded corrections against the actual bilinear reconstruction and squaring. Vertex and rigid garden records retain the original twelve-byte layout, with the remaining six bytes per record collected in a separate tail.

The sky, lamp, mobile object grid and two-sided plant fields keep their base coefficients. Moving cloth and leaves use directional lighting and the local estimate of gathering in their diffuse return. The explicit eight-state solve serves static surfaces and rigid plant parts. A mean sheet cannot reproduce individual wind ripples in the bounce. Interpolation also misses small changes of occlusion between the sampled positions. The direct beam still responds to those ripples.

## Checks against the installed room

The reference for the maps is denoised, full-size linear light. The compact result includes spatial downsampling. Errors below concern the solar component alone. The last column is the largest absolute change in the summed response of any one of the eight states.

| Receivers | Sites | Relative RGB RMS | Change in sum |
|---|---:|---:|---:|
| Full charts | 2,940,746 | 3.17% | 0.63% |
| Compact charts | 2,940,746 | 12.37% | 0.72% |
| Furniture and fixed details | 595,665 | 4.03% | 0.80% |
| Planters and fixed roots | 18,045 | 4.95% | 2.28% |

Chrome on a GB10 read back the installed WebGL values at 16,384 chart points in all eight states. Relative RMS against an independent CPU decode of the shipped files was 0.0000081% full and 0.00177% compact. Across the 60 programs inspected, the highest sampler count was 14 and the highest number of attribute slots was 12.

An independent orthographic camera 255 m away looked through the swinging fabric toward the source. Across four sun angles and five openings, 2,673,062 covered samples per profile tested the shadow. The largest absolute bias in total blocked light was 0.070% full and 0.520% compact. The worst mean absolute opacity differences on covered pixels were 0.01251 and 0.01899 on a zero-to-one scale. Both profiles returned zero blocked light on the exterior side and identical diffuse and specular loss.

## Rebuild

Use Python 3.11 or later, NumPy, Pillow with WebP, OpenCV, the project dependencies and the [development server](planter-light.md). Run from the repository root in a separate terminal. The calibration is needed only if the fabric changes. Keep the checked-in `flax.inc` for a rebuild of the original model. Browser and driver differences can affect the calibration.

```sh
export WORLD_URL=http://127.0.0.1:5178/
export OPENBLAS_NUM_THREADS=1
W=../work/curtains
mkdir -p "$W"
node scripts/light/linen/meter.mjs "$W/samples.json"
RESOLUTION=384 node scripts/light/linen/meter.mjs "$W/check.json" --check
python scripts/light/linen/table.py "$W/samples.json" --check "$W/check.json" --out "$W/flax.inc"
cmp "$W/flax.inc" scripts/transport/flax.inc
```

For a revised calibration, inspect the reported residuals, replace the include with the checked result and rebuild the [tracer](../scripts/transport/README.md). Set `R` to the completed [base apartment bake](planter-light.md) and `EXE` to its tracer. Preserve the uncompressed readings. A fresh `D` holds all curtain work. Run the pilot separately to reproduce the comparison with a single factor. A completed pilot can be inspected again by omitting the executable.

```sh
R=../work/apartment
EXE=../work/transport
D=../work/room-with-linen
python scripts/light/linen/survey.py "$R" ../work/window-pilot "$EXE"
python scripts/light/linen/crossing.py "$R" "$EXE" "$D" --paths 2048
python scripts/light/linen/transfer.py "$R" "$R/finished" "$D" "$D/finished"
python scripts/light/linen/test_reduction.py
python scripts/light/linen/proof.py "$R" "$R/finished" "$D" "$D/finished" --report "$D/proof.json" --sensors "$D/sensors.bin"
CONTROL="$R/finished" node scripts/light/vessels/views.mjs "$D" "$D/views"
CONTROL="$R/finished" TOUCH=1 node scripts/light/vessels/views.mjs "$D" "$D/mobile"
```

The crossing job can resume with `--start N` at a completed block boundary. `--stop N` excludes block N. Its plan verifies the inputs before resuming. The final step checks every point block and transfer digest. To check and install a complete result, use the following commands on a working copy.

```sh
python scripts/light/vessels/install.py "$D/finished" public/light --report "$D/installation.json"
node scripts/light/vessels/check.mjs "$R" public/light
node scripts/light/linen/measure.mjs "$D/sensors.bin"
node scripts/light/linen/measure.mjs "$D/sensors.bin" --touch
node scripts/light/linen/beam.mjs
node scripts/light/linen/beam.mjs --touch
CONTROL="$R/finished" LIVE=1 node scripts/light/vessels/views.mjs "$D" "$D/installed"
CONTROL="$R/finished" LIVE=1 TOUCH=1 node scripts/light/vessels/views.mjs "$D" "$D/installed-touch"
```

Follow with the [compact checks](compact-light.md) and [radiance probe tests](room-light.md). The twelve room files comprise five maps at each resolution, the shared stream and the metadata. A full visit downloads 7,207,920 bytes of apartment lighting, a compact visit 6,352,262 bytes, before any further HTTP compression.
