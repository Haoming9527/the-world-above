# The field cupboard in 17D

A spare key for the orchard tool house hangs beside Lian’s coat. The brass check carries the number of the tree on the [cutting bench](atelier.md). The print on the canvas bag comes from the Old Seed Garden. There’s just enough clear floor beside the seat to step out of the garden shoes.

## Construction

The cabinet stands on a recessed plinth clear of the skirting. It has two inset ash fronts, oak stiles and a fumed handle on metal pins. The peg rail carries the curved wire hook of a coat hanger, the two handles of the tote and a split ring. A braided straw hat overhangs the shelf above. The pressed steel key and brass tool check have open holes. Three linked rings carry them.

The jacket starts as two fronts, a back and a pair of sleeves joined at the armholes. A position-based cloth solve lets the panels settle under gravity, with bend and stretch constraints, wall contact and a hanger support. The canvas bag uses a second solve. The final pass fits the shoulder seams, leaves clearance at the armpits and shapes the cuffs. It adds open pockets, a turned corduroy collar, plackets, cuff tabs and brass press studs. A displacement field in the flat sewing pattern drives both the fine folds and the tangent-space normals. Worn cuffs, elbow creases and soil near the bottom of the bag follow the use of the cloth.

The clogs use mirrored lasts, separate placements and a continuous mesh through the tread, arch, vamp, rolled opening, lining and footbed. The sole widens under the ball of the foot and lifts at the toe. The size stamp sits in a worn area of each insole. The hat has a hollow crown, an elliptical brim and a band with a folded keeper. The number of repeats of the braided straw decreases towards the crown.

Everything is static for the room’s light bake. These objects use the same geometry on both graphics settings. The cupboard doors and key are decorative.

## Regeneration and verification

Run from the project root after installing the project’s npm dependencies. Use a Python environment with the packages in the bed requirements file, a C++17 compiler and Debian’s `fonts-dejavu-core`. Keep `public/surfaces/linen-c.webp` and `linen-n.webp` available for the dye and weave passes. The build borrows the cloth solver and Meshopt packer from [the bed](bed.md).

```sh
python3 -m pip install -r scripts/bed/requirements.txt
python3 scripts/arrival/make.py
node scripts/arrival/inspect.mjs
```

The output is `public/arrival/orchard.glb`. Set `ENTRY_OUT` to write a comparison build elsewhere. The inspector takes an optional path to this alternate file. The runtime assembly is in `src/arrival/index.js`. Its local origin is at the back wall on the finished floor, with positive Z pointing into the room. Rebuild the room lighting after editing the assembly.

The inspector decodes the shipped GLB, instantiates the Three.js assembly and checks normals, material assignments, mesh bounds and clearances. It tests disjoint sewn triangles for intersections, allowing press studs through the fabric. It checks the winding and closure of the clogs and the straw shell, ground contact at each tread, and the shortest distance to each support.

| Measured quantity | Result |
| --- | ---: |
| Packed GLB | 1,515,472 bytes |
| Complete assembly | 52,474 triangles |
| Materials added to the shared finishes | 10 |
| Overall height | 2.294 m |
| Maximum projection from plaster | 422 mm |
| Gap from jacket to left and right hanger arms | 0.219 mm and 0.373 mm |
| Gap from tote to peg | 0.047 mm |
| Gap from hat to shelf | 0.003 mm |
| Floor contact spans of the two clogs | 103 × 205 mm and 115 × 207 mm |

The isolated browser check used the shipped GLB and the project’s normal and compact surface loaders in WebGL 2, with views at 1980 × 1276 and 540 × 1030. These are viewport checks on a desktop GPU. Final lighting depends on the full apartment.

## Study photographs and credits

The following photographs informed the scale, construction and wear. No photographs or external models from these references are included in the assembly.

- [Kinuta Terrace by Norm Architects and Keiji Ashizawa Design](https://normcph.com/project/kinuta-terrace/), [turned oak pegs](https://www.etsy.com/uk/listing/745672907/oak-shaker-style-peg-rail-coat-rack-2-to) and [an oak shelf and rail](https://viamaja.se/products/hatthylla-i-ek) informed the timber palette and joinery.
- [A worn field jacket](https://eightvintage.thebase.in/items/130646114) shows how the sleeve gathers near the elbow and the collar rolls back above the shoulder. The [Rather Green Amiga](https://rathergreen.ca/products/amiga-tote) shows the continuous handle tapes, gusset and patch pockets of a canvas tote.
- [Gardenheir garden clogs](https://gardenheir.com/products/easy-garden-clogs-in-oxblood) show a raised instep, shallow heel cup and water channels under the sole. [Tanaka’s straw hat](https://tanaka-hat.jp/fs/tanakahat/uk-h105) shows the build-up of narrow braids and a ribbon at the base of the crown.
- [Numbered brass checks](https://www.iichi.com/listing/item/1414294) informed the punched stencil in the tool tag.

The patterns, models and pear print are original. The bag and insole use rasterized [DejaVu type](https://dejavu-fonts.github.io/License.html). No font files are embedded. The underlying linen, wool, steel, oak and ash maps are from the project’s [CC0 surface collection](surfaces.md), which lists the artists and sources.
