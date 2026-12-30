# Daylight, lamplight and glass

The [room model](../src/light/interior.js) relights fixed geometry from a sky field, four sun directions and the practical lamps. Direct occlusion still comes from the current scene. The [moving linen](linen-light.md) changes the direct beam and the reflected sunlight from the first two directions. The apartment’s five baked maps and per-vertex coefficients share a common chart signature. The [compact version](compact-light.md) retains the placement of the charts. A geometry change must match a new set of lighting samples before a production build can load the room.

A 17 × 6 × 21 grid holds six directional values per location. Moving cloth and other mobile objects use these data and a normal-dependent weighting. The plants use smaller [directional volumes](leaf-field.md) that follow both sides of the blades. A passing cloud attenuates the direct and bounced sunlight. Moving the curtains changes both the sky and sunlight gains. The grid updates within a small radiance tolerance to avoid a complete texture upload on every animation frame.

For reflections, two six-sided [radiance probes](../src/light/reflection.js) see the rooms from separate centres. Three.js filters a 256-pixel cubemap per room at six GGX roughness levels. Sharp rays intersect the nominal walls before they enter the probe. At high roughness, the lookup tends towards the original reflected direction. This approximation does not provide exact parallax on every object. The [washstand mirror](bath.md) uses a planar pass and its own virtual eye for that reason.

A scrub of the clock continues to illuminate the world as the pointer moves. After a 172 ms pause the expensive probe capture can run. A curtain command waits for the actual cloth to reach its new position. When the visitor is away from the apartment, the probes wait until the visitor returns. The washroom still has its own continuous light when the main lights are off.

## Verification

Run the following on a development server. The tests take their samples upstream of exposure and tone mapping.

```sh
node --test tests/scrub.test.mjs
node tests/reflect.mjs
node tests/reflect.mjs --touch
node tests/leaf-room.mjs
node tests/stave-profile.mjs
```

The probe test reads 8,192 equal-solid-angle directions at each of six levels in actual WebGL. It checks that rougher levels reduce the variation, verifies the moving mirror, and measures the room twice with each contribution turned off and then restored. Desktop and narrow touch layouts passed in Chrome on GB10. Both use the same physical GPU.

| Mean quantity at a fixed view | Before | After |
| --- | ---: | ---: |
| Bedroom, mirror-sharp luminance at 22:06, lights switched on | 0.00111 | 0.01413 |
| Washroom, same switch | 0.14037 | 0.14070 |
| Green channel of the moving light grid, gathering the sheers | 0.05631 | 0.06941 |
| Green channel of the grid, simulated solar visibility falling to 3% | 0.06941 | 0.04338 |

Restoring the light returned the measured grid mean exactly. Removing and restoring the bedroom reflection and solar bounce left mean absolute radiance changes below 0.00000004 on the 880 × 495 desktop check. The washroom probe recovered exactly. Repeated clock edits requested one final room update. A further change down on the quay produced no remote room capture, and the apartment caught up on return.

The test manipulates cloud visibility directly to isolate the effect. The living scene samples the [animated cloud field](clouds.md). Room bounce gains on a moving curtain are interpolated. The static part of the transport solution is not retraced for every cloth fold.

## Contact at the balustrade

A recurring flash in the walk from the bed came from the top surface of a 44 mm bronze base channel at a shallow angle. The sun was grazing the channel under ten stainless clamps. A 3 mm rise from the lip to the rubber seal put most of the difference between lit and shaded metal below the shadow map bias. Removing the local environment reflection did little. Removing direct light or the channel surface isolated the source.

The [channel shader](../src/home/shoe.js) projects the three upper bevel stations into a plane normal to the light. Its visible tangent determines the fraction of the collector seen over the seal. The retainer uses an inscribed box, and the exposed metal has a higher roughness than the sheltered stiles. The camera and baked geometry retain all the bevels. At the early-morning test viewpoint a group of eight bright samples across the clamp dropped from 8.68–10.26 to about 0.02 in linear green. Glints remain on exposed parts of the channel.

