# Pear Water

Stand at Tamarind Quay and look through the gap east of the twin stacks. Follow the bridge over the river and turn up the switchback below the Express. Conduit Lane passes five filter houses cut into the hill. Look for a green enamel plate on one of the brick piers. The pale lines on the lower face of the bank are lengths of the old stone keying, visible between groups of sedges.

The intake at the stone towers dates from 6088. The original beds fed the walled pear terraces. The elevated railway came later. One section of the old header follows the coping, bends above the last support and returns to the ground through a foot valve. A later extension uses separate screens for the cooling fans. Eighteen apertures share their spring line with the bearings of the inner grilles. The masonry behind the openings, louvres, hatches and service stairs all occupy physical space. The inaccessible tanks, pumps and buried drains have no interior rooms.

## The enamel scale

Look at the sight glass and use the action prompt to read it. The small red float follows the local hydraulic head. Use the clock to watch the night refill or catch the morning delivery. Back away with the same action. The inscription refers to the original lift.

A 152.4 m² water surface behind intake four rises from 1.281 m to 1.892 m above the local datum. The overnight transfer starts at 19:00 and stops at 05:30. The morning feed stops at 10:15. Half cosines ease both valve schedules to zero flow at the endpoints. The volume change is 93.1164 m³ per cycle. The sound sources follow the valve and screen positions and the flow derivative. This models a controlled daily schedule for one bank, without a network fluid solver. The eye, marker and scale share a tangent frame at the middle pier. The top and bottom valves isolate the glass.

The [stair construction](conduit-steps.md) connects two changes in level around the original trees. The two path centre lines measure 142.74 m and 16.09 m. The filter house and stair foundations replace 65 exposed pieces of erosion control. The other 129 and all downpipes, grates and slot drains remain. The 1,657 sedges grow in open strips on the slope, clear of the paved ground by at least 22 cm in the placement test. The flora uses the existing [grove meshes](grove.md).

## What informed the site

