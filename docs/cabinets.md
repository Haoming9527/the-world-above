# The twelve traders

Walk up to the windows to read the labels. A retired station movement at Bell & Wren keeps habitat time. Inside Store 47, a framed October Bell pear hangs above the scion drawers. At Kite Exchange the test firings sit beside the finished pots. The twelve displays are enclosed and can be viewed from the street.

| House | Sign | Contents | Source |
| --- | --- | --- | --- |
| Wren Works | Bell & Wren | Four running clocks, a pendulum and pinned wheels | [horology.js](../src/quarter/cabinets/horology.js) |
| Salt Box | Salt Box | Refill hoppers, scoops, scale and dry provisions | [stores.js](../src/quarter/cabinets/stores.js) |
| Cutter Terrace | Knots | Indigo and madder skeins, wrapped thread and embroidery | [weaving.js](../src/quarter/cabinets/weaving.js) |
| Mill Court | Mill 39 | Barley, tied sacks and an old dressed bedstone | [stores.js](../src/quarter/cabinets/stores.js) |
| Ink House | Riku & Son | Pigment samples, fibre paper, brushes and a landscape print | [paper.js](../src/quarter/cabinets/paper.js) |
| Post Cottages | Postal Room | Sorting holes, addressed parcels and the collection time | [paper.js](../src/quarter/cabinets/paper.js) |
| The Reeds | Reeds | Cello, bow, woodwinds and open score | [reeds.js](../src/quarter/cabinets/reeds.js) |
| Olive Row | Miri | Stoppered oil bottles, crock, olive branch and wrapped soap | [orchards.js](../src/quarter/cabinets/orchards.js) |
| Kite Exchange | Exchange | Glaze tiles, platter, handled pot, bowls and stoneware | [kiln.js](../src/quarter/cabinets/kiln.js) |
| Seed Exchange | Store 47 | Scion library, orchard labels and pear print | [orchards.js](../src/quarter/cabinets/orchards.js) |
| East Field | Co-op East | Warped loom, cotton cones and bolts of flax | [weaving.js](../src/quarter/cabinets/weaving.js) |
| Stone Fruit | Pip | Boxes of fruit and jars of damson and apricot preserves | [orchards.js](../src/quarter/cabinets/orchards.js) |

## Installation and lighting

[Catalogue order](../src/quarter/cabinets/catalogue.js) determines the lighting offsets. Each trader has one opening in [bay.js](../src/quarter/bay.js). The fitter records the footprint on `lot.display` before the beds are planted. Local coordinates are metres from the middle of the sill on the facade, with positive Z out to the street. The case is 3.12 m wide and 2.43 m high. A recessed pane, gaskets, sloping sill, return walls and a permanent opaque back belong to the house. The glass uses the district reflection material with extra scattering at the foot and near the seals. The solid products and their joinery occupy a removable tray behind it.

[The lighting build](../scripts/cabinets/light.cpp) runs against the same triangle positions used in the browser. It traces two scalar diffuse responses per vertex, one through an approximate street sky aperture and one from concealed warm strips. Each includes an indirect bounce. The bake uses 256 hemisphere samples per vertex plus direct strip sampling. Moving hands and graphic overlays receive light without contributing a fixed shadow. At runtime the day and lamp responses follow the habitat light rig. Reflected strip highlights use a finite line approximation on polished surfaces. [Housing light](housing-light.md) captures spill from a rectangular proxy at each opening. These are approximations for small enclosed displays. The diffuse solver omits higher bounces and spectral colour bleed between goods.

Back panel joints use the projected coverage of a 2 mm line so the gaps remain stable on smaller displays. Each tray is one indexed mesh with a shared material and per-vertex finish, roughness and metalness. The first approach builds its buffers, retained for later visits. Distance limits are 49, 67, 87 and 114 metres in increasing quality order. The permanent baffles remain when the products are culled. The printed artwork shares a generated 2048-square canvas, reduced to 1024 on the compact profile. The only additional downloaded data file is [lanterns.bin](../public/cabinets/lanterns.bin), 717,612 bytes for twelve vertex counts and two packed lighting channels per vertex.

## Editing and verification

