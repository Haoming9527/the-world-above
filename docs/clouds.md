# Air above the morning valley

## Photographic target and credits

The [World Meteorological Organization’s International Cloud Atlas, volume II](https://cloudatlas.wmo.int/docs/wmo_407_en-v2.pdf) shows flat condensation bases, taller and younger lobes sharing a level, silver edges and elongated clusters separated by clear air. Its [notes on cumulus](https://cloudatlas.wmo.int/en/explanatory-remarks-and-special-clouds-cumulus.html) informed the choice of separated shallow thermals. In the habitat, this level follows the local radius and can appear to climb sideways in the distance.

[Wesley Caruso’s Flow Vis photograph](https://flowvis.org/wp-content/uploads/2018/01/Flow_Vis_Clouds_First_Report_Caruso.pdf#page=1) informed the warm reflected light at a ragged margin and the cool, dark centre of a bank against the light. [Jakec’s aerial photograph](https://commons.wikimedia.org/wiki/File:Cumulus_clouds_as_seen_from_an_airplane_2.JPG) shows the broken relief of a cloud top. [Bidgee’s view over fields](https://commons.wikimedia.org/wiki/File:Cumulus_clouds_from_the_air.jpg) guided the displaced, softer shadow under the bank. [Keith Pomakis’s photograph over Jamaica](https://commons.wikimedia.org/wiki/File:Cumulus_Clouds_Over_Jamaica.jpg) informed the different heights of vigorous new caps and older flattened cells. [Bidgee’s aerial sunset](https://commons.wikimedia.org/wiki/File:Sunset_above_the_clouds.jpg) guided the separation between peach highlights and slate shadows. The photographs served as references only. All shipped cloud formations and turbulent fields were generated for this project.

* [Low afternoon sun photographed from a NOAA P-3](https://commons.wikimedia.org/wiki/File:Cumulus_clouds14_-_NOAA.jpg) shows illuminated crowns separated by darker air in their lee. That separation guided the spacing of the nearest bank and the density of the mist between cells.
* [A backlit cumulus above Kuala Lumpur](https://commons.wikimedia.org/wiki/File:Sun_hiding_behind_Cumulus_cloud_%40_sky_of_Kuala_Lumpur,_Malaysia.jpg) shows a thin bright edge broken by cool dark fragments. This guided the range of light paths and the shadow at a droplet's last scattering.
* [Rillke’s flight above the clouds](https://commons.wikimedia.org/wiki/File:Cumulus_clouds_from_above.JPG) shows narrow, high-contrast detail on vigorous rising lobes and a soft veil at the older edges. This guided how the estimated liquid content changes between an upper cap, the ragged margins and the underside.
* [Roland Stull’s airborne cumulus photographs](https://www.eoas.ubc.ca/courses/atsc113/flying/met_concepts/01-met_concepts/01a-clouds/cumuliform.html) show small catches of light on the rising edges of blue-grey lobes. [Albaum’s view of a growing tower](https://commons.wikimedia.org/wiki/File:Cumulus_congestus_and_cumulonimbus_calvus.jpg) shows successive scalloped shadows even on the bright side. These informed the short gradients along the solar path and the patches of sky light between ridges.

The volume rendering study included [Guerrilla’s Nubis³ presentation](https://www.guerrilla-games.com/read/nubis-cubed) on sparse cloud volumes and [Epic’s cloud rendering notes](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine) on approximating higher orders of scattering. This implementation uses original scripts and shaders. Three.js r188 and its bundled [fflate](https://github.com/101arrowz/fflate/blob/master/LICENSE) fallback are MIT licensed. See [the notice](../public/clouds/NOTICE.txt).

## Rebuild and verify

Run from the project directory with Python 3.11, NumPy, SciPy and the project’s Node dependencies installed.

```sh
python3 scripts/clouds/formations.py
node scripts/clouds/check.mjs
```

The generator accepts `--out DIRECTORY`, `--only banks` and `--only eddies`. The two output files are gzip streams of unsigned single-channel voxels, X varying fastest. They total 1,147,664 bytes. Decoding uses a browser compression stream with a synchronous fallback.

| File | Size in voxels | Interpretation |
| --- | --- | --- |
| `banks.bin` | 256 × 512 × 32 | Approximate signed distance in metres, positive inside, decoded as twice the byte minus 336. A full turn, 20,480 axial metres and 640–1,344 m inward height |
| `eddies.bin` | 96 × 96 × 96 | Periodic cellular and filtered noise. Two wavelengths sample the same field at different orientations and speeds. Cinematic adds a third at the visible margin |

Weather fronts contain overlapping caps sheared in the rising direction and clipped at condensation. Detached smaller cells decay along their edges. The unperturbed positive core spans 717–1,267 m and occupies 14.20% of the projected cloud layer. These are design values for a co-rotating atmosphere with active ventilation. They approximate weather without solving atmospheric fluid dynamics. A rotating displacement of 0.00255 rad/s and 4.65 m/s axial drift advect the formation. At 900 m above the rim these components give 6.29 m/s relative to the settlement. A separate flow sculpts the eddies. The axial density field repeats at the endcaps to supply new banks continuously.

## Rendering

`createClouds({renderer,uniforms})` shares the live daylight rig. Draw the opaque scene to a target with a depth texture, call `clouds.render(camera,target,quality)`, then supply the returned texture and the world-space eye as `uClouds` and `uCloudEye`. The exported `cloudGLSL` function `compositeClouds(color,uv,metres,ray)` takes an actual line-of-sight distance and a unit world ray. Composite before display conversion. Opaque foreground edges receive a full-resolution shell intersection test. Translucent surfaces need separate treatment by the host renderer.

The volume pass intersects both sides of the cylindrical shell, clips against the scene and skips clear air in whole marching intervals. The result is premultiplied linear radiance and opacity. The viewing ray and the solar aperture are transformed to the moving weather frame for sampling. The air model uses the habitat frame.

The brightest rim can lie behind a darker, more opaque foreground lobe. Each ray therefore accumulates two mean distances. The incoming transmission from the relay is evaluated at the depth weighted by visible solar response. The path to the camera uses the depth weighted by opacity. Both use the shared atmosphere functions. This saves tracing through the air again at every droplet. The estimate can lose accuracy when separate banks are visible through the same pixel.

At shallow angles the line of sight can follow a condensation layer for kilometres. From the launch balcony, long banks on both sides once merged into two stripes. The revised weather separates young rising lobes from older, narrower cells. Local mixing changes width and vertical development around the same condensation level. This preserves the backdrop of distant cities and leaves the central relay in view.

Each site carries more condensed water where cloud persists 63 m below it. The 619 m field breaks up the banks. A second, 127 m field sculpts their edges. The cinematic tier adds 71 m curls where its 4.8 m starting pitch can resolve them. At coarser sampling intervals, the shader folds part of the unresolved variance of the small eddies into the width of the edge. Samples on a distant silhouette stay closer to the midpoint of each interval to limit noise during motion.

Five probes lie 15, 45, 103, 195 and 343 m towards the active aperture. Together with the scattering site they cover the first 418 m of the light path. Boundaries halfway between neighbours give intervals of 7.5, 22.5, 44, 75, 120 and 149 m. The first four intervals share the local condensation factor. The last two estimate what fraction of each interval contains dense cloud. The transition widens with spacing to account for unresolved turbulence. Other banks beyond the last interval can still hide the source. This local approximation misses those shadows.

Against the light, slopes towards the 15 and 45 m probes reveal which crests protrude from the bank. Both probes reuse the moving 619 m eddies. The nearer one also samples the 127 m field for extinction. On the lit side of the cloud, the slope of the broader envelope contributes to the shading. A separate check 42 m radially inward estimates how much sky light reaches the spaces between lobes.

The single-scattering phase is an effective mixture of three normalized Henyey–Greenstein lobes. A second, broader mixture approximates the next few scattering events with the same angular functions and an isotropic term. The Node check compares this fit with a blend of the second, third and fourth convolutions of the single-scattering phase, weighted 50%, 30% and 20%. The relative RMS error was 1.53% across uniformly spaced scattering cosines. The highest orders use an isotropic response. The weights of these two contributions depend on local density, sky visibility and the slope towards the light. They are empirical and assume a finite bank. Neither a droplet size distribution nor transport between all banks is solved here.

A light elevated mist follows the coarser mip levels of the liquid-water columns. Its profile falls smoothly to zero at both limits of the cloud layer. Two-point Gauss quadrature estimates its optical thickness on either side of the closest approach to the axis. Keeping this split even for grazing rays avoids a sudden seam when two segments join. The shared atmospheric model still handles the wetter boundary layer at ground level.

The Node check compares the five-probe approximation with extinction integrated at intervals of at most 2 m. It samples 3,000 sites containing cloud at the start of the simulation and cycles through five source positions. The mean absolute error in local transmission fell from 0.0430 to 0.0314 and the RMS error from 0.0939 to 0.0747. These values compare two CPU models against the same unfiltered fields. They exclude the atmospheric path and distant occluders.

Use `cloudShadowGLSL` with `clouds.shadowUniforms` for the four-band projected shadow. Multiply direct light by `cloudVisibility(worldPosition,aperture,elapsedSeconds)`. For a local lamp use `clouds.visibilityAt(position)` after setting the light rig, or pass explicit aperture and elapsed seconds. Distant projected shadows omit the finest eddies. The Node check compares actual field samples along 12,000 paths at 10 m spacing and five aperture locations. The estimated direct-light multiplier had mean absolute error 0.0502 and RMS error 0.1438. The dawn path remained clear both at a fixed solar position and with the active aperture advancing. The second test sampled three apartment positions at one-second intervals from launch to 120 s. The largest differences occur near cloud boundaries and grazing rays. Advecting both light and receiver across the axial and angular seams changed the CPU result by less than 3 × 10⁻¹⁴ across 360 paths.

## Browser measurements

These timings cover the cloud pass on a fixed snapshot of the habitat in Google Chrome 159 with WebGL 2, ANGLE OpenGL and an NVIDIA GB10. The desktop comparison used a 1,920 × 1,080 depth buffer with reversed depth. Each table entry is the median of 64 GPU timer queries after 16 warm-up frames, in milliseconds. The browser alternated the two shader versions, holding the camera, wind time and scene depth fixed within each pair. The timers excluded scene rendering and display conversion. No queries reported a disjoint timer.

| Pose | Low | Balanced | High | Cinematic |
| --- | ---: | ---: | ---: | ---: |
| Dawn balcony | 0.193 | 0.419 | 0.944 | 2.243 |
| Looking up | 0.209 | 0.460 | 1.126 | 2.862 |
| Noon | 0.198 | 0.352 | 0.836 | 2.102 |
| Over a cap at low sun | 0.270 | 0.521 | 1.285 | 3.123 |
| Beside the bank | 0.264 | 0.506 | 1.310 | 3.566 |
| In flight | 0.232 | 0.495 | 1.105 | 3.002 |
| Crossing a rising column | 0.252 | 0.564 | 1.468 | 3.642 |
| Above the river | 0.171 | 0.385 | 0.750 | 2.159 |
| Along the layer | 0.257 | 0.460 | 0.994 | 2.965 |
| Sunset | 0.308 | 0.642 | 1.323 | 3.964 |
| Night | 0.180 | 0.372 | 0.833 | 2.308 |
| Mean of medians | 0.230 | 0.471 | 1.088 | 2.903 |
| Previous mean of medians | 0.219 | 0.451 | 1.026 | 2.808 |

In a separate touch-emulated portrait run on the same desktop GPU, the low setting used a 234 × 505 volume buffer. With 80 queries per view the mean of medians was 0.214 ms, compared with 0.203 ms previously. The new shader reuses the angular lobes and self-shadow samples, takes one additional eddy sample for inward sky visibility and evaluates the incoming air path once per occupied ray.

The dry-edge check bounds the maximum displacement before the fine lookup. Solar probes reuse each droplet’s radial frame. Their short paths allow a fifth-order angular expansion with a maximum error of 4.15 cm over 343 m in a field with 40 m wide voxels.

### Running the eleven views

Start the local development server with `npm run dev -- --port 5178`. In another terminal, run the following from the project root.

```sh
node scripts/clouds/profile.mjs ./cloud-profile 64
```

The first argument selects an output folder. Existing captures with matching names will be replaced. The second sets the number of samples per quality setting, from 1 to 512. Use 0 for images only. The launcher in `tests/browser.mjs` uses Playwright Core and a local Chrome installation. Set `CHROME` to the browser executable if it differs from `/usr/bin/google-chrome`. Set `WORLD_URL` to the local server URL if it differs from `http://127.0.0.1:5178/`.

Each view produces a full-scene cinematic PNG before timing begins. The script runs the shipped cloud shader alone against that view’s depth texture at all four quality settings. Every tier starts with ten warm-up frames. The wind advances by 1/60 s between samples. The results in `profile.json` include the device, actual depth and volume buffer sizes, camera positions, individual milliseconds, medians and 95th percentiles. The times cover only the volume pass and exclude the rest of the frame. They cannot predict frames per second by themselves.

This utility measures the current source. The paired comparison above alternated the previous and current shaders on a fixed version of the surrounding scene. New measurements can change with scene depth, background GPU load, driver, shader cache, power and temperature. A device without `EXT_disjoint_timer_query_webgl2` can still capture images but returns no timing rows. If a clock reset invalidates the queries the script stops with a disjoint timer error.

## Light transport and motion checks

During development, a separate instrumented shader wrote local optical depths to a floating-point buffer. Across six high-quality views, the comparison used 379,900 matching interaction sites. Against 209 samples at 2 m spacing, mean absolute error in transmission fell from 0.0716 to 0.0537. In seven low-quality portrait views, error fell from 0.0580 to 0.0447 across 128,813 sites. The instrumented shader used the same primary samples for both estimates.

A second comparison integrated the atmosphere from the relay at every occupied sample. Across the six high-quality views, the sum of absolute luminance differences from using a single incoming path at the solar response centroid was at most 0.035% of the reference total. Both sums use scene-linear values at pixels with cloud opacity above 0.05. At the balcony and at sunset these errors were 0.026% and 0.016%. Placing the incoming path at the opacity-weighted distance gave errors of 0.289% and 0.189% respectively. Omitting incoming air extinction entirely gave 20.6% and 18.8%. This test isolates the incoming atmosphere approximation. It leaves the cloud density, multiple scattering and outgoing path unchanged.

For a panning check, the camera turned 0.0032 rad per frame while the wind advanced by 1/30 s. The previous opacity buffer was reprojected into the next one using the lens and the change in orientation. At the balcony, the mean absolute difference on a 0–255 scale fell from 5.04 to 3.66 at high quality and from 8.73 to 4.07 in portrait at low quality. Beside the bank it fell from 2.55 to 1.57 and from 5.69 to 2.85 respectively. These differences include wind motion and interpolation error. With the volume texture capped at 256 voxels and logarithmic depth enabled, the portrait difference at the balcony fell from 8.72 to 4.05.

### Earlier geometry and motion tests

The initial clear-air step could jump over an isolated wisp when two eddies reinforced each other. The generator now bounds jumps by the distance to the nearest cell that could condense. A third-order expansion keeps the sample phase stable as the integration pitch grows. In 28 high-quality opacity captures from an isolated cylindrical depth fixture, absolute differences from marching every interval averaged 0.001 on an 8-bit scale, with a maximum of 1. Across eight fixed-camera views with a 1/60 s wind step, the largest inter-frame changes were 8 on desktop, 12 in portrait and 11 in landscape. Compact views can show fine stippling at a bank edge.

To test parallax, the camera flew 84 m along the axis with the cloud field held still. For 719 tracked features in a 1,920 × 1,080 opacity view, the median residual against perspective projection from optical depth was 0.36 px. The nearest third expanded by 3.74% about the vanishing point, compared with 1.26% in the farthest third.

At the low setting a minimum ray budget preserves 233 × 505 samples for a 412 × 893 frame and 505 × 233 after rotation. Forward and backward optical flow tracked features in the final colour image, restricted to areas of substantial cloud opacity. The test discarded tracks with more than one pixel of round-trip error. Median travel over eight seconds was as follows.

| Viewport | Balcony | Beside the bank |
| --- | ---: | ---: |
| 412 × 893, low | 3.82 px | 6.31 px |
| 893 × 412, low | 2.88 px | 5.64 px |
| 1,920 × 1,080, high | 6.84 px | 9.23 px |

Portrait and landscape tests ran on the desktop GPU with touch emulation, logarithmic depth and a forced 256-voxel cap. Physical phone performance remains unmeasured here.
