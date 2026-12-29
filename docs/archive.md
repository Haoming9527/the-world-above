# Quay Archive

The old pressure gauge still reads zero. The keepers of Quay Works No. 6 once came down to the canal six times a day to read a collecting can. Their rain cards now live in the reading room under the former pump house. Visitors turn the small brass wheel below the gauge to read four of them, illustrated by the Quay Print School.

| Watch date | Record | Recorded fall |
| --- | --- | ---: |
| 14 May 5936 | The first watch | 5.1 mm |
| 28 October 6044 | Across the Narrows | 14.2 mm |
| 3 April 6192 | Rain at the orchard | 2.1 mm |
| 19 September 6339 | The night boat | 10.3 mm |

The orchard is the Old Seed Garden. The first blossom on the third card connects the archive to [Second Bloom](cafe.md) across the street. A reader has left tea, spectacles and an open sketchbook dated 22 April 6341 beside the window. Their note about a failed seal points back to the collecting can on display. A few days later the library will host a reading about the night boats.

## Photographic study

[Alex Chan's visit to Crossness](https://alexwlchan.net/2017/crossness-pumping-station/) and [PAYE's photographs of the repairs](https://paye.net/projects/transport-utilities/crossness-pumping-station/) informed the flared iron capitals, brick courses turned around the arches and stone bands at the spring line. [Jim Osley's workshop view](https://www.geograph.org.uk/photo/7307788) shows the scale of three unequal openings. Rob Farrow's photographs of the [wrought iron monogram](https://www.geograph.org.uk/photo/7576238) and [opening plate](https://www.geograph.org.uk/photo/7576299) guided the raised foundry mark and its fastenings.

[Thomas Guignard's Toulouse photographs](https://thomasguignard.photo/2026/04/15/bibliotheque-etude-patrimoine-toulouse/) informed the banks of low shelves and spacing of the reading tables. [Clarence Holmes's reading room](https://www.flickr.com/photos/cholmesphoto/8710410186/) informed the brass desk lamps. [A canvas bag over a chair](https://item.rakuten.co.jp/aranciato/po-012-pouto/) and [Old Faithful's book tote](https://www.oldfaithfulshop.com/products/book-tote-kuro) show the change in tension at a strap and the folds either side of a book.

The ruled forms take cues from the [Met Office rainfall cards](https://www.metoffice.gov.uk/research/library-and-archive/archive/rainfall-cards). The can, dished inlet and measure draw on the [Science Museum Group's five-inch gauge](https://collection.sciencemuseumgroup.org.uk/objects/co430342/standard-five-inch-rain-gauge) and [storage gauges photographed by the Met Office](https://weather.metoffice.gov.uk/guides/observations/how-we-measure-rainfall). The fictional device has a wider mouth. For the sill planting, [the Omiya Bonsai Art Museum's trident maple](https://www.bonsai-art-museum.jp/en/collection/a-014/) informed the roots gripping a rock and [NC State's leaf photographs](https://plants.ces.ncsu.edu/plants/acer-buergerianum/common-name/trident-maple/) informed the three lobes and central fold.

## Placement and controls

The shared [market lighting module](../src/quay/market-light.js) mounts [createArchive](../src/archive/index.js) at the quay frame (13.6, 0.119, −23.5) with yaw −π/2. Local +Z faces the street, +X runs along the quay and +Y points up. In metres the assembly extends from (−7.5, 0, −10) to (7.5, 4.28, 0.337), including a flush paving strip. The arcade stays open, with a clear central passage 3.988 m wide. The host adds the upper building, people and interaction prompts.

* `room` includes the near structure and furnishings. Pass it to the shared street bake. Two dynamic groups, `roll` and `hand`, keep their own transforms. The moving paper uses two strip lights sampled at nine positions each. The reading lenses in `glazing` use a thin reflection treatment and skip diffuse baking.
* `distant` is a separately batched four-draw model for use beyond the current graphics preset’s 27, 38, 52 or 78 m threshold. Retain the same transform. It preserves the openings, lettering, light fittings, work tables and exhibit outlines. It approximates artificial light with position-dependent emission and the lamp dimmer. It omits fine items and always shows the first card.
* `blocks` contains local [x, z, width, depth, optional yaw] barriers. `seats` contains seven [x, y, z, yaw] anchors with legs facing +Z before rotation. Seat centres are 450 mm high and desktops are 769 mm high. The bag behind the second chair has a separate barrier. The tea surface `cup` is at (−3.652, 0.8377, −3.376).
* Aim the interaction at `wheel`, locally (0.885, 1.103, −7.40). Call `turn()` once for each use. A brass crank makes one clockwise revolution in 1.047 s and a four-slot Geneva mechanism indexes a quarter turn. At most two requests, including the active turn, are retained. Pass elapsed seconds per frame to `update(dt)`. Both `turn()` and `getPage()` use zero-based card indices. The former returns the requested index and the latter the settled one.

## Artwork and checks

Use the project's npm dependencies, Python with Pillow and WebP support, NumPy and SciPy. Install Debian's `fonts-urw-base35` or set `URW_FONTS` to its OpenType directory. Run these commands in the project root.

```sh
python3 scripts/archive/print.py
python3 scripts/archive/bindery.py
python3 scripts/archive/leaf.py
python3 scripts/kitchen/compact.py --room archive
node scripts/archive/check.mjs
```

Each Python generator accepts an optional destination directory. A second build reproduced all six WebPs, the title catalogue and both sets of atlas coordinates byte for byte with Python 3.11.15, Pillow 13.0.0, NumPy 2.4.6 and SciPy 1.17.1. The [compact generator](../scripts/kitchen/compact.py) reads the standard assets in `public/archive`. Its [folio layout](../scripts/archive/pocket.py) retains the journal’s full 542 × 402 pixels, stores each record at 704 × 338 and gives less space to the distant building signs. Four-pixel gutters protect the ink at the edges. The lettering on the wheel keeps more pixels than the building sign because the visitor can stand right over it. The notices and maple leaf are shared across tiers.

The standard archive requests 1,012,836 bytes and the compact archive requests 775,256 bytes. Their four textures require 40.79 and 14.84 MiB respectively, including mipmaps. The [WebGL test](../scripts/kitchen/allocations.js) records actual texture storage calls and counts each native handle once, including cloned materials that share the paper. These figures cover RGBA texels and exclude allocator overhead, the shared stone, metal, timber and cloth maps, reflections and lightmaps.

The [geometry checks](../scripts/archive/check.mjs) load both tiers. They verify identical lightmap layouts and check 1,233 remapped print coordinates on the drum, furniture and distant model. They also check normals, indices, nonzero triangle area, map colour spaces and material ranges. The 32 shelf runs hold 300 books and 126 archival cases. Ten more books sit on the desks and rear counter. The 310 volumes span 216 titles. The checks cover 3,286 object pairs, 480 support contacts, 240 branch and root connections and 1,440 leaves. The planted roots follow rays cast against the actual rock. The carrier strap clears its bentwood rail by 7 µm and the book rests inside it.

The walking test checks 1,897 positions against both the barriers and the detailed meshes with a 235 mm radius, 1.8 m tall body. A 750 mm radius remains clear along the central approach to the exhibit. Four complete turns sampled at 120 Hz gave 2 mm minimum clearance at the drum and 13.5 mm at the wheel, excluding the captured axle. Sight lines through the aperture hit the intended card coordinates from 1.17 m and 1.62 m.

## Browser validation

Start Vite with `npm run dev -- --port 5178` in a separate terminal or set `WORLD_URL`. The fixture uses the archive lot's production light masks. It shares the [four-bounce solve driver](../scripts/cafe/solve.py) and [atlas packer](../scripts/light/pack.py). The local transport build requires CUDA. Omit `TRANSPORT` for a direct-light inspection.

```sh
bash scripts/transport/build.sh ../work/bake
TRANSPORT=../work/bake DENSITY=37 SPP=176 node scripts/archive/inspect.mjs ../work/archive --time --walk
mkdir -p ../work/archive-compact
cp -R ../work/archive/light ../work/archive-compact/
TRANSPORT=../work/bake node scripts/archive/inspect.mjs ../work/archive-compact --compact --cached --time --walk
python3 scripts/archive/optics.py ../work/archive ../work/archive-compact
ARCHIVE_LIGHT=../work/archive/light node scripts/kitchen/compare.mjs ../work/phone
python3 scripts/kitchen/legibility.py ../work/phone
```

The [browser fixture](../scripts/archive/inspect.mjs) took 48 views per tier, including a 720 × 1440 portrait view. The separate [walk](../scripts/archive/walk.js) rendered 376 frames per tier at a fixed 1/30 s simulation step. It covered 9 m from the street, hit the crank with a ray from 1.234 m, turned through four pages and stopped at the cabinet barrier. The compact run used a touch-enabled Chrome context on the desktop GPU. Neither run measures a physical phone.

The [phone comparison](../scripts/kitchen/compare.mjs) uses the inspection camera at 390 × 844 CSS pixels and a 499 × 1080 render buffer. It captures 13 views per tier, including two landscape controls. The card title and wheel instructions are legible on approach. Open a card, pinch to about 1.7× and pan toward the table to read its two sentences, six rainfall measurements and daily total. Pinching to 1.84× and panning left shows the handwritten page. All four card texts and the journal were checked in both profiles. At this zoom, the central 499 × 362 journal crop had a mean absolute difference of 0.61 levels out of 255. All 48 standard fixture views matched the pre-optimization images byte for byte.

The [print test](../scripts/kitchen/legibility.py) checks luminance gradients at strong edges in the full-size phone captures. The initial half-size atlas retained only 60% of the handwheel lettering’s edge contrast. The revised layout retains 99%. The observations and their numerical tables retain 99–102% across the four cards. These measurements help detect blur and displaced artwork. Reading the actual sentences still requires a visual check.

The [pixel checks](../scripts/archive/optics.py) use 8-bit display RGB. On the standard tier, disabling only the local reflection probe changed the brass instrument frame by a mean of 30.58 levels. With camera and exposure locked, mean absolute differences from sunrise were 33.10 at midday, 13.28 in late light and 58.93 at night. The mean absolute differences between models in a 300 × 89 crop at 52 m were 9.90 at sunrise, 9.30 at night and 5.82 on the oblique approach. A small change remains visible at the switch, especially around the lettering and wall displays.

The near model has 125,010 triangles, 30 static colour batches, six moving colour batches and the transparent lenses. The distant model has 3,242 triangles. The table gives medians of three 48-query runs after eight warm-up renders per run. Chrome 159 used WebGL 2 on an NVIDIA GB10 at 1600 × 1000 with antialiasing and a 3072² directional shadow map. Probe filtering and the street shadow atlas were updated before timing. These GPU timings include the fixture's surrounding slabs and exclude the rest of the habitat, browser presentation and CPU simulation.

| Tier | Inside median | Inside p90 | Surroundings only | 52 m full | 52 m distant |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standard | 1.147 ms | 1.485 ms | 0.291 ms | 0.324 ms | 0.204 ms |
| Compact | 1.143 ms | 1.516 ms | 0.282 ms | 0.265 ms | 0.177 ms |

## Credits

All room geometry, book titles, gauge records, illustrations, field notes, labels and foundry lettering were created for this project. Reference photographs are study material and stay outside the published files. The [architectural](surfaces.md) and [street](fieldmats.md) catalogues credit the shared CC0 scans. Raster text uses P052, C059, Nimbus Sans, Nimbus Mono PS and Z003 from [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts), supplied under AGPL-3 with the font exception. No font program is bundled with the room.
