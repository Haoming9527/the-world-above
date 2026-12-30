# Lian’s boatneck

The elbow on the right sleeve caught on a branch. Look down across the palm rest for a few rows of flax and sage darning thread. The sleeve flattens against the ash before the pale stripe at the cuff turns toward the floor. The other sleeve hangs behind the bow.

## Source and references

The pullover pattern, drape, linked edges, darn and both yarn plates were made for The World Above. No reference photographs or third-party knitting patterns are distributed. These photographs informed specific construction choices.

* [Morecaknit, Carlotta](https://morecaknit.com/products/carlotta-sweater-no) showed how a sleeve collapses over the end of a wooden chair and how a pale cuff can remain legible in deep shade.
* [CaMaRose, Anitas Sweater](https://www.camarose.dk/shop/226-anitas-sweater-3732p.html) shows the fabric narrowing at the top of a chair back. The shoulder falls in against the support while the free sleeve hangs close to vertical.
* The photographs of [Lene Rix’s Branch Sweater Light for Odd Row](https://www.ravelry.com/patterns/library/branch-sweater-light) and [Julia Piro’s Mellow Mood](https://juliapiro.com/products/mellow-mood-sweater-knitting-pattern) informed the flat wrist opening, rounded lip and transition from a loose lengthwise fold into tighter ribbing.
* [Rauma Garn, Haraboji](https://www.raumagarn.no/oppskrifter/440-1-haraboji-cardigan) informed the double edge at the top of a fold, where the outer face catches broad light and the undercut goes dark.
* [Howlin’ knit detail at Blue Owl](https://www.blueowl.us/products/birth-of-the-cool-wool-sweater-in-diesel) and [Amaroso rib detail](https://amaroso.com.au/products/up-town-girl-top-2) showed the spacing of the purl hollows, loose fibres and a denser cuff.
* [TOAST Repair](https://www.toa.st/pages/toast-repair) and [Second Cashmere](https://secondcashmere.com/blogs/our-journal/6-things-to-know-about-mending-cashmere-knitwear) showed why a hand darn becomes more open toward the sound fabric around the thin spot.

## Make and check the asset

From the project root, install the project dependencies. The offline tools also use a C++17 compiler on Linux, Python 3.11, NumPy, SciPy and Pillow with WebP support. Run the following commands to recreate the three files in a separate directory and compare a fresh simulation with the selected pose.

```sh
python3 scripts/chaircast/build.py --simulate --work /tmp/boatneck-work --destination /tmp/boatneck-preview
node scripts/breakfast/check.mjs
node scripts/joinery/check.mjs
```

Omit `--destination` to regenerate `public/chaircast/`. The build validates the cooked triangles before copying the results. Keep the supplied room lightmaps when the files are identical. A change in drape, chair, normals or vertex order needs a new room bake. The two Node checks use the installed assets.

* `chair.mjs` extracts rigid contacts directly from the ash and wool geometry. In chair space +Y is up, +Z faces the table and all lengths are in metres.
* `pattern.py` drafts two pieces, opens the cuffs, neck and waist and joins the side and shoulder seams. The body measures 504 mm across. Each sleeve uses 39 intervals over a 540 mm draft. `build.py` records the starting fold. Turning the tucked hem under on a bias leaves more sleeve available to settle across the arm.
* `drape.cpp` integrates a cloth approximation with extension, bias shear, bending, gravity, air damping and dry friction. Each time step rebuilds nearby cloth pairs and triangle contacts. The release has 6,780 particles with a uniform mass per point based on a 12 mm grid and a nominal 315 g/m² fabric. The solve takes 812 steps of 3.6 ms with ten constraint iterations per step. It runs offline. The garment stays still when someone sits down.
* `settled.npz` preserves the particle positions selected from the simulation. Friction can make the result sensitive to compiler and processor differences. Use `--pose /tmp/boatneck-work/candidate.npz` to recook a local replay. The comparison on the build host returned zero RMS position error and all three cooked assets matched the supplied files byte for byte.
* `press.py` releases the extra collision margin after smoothing. It samples vertices, edge midpoints and both diagonals against the actual chair. Positive contact pressures displace the two layers together using a compact, smooth field. A separate fit carries them over the cut end of the post.
* `slack.py` lays the collar around a 51 mm radius, starts one diagonal tuck and minimises spring and gravitational energy over 29,981 links. All points within 6 mm of the support stay fixed. A second solve lets the last ten courses of the right wrist bend and settle under gravity, with a weak memory of the two panels folded flat. This is a constrained cloth approximation. The spring values do not measure the stiffness of a specific wool.
* `trim.py` tapers the rolled edge at the two corners of each cuff and seats 95 short coloured stitches on the elbow triangles. `yarn.py` makes a repeatable 96 mm rib-knit tile with separate colour and tangent-space relief. Body and sleeves follow their own grain. `pack.py` writes quantised, indexed geometry. At a sharp turn it constrains the shading normal to face out of every incident triangle, accounting for the 20 μm position grid and 8-bit normal components.
* `src/breakfast/worn.js` creates one static mesh with 10,150 vertices and 16,558 triangles. Both profiles use the same 384 × 384 colour and relief plates, roughness 0.91 and one material batch. The three garment assets total 292,191 bytes. The [upholstery atlas](joinery.md) is shared with the chair and window seat. The light solver uses the measured linear texture mean before applying vertex dyes.

## What carries the sleeve

`balance.py` measures the decoded garment in chair coordinates and writes `balance.json` under `--work`. A support sample lies within 3 mm of the chair with a unit vector from the closest chair point toward the cloth whose upward component exceeds 0.4. This geometric test finds 147 points on the palm rest, 37 on the lumbar pad, 10 on the piping and 5 on the bow. It indicates likely bearing surfaces without inferring measured forces.

Compare the centres of the last supported sleeve course and the open wrist. In the earlier, shorter draft the sleeve ran forward 196 mm while dropping 115 mm, at 59.9° from vertical. It now runs forward 16 mm, shifts inward 28 mm and drops 155 mm, at 11.6° from vertical. Across the last ten courses, the median absolute vertical component of the unit shading normal falls from 0.394 to 0.071. A hanging vertical panel has a horizontal normal.

On the last supported course, one panel has a rest length of 149.5 mm and a loaded arc of 141.0 mm. Folds reduce its projected width across the chair to 123.2 mm. At the free end, corresponding points on the two panels are 11.9 to 18.9 mm apart, keeping the hollow wrist open.

## Physical and browser checks

`clearance.mjs` tests the decoded triangles against the chair and one another, then checks the orientation of every shading normal against each incident face. The selected pose has zero chair collisions and zero intersections between non-adjacent garment faces. The smallest gap to the chair is 0.380 mm. The lower rear cuff clears the rug by 115 mm. The seat pan is clear to 0.502 m above the floor within the test box.

The smaller distance from the cloth to either seated eye is 531 mm. The armchair action centre has 202 mm clearance. A conservative lower bound on clearance during the three transitions is 526 mm. At 1920 × 1080, the unoccluded pullover projects into a 92 × 137 pixel box at wake-up. A ray test checks that the garment does not obstruct the teapot, tea or book from that eye.

The separate breakfast check still validates 53 original contacts, uniform normals, winding, triangle areas, geometry parity across both quality settings and the original furniture budgets. The bare chair and table have 73,437 triangles in 11 draws before room batching. With the pullover the same check counts 89,995 triangles in 12 draws.

With the world running in Vite, use these tests to capture the approach, closer views, a reverse angle, different hours and each seated or reading action.

```sh
node scripts/chaircast/views.mjs http://127.0.0.1:5178/ /tmp/boatneck-desktop
node scripts/chaircast/views.mjs http://127.0.0.1:5178/ /tmp/boatneck-touch --touch
```

The desktop test uses 1920 × 1080 and the emulated touch viewport is 390 × 844 at 2× pixel ratio. The tests aim from an unblocked point between chair and table, use the live gaze selection for the armchair, tea and book, check each camera arrival and return, and fail on WebGL or loading errors. Detail frames use a longer focal length to inspect the knit and the darn.

The drape preview passed both viewport runs with zero WebGL and loading errors. All three gaze targets and return positions passed. The portrait opening crops out the garment, so inspect the approached chair in that profile. The preview preceded a local shading correction to 11 normals on the rolled edges. Positions, colours, UVs and triangles stayed identical. The final mesh passed the offline tests above.

Run `node scripts/breakfast/browser.mjs` with and without `--compact` to check the isolated chair and table in WebGL. In an earlier 1200 × 900 run on a shared NVIDIA GB10, moving a direct light shifted the glazed teapot highlight by 151.5 px in standard and 151.6 px in compact. Across 56 GPU timer queries per profile the whole isolated set took a median 0.604 ms and p90 1.147 ms in standard, median 0.684 ms and p90 2.231 ms in compact. Other rendering jobs shared the device during the test. These are diagnostics for that setup, unsuitable for estimating whole-world frame rate or mobile performance.
