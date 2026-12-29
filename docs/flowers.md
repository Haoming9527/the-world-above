# Swift House

## A covered crossing on Tamarind Quay

The growing house dates from 6014. At 04.30 the carts roll in from the river. Vela & Daughters, M. Serra, Night Ferry and Nº 6 trade from 05.30 until noon. The public can cross the building all day and at night. Two clocks follow the habitat's solar hour, on both the inside and outside faces.

Enter from the east through the arch below the clock. On the right, the green crank on the end of the tulip stand winds the linen sunblind. At the far end of the hall on the same side, lift the flower press by its handle to find a preserved windflower and a note to Rin, dated 26 April 6118. Look at the letter and press **E**, or tap it, to read it. Step back and use the raised handle to shut the press. A little way behind the stands is the potting sink, fed by Quay Works return line 6.

## Setting out

The local origin is at arc coordinate −38.5 m, elevation 0.119 m, axial coordinate −91.5 m. Local east is +X and the river is on the −Z side. Ground sampling, object frames and collision positions follow the habitat's curve. Both crosswalks meet the surrounding paving at a height of 45 mm, with a 74 mm rise over the final two metres. The walking map registers the outer court as concrete and the hall as tile.

- The 49 × 37 m court extends from −63 to −14 along the rim and −110 to −73 down the axis.
- The centre lines of the end walls stand 30.66 m apart. The eaves span 19.02 m. The upper lantern and finials reach 12.20 m above the walking surface.
- Seven bays of 4.38 m divide each of the side walls. The four entrances stay open. Interior racks, potting tables, delivery carts and the press stand to either side of the crosswalks.
- The module exposes six positions for the crowd system. Three sellers face their worktops, two people stand in the aisles and a visitor sits on the outer bench. The crowd manager owns occupancy.
- `flowers(app)` runs after the quay and ward have registered, before the shared grove is committed. It adds the group to the scene and registers its own surfaces, barriers and actions. Pass `visitors` to the crowd manager, call `update(camera,dt)` before rendering the street shadow atlas and register `setQuality(tier)` with the quality controller.
- The crank and latch emit `flower-roll` and `flower-latch` through the host attention system. The letter uses `paper`. Conversation and water ambience live in the spatial audio system.

## Photographic target and construction

