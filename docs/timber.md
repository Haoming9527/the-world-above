# Oil and contact on the apartment timber

A narrow light path through the open slider crosses 290 individual staves. Much of the visible contrast in that path comes from near-grazing reflection. At the wake-up view, a WebGL readback found that 77.8% of the scene-linear luminance from the visible floor came from direct specular reflection. In the region above display luma 200/255 it accounted for 94.8%. A change to diffuse colour alone has little effect there.

## Finish and reference

The target is a pale oil-wax finish on fairly well kept boards. The daylight around the [sill and chair at Kinuta Terrace](https://normcph.com/wp-content/uploads/2023/12/NORM_ARCHITECTS_KINUTA_TERRACE_WEB_11-1.jpg) is a useful photographic reference for the balance between a broad window reflection, legible grain and darker cross-light. The [National Wood Flooring Association](https://woodfloors.org/problem-prevention/) describes across-grain changes associated with moisture. [Osmo's floor care guide](https://osmouk.com/pdf/floor-care.pdf#page=31) informed the local treatment of high-traffic areas. [Carl Hansen & Søn](https://www.carlhansen.com/en/en/maintenance/wooden-furniture) and [PP Møbler](https://pp.dk/workshop/glue-and-surface-treatment/) informed the finish on furniture, particularly frequent handling and re-oiling on the tabletop. The coefficients below are authored estimates for this fictional home. The references contributed no image pixels.

The original scanned albedo, normal and roughness maps retain their physical scale and grain coordinates. `src/home/timber.js` uses the installed joint bounds to give each cut a stable tone, oil uptake and shallow curved face. The key is shared with `src/light/export.js` so the mean albedo used for diffuse reflection from each individual board follows the live surface. Quantisation to integer millimetres keeps the offline and GPU keys in agreement. The area-weighted factors in linear RGB over 66.516678 m² of nominal coverage are 1.00638, 1.00828 and 1.01067.

Across a board of width *w*, let *u* run from −1 to 1. Along its length *l*, let *v* run from −1 to 1. The shallow relief in metres is

```
h = (u² − 1) (cup + taper v)
dh/dx = 4 u (cup + taper v) / w
dh/dz = 2 taper (u² − 1) / l
```

Both long edges have zero relief. The observed middle offset spans a 0.386 mm hollow to a 0.160 mm crown. Maximum absolute gradient is 0.00974. This profile perturbs the live reflection and direct-light normal. The support plane, physical gaps, real timber bevels and shadow geometry are unchanged. The field fades on the sloping arrises.

## Accumulated contact

`scripts/light/timber/build.py` traces 8,860 slipper contacts on seven routes between the threshold, bed, table and window. The weighted heel and forefoot pressures use different centres and footprints. The two rug footprints protect their substrate. The finish dries and is renewed differently near the doors and saucer rims. The table stores a separate local field for handling the rounded edge, wiping the crown along the grain and setting down a saucer. The seat arms receive uneven pressure from palms and thumbs. The polished areas have lower roughness and less pronounced pore relief. Drier areas have a broader specular lobe.

A single signed grayscale map stores these fields, with 128 neutral and positive deviation representing burnishing or fresh oil. The full atlas is 2048 × 1536. Its floor region spans 8.54 m at 5.56 mm pitch. The rotated table area spans 1.216 × 0.696 m at approximately 1.36 mm pitch. The chair area spans 0.808 × 0.876 m. Hardware filtering handles the doubled pitch at compact quality. The atlas uploads as R8 with mipmaps, about 4 MiB or 1 MiB. The full and compact WebP deliveries are 123,500 and 50,614 bytes. One shared texture unit and no additional vertex attributes or draw calls are needed.

The local age field is fixed in the original geometry's coordinates. Changes to traffic, rug dimensions, saucer locations or furniture require a corresponding edit to the generator. Only the per-stave mean tint participates in the global illumination solve. Millimetre-scale scratches and local handling affect the live BRDF. There is no accumulated simulation of the visitor's own steps.

## Rebuild and verify

Use the [apartment prerequisites](planter-light.md). From the application root run the following before rebuilding the room lighting.

```sh
python scripts/light/timber/build.py
python scripts/light/timber/check.py
node scripts/light/timber/check.mjs
```

The Python check regenerates the uncompressed field and reads both WebP files. Measured red-channel RMS errors are 1.39 and 1.74 code values out of 255. At full quality the mean film is +0.532 on the main route, +0.002 under the rug and −0.322 near the wet sill. The leading table lip reads +0.686 against +0.074 on the rear arc. The main palm region reads +0.513 against +0.021 near the back. The Node check constructs the architectural shell, measures area and slope, tests the analytic gradients against a finite difference, verifies 31,320 exported triangle pigments and compares all four key bytes of every board in WebGL 2 to the offline calculation.

Start the local project as described in the apartment guide. Set `WORLD_URL` for a port other than 5178. Paired frames share the same scene, light cache, camera, exposure, image size and geometry. The control disables the live film and relief on the three materials. The reflected contribution from the baked mean tint remains common to both frames.

```sh
node scripts/light/timber/views.mjs ../work/timber/full
TOUCH=1 node scripts/light/timber/views.mjs ../work/timber/compact
node scripts/light/timber/readback.mjs
node scripts/light/timber/timing.mjs ../work/timber
TOUCH=1 node scripts/light/timber/timing.mjs ../work/timber
```

The ten pairs include waking, kneeling, crossing the reflection, looking back from the sill, inspecting a chair arm and viewing the table in grazing and late light. Each pose must clear the apartment collision geometry. All three programs are checked for texture and attribute limits. The readback uses a floating-point target to isolate direct specular power and surface roughness across the same floor pixels in both passes. The timing check compiles a separate program without the field and alternates execution order in 32 pairs, using `EXT_disjoint_timer_query_webgl2` around only the three affected draws.

At the 1920 × 1080 wake-up view before the textile update, 561,447 matched floor pixels gave a mean roughness of 0.4319 before and 0.4314 after the live finish. Standard deviation increased from 0.0162 to 0.0313. Direct specular share changed from 77.8% to 77.4%. These observations describe this camera and time of day.

The isolated timber measurement used Chrome 159.0.8154.112 on a single NVIDIA GB10. Each row is the median across 32 pairs. The last column is the median within-pair difference, so it can differ slightly from the difference of medians. The compact run uses touch emulation on the same desktop GPU. The figures cover the affected material draws with the draped rug and edge transfer in both passes. Affected programs used nine vertex attributes and 10–11 combined sampler slots.

| Image and pose | Prior | Oil finish | Paired change |
|---|---:|---:|---:|
| 1920 × 1080, bed | 0.240 ms | 0.347 ms | +0.107 ms |
| 1920 × 1080, table | 0.236 ms | 0.585 ms | +0.349 ms |
| 499 × 1080, bed | 0.051 ms | 0.058 ms | +0.008 ms |
| 499 × 1080, table | 0.058 ms | 0.123 ms | +0.068 ms |

When testing a local Vite development server, run `node scripts/light/timber/stale.mjs` to simulate outdated light files. The expected mismatch warning must be followed by a clean GL draw using the editing fallback. The test alters a single browser response in memory. A production bundle intentionally rejects mismatched geometry.
