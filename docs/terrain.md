# Terrain in the visitor's field of view

The four terrain meshes each contain an ordered list of quadtree patches. They all use the same grid geometry. A single bounding sphere for an entire quadrant fails to exclude many patches behind the observer, especially at the shore or when looking across the cylinder.

The renderer now computes a box for each curved patch when the quadtree changes. The near radial surface uses a maximum over the two source surveys with an extra texel for interpolation. The far radial surface includes the lowest measured point and the full crack-hiding skirt. The calculation includes the cylinder's sag over the angle of the patch, the tidal wall adjustment and a guard for half precision. The projection expands by a pixel along each edge to cover the exposure samples. If either the view or the source list changes, a second instanced buffer receives just the surviving patches in their original order. Identity is preserved for the source mesh and all other passes. Reflections, shadows and road construction need the original survey even beyond the camera's frame.

## Measurements

The test pair uses the same camera, shift, time and shading. One draw uses this selection and the next restores the original instancing. The order alternates. The values below are the median sum of the WebGL timer queries on the terrain draws alone, in milliseconds on a GB10. This development measurement predates the final forest and support shadows. Desktop used 32 pairs at 1920 × 1080 on tier 2. Compact used 36 pairs at 499 × 1080 on tier 0 on the same computer.

| View | Full list → submitted | Desktop ms | Compact list → submitted | Compact ms |
| --- | --- | --- | --- | --- |
| Amber bank | 1,102 → 317 | 6.482 → 6.420 | 346 → 95 | 1.159 → 1.132 |
| Market | 1,132 → 336 | 6.461 → 6.390 | 343 → 64 | 1.003 → 0.990 |
| Balcony | 772 → 233 | 3.466 → 3.411 | 280 → 64 | 0.647 → 0.617 |
| Veranda | 1,132 → 317 | 6.086 → 6.019 | 352 → 78 | 0.847 → 0.840 |
| Wheat | 811 → 234 | 4.476 → 4.414 | 238 → 63 | 0.657 → 0.653 |
| Café | 1,171 → 327 | 2.492 → 2.422 | 397 → 94 | 0.410 → 0.393 |

This saves vertex work. The visible pixels still receive all lighting and texture samples, so the measured GPU savings were modest. A synthetic CPU test of 1,156 tiles with 379 surviving took 0.012 ms per call during a simulated walk and 0.052 ms when replacing every source list on every frame. These costs can be larger than the GPU gain on some devices. Neither number measures overall frame rate.

## Reproduce

```sh
npm run build
node --test tests/terrain-view.test.mjs
DIST=dist node tests/terrain-probe.mjs ../scratch/eye
DIST=dist node tests/terrain-probe.mjs ../scratch/eye-touch '{"q":0,"touch":true,"exact":true}'
DIST=dist node tests/terrain-cost.mjs '{"cull":true,"frames":32}' ../scratch/eye-time.json
DIST=dist node tests/terrain-cost.mjs '{"cull":true,"frames":36,"width":499,"height":1080,"q":0}' ../scratch/eye-compact-time.json
```

The geometry test checks 612,102 mixed-resolution positions against the conservative bounds. The browser fixture requires WebGL 2 with half-float rendering and readback. It visits 24 positions, including the quay, a seam between surveys, the end of the cylinder and the axis. It requires exact equality for the isolated terrain before tone mapping. It also reads the entire scene in HDR and display RGB with selection on, off, and on again. In the development comparison all isolated desktop terrain pixels matched, including the four-sample resolve. Across the 24 full frames, 19 display pixels changed by at most one level between variants. Repeating the original view changed 18. On compact, both the HDR and display comparisons were exact. Use `exact` to require bitwise stability for the whole HDR frame on devices where repeated draws are stable.

See [the rendering checks](preflight.md) and [the station visibility tests](station-culling.md) for complementary measurements.

## Integration check

With the expanded forest, canopy depth pass, buttress shadows and service deck supports, all 24 isolated HDR terrain comparisons matched on both profiles. Both desktop whole-scene comparisons changed three display pixels by one level in total. Compact at 499 × 1080 retained exact HDR and display values. The framebuffer used four samples on desktop and two on compact. The balcony submitted 245 of 793 patches on desktop and 85 of 316 on compact. Median rendering time for the terrain there was 4.368 ms against the uncut 4.452 ms on desktop, and 0.852 ms against 0.878 ms on compact.

## Tunnel mouths and early depth rejection

Only the four railway cuttings can remove terrain fragments. A conditional discard inside the fragment program made the GPU shade large areas behind walls. Omitting the hidden river bed changed the reflection buffer, even where the colour of the river looked unchanged. That experiment was rejected.

With reversed depth the main eye pass separates the list for each quadrant at the first and last visible tiles that could contain a cutting. For a lateral curve parameterized by `t(1-t)(a + bt)` on the unit interval, the maximum magnitude cannot exceed one quarter of the greater of `|a|` and `|a+b|`. The bounds include the full width, a 4 m survey margin and two grid cells on every side. Tiles in that interval run the original shader. The tiles before and after it share the same uniforms, vertex code, materials, textures and light response, with the discard compiled out. This also preserves the order in which overlapping skirts arrive at equal depth. Reflections and shadow maps still receive the complete terrain. The logarithmic depth path keeps the original program on all tiles.

At four quadrants of 3,072 entries the two extra lists, cut flags and source indices cost 324 KiB in typed arrays, plus up to 288 KiB in instance attributes on the GPU. There are at most eight extra instanced calls. For controlled timing of **other** material variations set `app.portals.hills.split=false` in the test tab, as in the estate lighting comparison.

```sh
npm run build
node --test tests/terrain-view.test.mjs tests/terrain-cuts.test.mjs
DIST=dist node tests/terrain-probe.mjs ../scratch/cuts '{"tunnels":true}'
DIST=dist node tests/terrain-probe.mjs ../scratch/cuts-touch '{"tunnels":true,"q":0}'
DIST=dist node tests/terrain-cost.mjs '{"cull":true,"kinds":["base","shared"],"frames":32}' ../scratch/ground-time.json
DIST=dist node tests/terrain-cost.mjs '{"cull":true,"kinds":["base","shared"],"frames":32,"q":0,"width":390,"height":844,"touch":true}' ../scratch/ground-touch-time.json
```

The CPU check includes 688,296 samples over the four curves. The browser check adds four angles at each portal to the existing 24 perspectives. It compares all three resolved coordinates in a half-float pass on the same multisample buffer. The regular HDR and display comparisons run separately. The control program is repeated to bound differences from unrelated draws in the frame. For a material comparison, `base` is the shipping split, and `shared` runs the cut shader on the same visible tiles throughout.
