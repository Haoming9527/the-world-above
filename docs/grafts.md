# The Grafting Room

The first entry for Snyder 47 is in a faded hand. In 5938 the ferry children called it the boatman’s pear. The last entry is from yesterday evening, 21 April 6341. Lian has seen something white below the brass tag.

In the Garden Committee’s room on Tamarind Quay, look down at the green mat on the central bench. A note from Miro asks what to name the first pear. At the desk on the right, open the inspection view of the roll of trees. Look for the same parent tree, East Bank 07, in [Lian’s journal at home](breakfast.md). The flowering tree behind the bench is a different pear, Shinseiki 26, dated 6318. The school orchard’s Amberfall 38 appears on the [desk upstairs](atelier.md) and on the waybill for Saturday’s garden ferry.

## Photographic references

- [Cornell’s photograph of Roger Way](https://news.cornell.edu/stories/2019/06/empire-apple-breeder-roger-way-dies-100) shows bare stems spread unevenly in a pale pot. [Out on a Limb Apples](https://www.outonalimbapples.com/orchard-blog) shows bundles with paper cuffs, tape reels, red shears, and a timber hall with diagonal braces. The arrangement on the workbench keeps the tallest groups along its rear edge.
- [Kiefer & Sester’s nursery photographs](https://www.rebschule-sester.de/ueber-uns/geschichte/) guided the proportions of a shared standing bench. [Countryside Farm & Nursery](https://www.countrysidefarmandnursery.com/services.html) suggested the deep refrigerator door seals and shallow pine trays. The [Red Rooster catalogue, page 24](https://assets.unilogcorp.com/187/ITEM/DOC/RED_ROOSTER_103430780_Catalog.pdf#page=24) shows how the spring sits between the tapered arms of a pair of shears.
- The [Sherer seed cabinet](https://www.countryaccentsantiques.com/store/p8/Sherer_Seed_Cabinet.html) informed the aligned label holders and drawers of unequal height. [Beth Tarling’s shed](https://www.countrylife.co.uk/gardens/i-followed-a-lorry-for-miles-just-so-i-could-ask-the-driver-if-i-could-buy-his-pot-how-beth-tarling-put-together-her-dream-terracotta-pot-collection) showed the bloom around the rims of old pots. [Homes & Gardens](https://www.homesandgardens.com/gardens/how-to-create-a-pinterest-worthy-potting-shed) supplied a reference for the deep apron sink and curved copper spout.
- A [UC Agriculture and Natural Resources photograph, page 53](https://ucanr.edu/sites/default/files/2017-10/272909.pdf#page=53) gave the candelabra silhouette of the wall tree. [Red Butte Garden](https://redbuttegarden.org/plants/species/343/) showed curled petals with dark anthers against young leaves. Six horizontal wires run behind the irregular flowering arms.

## Editing and placement

[createGrafts(depot, m)](../src/grafts/index.js) uses metres with the entrance facing +Z. [The quay](../src/quay/market-light.js) places the assembly nine metres to the left of Second Bloom in the café’s local frame. The shell is 5.998 m wide and extends from z = −5.300 to −0.058 m. A 101 mm wall at each side, 124 mm back wall, 250 mm lintel slab and 187 staggered tiles enclose the room. The finished floor sits at zero, the ceiling at 3.846 m and the slab top at 4.096 m.

The returned `room` supplies the near model. Pass it through `streetIntegral`, then call `order()` to draw smaller objects before timber, plaster and tile. The separate `distant` model retains the bench, pots, lamp silhouettes and trellis in two draws. The host places the occupants, [sliding storefront](../src/quay/casement.js) and [inspection actions](../src/quay/market.js). `blocks` lists local [x, z, width, depth] collision rectangles. `staff` and `guest` use [x, y, z, yaw]. Each item in `inspections` carries an action ID, radius, reach, label, sound and local focus pose.

The 2.040 × 0.942 m island stands 0.918 m high. A separate lightmap chart covers its 511 × 287 mm rubber mat. The first lighting study spread the shadow of a paper slip across about 20 mm. Increasing density just on the rubber gave a 1.5 mm sample interval in the production bake. Paper, brass and the stem now meet narrow contact shadows. Larger surfaces keep the original lightmap density. Other detail receives per-vertex irradiance. Lamps, sky and four solar positions are relit independently. Tools and plants are static. The visitors can look closer, pan, zoom and step away.

## Rebuild

Install the project npm dependencies, Python with NumPy, SciPy and Pillow with WebP support, and Debian’s `fonts-urw-base35` or set `URW_FONTS` to its OpenType directory. Run from the project root.

```sh
python3 -B scripts/grafts/press.py
python3 -B scripts/grafts/drawing.py
python3 -B scripts/grafts/finishes.py
python3 -B scripts/grafts/compact.py
node scripts/grafts/check.mjs
```

Two independent builds with Python 3.11.15, NumPy 2.4.6, SciPy 1.17.1 and Pillow 13.0.0 reproduced the twenty WebP maps and atlas coordinates byte for byte. The compact set filters colour in linear space and renormalizes tangent vectors. Mean angular error introduced by WebP encoding ranged from 0.36° for the bloom relief to 1.67° for the pottery. Paper and engraved brass share one GPU copy of the sheet. This saved 21.33 MiB at full size.

## Physical checks

The [model checks](../scripts/grafts/check.mjs) verify unit normals, finite values and nonzero triangle areas, all tile heights, six support contacts on the rubber, the basin drain, both cut rims and the cord through the brass eyelet. All six contact offsets rounded to 0–1 µm. The canopy stays inside the wire frame, 24 ties meet their supporting wires and seven pots of saplings leave the doorway clear. Thin ties use overlapping strands at the crossings.

A flood fill at 50 mm intervals reached both aisles and the rear of the room with the staff and guest positions occupied and a 62 mm margin added to the visitor’s 235 mm collision radius. Both inspection paths ran at 1920 × 1080, 1440 × 1440, 390 × 844 and 320 × 732. Geometry projections checked that the tag, cut, receipt, grips and both pages fit without changing the focus poses.

## Browser verification

Run Vite with `npm run dev -- --port 5178` or specify `WORLD_URL`. The first two commands use the production lighting data and storefront. The remaining commands use the [transport baker](../scripts/transport/README.md) to prepare an isolated study for comparisons.

```sh
node scripts/grafts/inspect.mjs ../work/graft-walk --walk
node scripts/grafts/inspect.mjs ../work/graft-phone --walk --compact
bash scripts/transport/build.sh ../work/bake
TRANSPORT=../work/bake node scripts/grafts/inspect.mjs ../work/grafts --time
mkdir -p ../work/grafts-compact
cp -R ../work/grafts/light ../work/grafts-compact/
node scripts/grafts/inspect.mjs ../work/grafts-compact --cached --compact --time
```

The [walking test](../scripts/grafts/walk.js) loaded the ten maps for each tier, checked decoded dimensions and matched production light hash `92584144`. The player walked inside, examined the cutting, read the register, visited the rear tree and ran out. Across 22.55 m the doors completed two open and close cycles. The test recorded four sliding and two paper sound requests. It advanced the simulation at 60 Hz landscape and 30 Hz portrait. The portrait run used a browser touch context and aimed through the centre of a 740 × 1600 viewport. Both tests ran on desktop hardware and used collision proxies for the people.

The [isolated study](../scripts/grafts/study.js) rendered 19 views per tier, including both close-ups, the rear aisle, dawn, noon, sunset, night, portrait framing and a 52 m model comparison. At a fixed dawn exposure, increasing only the brass roughness from 0.402 to 0.88 changed the mean absolute RGB value of the 8,695 tag pixels by 6.30 on a 0–255 display scale. The rubber and paper stayed unchanged. Switching from the room probe to the sky approximation changed the tag by 37.80 levels and the paper by 3.77. Removing only the indirect lamp contribution at night reduced the paper by 156.76 levels. These results are for the standard set.

## Cost

The near model has 179,138 triangles in 2,590 parts. Batching produces 35 colour draws and three shadow draws before culling. The distant model has 3,036 triangles. The estimates below assume RGBA8 and all mip levels. They exclude shared materials, driver overhead and the separate production light field. At the time of testing, that field occupied 1,818,460 bytes with 384 paths per sample and five diffuse bounces.

| Tier | New map bytes | Map storage | Default order median | Ordered median | Ordered p90 | Distant median |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | 809,786 | 46.97 MiB | 0.994 ms | 0.804 ms | 1.144 ms | 0.224 ms |
| Compact | 384,186 | 11.74 MiB | 0.898 ms | 0.729 ms | 0.998 ms | 0.235 ms |

Chrome 159 on an NVIDIA GB10 rendered the isolated room at 1600 × 1000 with antialiasing, a refreshed 3072² directional shadow and a fixed 256² filtered reflection probe. This study used 56 lightmap samples per metre, 256 paths per sample and four diffuse bounces. The camera moved across 1.08 m at z = 0.863 m, or z = 52 m for the distant run. Each number is the median of three runs, each with eight warm-up frames and 48 WebGL 2 GPU queries. A separate run during other GPU work measured ordered medians of 0.949 and 0.779 ms respectively. CPU time, probe refresh, façade, residents and the rest of the habitat are outside these timings.

## Rights and credits

The models, fictional records, flower plate, school drawing and ten source maps were made for this project. Study photographs remain outside the website. The framed print above the reading desk reuses the [home collection](breakfast.md) copy of Deborah Griscom Passmore’s [Snyder pear, 1900, POM00007065](https://commons.wikimedia.org/wiki/File:Pomological_Watercolor_POM00007065.jpg), U.S. Department of Agriculture Pomological Watercolor Collection, Rare and Special Collections, National Agricultural Library, Beltsville, MD 20705. The work is public domain in the United States.

The [interior](surfaces.md) and [street](fieldmats.md) catalogues credit the CC0 scans. The [library](library.md) supplied the white glaze maps and [Second Bloom](cafe.md) the copper finish. Raster lettering uses P052, Z003 and Nimbus Sans from [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts) under AGPL-3 with the font exception. The OpenType files stay on the build machine.