Run these from the project root with Node and the installed application dependencies. Regeneration also needs a C++17 compiler with OpenMP. The defaults use `g++` and little-endian data.

```sh
node scripts/cabinets/build.mjs --check
OMP_NUM_THREADS=8 node scripts/cabinets/build.mjs
node scripts/cabinets/validate.mjs
```

Regenerate the binary after changing the 3D plans, vertex order, reflectance, light positions or catalogue order. The build replaces it atomically. Reload development tabs that began fetching modules before the build finished. Distribute the data and matching source revision together. Edits to graphics inside [press.js](../src/quarter/cabinets/press.js) alone require no rebake. Changes to the permanent house geometry or the spill rectangles also require a [housing bake](housing-light.md).

The geometry checks cover 358,782 vertices and 552,641 triangles across the twelve trays. They test winding, bounds, normals, transfer dimensions and label coordinates. A grid of 130,032 frontal and oblique rays tests that the case closes before the rear baffle. The nearest tray element is 26 mm behind the deepest glazing plane. The smallest gap to the baffle is 12.72 mm.

With the local app running on port 5178, run the following commands. Set `APP_URL` for another origin, `CHROME` for another Chromium executable or `SHOTS` to a folder for twelve PNGs.

```sh
node scripts/cabinets/probe.mjs --gpu
node scripts/cabinets/probe.mjs --touch
```

The browser probe approaches each shop at 30 and 60 simulation steps per second, checks movement stops at the facade, verifies moving vertices and normals at six clock settings, then runs the district through all four quality tiers. The optional GPU query isolates five trays at 2.19 metres. Its timing includes a target clear and excludes the surrounding street and post-processing. The touch configuration uses a 390 × 844 CSS viewport on the same host GPU and cannot predict a physical phone's frame rate.

On the shared NVIDIA GB10, the five isolated trays each added one draw. Their median GPU times ranged from 0.69 to 1.01 ms at 1600 × 900 on tier 2 and from 0.066 to 0.073 ms at 390 × 844 on tier 0. These are the medians of seven timer queries, each covering eight renders. The 30 and 60 Hz approaches stopped 0.277 to 0.282 m outside the facade, with less than 0.001 mm difference between step rates. The largest absolute component error across animated clock positions and normals was below 0.00000006.

## Credits and studies

Geometry, label illustrations, dials and posters are original to this project. Printing uses [Newsreader](https://github.com/productiontype/Newsreader), © 2020 The Newsreader Project Authors, and [Manrope](https://github.com/googlefonts/manrope), © 2018 The Manrope Project Authors. Both ship under SIL Open Font License 1.1 in their respective Fontsource packages. Along with the shared [CC0 architectural finishes](surfaces.md), they are the only external visual ingredients. None of the reference photographs are packaged.

- [Shinko Clock Shop](https://madoken.jp/en/series/7343/) informed the scale of clocks and the asymmetry inside timber openings.
- [NONA dyed threads](https://www.loopknitlounge.com/nona-naturally-dyed-threads/) and [Matsusaka cotton](https://matsusaka-info.jp/english/detail/cottonweave.html) informed hanging skeins, wrapped bundles and the path of the loom warp.
- [Refill shops](https://www.kilnerjar.co.uk/a-guide-to-refill-shops), [millstone dressing](https://en.wikipedia.org/wiki/Millstone) and the [Argos Hill Windmill guide](https://www.argoshillwindmill.org.uk/Booklet2025.pdf) supplied comparisons for storage, dispensing and the bedstone furrows.
- [Kakimori notebooks and inks](https://www.nippon.com/en/articles/-/12754), a [mail sorting desk](https://antiquesandcollectables.com.au/product/post-office-mail-sorting-desk/) and a [Woodruff seed cabinet](https://www.lelandlittle.com/items/258087/f-h-woodruff-sons-store-display-seed-cabinet/) informed the paper work, pigeonholes and sloped packet trays.
- [Cello front and side](https://commons.wikimedia.org/wiki/File:Cello_front_side.jpg) informed the profile of the body and neck. [Ormylia](https://www.studiovourli.com/ormylia-shop) and [MPD Art Club](https://en.z-mile.com/gourmet/yamada-mpd-art-club/) informed the spacing and lighting of bottles and pots.
