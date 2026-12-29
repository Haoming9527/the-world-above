# Lian’s reading seat

The lower shelf holds field guides and runs of the station’s agricultural annuals. Mei’s marsh study *Low water* faces out above them. A retired Quay Works head gauge stamped “G.6 5920” rests at zero. A silk marker spills from the two books by Lian’s tea.

The seat, storage fronts, shelves and keepsakes are static. A fitted wool pad supports two back cushions and a loose saffron pillow. The sewing lines, panel fullness and compressed corners are modeled. During assembly each cushion conforms to the triangles of the surface beneath it. The loose pillow also follows the adjacent bolster. These shapes stay fixed during play.

## Photographic direction

The [Kinuta Terrace rooms by Norm Architects and Keiji Ashizawa](https://normcph.com/project/kinuta-terrace/) informed the balance of pale oak and cool fabric. The [upholstered chair](https://normcph.com/wp-content/uploads/2023/12/NORM_ARCHITECTS_KINUTA_TERRACE_WEB_47-2.jpg) guided the short folds near the welt. The [reading bench at MRDK’s Q8 Residence, photographed by David Dworkind](https://images.squarespace-cdn.com/content/v1/5b5a25d55417fc5bc6b4be39/1727877259377-53K92JFVDXFARHLOMDX2/Q8+tremblant+residence013.jpg?format=750w) suggested the narrow shadow between pad and frame. The [oak shelving by MOEBE](https://moebe.dk/cdn/shop/files/MOEBE_Shelving_IC_Oak_Low-Res_06_44d38fc8-3b84-49ba-baa4-fd487fd94dfa.jpg?v=1757334326&width=800) guided the proportions of the uprights and the quiet stretches between groups of books.

## Placement and checks

`createLibrary(assets,m)` in [src/library/index.js](../src/library/index.js) returns a group facing local +Z. Place it at room coordinates (4.2, 0, −0.98) with yaw −π/2. It occupies 2.590 × 2.4245 × 0.6875 m and clears the 28 × 93 mm skirting. The shelf at local (−0.962, 1.580, 0.166) allows a 125 mm pot radius, 150 mm crown radius and 385 mm overall plant height.

The [geometry check](../scripts/library/check.mjs) verifies the envelope, skirting and plant clearance, material and texture encodings, finite mesh attributes and identical lightmap layout between quality settings. It tests all 1,953 pairs of books by bounds and checks mesh intersections for overlaps above tolerance. Each of the 63 volumes rests within 0.15 mm of a supporting surface. The three leaning volumes come within 0.040–0.172 mm of their neighbors. Triangle tests found no cushion penetration at the checked contacts. The largest measured upholstery gap was 0.469 mm. The marker rests 0.050 mm above the ledge.

## Rebuild

Install the project’s npm dependencies and supply Python 3 with NumPy, SciPy and Pillow with WebP support. Install Debian’s `fonts-urw-base35` or set `URW_FONTS` to the directory of OpenType files. Run from the project directory.

```sh
python3 scripts/library/press.py
python3 scripts/library/glaze.py
python3 scripts/library/ticking.py
node scripts/library/check.mjs
```

Each Python script accepts an optional output directory for comparison builds. In that mode the press writes `books.js` alongside the textures. The test rebuild reproduced all five WebP files and the catalogue byte for byte.

The [browser study](../scripts/library/inspect.mjs) builds a separate room shell. Run `npm run dev -- --port 5178` in a second terminal. Set `WORLD_URL` for a different origin. The first command below uses direct light. The remaining commands use the [diffuse transport baker](../scripts/transport/README.md) and require the project’s lighting dependencies.

```sh
node scripts/library/inspect.mjs ../work/library-direct
bash scripts/transport/build.sh ../work/bake
TRANSPORT=../work/bake DENSITY=53 SPP=256 node scripts/library/inspect.mjs ../work/library
TRANSPORT=../work/bake DENSITY=53 SPP=256 node scripts/library/inspect.mjs ../work/library-compact --compact
```

Use `--cached` with a matching existing bake in the output directory. The fixture writes seven PNG views and a JSON report per run. These include the full seat, four close views, a second sun angle and a 720 × 1440 portrait view.

## Rendering measurements

The assembly has 75,614 triangles in 539 parts, merged into 13 material batches. Seven materials are specific to the library. Folding the book boards from 28 triangles apiece saved 10,080 triangles over the original rounded solids. The five texture files total 763,736 bytes. Only one edition of the print atlas loads per visit.

| Tier | Loaded library textures | Furnished shell median GPU ms | Furnished p90 GPU ms | Empty shell median GPU ms |
| --- | ---: | ---: | ---: | ---: |
| Standard | 640,640 bytes | 0.834 | 1.186 | 0.526 |
| Compact | 289,208 bytes | 0.778 | 1.028 | 0.471 |

Chrome 159 on an NVIDIA GB10 rendered the isolated room at 1600 × 1000 with antialiasing, a 3072² shadow map, a fixed reflection probe and a four-bounce diffuse bake at 53 samples per metre and 256 rays per sample. The timing loop moves the camera along a 0.6 m arc and alternates furnished and empty scenes. The empty scene includes walls, ceiling and floor. Each table entry is the median of three runs of 48 WebGL 2 GPU timer queries after eight warm-up frames per run. An earlier single standard run measured 3.347 ms, which prompted the paired repeats. GPU load can vary. These timings exclude probe refresh, CPU costs and the rest of the world. The portrait render checks framing on a desktop GPU.

## Credits

All library geometry, lettering layouts, book titles, cover illustrations, weave and glaze maps were created for this project. The photographs served as references only. The [shared finishes](surfaces.md) document the CC0 sources for architectural materials. The print atlas uses Nimbus Sans, Nimbus Mono PS, P052, C059, Z003 and URW Bookman from [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts), licensed under AGPL-3 with the font exception. The website contains the rasterized lettering only.
