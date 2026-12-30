# The aperture and its reflection

Stand beside the telescope and look just above the ferry channel. The source of the morning light is small enough to hide behind the door frame. The reflected path is several streets wide. In [Andrew Kaslick’s Williamsburg Bridge sunset](https://viewing.nyc/gorgeous-photograph-of-the-setting-sun-over-the-lower-east-side-and-williamsburg-bridge/) the low sun costs the skyline contrast, while the orange path forms in short, uneven strokes. [Trevor Sherwin’s London sunrise](https://www.trevorsherwin.co.uk/blog/on-location-sunrise-in-the-city) helped judge the different shades of the water behind an unlit foreground rail. Neither photograph ships with the application.

## One directed source

The collector has radius-to-range ratio `a = 0.004625` at the design eye, 55.6 m above datum. We assign a fraction `f = 0.33` of the rig's nominal irradiance to its sharply resolved image. The rest represents diffuse and redirected illumination from other parts of the system. These are design choices. We do not know the optical properties of a working orbital distributor.

The emissive sphere uses a linear limb coefficient `u = 0.46`. If `μ` is the cosine between the surface normal and the ray to the eye, each band of radiance, relative to nominal irradiance, is

```text
L(μ) = f (1 − u + u μ) / [π a² (1 − u/3)] .
```

The integral of this profile over projected solid angle returns the directed irradiance. During motion the physical size follows the active head, so the apparent size changes with the eye’s position. The [atmosphere](air.md) attenuates the image. Light scattered toward the eye at a point along a chord has already travelled from the aperture to that point. The shader now measures both legs. This matters even when the disk itself is behind a wall. The environment capture retains the atmospheric return and omits the narrow emitter, which the surface shaders already receive directly.

## Water

[Slope statistics](river.md#rendering-and-integration) apply to facets smaller than the projected film cell. As a resolved wave rotates, a different subset of facets can reflect the collector. The specular half vector is the normalized sum of the directions to the source and the eye. If the angle between those directions is 2β, a small rotation of the source in their common plane moves the half vector by half that rotation. A perpendicular rotation also picks up a factor of 1/cos(β). A circular sun therefore occupies an ellipse in slope coordinates, most noticeably near grazing incidence.

The half-vector variance along the first axis is `a² (15 − 7u) / [80 (3 − u)]`. Use the local angular size at the river. Add the two principal variances to the unresolved slopes before evaluating the lobe. Projected area, the two [air columns](air.md), unpolarized Fresnel reflectance, masking, foam and shadowing all change the light reaching the camera. The separate reflection ray samples the rest of the world. Its narrow solar peak is limited to avoid counting the directed source twice.

Four [long waves](../src/river/fetch.js) travel independently of the short tiled field at wavelengths of 3.78 to 7.21 m. Their frequencies obey finite-depth gravity-wave dispersion with a 0.43 m/s axial current. Their mean-square slope comes from the budget of the shorter bands. An unresolved wave contributes variance instead of a sharp tilt. At the bank, the free waves lose height. This is a spectral approximation for a three-metre reach. Local flow and the [wake model](river.md#water-and-motion) handle the smaller scales separately.

## Lens

The ordinary film pyramid limits a peak to 105 scene units so that a single aliased pixel cannot light a whole frame. The collector can exceed this by two orders of magnitude. Its missing energy needs a much wider range than the pyramid stores. One small pass integrates only the excess after visibility, cloud transport and image formation. It measures the plate inside the projected entrance cone. The kernel uses the local solid angle of a film cell. A closed door can remove the response, a sheer can reduce it and the sun can slip behind a mullion. The pass does no GPU readback during the walk.

The image of a bright point has a wide tail. [Talvala and colleagues’ physical measurements](https://graphics.stanford.edu/papers/glare_removal/glare_removal.pdf) show the effect of this light on neighbouring dark surfaces. Two [normalized Moffat functions](https://docs.astropy.org/projects/photutils/en/latest/_modules/photutils/psf/functional_models.html) disperse 3.3% and 1.7% of excess flux before the sensor crop. A seven-blade pupil adds a weak wavelength-dependent term. Its far-field envelope integrates the chord of the extended source across each blade normal, informed by [Hullin and colleagues’ diffraction study](https://pure.mpg.de/pubman/item/item_3567600_1/component/file_3591754/HullinEtAl-LensflareRendering-SIGGRAPH2011.pdf#page=4). Walking uses f/8. Close inspection uses the actual entrance pupil. The large-circle [focus model](optics.md) still uses round defocus.

The same exposure, white balance and display curve apply across the film. The shoulder compresses the channels together before AgX. Its gain is `(1 + (peak/2.6)³)^(−0.41/3)`. Shaded walls and the brightest reflections therefore keep their channel relationships into the start of the roll-off.

This is a lens model in relative scene units. Its halo is additive and calibrated to the direct response. The code does not trace every glass interface or conserve all stray rays. Very close approaches to the collector, glancing views and partial eclipses use an approximate profile centred on the geometric source. Energy outside the frame is omitted. Devices without HDR attachments bypass the excess-light pass.

## Reproduction

With the development server running, in a second terminal run

```sh
node --test tests/beam.test.mjs
node tests/air.mjs
python scripts/optics/columns.py
node scripts/optics/scatter.mjs
node scripts/optics/relay.mjs
node scripts/optics/glitter.mjs
node scripts/optics/threshold.mjs
node scripts/optics/threshold.mjs --touch
node scripts/optics/pulse.mjs ../pulse '{"frames":33}'
python scripts/optics/pulse.py ../pulse
```

The aperture integral uses 131,072 angular intervals. Independent reflections from 7,200 points test both slope axes at six angles. The same suite sweeps a full day in 30-second increments, integrates the two lens wings and balances the wave spectrum. The [water instrument](../scripts/optics/glitter.mjs) compares 4,050 GPU samples with 4,096 individual reflected directions each. A separate moving shutter crosses a test source on four display widths from 768 to 3840 pixels. The [walk](../scripts/optics/threshold.mjs) uses real keyboard and touchscreen input, samples the scene before the display transform and then points at the opaque washroom partition with the emitter still in the field of view.

## Readings in the morning walk

The following readings use WebGL 2 in Chrome on an NVIDIA GB10. The portrait fixture emulates touch input at 390 × 844 CSS pixels and device scale 2. The aperture is visible for only part of the route. A crossing bird, rail, cloud or door frame can change the readings.

| Paired measurement near the doorway | Desktop | Portrait |
|---|---:|---:|
| Source peak before exposure | 10,214.78 | 10,219.88 |
| River peak in the same frame | 67.51 | 58.14 |
| Ratio of peaks | 151.30 | 175.80 |
| Source peak behind the washroom partition | 0 | 0 |

The two walks sample at 60 and 30 Hz respectively and measure the two peaks at slightly different points along the walk. These values are in linear scene units. Neither value represents the luminance of a monitor. At four test widths the clear shutter agreed with the analytic aperture integral within 0.053%. Its halfway position admitted half the clear signal to storage precision. The closed position measured zero. In free flight, aiming at the collector from 1.01 radii at noon produced a peak scene sample of 50,432 and integrated excess of 106,432. A scale in the alpha channel of the one-pixel integral lets that signal exceed 65,504 without overflowing half precision. No measured colour or integral sample was infinite.

The slope calculation reduced the relative RMS error against the reflected directions from 12.18% to 0.774%. A separate [return under the oak lining](eaves.md) uses a spectral table fitted at four positions, four wave phases and eleven times of day. In a repeat at one of those phases the largest channel residual was 0.00295 against a peak red integral of 0.03677. Boat wakes and wave motion affect the instantaneous return.

For the incoming path, 35,000 chords across seven times of day were compared with a 32 × 12 integration. A three-point rule with four stations per incoming path stayed within 0.407% relative RMS at every hour tested. In two interleaved 1,920 × 1,080 test runs the median GPU time for the isolated full-screen pass was 0.121–0.122 ms without incoming attenuation, 0.228–0.229 ms with four stations and 0.261 ms with six. This chart excludes geometry and post-processing.

## Time sampling on water

The [temporal instrument](../scripts/optics/pulse.mjs) holds time fixed every eighth frame for a separate 6 × 6 integration, then resumes the same water motion. At each point it compares the production history filter with five alternative weights using identical inputs. A separate Python model reconstructs the lens and response curve from the stored linear plates. Over 33 frames the largest reconstruction RMS was 0.291 of one 8-bit code per channel.

The moving-glitter test compares one small swath at five instants. Each of the 180 rays in each camera uses the live laminated balustrade pass after the water. The glass matters most when looking down through the guard. In the portrait view, leaving the glass out of the reference alone produced an apparent 10.6% loss of reflected energy.

| History | Desktop error in display codes RMS | Portrait error in display codes RMS | Desktop energy error | Portrait energy error |
|---|---:|---:|---:|---:|
| New image only | 8.23 | 6.69 | −0.0% | +2.6% |
| Installed coefficient of 3 | 4.42 | 5.22 | −1.2% | +0.1% |
| Coefficient of 15 | 4.41 | 5.27 | −1.0% | +1.4% |

Rejecting previous light too quickly amplifies flicker. Carrying too much history smears new crests into the previous ones. On desktop the first temporal difference fell from 12.39 display codes for a fresh frame to 2.53 with history. The corresponding portrait figures were 9.24 and 3.85. These measurements depend on the motion, field of view and phase of the waves.