The relevant visual references were examined before modelling. The hard midday light in [Gareth Gardner's Temperate House study](https://garethgardner.com/portfolio/temperate-house-kew) and [Donald Insall Associates' restoration record](https://dia.co.uk/project/temperate-house-kew-gardens) shows the thickness of the secondary ironwork, overlapping sash bars and glazed lantern. The brick shoulders and diagonal iron bracing draw on the [London Museum's photographs of Smithfield](https://www.londonmuseum.org.uk/blog/smithfield-market-the-iron-legacy-of-sir-horace-jones/). A consistent material distinction between the painted casting, copper, cut stone and fired brick matters at the morning grazing angle.

The clustered colour of cut stock, deep service aisle, pail sizes and bent tickets follow photographic observation of [New Covent Garden](https://newcoventgardenmarket.com/flowers/) and two walks through Columbia Road by [Alphe](https://alphes-corner.com/2020/06/22/columbia-road-flower-market/) and [Dominika](https://heydominika.com/blog/the-prettiest-market-in-london). Individual flower construction drew on Longfield Gardens' [cut daffodils](https://www.longfield-gardens.com/blogs/fall-planted-bulbs-how-to/tips-for-using-daffodils-as-cut-flowers) and [Actaea](https://www.longfield-gardens.com/products/narcissus-daffodil-actaea) and Gray Floral's [Mistral anemones](https://grayfloral.co.nz/products/cut-flower-anemone-mistral-12-seedling-pack). The narcissi have six overlapping tepals and a recurved fluted cup. The anemones have a central disc with a dark fringe of stamens.

The 65 pails and pots across the stands, worktops and delivery cart hold 962 instanced cut stems, including bay and eucalyptus. All three detail levels have three-dimensional curved foliage and flowers. The near level adds petal folds, the division of the tulip whorls and stamen geometry. Placement, opening, bow, hue and size vary from stem to stem. Moving the camera changes which of the three meshes each bunch uses. Coarse flowers remain behind the viewer for reflections. On tier 3 the nearest range also accounts for the projected size of the petals. At 4K it can extend up to 44 percent farther along the aisle. The lower tiers keep their previous distance thresholds. The grove supplies the separate exterior trees and bed planting, growing stock, pots at the sink and hanging baskets.

Of the cut stock, 499 stems are tulips. The offline arrangement pass tests a sphere through the broadest part of each head against its neighbours and the bent cross sections of the upper leaves. It accounts for the shader's individual lean and opening, with room for motion in the breeze. First it turns a stem about its cut end. If that does not suffice it changes the lean or trim. The generated table adjusts 149 cuts. The original 15 head contacts and 77 leaf contacts in these conservative envelopes dropped to zero with a minimum sampled gap of 7.56 mm. These measurements describe the sampled envelopes. Soft leaves on adjacent stems can still touch.

## Light and mechanics

The fixed scene contains 238,702 triangles and 263,252 light receivers. The fixed transport run excludes slender stems, moving parts and transparent panes from ray occlusion. It includes 2,804 emissive triangles on the lamps and sign hoods. The production solve used 1,536 paths per receiver, five diffuse bounces, spatial emitter sampling, a graded sky and four independent solar directions. At runtime the engine blends those indirect responses with the current sky, daylight and local lamp values. The direct sun, rolling shade shadow, street reflections and atmospheric effects stay view and time dependent. Each bunch uses three light samples. The lid and brasswork use directional samples at three opening angles, with six orientations at each of nine positions per angle.

The flower press rotates 100 degrees in 0.839 seconds. The wheel turns through 1.54 revolutions as the sunblind extends in 1.335 seconds. Its vertex positions, normals, metric cloth coordinates and shadow update throughout the stroke. A shallow water surface at the sink carries a fading circular normal disturbance centred on the running spout. Moisture deposits on the iron and lower brickwork are concentrated near the runoff pipes and ground.

After lighting, the static mesh streams share a vertex store per material. Draw ranges select the active detail. Subpixel fragments drop away in the two most distant ranges. Static shadow geometry shares the same buffers and omits the smallest fittings. At the standard tier the stationary scene has 238,702 triangles at the centre, 27,904 at 128 m, 11,668 at 260 m and none beyond 768 m. These figures exclude moving assemblies, flower instances, host planting and people.

## Reproduction

Run the commands from the project root. The drawing script needs Python 3, Pillow with WebP, NumPy, SciPy and the URW Base 35 OpenType fonts. Set `URW_FONTS` to their folder if it differs from the Debian default. The optional OptiX build is documented in [the transport solver](../scripts/transport/README.md). CPU and CUDA builds also work. Tiny numerical differences between hardware backends can change the final table.

```sh
mkdir -p ../work/flowers
python3 scripts/flowers/print.py
node scripts/flowers/spacing.mjs
node scripts/flowers/export.mjs ../work/flowers
bash scripts/transport/build.sh ../work/flowers/tracer
python3 scripts/flowers/bake.py ../work/flowers ../work/flowers/tracer
node scripts/flowers/spacing.mjs --check
node scripts/flowers/check.mjs
```

The published files are `public/flowers/press.webp` (206,828 bytes, 28 printed plates) and `public/flowers/daylight.webp` (696,926 bytes, eight monochrome responses). The two files total 903,754 bytes. The decoded transport table is transient. The resident mesh stores two normalized four-channel byte attributes per vertex. A fresh drawing run reproduced the graphics and atlas coordinates byte for byte. Rearranging or editing static geometry requires regenerating the transport table. A change to the tulip distribution needs a fresh `src/flowers/ties.js` from `spacing.mjs`. If changing the tulip shape or deformation, update the clearance envelopes at the top of the script to match.

## Verification

The Node fixture checks finite attributes, valid faces, winding, metre bounds, static layout agreement between standard and compact profiles, walkable supports, each camera position, visitor clearances and both strokes of each mechanism. In the recorded run all 5,166 sampled walking positions along both crossings cleared the physical barriers, including the lanes 1.5 m to either side. In 516 floor ray tests the largest difference from walking height was 0.013 mm. The deployed cloth edge remained at least 3.127 m above the floor.

With the local app on port 5178, the following fixture captures the production scene. It accepts `WORLD_URL` when a different local address is in use. Camera positions come from the module's surveyed stops. Interaction runs use keyboard events or simulated touchscreen taps at the centre of the view, check the actual focus target and advance the live mechanism in fixed steps.

```sh
WALK=paths LEVELS=1 WIDTH=1728 node scripts/flowers/capture.mjs ../work/flowers/views gate hall hall@22 tulips anemone water wheel@11@@roll awning@11 wheel@11.2@@roll press@6.3@@latch letter@6.3@@letter lid@6.3@@latch
WALK=paths TOUCH=1 WIDTH=390 HEIGHT=844 DPR=2 Q=0 LEVELS=1 node scripts/flowers/capture.mjs ../work/flowers/phone gate tulips wheel@11@@roll awning@11 wheel@11.2@@roll press@6.3@@latch letter@6.3@@letter lid@6.3@@latch
WIDTH=1920 TIME=east,gate,hall,buckets,tulips,anemone,sky node scripts/flowers/capture.mjs ../work/flowers/timing hall
WIDTH=3840 Q=3 node scripts/flowers/capture.mjs ../work/flowers/gallery trade@7.42@1.27 walkdown@7.87@1.29 porch@7.15@1.17 tulips@11@1.24
node scripts/flowers/realtime.mjs ../work/flowers/live
TOUCH=1 node scripts/flowers/realtime.mjs ../work/flowers/touch-live
```

The integrated test with six resident positions at dawn walked 48.715 m from east to west with **W** and ran 36.730 m from north to south with **Shift+W**. Both followed the centre line with zero lateral deflection. Emulated touch input in Chrome at 390 × 844, device scale factor 2, compact rendering, traversed the same routes by dragging the thumb stick. Aiming at each mechanism and pressing **E** or tapping in the view extended and retracted the blind, opened the press, entered the reading view and closed the press. The entire letter was legible in portrait. This is browser emulation on a desktop GPU.

The wider district paths were then linked to the court. The extended crossings began and ended about 1.5 m outside the lot. The keyboard run covered 51.949 m and 39.940 m. The final emulated touch run covered 51.926 m and 39.940 m. Neither showed lateral movement. At 15 positions across each entry, a pair of rays 2 mm either side of the join measured the top surface of the actual paving meshes. Across all four joins the largest difference between opposite sides was 0.073 mm. The largest discrepancy between walking height and visible stone was 0.118 mm.

In the live touch test the application clock and frame loop remained active. The on-screen buttons, centre tap, inspection zoom controls and return to the aisle all worked. The actual rendered framebuffer was 499 × 1080. Repeating the level switch from 0 through 3 and back to 0 in a separate camera run with the same 962 stems restored the initial triangle count.

## Aisle daylight check

The shadow of a 46 mm glazing bar revealed the limits of a 383 m street map. Reusing the same texture and narrowing the near projection to 128 m at walking height reduced its footprint from 12.5 to 4.2 cm per texel at the highest tier. As the camera rises or follows a hillside, the view widens and follows the local ground. The outer map still spans 3,470 m on the valley floor. At close range the shader compares neighbouring depth samples against a plane through the receiver. It combines the comparisons with a quadratic B-spline on the two higher tiers and bilinear weights on the lower tiers. The outer map uses the cheaper bilinear path.

To test the result, a separate CPU tracer sends 89 rays towards the relay disc from each of 196,608 points on the curved aisle at 2 cm spacing. The 20.48 × 3.84 m sample uses 287,216 shadow triangles from Swift House at tier 3. The live WebGL test reads the street shader's visible light fraction at the same points. All four runs use the same standing position at the east entrance. First it records the entire city. Next it temporarily restricts the atlas camera to the market's casters, matching the ray reference. Lower tiers use their usual simplified geometry. The test saves both visibility masks and restores the city's shadows. In the tier 3 test the surrounding district reduced mean visibility at 06.18 from 0.382 to 0.271. Neighbourhood changes can affect this result.

The table gives root mean square error in the fraction of direct light across the sampled aisle, using only the market casters. Hours are decimal solar hours. Each pair compares the previous street map with the combined width, ground tracking and filter changes. The two variants used the same number of render calls in each of the nine matched cameras at each tier. Across all four settings and four hours, the final checks found no case where adding external occluders increased the visible light by more than one quantization step.

| Solar hour | Tier 0 previous | Tier 0 current | Tier 3 previous | Tier 3 current | Tier 3 current, central bays |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 6.30 | 0.545 | 0.232 | 0.288 | 0.075 | 0.069 |
| 7.87 | 0.571 | 0.247 | 0.424 | 0.084 | 0.083 |
| 11.00 | 0.385 | 0.250 | 0.241 | 0.106 | 0.106 |
| 15.90 | 0.572 | 0.266 | 0.388 | 0.087 | 0.087 |

On tiers 1 and 2 the largest central errors over the four hours were 0.240 and 0.140 respectively. In a separate moving camera check, `scripts/ways/shadowfield.mjs` tested 16,800 positions each at tiers 0 and 2. The near map covered the camera on the tested street, hill and tower routes, including the changes in projection width.

To reproduce the current measurements, start the local Vite app and run the following from the project root. The reference build uses a C++17 compiler with OpenMP support and the transport solver's ray intersection headers. Reuse the ray data only when the geometry and relay have stayed the same.

```sh
Q=3 node scripts/flowers/direct.mjs ../work/flowers/direct
for tier in 0 1 2
do
  Q="$tier" SKIP_RAYS=1 node scripts/flowers/direct.mjs ../work/flowers/direct
done
```

## GPU cost

The instrumented host browser used ANGLE OpenGL 4.5 on NVIDIA GB10. In the 1920 × 1080 run at dawn on tier 2 with the 4× multisampled HDR scene target and the revised street shadows, each position had 6 warm-up cycles and 34 timed samples per visibility state. The numbers use WebGL timer queries. They compare median render time for the market group against an otherwise identical empty frame. The table includes the moving mechanisms and cuts. It excludes the separate grove, crowd, scheduled street shadow and reflection refreshes, postprocessing and CPU time.

| Camera | Render calls | Submitted triangles | Incremental GPU time |
| --- | ---: | ---: | ---: |
| East approach | 22 | 292,550 | 0.59 ms |
| Gate | 22 | 292,550 | 1.03 ms |
| Hall | 21 | 362,546 | 1.02 ms |
| Tulip display | 15 | 338,490 | 1.08 ms |
| Among the tulips | 16 | 480,232 | 1.35 ms |
| Anemones | 14 | 386,972 | 1.04 ms |
| Aerial | 16 | 213,466 | 0.35 ms |

Shared GPU load affects these medians. A separate run during host integration measured 1.59 ms at the gate. In the first timing pass, repeated solar work and the full nearest flower layer accounted for 911,826 submitted triangles in the closest view. The finished version reuses the street atlas and keeps lower detail for bunches outside the frame. With the final asset set the entrance and interior views still cost more than the nominal 0.7 ms component goal. Use the whole-world measurements for total frame rate.

## Credits and licensing

All geometry in this module, illustrations, dial faces, printed tickets, letter and names were authored for this experience. The photographic references remained study material. The [field material catalogue](fieldmats.md) and [architectural material catalogue](surfaces.md) credit the shared CC0 scans, including Rob Tuytel's [Concrete Moss](https://polyhaven.com/a/concrete_moss). [Grove](grove.md) documents the shared plants. Raster lettering uses URW Base 35 faces from [Artifex](https://github.com/ArtifexSoftware/urw-base35-fonts) under AGPL-3 with the font exception. The market distributes the resulting graphics only. The optional NVIDIA OptiX SDK and compiled tracer remain external to the published assets.
