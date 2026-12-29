# Air above the morning valley

## Photographic target and credits

The [World Meteorological Organization’s International Cloud Atlas, volume II](https://cloudatlas.wmo.int/docs/wmo_407_en-v2.pdf) shows flat condensation bases, taller and younger lobes sharing a level, silver edges and elongated clusters separated by clear air. Its [notes on cumulus](https://cloudatlas.wmo.int/en/explanatory-remarks-and-special-clouds-cumulus.html) informed the choice of separated shallow thermals. In the habitat, this level follows the local radius and can appear to climb sideways in the distance.

[Wesley Caruso’s Flow Vis photograph](https://flowvis.org/wp-content/uploads/2018/01/Flow_Vis_Clouds_First_Report_Caruso.pdf#page=1) informed the warm reflected light at a ragged margin and the cool, dark centre of a bank against the light. [Jakec’s aerial photograph](https://commons.wikimedia.org/wiki/File:Cumulus_clouds_as_seen_from_an_airplane_2.JPG) shows the broken relief of a cloud top. [Bidgee’s view over fields](https://commons.wikimedia.org/wiki/File:Cumulus_clouds_from_the_air.jpg) guided the displaced, softer shadow under the bank. [Keith Pomakis’s photograph over Jamaica](https://commons.wikimedia.org/wiki/File:Cumulus_Clouds_Over_Jamaica.jpg) informed the different heights of vigorous new caps and older flattened cells. [Bidgee’s aerial sunset](https://commons.wikimedia.org/wiki/File:Sunset_above_the_clouds.jpg) guided the separation between peach highlights and slate shadows. The photographs served as references only. All shipped cloud formations and turbulent fields were generated for this project.

* [Low afternoon sun photographed from a NOAA P-3](https://commons.wikimedia.org/wiki/File:Cumulus_clouds14_-_NOAA.jpg) shows illuminated crowns separated by darker air in their lee. That separation guided the spacing of the nearest bank and the density of the mist between cells.
* [A backlit cumulus above Kuala Lumpur](https://commons.wikimedia.org/wiki/File:Sun_hiding_behind_Cumulus_cloud_%40_sky_of_Kuala_Lumpur,_Malaysia.jpg) shows a thin bright edge broken by cool dark fragments. This guided the range of light paths and the shadow at a droplet's last scattering.
* [Rillke’s flight above the clouds](https://commons.wikimedia.org/wiki/File:Cumulus_clouds_from_above.JPG) shows narrow, high-contrast detail on vigorous rising lobes and a soft veil at the older edges. This guided how the estimated liquid content changes between an upper cap, the ragged margins and the underside.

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

The volume pass intersects both sides of the cylindrical shell, clips against the scene and skips clear air in whole marching intervals. The result is premultiplied linear radiance and opacity. Secondary rays toward the active solar aperture attenuate the directional component. Broader Henyey–Greenstein lobes approximate additional scattering. A density gradient toward the light gives front-lit caps relief. Atmospheric attenuation uses a shared function evaluated at the opacity-weighted depth. Near the dry edge, the liquid fraction falls and the broader scattered component weakens. At coarser sampling intervals the shader folds part of the unresolved noise variance into the width of that edge. The local density and five further probes estimate attenuation towards the sun. Effective depth, self-shadow and multiple scattering remain approximations.

At shallow angles the line of sight can follow a condensation layer for kilometres. From the launch balcony, long banks on both sides once merged into two stripes. The revised weather separates young rising lobes from older, narrower cells. Local mixing changes width and vertical development around the same condensation level. This preserves the backdrop of distant cities and leaves the central relay in view.

The local liquid fraction rises where there is sustained cloud 63 m below a sample. The same advected 127 m field that breaks up the edge also attenuates the first solar probe 11 m away. This resolves pieces of silver lining in front of darker lobes and leaves patches of the margin in shade. A shorter 71 m field adds curls on cinematic quality, where the 4.8 m starting pitch can resolve the smaller variations. The lower presets retain the broader 619 m and 127 m fields.

A light elevated mist follows the coarser mip levels of the liquid-water columns. Its profile falls smoothly to zero at both limits of the cloud layer. Two-point Gauss quadrature estimates its optical thickness on either side of the closest approach to the axis. Keeping this split even for grazing rays avoids a sudden seam when two segments join. The shared atmospheric model still handles the wetter boundary layer at ground level.

Use `cloudShadowGLSL` with `clouds.shadowUniforms` for the four-band projected shadow. Multiply direct light by `cloudVisibility(worldPosition,aperture,elapsedSeconds)`. For a local lamp use `clouds.visibilityAt(position)` after setting the light rig, or pass explicit aperture and elapsed seconds. Distant projected shadows omit the finest eddies. The Node check compares actual field samples along 12,000 paths at 10 m spacing and five aperture locations. The estimated direct-light multiplier had mean absolute error 0.0502 and RMS error 0.1438. The dawn path remained clear both at a fixed solar position and with the active aperture advancing. The second test sampled three apartment positions at one-second intervals from launch to 120 s. The largest differences occur near cloud boundaries and grazing rays. Advecting both light and receiver across the axial and angular seams changed the CPU result by less than 3 × 10⁻¹⁴ across 360 paths.

## Browser measurements

These timings cover the cloud pass on a local copy of the integrated habitat in Chromium with WebGL 2 via ANGLE OpenGL and an NVIDIA GB10. Part of the run shared the GPU with other work. All measurements used the same 1,920 × 1,080 depth buffer with reversed depth. Each table entry is the median of 52 GPU timer queries after warm-up, in milliseconds. The browser rotated the order of the shaders on every frame, holding the camera, wind time and scene depth fixed within each comparison. The timers excluded scene rendering and display conversion. None of the queries reported a disjoint timer.

| Pose | Low | Balanced | High | Cinematic |
| --- | ---: | ---: | ---: | ---: |
| Dawn balcony | 0.260 | 0.402 | 0.877 | 2.133 |
| Looking up | 0.277 | 0.472 | 1.061 | 2.771 |
| Noon | 0.244 | 0.341 | 0.787 | 1.921 |
| Over a cap at low sun | 0.392 | 0.542 | 1.247 | 3.051 |
| Beside the bank | 0.355 | 0.578 | 1.297 | 3.519 |
| In flight | 0.334 | 0.509 | 1.091 | 2.993 |
| Crossing a rising column | 0.402 | 0.586 | 1.467 | 3.560 |
| Above the river | 0.260 | 0.370 | 0.713 | 2.042 |
| Along the layer | 0.389 | 0.505 | 0.991 | 3.231 |
| Sunset | 0.376 | 0.591 | 1.223 | 4.049 |
| Night | 0.231 | 0.389 | 0.844 | 2.368 |
| Mean of medians | 0.320 | 0.481 | 1.054 | 2.876 |
| Previous mean of medians | 0.359 | 0.532 | 1.211 | 2.778 |

The final shader skips the 71 m lookup when either the sample interval or the surface distance reduces its weight to zero. This reproduced all eleven cinematic captures pixel for pixel, reducing the mean of medians from 3.047 to 2.876 ms. Cinematic still takes an extra 0.098 ms on average compared with the previous weather and can exceed 4 ms at sunset. The other three tiers were faster in this test.

The dry-edge check bounds the maximum displacement before the fine lookup. Solar probes reuse each droplet’s radial frame. Their short paths allow a fifth-order angular expansion with a maximum error of 4.15 cm over 343 m in a field with 40 m wide voxels.

### Running the eleven views

Start the local development server with `npm run dev -- --port 5178`. In another terminal, run the following from the project root.

```sh
node scripts/clouds/profile.mjs ./cloud-profile 52
```

The first argument selects an output folder. Existing captures with matching names will be replaced. The second sets the number of samples per quality setting, from 1 to 512. Use 0 for images only. The launcher in `tests/browser.mjs` uses Playwright Core and a local Chrome installation. Set `CHROME` to the browser executable if it differs from `/usr/bin/google-chrome`. Set `WORLD_URL` to the local server URL if it differs from `http://127.0.0.1:5178/`.

Each view produces a full-scene cinematic PNG before timing begins. The script runs the shipped cloud shader alone against that view’s depth texture at all four quality settings. Every tier starts with ten warm-up frames. The wind advances by 1/60 s between samples. The results in `profile.json` include the device, actual depth and volume buffer sizes, camera positions, individual milliseconds, medians and 95th percentiles. The times cover only the volume pass and exclude the rest of the frame. They cannot predict frames per second by themselves.

This utility measures the current source. The earlier comparison rotated several candidate shaders on a fixed version of the surrounding scene. New measurements can change with scene depth, background GPU load, driver, shader cache, power and temperature. A device without `EXT_disjoint_timer_query_webgl2` can still capture images but returns no timing rows. If a clock reset invalidates the queries the script stops with a disjoint timer error.

## Motion and depth checks

The initial clear-air step could jump over an isolated wisp when two eddies reinforced each other. The generator now bounds jumps by the distance to the nearest cell that could condense. A third-order expansion keeps the sample phase stable as the integration pitch grows. In 28 high-quality opacity captures from an isolated cylindrical depth fixture, absolute differences from marching every interval averaged 0.001 on an 8-bit scale, with a maximum of 1. Across eight fixed-camera views with a 1/60 s wind step, the largest inter-frame changes were 8 on desktop, 12 in portrait and 11 in landscape. Compact views can show fine stippling at a bank edge.

To test parallax, the camera flew 84 m along the axis with the cloud field held still. For 719 tracked features in a 1,920 × 1,080 opacity view, the median residual against perspective projection from optical depth was 0.36 px. The nearest third expanded by 3.74% about the vanishing point, compared with 1.26% in the farthest third.

At the low setting a minimum ray budget preserves 233 × 505 samples for a 412 × 893 frame and 505 × 233 after rotation. Forward and backward optical flow tracked features in the final colour image, restricted to areas of substantial cloud opacity. The test discarded tracks with more than one pixel of round-trip error. Median travel over eight seconds was as follows.

| Viewport | Balcony | Beside the bank |
| --- | ---: | ---: |
| 412 × 893, low | 3.82 px | 6.31 px |
| 893 × 412, low | 2.88 px | 5.64 px |
| 1,920 × 1,080, high | 6.84 px | 9.23 px |

Portrait and landscape tests ran on the desktop GPU with touch emulation, logarithmic depth and a forced 256-voxel cap. Physical phone performance remains unmeasured here.