`node tests/channel.mjs` compares the shader with ray intersections against the physical rounded boxes over ten lighting positions. Of 24,576 points along the base, 15 blocked rays fell below half coverage. Of 24,576 points near clips, 88 were missed. No open ray reported majority obstruction in either set. These residuals include the modeled penumbra and the conservative box inside each rounded clip. The same comparison using a square section for the seal missed 418 and 189 blocked rays respectively.

## Woven surfaces in 17D

The [bed](bed.md), chair, [draped pullover](chaircast.md) and [oak soffit](eaves.md) share a five-bounce solve at 58 samples per metre. The chart signature is `1d810e0f`. The pots and fixed roots have separate signatures because they share geometry with the moving leaves. The survey exported 895,341 triangles. The tracer skipped 2,105 zero-area faces. The field uses four solar directions and 1,024 paths per receiver across 3,549,263 locations before selective refinement. A repeat acquisition reproduced the geometry, receiver coordinates and metadata byte for byte. The [planter anchors](planter-light.md) supply the 18,045 rigid points on the seven garden meshes.

After [tracing the curtain states](linen-light.md), the twelve installed files passed the moving-vertex check. The transfer is 7,207,920 bytes for full lighting or 6,352,262 bytes for compact, including the shared coefficients. In the installation comparison, 21 desktop and 21 emulated portrait views matched the staged bake within one 8-bit code value, including the chair in daylight and at night. Each pass used the same exposure system. This checks reproducibility of installation. The directional and reflection tests above check the light response.

## The mulberry pendant

The [lit and unlit paper](https://image.rakuten.co.jp/iraka/cabinet/kanban/akari/img57211869.jpg) shows how a pasted join catches room light, then darkens against the illuminated paper. A [closer view](https://captainsbamboo.com/cdn/shop/files/DSC03119.jpg?v=1772463446&width=3840) guided the slight variation in rib width and fibre density. Both photographs served as visual references.

The [shade](../src/home/lantern.js) has six paper panels over 32 courses of split bamboo. Its [material](../src/home/mulberry.js) filters each 2.1 mm rib over a pixel and turns the paper normal across the ridge. A generated 128 × 128 texture supplies fibre slope and density. The glow follows the globe position and the bedside switch. The room solve keeps the original emitter power.

A low-order fit estimates the light reaching the inside from the opposite sheet. It integrates the room’s four lighting channels across the paper triangles, accounting for both openings and approximating the globe as a 62 mm occluder. Recheck the fit if the pendant moves or the window changes substantially.

Run `node --test tests/mulberry.test.mjs` to check ceiling contact, socket overlap, rim seating and course registration. The test also installs the full and compact room materials and checks the automatic dimmer and both switch positions.

## The joint beside the curtain

The skim coat meets a 320 mm wide concrete pier beside each curtain. The original shadow pass used the far face of the pier as seen from the sun. At the intersection with plaster, the depth margin falls to zero. Individual taps of the shadow filter then admitted sunlight, drawing a dotted line up the jamb. Using both faces of the visible pier removed that line but incorrectly darkened exposed concrete.

[The two interior depth sections](../src/home/jamb.js) record an additional depth inside the solid. Each fits inside the real pier, with 68 mm clearance to the open side and 70 mm to the front and back faces. The outer edge has 8 mm clearance inside the party wall. They contribute 24 triangles in one shadow draw. The sections stay off the colour, reflection and diffuse bake paths.

Run the second test with a local development server. It isolates the same pier, renderer and directional light. Five sun angles, four map sizes and three receiver planes sample 3,686,400 points per configuration. The real pier with only back-face depth had 70,826 samples over 10% error on the plaster. The two-sided alternative lost 42.6% of the incident light on the exposed edge on average. The interior sections preserved every expected lit and occluded value at the eight-bit readback precision of this check. The test does not measure silhouettes or penumbra width.

```sh
node --test tests/jamb.test.mjs
node tests/jamb.mjs
```
