# The bed in 17D

A striped pillow still holds the shape of a head. The cover has been turned back on that side and the outer corner lies across the edge of the mattress. The throw has a clay ground, uneven undyed bands and short, knotted ends. One of the two main pillows has been pushed up against the oak.

## Photographic studies

- The low timber profiles and warm reflected light in [Kinuta Terrace by Norm Architects and Keiji Ashizawa Design](https://normcph.com/project/kinuta-terrace/) guided the relationship between the platform, wall and pale linen.
- In [the folded cover in daylight](https://www.pexels.com/photo/messy-soft-bed-with-pillows-and-blanket-in-daylight-4740586/), the fabric bunches at the bend. A separate [view of compressed white cases](https://www.pexels.com/photo/white-pillows-and-bed-linen-3030684/) helped set the difference in height between the pillows. [Thin creases](https://www.pexels.com/photo/crumpled-fabric-on-soft-bed-6696879/) branch as the fabric changes direction. [Low morning light](https://www.pexels.com/photo/cozy-sunrise-light-on-unmade-bed-in-morning-31373203/) makes the folded edges especially visible.
- [Striped bedding beside timber](https://www.pexels.com/photo/bedroom-interior-with-lamp-near-wall-in-sunlight-4792349/) and [a detail of striped fabric](https://www.pexels.com/photo/close-up-photo-of-a-striped-blanket-7225354/) informed the scale of the ticking. [Woven edge bands](https://www.pexels.com/photo/close-up-of-a-stripped-blanket-lying-neatly-on-a-cushion-6773786/) and [a knotted fringe](https://www.pexels.com/photo/close-up-of-a-blanket-hanging-on-the-side-of-a-couch-8419084/) informed the different lengths, angles and colors of the yarn ends.

These photographs were used for observation only. All the bed geometry, dye patterns, seam and wrinkle maps were made for this scene. The shared [architectural finishes](surfaces.md) use [Rough Linen](https://polyhaven.com/a/rough_linen) and [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) by colormass and Rico Cilliers, plus [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) and [Ash Veneer](https://polyhaven.com/a/ash_veneer) by Jenelle van Heerden. The source material maps are available under [CC0 from Poly Haven](https://polyhaven.com/license).

## Construction

Call `await createBed({ surface, loadGLB, compact })` from `src/bed/index.js`. The returned Three.js group stands on the XZ plane. The headboard is at positive Z. The assembly occupies X from −0.915 to 0.92434 m, Y from 0 to 0.964 m, and Z from −1.12444 to 1.106 m. The 1.65 × 2.06 m mattress rests on slats 270 mm above the floor. Its undeformed top is 500 mm above the floor.

The frame uses 46 pieces including 15 ash slats and five floor supports. The cloth consists of six closed surfaces. The folded duvet has a single continuous shell with an underside and a compressed sewn edge. At both ends of the throw, 76 knots split into 228 small bundles of warp threads. The whole bed has 108,106 triangles in nine material batches before room batching.

- `scripts/bed/cloth.py` defines the patterns, initial placement, stitching, loft and local compression. The C++17 solver in `drape.cpp` relaxes stretch, shear, bending, volume, friction and contact constraints. The opposing cloth panels and the edge seam share simulation vertices. The solve uses rim-normalized time, with the vertical load equivalent to a time step at apartment gravity. These are static poses. The solver does not reproduce a transient motion in the rotating frame.
- `make.py` expands the cloth to its visible thickness. The radius of a sphere tangent to a returning fold limits how thick the filling can be. A separate flange follows the compressed edge. `fringe.py` chooses low-hanging yarn paths with clearance from the duvet and neighboring knots.
- `textile.py` estimates local compression from the deformed surface. It directs crease clusters along the fabric tension, adds gathers and a stitch channel at sewn edges, and separates coarse displacement from the fine tangent-space normals. Color filtering uses linear RGB. Reduced normal maps use averaged, renormalized vectors. Both normal tiers are quantized before lossless WebP encoding.
- `pack.mjs` writes embedded WebPs and Meshopt-compressed indexed attributes. The GLBs contain cloth. Three.js builds the timber frame and assigns the shared color, roughness and grain maps. Both tiers use identical positions, normals, UVs and indices so they share the room lighting cache.

| Asset | Bytes | Estimated map memory with RGBA8 mipmaps | Highest RMS normal encoding error per panel |
| --- | ---: | ---: | ---: |
| `public/bed/sleep.glb` | 3,647,160 | 38.54 MiB | 1.28° |
| `public/bed/sleep-compact.glb` | 1,308,724 | 9.64 MiB | 1.63° |

Only one tier loads. The memory estimate covers the eight embedded textures and excludes shared finishes, mesh storage and driver overhead. The error is measured against the uncompressed normals at the dimensions of the selected tier.

## Rebuild and verification

The checked-in files load without any external requests. To rebuild, start from the project directory with its npm dependencies installed, a C++17 compiler and Python 3.11. The scripts read the supplied `public/surfaces` maps. The build was tested on Linux.

```sh
python3 -m venv ../bed-tools
../bed-tools/bin/python -m pip install -r scripts/bed/requirements.txt
../bed-tools/bin/python scripts/bed/make.py
node scripts/bed/inspect.mjs
```

The generator uses a temporary directory by default. Set `BED_TMP` to an empty directory to retain intermediate meshes and maps. Set `BED_OUT` to an alternate output GLB path to write both tiers elsewhere. Run `node scripts/bed/inspect.mjs path/to/sleep.glb` to check that pair. After editing geometry, regenerate the room lighting cache.

The inspection decodes both payloads, compares the mesh attributes, checks finite data, winding, face area, mean shading normals and edge pairing, and searches for triangle intersections within and between the cloth pieces. It also checks clearance from the frame, timber bounds, support connections, dimensions and material wiring. The closest pillow and duvet contacts with the sheet measure 0.098–0.118 mm. The throw clears the duvet by 1.37 mm at its nearest point. The closest pillow to the headboard is 0.24 mm away.

A clean rebuild reproduced both GLBs byte for byte on the development machine. An isolated Chrome WebGL 2 check loaded both tiers through the application asset loader. It covered the wake-up position, a standing view and close views of the fabric with a three-bounce diffuse lighting preview. The compact checks used 844 × 390 and 390 × 844 browser viewports on the desktop GPU. Physical handset performance needs a separate device run.
