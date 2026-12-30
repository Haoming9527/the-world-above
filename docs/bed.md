# The bed in 17D

A striped pillow still holds the shape of a head. The cover has been turned back on that side and the outer corner lies across the edge of the mattress. The throw has a clay ground, uneven undyed bands and short, knotted ends. One of the two main pillows has been pushed up against the oak.

## Photographic studies

- The low timber profiles and warm reflected light in [Kinuta Terrace by Norm Architects and Keiji Ashizawa Design](https://normcph.com/project/kinuta-terrace/) guided the relationship between the platform, wall and pale linen.
- In [the folded cover in daylight](https://www.pexels.com/photo/messy-soft-bed-with-pillows-and-blanket-in-daylight-4740586/), the fabric bunches at the bend. A separate [view of compressed white cases](https://www.pexels.com/photo/white-pillows-and-bed-linen-3030684/) helped set the difference in height between the pillows. [Thin creases](https://www.pexels.com/photo/crumpled-fabric-on-soft-bed-6696879/) branch as the fabric changes direction. [Low morning light](https://www.pexels.com/photo/cozy-sunrise-light-on-unmade-bed-in-morning-31373203/) makes the folded edges especially visible.
- [Striped bedding beside timber](https://www.pexels.com/photo/bedroom-interior-with-lamp-near-wall-in-sunlight-4792349/) and [a detail of striped fabric](https://www.pexels.com/photo/close-up-photo-of-a-striped-blanket-7225354/) informed the scale of the ticking. [Woven edge bands](https://www.pexels.com/photo/close-up-of-a-stripped-blanket-lying-neatly-on-a-cushion-6773786/) and [a knotted fringe](https://www.pexels.com/photo/close-up-of-a-blanket-hanging-on-the-side-of-a-couch-8419084/) informed the different lengths, angles and colors of the yarn ends. The [Sanval throw in rust](https://www.nkuku.com/products/sanval-wool-throw-rust-sa21) shows pale warp threads crossing the darker bands and small bends near the loose tips.

These photographs were used for observation only. All the bed geometry, dye patterns, seam and wrinkle maps were made for this scene. The shared [architectural finishes](surfaces.md) use [Rough Linen](https://polyhaven.com/a/rough_linen) and [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) by colormass and Rico Cilliers, plus [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) and [Ash Veneer](https://polyhaven.com/a/ash_veneer) by Jenelle van Heerden. The source material maps are available under [CC0 from Poly Haven](https://polyhaven.com/license).

## Construction

Call `await createBed({ surface, loadGLB, compact })` from `src/bed/index.js`. The returned Three.js group stands on the XZ plane. The headboard is at positive Z. The assembly occupies X from −0.915 to 0.92395 m, Y from 0 to 0.964 m, and Z from −1.12444 to 1.106 m. The 1.65 × 2.06 m mattress rests on slats 270 mm above the floor. Its undeformed top is 500 mm above the floor.

The frame uses 46 pieces including 15 ash slats and five floor supports. The cloth consists of six closed surfaces. The folded duvet has a single continuous shell with an underside and a compressed sewn edge. The throw has 36 knots on each short edge. They split into 303 tapered cords in groups of three to five. The whole bed uses 121,020 triangles and nine material batches before room batching.

- `scripts/bed/cloth.py` defines the patterns, initial placement, stitching, loft and local compression. The C++17 solver in `drape.cpp` relaxes stretch, shear, bending, volume, friction and contact constraints. Opposing panels and seams share simulation vertices. The output is a static pose under apartment gravity.
- `make.py` expands the cloth to its visible thickness. The radius of a sphere tangent to a returning fold limits how thick the filling can be. `binding.py` rounds the allowance, pinches it at the stitching and settles both sides of the throw against the duvet. Triangle distance queries use angle-weighted normals at shared corners.
- `fringe.py` joins each knot and its cords to the same closed shell as the cloth. The loose ends retain some of their curl under gravity. The solver alternates length and bending constraints with capsule separation and contact against the knots and the sewn duvet.
- `textile.py` directs creases along the fabric tension and separates coarse displacement from fine tangent-space normals. The dye map integrates coverage across each stripe boundary in linear RGB. The reduced panel normals use averaged, renormalized vectors.
- `wool.py` interlaces a two-over-one twill with a 1.92 mm pick spacing and 1.84 mm warp spacing. A 72 × 72 yarn repeat stores the small normal variations in red and blue, roughness in green and the combined effects of pigment and visibility between threads in alpha. Each group has a paler warp. The UVs follow the rolls and turn over the hem. The shared `pile` shader gives the yarns a grazing sheen and responds to the direction of indirect light in the room. The twisted ends have less nap. Their rounded normals use centroid interpolation to avoid highlights from outside a partially covered pixel.
- `pack.mjs` writes embedded WebPs and Meshopt-compressed indexed attributes. The yarn tile occupies the existing roughness texture slot. Both tiers use identical positions, normals, UVs and indices so they can share the room lighting cache.

| Asset | Bytes | Estimated map memory with RGBA8 mipmaps | Highest RMS normal encoding error per panel |
| --- | ---: | ---: | ---: |
| `public/bed/sleep.glb` | 3,904,688 | 39.29 MiB | 1.28° |
| `public/bed/sleep-compact.glb` | 1,474,168 | 9.82 MiB | 1.63° |

Only one tier loads. The memory estimate covers the nine embedded textures and excludes shared finishes, mesh storage and driver overhead. The error compares the six decoded panel normal maps against their uncompressed versions at the selected resolution.

## Rebuild and verification

The checked-in files load without any external requests. To rebuild, start from the project directory with its npm dependencies installed, a C++17 compiler and Python 3.11. The scripts read the supplied `public/surfaces` maps. The build was tested on Linux.

```sh
python3 -m venv ../bed-tools
../bed-tools/bin/python -m pip install -r scripts/bed/requirements.txt
../bed-tools/bin/python scripts/bed/make.py
node scripts/bed/inspect.mjs
```

The generator uses a temporary directory by default. Set `BED_TMP` to an empty directory to retain intermediate meshes and maps. Set `BED_OUT` to an alternate output GLB path to write both tiers elsewhere. Run `node scripts/bed/inspect.mjs path/to/sleep.glb` to check that pair. After editing geometry or mean reflectance, regenerate the room lighting cache.

The inspection decodes both payloads and compares all mesh attributes. It checks finite data, winding, face area, mean shading normals, edge pairing, intersections, frame clearance, load paths and material wiring. The closest pillow and duvet contacts with the sheet measure 0.098–0.118 mm. The closest pillow to the headboard is 0.24 mm away.

- At the short ends the folded edge is 10.49 mm thick at the median and the stitched channel is 7.15 mm thick. The nearest point of the throw is 0.016 mm from the duvet. Of the 50 cords where the front corner lies on the duvet, 46 have a vertex within 1 mm of it. The median minimum vertex distance is 0.47 mm. The rest of the fringe is free to hang over the edge.
- The generator checks the darkest stripe in the decoded dye maps. At the junction with the pale band 111 mm from the end, it interpolates the half-contrast position in each row. The 95th percentile change between successive rows stays below 0.10 mm at both ends in the full tier and 0.17 mm in the compact tier.

Two clean rebuilds reproduced both GLBs byte for byte on Linux. Chrome WebGL 2 checks covered the opening, the bedside walk and close views by day and under the lamps. The preview recomputed the duvet and throw vertex lighting with 1,024 paths and five diffuse bounces. The portrait check used a 390 × 844 touch viewport on a desktop GPU. Physical handset performance remains unmeasured.
