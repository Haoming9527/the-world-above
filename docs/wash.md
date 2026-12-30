# Ferry wakes

A moving vessel changes the water surface used by the live reflection, refraction and glint calculations. The river computes one pressure field for each pixel, then samples the short ripples at their displaced positions. Both optical samples at a grazing angle see the same crest. Sky, cloud shadows, hull shadows, lens settings and daylight follow their ordinary paths.

## Reference observations

In [two Thames Clippers passing](https://www.thamesclippers.com/media/4rgd4dov/mediumres-mx204001.jpg?format=jpg&height=0&quality=70&v=1dc3f544c915d30&width=964), each stern leaves two aerated jets, with darker gaps and curls on their edges. A [view over Earth Clipper’s stern](https://www.thamesclippers.com/news/uk-transport-gets-greener-with-arrival-of-first-hybrid-high-speed-passenger-ferry) shows where the two discharges begin. [Aebion’s photograph of the Sydney ferry Lauren Jackson](https://commons.wikimedia.org/wiki/File:Lauren_Jackson_(ship).jpg) shows a separate rising collar of water immediately abaft each fine entry. The [Lake Wakatipu wave train](https://commons.wikimedia.org/wiki/File:014_Wake_pattern_waves_on_lake_surface_-_Kelvin_wake_pattern_produced_by_a_motorboat_on_Lake_Wakatipu,_New_Zealand.jpg) illustrates how successive slopes break up a reflection. The photographs informed the geometry and materials. No image data from these sources ships with the project.

## Model

The [river survey and dispersion table](river.md) supply the depth, current and two stationary wave branches. See [Pethiyagoda, McCue and Moroney on finite-depth wakes](https://arxiv.org/abs/1505.04336). At the loggia, Heron and Egret travel in opposite directions at 8.9 m/s. Their speeds through the water are about 8.50 and 9.13 m/s. Both exceed the 5.424 m/s long-wave speed in the 3 m channel, so the transverse branch is absent. The visible wave train can be narrower than the outer limit of its wedge.

Each express entry and its transom contribute opposite pressure disturbances. Their phases come from the tabulated wavevectors. Summation allows constructive and destructive interference. Resolving each hull independently is most useful near the boat. At each compact-tier pixel the nearer hull contributes both its bow and its transom. A stationary hull only darkens its local waterline. It leaves the three available moving wakes free for passing boats. Signed slopes tilt the reflection, displacement changes the waterline depth, and horizontal orbital motion carries the shorter ripples. For a wavenumber `k` and depth `H`, the horizontal excursion is the slope divided by `k tanh(kH)`. The implementation bounds this excursion at long wavelengths. Power from unresolved slopes contributes to surface roughness.

At a breaking crest the [wake shader](../src/river/wake.js) uses an additional short pressure rise and the adjoining trough. The pixel footprint on the water can be long and narrow. Projecting that footprint along each wavevector preserves crests across the short dimension. The filter widens a thin ridge while keeping its integrated area constant. The depth test allows water to rise against a nearby moving hull. The displaced surface depth still has to pass the original foreground samples.

A [periodic 256 × 256 tracer](../src/river/rollers.js) holds the foam coverage, surface relief and signed derivatives. Five sizes of compact vortices turn without changing parcel area. Current advection moves the bubbles in world coordinates, with a stronger rearward flow immediately behind each nozzle. The jets spread, entrain water and lose air as they travel. The texture is generated locally, adds about 341 KiB including mipmaps, and has no download. The highest two quality tiers also resolve thin [breaking sheets and nearby droplets](../src/flotilla/spray.js) in 3D. The launch height and velocity vary with speed. Their subsequent ballistic flight uses gravity at the local water radius.

The forcing amplitudes, air fraction, shear, decay and breaking thresholds are visual approximations. The model extrapolates the current course along the channel and cannot preserve the entire wake after a tight turn or an abrupt stop. The river pass resolves one displaced intersection per pixel. Overturning waves and long-range multiple scattering in spray remain approximate.

## Reproducing the checks

Run the following commands from the project root. The browser checks expect a development server at `http://127.0.0.1:5178/`. Set `WORLD_URL` to use another local server. Include the trailing slash.

```sh
node --test tests/wash.test.mjs
node scripts/river/check.mjs
python3 scripts/river/check.py
node scripts/river/wash.mjs
node scripts/river/wash-light.mjs
node scripts/river/wash-light.mjs --touch
```

The chart check renders the live GLSL to a floating-point target in WebGL 2. It measures a straight reach at 0.1 m spacing, varies the footprint across the surface and checks a crossing of the bubble advection cycle. Its jet measurements cover the first 0.7–4.5 m astern. The two outer strips lie 1.15–4.12 m from the centreline. The central strip spans 1.30 m. The correlation uses centred differences of height sampled 44–85 m astern at lateral distances of 11–26 m.

The light check freezes the camera, daylight and exposure in the running habitat. It measures the half-float scene before the film pass, then removes one term at a time. A repeated full draw establishes the numerical noise floor. The check verifies that both service boats contribute wakes and that each term changes both contact and trail regions. Compact quality omits the airborne spray. Set `CONTROL` to a local checkout of the earlier river implementation to compare 18 paired wave times. That comparison uses the same hull geometry and light uniforms for both water shaders.

The available GPU, scene resolution, quality tier and earlier source all matter for timing or radiance comparisons. The two chart checks on the generated fields verify the underlying sampled spectrum and dispersion table independently of the photographic comparisons.

## Chart results

A 0.1 m WebGL 2 run at 6.742 s on the development machine gave the following results for the hull disturbance alone. The two jet columns and the centre column report mean fractional foam cover. The last column compares the computed far-field slopes with differences of the rendered heights.

| Sample | Highest crest (m) | Left jet | Centre | Right jet | Slope correlation |
| --- | ---: | ---: | ---: | ---: | ---: |
| Heron | 0.533 | 0.797 | 0.159 | 0.709 | 0.961 |
| Egret | 0.543 | 0.803 | 0.160 | 0.716 | 0.956 |
| Heron at grazing incidence | 0.460 | 0.816 | 0.173 | 0.729 | 0.958 |
| Heron with the compact footprint | 0.485 | 0.802 | 0.185 | 0.720 | 0.954 |

Heron’s mean foam cover within 9 m of the centreline fell from 0.269 at 5–15 m astern to 0.022 at 70–80 m astern. The area under a 0.29 m Gaussian test profile was 0.514012 m both at full resolution and across a 1.72 m footprint. The mean absolute change in foam cover over the 0.2 ms interval straddling the advection reset was 0.00131. Over an ordinary 1/60 s frame it was 0.0693.

The moored test at 0.43 m/s through the water gave zero wave and foam contribution. At 5.424 m/s the wide wake reached the lateral test patch 23–31 m from the course and 4–7 m behind the bow. At 8.50 m/s it lay inside a narrower wedge and the patch remained undisturbed.
