# Handwoven wool at Tamarind 17D

Lian’s larger rug measures 2.760 × 2.678 m before the end ties. The bedside rug measures 1.126 × 1.562 m. The two use different dye rhythms and the same cotton warp. The low breaks in the edge follow changes in take-up, old folds, and the walking line between bed and door.

## Observation and authorship

The rounded overcast edging and cotton tied in small groups follow the close images of [Ravel Stripe at Maine Cottage](https://www.mainecottage.com/products/ravel-stripe-blue-handwoven-wool-rug). The light around a chair leg comes from the same reference. A [photograph of bound wool](https://i.etsystatic.com/17817506/r/il/aefd57/7743404395/il_1080xN.7743404395_inbh.jpg) shows the change in yarn pitch across the return. This [striped dhurrie](https://a.1stdibscdn.com/handmade-cotton-area-flat-weave-rug-6x9-tan-and-white-striped-indian-dhurrie-for-sale-picture-7/f_96602/f_389877421711278808798/IMG_20220614_182737_master.jpg) shows low angular ridges retained after folding.

These photographs were studied for construction. All geometry, dye patterns, relief and light transfer maps in this component are original project work. The deliverable contains no imagery from these sources and uses the same licensing as the surrounding project.

## Support and light

The table and chair have eight stationary pads. The solver reads each bearing radius from the rendered woodwork, inserts rings beneath the contact, and tapers into uncompressed wool. The pressure field reduces the local yarn slope and roughness. The room irradiance charts sample the resulting triangles and the moving lower-leg shadow uses each pixel’s own elevation.

Each rug has a return swept from its top boundary to a fitted underside. The yarn generator ties several ends into each knot, relaxes the bent cords and lays them across the boards and earlier strands. The geometry is static. It includes compression and fold memory but makes no attempt to simulate a visitor’s footsteps deforming the carpet.

One relief tile models 80 warp ends and 96 weft picks in a 307.2 × 284.16 mm repeat. Two channels encode surface normal components and a third encodes slub variation and interstitial visibility. A separate per-rug dye texture follows the distorted coordinates of the warp.

Individual cords are finer than the main directional shadow map. A single additional red-channel sampler holds their projected coverage at five incident slopes along the morning collector path, plus the small-scale correction to the room’s indirect field. The latter integrates 96 cosine-weighted directions, accounting for warm return from the cotton and the visibility already present in the room solution. The outer profile is stored as a moving contour so its shadows slide continuously on both the floor and the loose ends. There are no extra passes. On a renderer reporting fewer than 13 texture units this small-scale correction is disabled and the principal room shadows remain active.

## Reproduction

Use the installed Node dependencies and a Python environment with NumPy 2.4.6, SciPy 1.17.1, Numba 0.68.1 and Pillow 13.0.0. From the project root run the following checks. Generating into a new temporary directory avoids changing the shipped files.

```sh
OUT=$(mktemp -d)
python scripts/light/rug/weft.py --out "$OUT"
python scripts/light/rug/nap.py --check --out "$OUT"
for NAME in oat.jpg ends.jpg ends-s.jpg
do
  cmp "public/loom/$NAME" "$OUT/$NAME"
done
node scripts/light/rug/check-rugs.mjs
```

Changing the geometry, the furniture transforms or the dye calibration also requires repeating the apartment transport solve. A change to the drape, tie positions or solar schedule additionally requires regenerating the morning transfer map.

## Measurements

The two rugs use four colour draws with 109,816 vertices and 197,572 triangles in total. Their depth geometry shares the room’s consolidated shadow draws. Each client fetches the 301,569-byte weave tile and one transfer image. The full 2,048 × 2,032 version is 748,957 bytes. The compact 1,024 × 1,016 version is 238,324 bytes. The transfer occupies one red channel in GPU memory.

The contact checks use the real furniture meshes and independent vertical rays. At all 312 bearing vertices and 3,072 support samples, maximum separation was below 0.001 mm. Eighteen to thirty millimetres beyond the felt edge the wool stands 2.40 to 5.02 mm higher. Mesh intersection tests confirmed 484 knots fixed to the binding and all 1,930 individual cords fixed to their own knots. All faces have positive area. All chart triangles face upwards.

The full transfer’s mean decoded silhouette error was 0.178 mm and its 95th percentile was 0.476 mm. The compact figures were 0.255 and 0.653 mm. These errors measure the two profiles along the run of the binding, excluding the corners where both intersect. Interpolating the finer cotton coverage at intermediate sun positions had a mean absolute error of 0.077 on affected texels before compression. The small strands use four-sided tapered sections. The simulation allows soft compression where yarns cross and does not model each fibre or solve inter-thread friction.

Both opening walks reached the balcony at z −6.169 m with the new room solve and no WebGL or asset errors. The tests ran headless Chrome on an NVIDIA GB10 using ANGLE and OpenGL. Touch emulation checks the compact path and simulated input on that GPU. It does not measure phone hardware. The moving transfer needed 11 total samplers on the boards and eight on the cotton. A synthetic 12-unit limit also rendered successfully through the fallback.

```sh
WORLD_URL=http://127.0.0.1:5178/ node tests/opening.mjs "$OUT/walk"
WORLD_URL=http://127.0.0.1:5178/ COUNT=24 PICTURES=1 node scripts/light/rug/nap-perf.mjs "$OUT/gpu"
WORLD_URL=http://127.0.0.1:5178/ TOUCH=1 COUNT=24 PICTURES=1 node scripts/light/rug/nap-perf.mjs "$OUT/gpu"
```

Each row has 24 alternating pairs from the same frozen view. GPU elapsed queries bracket only the board and cord draws at the main camera. The control takes the sampler fallback on identical geometry. The final column is the median of paired differences. It can differ from subtracting the two medians.

| Profile | Pose | Control ms | Transfer ms | Paired change ms |
| --- | --- | ---: | ---: | ---: |
| 1920 × 1080 | Waking | 0.263 | 0.361 | +0.097 |
| 1920 × 1080 | Standing | 0.274 | 0.438 | +0.166 |
| 1920 × 1080 | Beside the cords | 0.344 | 0.559 | +0.216 |
| 499 × 1080 | Waking | 0.073 | 0.064 | −0.008 |
| 499 × 1080 | Standing | 0.049 | 0.092 | +0.044 |
| 499 × 1080 | Beside the cords | 0.080 | 0.108 | +0.028 |

The compact waking difference falls within the observed variation. These measurements isolate the moving correction. They exclude the shared depth pass, startup work and the rest of the frame.
