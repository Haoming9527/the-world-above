# Looking through the balustrade

The guard is a row of five 17 mm infills. At the apartment door, sunlight bouncing off the river competes with a much fainter image of the clay deck, the threshold and the curtains. A step to the side moves these reflected objects against the posts. At a shallow angle the reflected tripod and garden become more legible.

## What the eye sees

In the [Tugun balcony photograph](https://www.aihomesearch.com.au/4-369-golden-four-drive-tugun-qld-4224-db745e07), the tile joints read in reflection over dark surroundings and almost disappear against open sky. A narrow coloured edge and irregular deposits catch light at the joins. The [Morada Navegantes balcony](https://www.immobiliernordeste.com.br/portfolio-1/edf.-morada-navegantes) shows the changing contrast between a shaded floor, the handrail and a facade seen through the glass. The photographs informed the material and viewing tests only.

The [slab model](../src/home/laminate.js) uses a common refractive index of 1.52 and a weakly absorbing bond. For each polarization it computes the [Fresnel power coefficients](https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission) and sums repeated internal returns. For single-interface reflectance `r` and one-way internal transmission `a`, total transmission is `T = (1-r)² a / (1-r² a²)`. Reflection is `r + r a T`. The two polarizations have equal weight.

At 630, 550 and 460 nm, [Rubin’s data for low-iron soda lime silica](https://refractiveindex.info/?book=soda-lime&page=Rubin-lowiron&shelf=glass) supply the extinction coefficients. The 16 mm of glass attenuate each channel by an optical depth of `4π k d / λ` at normal incidence. The 1 mm bond adds an assumed optical depth of 0.002. These three wavelengths approximate a broadband response. The clean model transmits 89.51% and reflects 7.97% in linear Rec. 709 luminance at normal incidence. As a cross-check, [Australian Glass Group, AGGLam performance table, p. 23](https://agg.com.au/wp-content/uploads/2026/04/AGG-Performance-Data-Glass-Only.pdf#page=23) gives 89–90% visible transmission and 8% reflectance for 15.04–19.04 mm low-iron structural laminates.

| Angle to the normal | Transmission | Reflection |
| --- | ---: | ---: |
| 0° | 89.51% | 7.97% |
| 60° | 81.70% | 15.26% |
| 75.52° | 57.82% | 38.99% |

Refraction through to the far face determines where the beam first meets a compressed seal. A 6.5 mm rise over the rubber gasket and a short return at the 96 × 67 mm clamps are optical profiles. The underlying opaque shoe, retainers, cast shadows and bake geometry remain intact. The [optics of deposits on low-iron glass](https://www.nature.com/articles/s41598-019-56868-z) informed a weak scattering term near the seal. Its coverage, colour and phase function are design assumptions. The marks stay in the physical coordinates of the outer surface. Their illumination follows the live shadow of the balcony and the cloud field.

## Rendering

The ordinary room probe cannot recover the perspective of a reflection in the guard. A single off-axis camera mirrors the eye across the near face. Its frustum covers the visible part of the five coplanar panels. It sees the real room with the current lighting atlas, shadows, sliding doors and plants. Spatial bounds limit the index ranges submitted for batched opaque surfaces. The reflected view shares the original geometry and textures. The second return samples it again with an offset from two internal crossings and a distance estimate based on the clay floor. This approximation is best on the deck. A parallel window leaves the transmitted beam direction unchanged. The renderer neglects the small lateral offset in distant scenery.

An exterior observer sees the local structure against the same [distant habitat survey](../src/river/reflection.js) as the river. This approximation omits individual buildings and moving water in the reflected background. Beyond 19 m and in secondary views the original forward material supplies a cheaper response.

The [camera pipeline](../src/view/film.js) keeps clear panels out of the initial scene draw. Otherwise the river replaces the panel contribution over water. During ordinary walking, it blends the transmission and reflection into the linear image after the water, contact, cloud and fine bridge passes and before temporal integration. The exposure meter and wide lens scatter see the underlying view in this mode. With temporal integration off, including close inspection and byte colour, the guard blends directly over the river return before the lens passes. Both paths preserve the original depth and the separate distance in alpha. Overlapping transparent surfaces still share the opaque depth.

## Checks

Use a development server with hardware WebGL 2, reverse depth and floating-point colour support. Supply `WORLD_URL` ending in a slash for another local port. Set `GUARD_QUERIES=128` to measure the guarded draw in isolation.

```sh
node tests/laminate.mjs
node tests/laminate.mjs --touch
```

The [test](../scripts/laminate/measure.js) compares the actual GLSL with a separate sum over individual reflected and transmitted rays. Of 2,051 cosine inputs, two extend just beyond the physical endpoints to exercise rounding. The largest absolute error in either coefficient was below 0.00000025. The test also compares the eye-to-image intercept of a moving door stile with the detected centre of the rendered metal. An emissive identification colour isolates this object for the measurement. Over 17 positions of door and eye the largest error was 0.83 reflected texel on desktop and 1.24 on compact. All measurements fell within the width of the stile.

Chrome on the NVIDIA GB10 preserved all 16,434,900 measured values in each of the two depth channels across five poses on both profiles. The 1920 × 1080 desktop and 390 × 844 CSS portrait tests used four hardware samples. Portrait used a 749 × 1620 scene resolved to 499 × 1080. Both ran on desktop hardware. Each timing below is the median and 95th percentile in milliseconds from 128 non-disjoint GPU queries after warm-up, covering the local capture and both linear blends. They exclude the rest of the world and do not predict a phone's frame time.

| Position | Desktop median / P95 | Compact median / P95 |
| --- | ---: | ---: |
| Doorway | 0.483 / 0.721 | 0.241 / 0.319 |
| Turn | 0.403 / 0.498 | 0.223 / 0.471 |
| At the rail | 0.218 / 0.336 | 0.063 / 0.096 |
| Outside | 0.203 / 0.282 | 0.087 / 0.118 |
| Oblique at night | 0.556 / 1.104 | 0.237 / 0.255 |
