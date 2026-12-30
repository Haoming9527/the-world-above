# The canal

## Photographic target

The starting point was [Isabel and Steffen Synnatschke’s Elbe dawn](https://www.synnatschke.com/europe/germany/dresden/cityscapes/sunrise-at-the-elbe.jpg.html). The bright sky breaks into horizontal bands across much darker reflections of the quays. In [Jörg Dauerer’s view of Dresden](https://www.dauerer.de/eug_/ger_pano/dresden_elbe_sr_pano1.html), the lamps form long, interrupted columns. A [Rhine ferry in Basel](https://commons.wikimedia.org/wiki/File:Basel_Rhine_ferry.jpg) and [the Seine at Pont Alexandre III](https://commons.wikimedia.org/wiki/File:Pont_Alexandre_III_depuis_la_Seine.jpg) informed the dark hull contact, blue-green transmission and loss of light beneath spans.

The [Typhoon Clipper on the Thames](https://commons.wikimedia.org/wiki/File:London_MMB_%C2%ABP2_River_Thames_Typhoon_Clipper.jpg) shows two propulsors driving aerated water into the slipstream. The [Avon wake](https://commons.wikimedia.org/wiki/File:Wake.avon.gorge.arp.750pix.jpg) and [a boat crossing Lake Wakatipu](https://commons.wikimedia.org/wiki/File:014_Wake_pattern_waves_on_lake_surface_-_Kelvin_wake_pattern_produced_by_a_motorboat_on_Lake_Wakatipu,_New_Zealand.jpg) show the diverging trains, the narrower band of entrained air and the decay of the wake astern.

The photographs were used for visual study only. Both shipped wave fields and all river shaders are original work. The survey, route and terrain colour derive from SWISSIMAGE, swissALTI3D and swissTLM3D **©swisstopo**. Retain the [geography attribution and terms](../scripts/geography/README.md). Three.js and the bundled fflate fallback are MIT licensed. See [the notice](../public/clouds/NOTICE.txt).

## Water and motion

The channel runs 26.133 km between endcaps. The mean surface lies on a cylinder of radius 2,562.5 m. The shader intersects each camera ray with this surface, then tests the actual scene depth and the surveyed banks. At a turn, the surface normal is the local inward radial direction. The water follows the surveyed centreline from positive to negative axial coordinate. A pumped flow of 0.43 m/s in the centre of a 200 m wide reach slows by the banks and increases in narrower reaches. This is a design assumption for the level canal.

The [gravity-wave dispersion relation](https://web.mit.edu/fluids-modules/waves/www/material/chap-3.pdf) supplies the time evolution. The generated Fourier spectrum uses a 14 m spatial tile, 3 m depth and a surface tension term. Linear frequencies round to whole cycles in 6.25 seconds. The renderer samples the field at four sizes with different phases and speeds. Short overlapping advection intervals keep wave slopes and bubbles moving along the local current without permanent stretching at bends. Near the camera, the sampled displacement shifts the ray intersection along the view direction. Very steep slopes and self-occlusion are approximate.

The wake field uses the relation between hull speed, phase speed and group speed in [finite-depth ship wake theory](https://arxiv.org/abs/1505.04336). Below 5.424 m/s relative to the water, both transverse and divergent branches can propagate at the nominal depth. Above that speed the transverse branch disappears. The angle, phase and slope calculations use this model. The hull envelope, crest breakup, bubbles, decay and steering through a bend are approximations. The trailing path follows the local channel tangent and current vessel heading. Sudden stops or sharp turns can change a trail more quickly than in real water.

See [Ferry wakes](wash.md) for the pressure field of each demihull, displacement of ripples, stern turbulence, spray and optical checks.

## Rendering and integration

Create the river with the renderer, daylight rig, survey, bridge network, cloud pass, terrain colour map and shadow atlas. Call `river.render(camera, sceneTarget, cloudTexture, quality)` after opaque geometry and the cloud march. The returned texture supplies scene-linear colour to the film pass. The original depth texture stays available for the final cloud composite. If all channel bounds lie outside the frustum, the river returns the original colour texture. The camera needs to stay above the water, as the flight controller does.

Supply an array to `river.setVessels(array)`. It can remain attached while the world updates the entries in place. Each entry has `s` and `z` at the hull centre, signed `ds` and `dz` in metres per second, and full `beam` and `length` in metres. Up to eight nearby hulls contribute. Low quality limits moving wakes to three and keeps the contact patches of nearby stationary hulls within the same eight slots. The wake table spans 1.2–13 m/s through the water. The host registers moving casters in the shadow atlas.

The view-dependent reflection tests a ray against the depth of the current 3D scene. It refines crossings, rejects large depth jumps and samples scene colour and moving clouds with a spread derived from unresolved slopes. See [McGuire and Mara on screen-space ray tracing](https://jcgt.org/published/0003/04/04/). When a reflection exits the frame, its ray intersects the habitat wall or endcap and uses surveyed colour, directional light and atmospheric attenuation. Nearby objects hidden from the camera or beyond a screen edge can be missing in this fallback.

The [water refractive index](https://iapws.org/technical-guidance/release/Rindex) is approximated by 1.333. Unpolarised Fresnel reflectance starts at 2.037% at normal incidence. A refracted ray samples the surveyed channel and, near the bank, the rendered bed with two-way attenuation through the water. The deep channel’s RGB extinction coefficients of 1.36, 0.66 and 0.59 per metre are selected for this fictional turbid canal. A slope distribution derived from the [glitter path observations of Cox and Munk](https://userpages.umbc.edu/~martins/PHYS650/Cox%20and%20Munk%20Glint%20paper.pdf) inspires the unresolved specular lobe. Terrain, hulls, bridges and drifting cloud shadows modulate the solar glints. High and cinematic quality integrate two samples along elongated pixel footprints. This reduces sparkle aliasing without storing previous frames.

### The shallows

In [the shallows of Lake Saimaa](https://www.laatumaa.fi/tontit-ja-rakennukset/kohde/21679442/), dark rushes continue into amber gravel beneath moving silver streaks. [Lake Hańcza](https://turystyka.wp.pl/jedyne-takie-jezioro-w-polsce-niech-was-nie-zwiedzie-jego-urok-7178865570745056a) supplied an example of visible stem bases over a textured bed. A low view of [Wallendorfer See](https://www.seen.de/wallendorfer-see/fotos/) informed the change from transmitted colour to reflection as the line of sight approaches the surface. These photographs were references only.

For the first 16 m the river traces the bent eye ray against the current frame's depth and linear colour. It fades into the surveyed channel model by 36 m. For a planar surface, the ratio of a point’s camera depth to the depth sampled at its projection varies linearly along the refracted ray. Two to four depth samples can therefore resolve even steep submerged faces. The search rejects dry occluders and fades uncertain results in deep water, where a direct view of a hull can extend beyond its true refracted silhouette. Hidden surfaces and geometry outside the frame remain approximate.

The [Fresnel equations and Snell's law](https://www.oceanopticsbook.info/view/surfaces/the-level-sea-surface) govern each facet. A wetting slope around solid contacts is sampled over 4.2 mm, about one and a half [capillary lengths](https://web.mit.edu/nnf/people/jbico/notes-chapter2.pdf#page=4) in fresh water under rim gravity. Sunlight converges and spreads according to the divergence of the moving wave slopes where the solar ray enters the water. The same bed sample receives two-way attenuation and a [water-column return](https://www.mdpi.com/2072-4292/6/5/4454). The rough mineral bed has an estimated 8.7% internal reflection contribution. Near the margins a warmer extinction spectrum represents [dissolved organic matter](https://link.springer.com/article/10.1007/s10712-018-9476-0). The optical coefficients are design choices for the fictional canal.

The effect reuses the river's existing colour pyramid. Compact quality keeps two depth probes, omits the contact slope and resolves fewer crests. No additional target, draw call or asset is needed.

With Vite running locally, run `node scripts/river/refraction.mjs`. The fixture uses `LOCAL_URL` or defaults to `http://127.0.0.1:5178/`. It rasterizes a submerged board and upright stems into actual WebGL depth buffers and checks the same GLSL function used by the river. Each of four tiers and two depth modes covered 162 inclined-board cases, 15 vertical contacts and one dry occluder. Across the eight runs on the GB10, horizontal errors stayed below 1.88 mm on the board and 0.11 mm on the stems. Path errors stayed below 2.66 mm. The largest absolute reflectance error was below 0.00000022. No dry marker appeared in the refracted sample.

## Regeneration and physical checks

Run the commands from the project directory. The field generator needs NumPy. The Python check also needs Pillow. The JavaScript check uses the installed Three.js package.

```sh
python3 scripts/river/waves.py
python3 scripts/river/check.py
node scripts/river/check.mjs
```

The generator accepts `--out DIRECTORY`. The generated files total 1,645,004 bytes. Both are gzip streams decoded by the browser.

| File | Contents |
| --- | --- |
| `waves.bin` | 128 × 128 × 48 samples per channel, row-differenced unsigned bytes for two slopes and displacement |
| `wakes.bin` | 224 speeds, each with a header and 192 angle bins of two wavevectors in little-endian float16 |

The checks recover an RMS slope of 0.03999 and RMS displacement of 9.31 mm in the base spectrum. At least 99.947% of the decoded spectral power falls on the expected temporal harmonics. Across 45,895 resolved wake samples the maximum angular error is 0.056°. All 1,744 route points have the nominal 3 m channel depth. Of 800 test views, 155 rejected the river and none of those contained a sampled centreline or bank point.

For the dawn eye at (0, 55.62, −6.13) m and the relay at (1700, 1940, −10240) m, the independent stationary optical path gives a flat-facet reflection at arc 53.028 m, axial position −311.454 m. This projected to x = 975.2 in the 1,920-pixel balcony capture. Bright pixels close to the predicted reflection had a median x = 976. Waves and bank occlusion spread the highlight vertically.

## Browser measurements

The first measurements cover the river passes before the new shoreline optics. They use a frozen scene from the local development site. Chrome used WebGL 2, ANGLE OpenGL and an NVIDIA GB10. The scene was 1,920 × 1,080 with 4× MSAA, reversed depth and high quality. Each pose used three runs of 72 non-disjoint GPU timer queries after warm-up. The reported percentiles pool all 216 samples. The scene colour, depth and cloud inputs stayed fixed while river time advanced. These numbers exclude the rest of the renderer.

| View | Median ms | 95th percentile ms |
| --- | ---: | ---: |
| Morning balcony | 1.213 | 1.833 |
| Looking over the rail | 1.045 | 1.917 |
| Street | 0.793 | 1.250 |
| Bridge viewpoint | 1.724 | 2.298 |
| Night balcony | 1.093 | 1.727 |
| Flight beside a cloud | 0.465 | 0.989 |

In a 24-frame, 1,280 × 720 geometry fixture sampled at 60 Hz, the fraction of water pixels changing by more than 36 of 255 luminance steps per frame fell from 0.542% to 0.164% at street level after optical integration and slope filtering. A moving test vessel previously showed a sudden foam discontinuity at 240 seconds. With overlapping advection intervals the mean absolute brightness change there was 1.45 steps, close to the adjacent values of 1.43 and 1.44.

In a separate stress fixture with eight wake sources, evaluating the broad hull disturbance once per pixel while retaining two wind-facet samples reduced the bridge median from 2.03 to 1.64 ms. The final fixture used 65 timer queries. Camera angle and the fraction of the view covered by water both affect cost.

The shared development GPU occasionally showed stalls. An earlier run had a single 994 ms timer outlier and a separate single pass through the poses had a balcony median of 3.47 ms. Neither recurred during the three repeats above. The cause was undetermined. Ten views in a separate geometry fixture drew with both logarithmic and reversed depth without WebGL errors. Low quality also ran in emulated 412 × 893 portrait and 893 × 412 landscape views. Actual handset performance remains unmeasured.

### Shoreline comparison

The integrated habitat was measured on the same shared GB10 in Chromium using WebGL 2 and ANGLE OpenGL. Each pose alternated the previous and updated river shader, reversing the order on every frame. Both shaders had the same opaque scene, cloud input and wave time. The table reports the river alone at 1,920 × 1,080 on high, with reversed depth, 4× MSAA and 96 paired GPU queries per view. Some close and low views exceed the 2.1 ms target. These results are from a later build under different GPU load than the earlier measurements.

| View | Previous median ms | Updated median ms | Updated 95th percentile ms |
| --- | ---: | ---: | ---: |
| Stones from above | 1.014 | 1.478 | 1.827 |
| Reeds at water level | 1.134 | 1.571 | 2.264 |
| Along the bank | 2.081 | 2.551 | 3.191 |
| Beside the ferry | 0.825 | 1.020 | 1.670 |
| Morning balcony | 1.928 | 2.126 | 3.444 |
| Night bank | 2.468 | 2.948 | 3.624 |

Across 17 high-quality views the median change in per-view medians was +0.344 ms. Additional runs used 54 pairs per view. Median increases were 0.012 ms across seven compact portrait views at 446 × 920, 0.042 ms across seven compact landscape views at 920 × 446, 0.122 ms across eight balanced views at 1,366 × 768 and 0.453 ms across ten cinematic views at 1,920 × 1,080. The mobile dimensions were emulated on desktop. None of the 49 comparisons reported a disjoint timer or a WebGL error.

## Reflections below the crossings

Aerial photographs of the [Liniebrug at Nigtevecht](https://www.nationalestaalprijs.nl/project/liniebrug-nigtevecht) and the [Vechtroute](https://www.hollandsewaterlinies.nl/nl/routes/2613325421/vechtroute) show how the water breaks up the dark response under a pale cycle deck. The angle of the view and the position of the sun can move the reflection and the shadow in quite different directions. These were study references only.

A camera high above the water sees timber and paving where a reflection needs the lower surface. A depth buffer can carry the former yet lose the latter. The [crossing profiles](../src/river/crossings.js) address this by projecting each reflected beam into the construction frame of a bridge. Ten rows of 257 stations store the height of the steel floor, the upper shoulder and the height and width of both bowed girders. The data is generated at startup from the alignment, grade and bow functions used by the mesh builders. Its 16-bit channels occupy 20,560 bytes. It requires no additional file downloads.

The viewing ray first intersects the curved canal and the wave field determines how it turns. The projected width of the water’s unresolved slopes determines how much of the deck or girder the beam sees. A nearer depth return can shorten the ray, for instance at the hull of a boat. Sun occlusion comes from the orbital relay’s depth map. Changing the camera angle leaves the shadow in place. The foreground sample and the reflection both pass through the existing film response.


Diffuse light reaches the water from many different directions. The projected corners of a bridge give the [fraction of the upper hemisphere](https://fchartsoftware.com/ees/heat_transfer_library/shape_factors/hs301.htm) covered at the water surface, weighted by the cosine of incidence. The plate uses the bottom of the beam above that station, with the deeper girder and the tapered webs projected onto it. A small part of the intercepted light returns as diffuse reflection from the underside.

The profile is an approximation. It interpolates between stations, treats the plate as level when estimating sky coverage and uses an average paint and steel response. Thin stays, small fittings and piers still depend on the visible scene. The local correction fades out between 218 and 315 m along a reflected ray, and between 1,140 and 1,530 m between eye and water. Distant reflection continues through the habitat survey.

### Verification

`node scripts/river/reflect.mjs` sends rays to a WebGL 2 draw of the crossing shader. The independent reference uses triangle intersections on the actual ten bridges. With the default seed of 51843, the results were

| Ray test | Samples | Classification agreement |
| --- | ---: | ---: |
| Deck | 23,287 | 99.68% |
| Bowed girders | 6,239 | 99.66% |
| Open water | 22,963 | 99.19% |
| A closer obstruction on the path | 1,342 | 100% |

Median spatial errors along returned rays were 0.108 m on a deck and 0.391 m on a girder. Coverage of 1,821 beams differed from a 128-ray reference by 2.27 percentage points on average. At 480 water locations the mean absolute error in the fraction of diffuse light blocked was 0.74 percentage points against 1,536 cosine-weighted directions per location. Repeats with `RIVER_SEED=300918` and `RIVER_SEED=1214` also passed. These are geometric tests. They do not validate paint reflectance or the accuracy of an inferred screen obstruction.

After `npm run build`, run `node scripts/river/motion.mjs` and repeat with `--touch` for the portrait camera. This holds the eye at a balcony position and draws each wave time twice, reversing the order of the pair on alternating frames. Its control sets the number of active crossings to zero in the same shader. The test compares the three regions from the final displayed canvas and reports GPU query timings when available.

On Chrome 159 and an NVIDIA GB10, the displayed image check over 28 wave times found a mean of 3,394 darkened pixels in the 185 × 88 bridge sample on high (1920 × 1080). The 123 × 78 sample in compact portrait (499 × 1080 framebuffer) averaged 2,584 darkened pixels. A pixel counts when the weighted sum of the displayed RGB decreases by more than 12 in 8-bit units. The difference between enabled and disabled varied with each wave step. Neighbouring sun and handrail samples both stayed below 0.05 units RMS on desktop and were unchanged on portrait.

Median GPU times for the river alone follow. Each view used 36 time pairs. The median of changes in the ten view medians was +0.308 ms at 1920 × 1080 and +0.043 ms at 499 × 1080. All 1,440 timed draws returned valid queries. These results describe the crossing code in isolation on the development build. Compact measurements used desktop hardware with touch emulation.

| View | Desktop control → active (ms) | Portrait control → active (ms) |
| --- | ---: | ---: |
| First look | 1.902 → 1.988 | 0.357 → 0.378 |
| Landing | 1.393 → 1.480 | 0.313 → 0.322 |
| Shallows | 0.541 → 0.542 | 0.200 → 0.201 |
| Arch | 2.704 → 3.129 | 0.665 → 0.757 |
| Afternoon bank | 2.053 → 2.193 | 0.354 → 0.378 |
| West | 4.285 → 4.829 | 0.575 → 0.634 |
| Water level | 3.113 → 3.411 | 0.539 → 0.584 |
| East | 3.836 → 4.153 | 0.558 → 0.601 |
| Looking across | 4.335 → 4.972 | 0.659 → 0.754 |
| Evening lamps | 4.576 → 5.214 | 0.611 → 0.684 |

A separate comparison rebuilt both shader programs, alternating between the earlier source and the complete crossing calculation. Forty paired queries in each of 12 views at each resolution gave a median increase of 0.385 ms on desktop and 0.059 ms in portrait. The largest individual increase in medians was 0.733 ms on desktop and 0.109 ms in portrait. This comparison includes the cost of carrying the code and sampler in the program.
