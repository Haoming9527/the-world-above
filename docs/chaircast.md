# Lian’s boatneck

The elbow on the right sleeve caught on a branch. Look round the outside of the chair for a few rows of flax and sage darning thread. The undyed cuff has come to rest just past the palm rest. The other sleeve hangs behind the bow.

## Source and references

The pullover pattern, drape, linked edges, darn and both yarn plates were made for The World Above. No reference photographs or third-party knitting patterns are distributed. These photographs informed specific construction choices.

* [Morecaknit, Carlotta](https://morecaknit.com/products/carlotta-sweater-no) showed how a sleeve collapses over the end of a wooden chair and how a pale cuff can remain legible in deep shade.
* [Rauma Garn, Haraboji](https://www.raumagarn.no/oppskrifter/440-1-haraboji-cardigan) informed the double edge at the top of a fold, where the outer face catches broad light and the undercut goes dark.
* [Howlin’ knit detail at Blue Owl](https://www.blueowl.us/products/birth-of-the-cool-wool-sweater-in-diesel) and [Amaroso rib detail](https://amaroso.com.au/products/up-town-girl-top-2) showed the spacing of the purl hollows, loose fibres and a denser cuff.
* [TOAST Repair](https://www.toa.st/pages/toast-repair) and [Second Cashmere](https://secondcashmere.com/blogs/our-journal/6-things-to-know-about-mending-cashmere-knitwear) showed why a hand darn becomes more open toward the sound fabric around the thin spot.

## Make and check the asset

From the project root, install the project dependencies. The offline tools also use a C++17 compiler on Linux, Python 3.11, NumPy, SciPy and Pillow with WebP support. Run the following commands to recreate the three files in a separate directory and compare a fresh simulation with the selected pose.

```sh
python3 scripts/chaircast/build.py --simulate --work /tmp/boatneck-work --destination /tmp/boatneck-preview
node scripts/breakfast/check.mjs
```

Omit `--destination` to regenerate `public/chaircast/`. The build validates the cooked triangles before copying the results. Keep the supplied room lightmaps when the files are identical. A different drape, chair or change in vertex order needs a new room bake.

* `chair.mjs` extracts rigid contacts directly from the ash and wool geometry. In chair space +Y is up, +Z faces the table and all lengths are in metres.
* `pattern.py` drafts two pieces, opens the cuffs, neck and waist and joins the side and shoulder seams. `build.py` records the selected release, including its initial tucked hem.
* `drape.cpp` integrates a cloth approximation with extension, bias shear, bending, gravity, air damping and dry friction. Each time step rebuilds nearby cloth pairs and triangle contacts. The release has 6,780 particles at a nominal 12 mm pitch and an areal mass of 315 g/m². The solve takes 812 steps of 3.6 ms with ten constraint iterations per step. It runs offline. The garment stays still when someone sits down.
* `settled.npz` preserves the particle positions selected from the simulation. Friction can make the result sensitive to compiler and processor differences. Use `--pose /tmp/boatneck-work/candidate.npz` to recook a local replay. The comparison on the build host returned zero RMS position error and all three cooked assets matched the supplied files byte for byte.
* `press.py` relaxes creases between samples while preserving contact. It carries the folded layers over the small end of the post together. `slack.py` then relaxes the hanging front against the original spring rest lengths. It fixes all points within 12 mm of a chair surface. `trim.py` rolls the open edges and seats 95 short coloured stitches on the exact triangles at the elbow. `yarn.py` makes a repeatable 96 mm rib-knit tile with separate colour and tangent-space relief. The body and sleeves follow their own grain. `pack.py` writes the indexed, quantised, compressed geometry.
* `src/breakfast/worn.js` creates a single static mesh with 10,150 vertices and 16,558 triangles. The colour and relief plates are 384 × 384. The three garment assets total 293,015 bytes in either quality profile. The [upholstery atlas](joinery.md) is shared with the chair and window seat. The garment adds one material batch. The light solver uses the measured linear texture mean before applying vertex dyes.

## Physical and browser checks

`clearance.mjs` runs as part of the build. It compares the decoded mesh with the chair and checks all non-adjacent garment faces against one another. The selected pose has no intersecting pairs. The narrowest garment-to-chair gap is 0.146 mm. The low cuff clears the rug by 177 mm. The seat pan is clear to 0.502 m above the floor within the test box. A loose part of the hem overlaps the lumbar cushion. The smaller distance from the cloth to either seated eye is 521 mm. The armchair action centre has 171 mm clearance. The closest approach during the three action transitions measures 516 mm. At 1920 × 1080, the unoccluded pullover projects into a 101 × 126 pixel box at wake-up. A ray test from the initial eye checks that the teapot, tea and book remain in front of it.

The separate breakfast check still validates 53 original contacts, uniform normals, winding, triangle areas, geometry parity across both quality settings and the original furniture budgets. The bare chair and table have 73,437 triangles in 11 draws before room batching. With the pullover the same check counts 89,995 triangles in 12 draws.

With the world running in Vite, use these tests to capture the approach, closer views, a reverse angle, different hours and each seated or reading action.

```sh
node scripts/chaircast/views.mjs http://127.0.0.1:5178/ /tmp/boatneck-desktop
node scripts/chaircast/views.mjs http://127.0.0.1:5178/ /tmp/boatneck-touch --touch
```

The desktop test uses 1920 × 1080 and the emulated touch viewport is 390 × 844 at 2× pixel ratio. The tests aim from an unblocked point between chair and table, use the live gaze selection for the armchair, tea and book, check each camera arrival and return, and fail on WebGL or loading errors. Detail frames use a longer focal length to inspect the knit and the darn.

The original integrated room (geometry hash `c61e10ef`) passed both viewport runs. The [upholstery study](joinery.md) covers the revised garment. The gaze targets, return positions and clearance checks passed, with zero loading and WebGL errors. The light solve traced 8,192 paths for each sweater vertex. Occlusion on the chair was strongest along the fold on the right post.

Run `node scripts/breakfast/browser.mjs` with and without `--compact` to check the isolated chair and table in WebGL. In a 1200 × 900 run on a shared NVIDIA GB10, moving a direct light shifted the glazed teapot highlight by 151.5 px in standard and 151.6 px in compact. Across 56 GPU timer queries per profile the whole isolated set took a median 0.604 ms and p90 1.147 ms in standard, median 0.684 ms and p90 2.231 ms in compact. Other rendering jobs shared the device during the test. These are diagnostics for that setup, unsuitable for estimating whole-world frame rate or mobile performance.