* In [ASPECT Studios’ Caulfield to Dandenong linear park](https://www.aspect-studios.com/projects/caulfield-to-dandenong-railway-linear-park) the protected walk varies in width, bending around established trees. The original viaduct openings and the steep edge above the lane set the alignments here.
* The dark spring lines behind a horizontal pipe in [the Ōkubo account](https://ameblo.jp/takashi-cafe2019/entry-12750832207.html), the end towers in [the Oswestry inlet photograph](https://www.geograph.org.uk/photo/2600092) and the projecting cornice and inset ventilation at [Stara Orunia](https://www.gdansk.pl/wiadomosci/Zbiornik-Stara-Orunia-znow-otwarty%2Ca%2C266002) informed the succession of structures.
* The light scale, isolation fittings and guard rods on the [INVARD assembly](https://invard.ru/fotogalereya/tek-uv/images1/021.jpg) and the [EPCB gauge](https://www.epcbboiler.com/epcb-boiler-water-level-gauge.html) helped establish the readability and physical depth of the instrument.
* [Adrian Taylor’s Kents Bank photograph](https://www.geograph.org.uk/photo/8140910) shows turf running across joints in the sloping stone. [The Erie Canal views at Gaines and Holley](https://www.nyscanalintegrity.org/gallery-3) show maintained slopes beside narrow, continuous working paths.

Those photographs are visual references. [Stone Wall](https://polyhaven.com/a/stone_wall), photographed by Charlotte Baglioni and processed by Dario Barresi, is included in adapted form under [CC0](https://polyhaven.com/license). The preparation script fetches five inputs, checks each SHA-256 digest and measures the relation between tangent normals and elevation on the 2 m patch. After rejecting deep crevices the two median slope ratios were 0.09851 and 0.09820. The soil shader follows the downhill pitch of the cut. An interpolated view-ray intersection and short light ray describe small joints below the resolution of the terrain mesh. These details affect the visible relief. Feet follow the surveyed terrain and individual iron and limestone plates.

The WebP contains a pigment panel and three greyscale panels for tangent X, tangent Y and height. The lookup uses two independent mip chains on one array sampler. This avoids applying YUV chroma subsampling across unrelated normal components. The 95th percentile angular error after transfer fell from 17.67° to 5.29° in the 896² version. It measured 5.52° at 448². The mapped stones use the measured mean roughness of 0.826 with a wetness adjustment. Local joint occlusion modulates albedo. Direct self-shadowing fades with projected footprint.

## Diffuse light

The two consecutive browser exports start with a blank incoming plate. Both exports capture the unculled housing, rail, sheds, vegetation, gardens and municipal pavement at the same positions. The registered plot outlines replace the camera-specific instance lists. The 384 m × 264 m lighting rectangle runs parallel to the railway at a spacing of 0.375 m. The transport scene extends beyond the rectangle. Between its easternmost and westernmost corners the surface normal turns by 10.25° around the spin axis.

The [same solver as the peninsula](peninsula.md) traces a diffuse sky, local lamps and four directions of reflected sunlight. Direct visibility, weather and primary reflections remain live. The release uses 768 paths per sample and five diffuse bounces. The ground shader reconstructs five coefficients and a tint from a pair of exact 24-bit words in the parcel texture. It reconstructs radiance before bilinear interpolation and uses two taps on a long footprint. Near the boundary it blends to the larger estate field. The ground uses the existing local lamp pass. A separate map describes the solid parts of the filter beds and stairs. It includes the diffuse response of those parts to the working lights.

The [housing charts](housing-light.md) add the actual front and return faces of each wedge stone, its soffit and its spandrel. A sample on a tapered face follows the indexed triangle under its texture coordinates. The integration weights follow the area on each side of that diagonal. Clamping the filter to each chart keeps adjacent blocks separate. The signed sun coordinate weights the small reflected sunrise signal to keep it visible in the shadow of the railway. Each lighting basis has its own shader program cache key.

| Quantity | Measurement with gallery houses, front courts and the painted garden gate |
| --- | ---: |
| Exported triangles including 187 degenerate faces skipped by the solver | 10,109,342 |
| Lamp triangles | 1,480 |
| Soil and street receivers | 720,896 |
| Building charts | 10,467 |
| Building receivers | 1,095,589 |
| Largest position error at the triangle, cylinder or box | 0.022 mm |
| Largest area-weighted discrepancy over six building signals | 0.49% |
| Quantized ground sky RMS error | 0.00196 |
| Clipped ground coefficients | 0 |
| Ground and building payload together | 1,900,921 bytes |

Two exports matched for all geometry, metadata and sample coordinates. The reconstructed building bytes agreed between Python and JavaScript at every receiver. The GPU check read back 1,536 bank locations at each of seven conditions including distance transitions and the four solar anchors. The maximum linear RGB or coverage error was less than 0.00001951. With the WebGL texture limits set to 16 per stage on the touch run, the busiest checked shader used 15 slots. The waterworks used at most nine in its building pass.

## Rebuild and verify

Run from the project root. Use the browser, Python environment and compiled transport tool described in [the peninsula build](peninsula.md). The test expects a running development server on the loopback address. The texture preparation can run before the first build. The baked plate ships in the project.

```sh
export WORLD_URL=http://127.0.0.1:5178/
export OUT=../work/waterchecks
python3 scripts/estate/strand/quarry.py --cache ../work/stone
VIEWS=loggia node scripts/estate/strand/watch.mjs --inventory --links --tables
SITES="$OUT/input.json" node scripts/estate/strand/filter.mjs
node scripts/estate/strand/atlas.mjs
node scripts/estate/strand/drainage.mjs
STRAND_SPP=768 bash scripts/estate/strand/light/bake.sh ../work/north ../work/bake public/estate/basin.bin
OUT="$OUT/desktop" node scripts/estate/strand/night-store.mjs
OUT="$OUT/touch" node scripts/estate/strand/night-store.mjs --touch
node --test scripts/audio/district.test.mjs
```

The bake script runs two complete exports, compares them and writes the solution to the scratch directory. Omit its third argument to leave the installed binary untouched. `PENINSULA_CPU=1` selects the CPU tracer. Reuse the verified exports by setting `STRAND_REUSE=1` only when geometry, weather anchors and surface reflectance remain unchanged. Both `night-store` runs read the installed plate from a live browser. With no `OUT` they still perform all numerical checks.

In a separate run, `STRAND_TEST=relief FRAMES=32 node scripts/estate/frontages/timing.mjs` compares the moving perspective and light ray to a surface that retains the same normal and pigment maps. Use `STRAND_TEST=plate` for the soil transfer lookup. Add `TOUCH=1` to select the compact browser profile. The test alternates the submission order within pairs and checks both draw counts and triangles.
