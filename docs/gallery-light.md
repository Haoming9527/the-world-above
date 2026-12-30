# The windows of Gallery 17

The long window lights the lift landing, a pair of pots on the floor and the two stands beside the return walls. The red pots sit higher, each on a sealed ash riser with a turned catch dish. A visitor can approach either stand from the front or from the end facing the bench. The tile joints run underneath the larger tree.

## Contact survey

The geometry collector uses [the stands and plant placements](../src/quay/stands.js) and the [decoded botany](botany.md). The earlier two cylindrical approximations left the end walls unshaded. Now all six rigid assemblies enter the gallery solve. The rendered plants share their geometry buffers with the apartment. A local coordinate signature gives each pot and its soil a separate record in the vertex lighting stream. The signature includes the positions and normals, plant visibility and the entire local transform. A changed fixture or incomplete packet leaves the ordinary ambient fallback active.

There are 764 charts at a nominal 56 sites per metre. The resin drip surface uses 1.65 times that density. The full atlas measures 2,048 × 1,296 pixels, the compact atlas 1,024 × 648. Both have layout signature `be777c12`. Of 96,527 exported triangles, 389 are degenerate. The solver measures 1,726,290 chart sites and 48,780 vertex sites using 1,024 paths per site and up to five bounces. It measures another 18,745 rigid garden vertices at 4,096 paths each. The largest RMS encoding error across the twelve stored components is below 0.00063.

The sky coefficient below 8 mm at the base of the tree by the window averages 0.00204. Above 25 mm it averages 0.07626. For the second tree on the east stand these values are 0.00127 and 0.02596. The lower sky level on the stand follows from the nearby walls. Both red pots have wall shade and extra occlusion from the edge of the dish. The moving leaves sample three separate [directional volumes](leaf-field.md), one above each stand and one at the window.

## Rebuild

Start Vite and build the transport executable as described in [the apartment guide](planter-light.md#build-the-apartment). Use an empty working directory `D` outside the source tree. This rebuild is independent of the apartment solver.

```sh
D=../work/gallery
EXE=../work/transport
node --test tests/gallery-plants.test.mjs
node scripts/botany/verify.mjs
bash scripts/light/vessels/gallery.sh "$D" "$EXE"
GALLERY_STAGE="$D/finished" node scripts/light/vessels/gallery-views.mjs "$D/stage-desktop"
TOUCH=1 GALLERY_STAGE="$D/finished" node scripts/light/vessels/gallery-views.mjs "$D/stage-touch"
python scripts/light/vessels/install.py "$D/finished" public/light/gallery --report "$D/installed.json"
node scripts/light/vessels/gallery-views.mjs "$D/live-desktop"
TOUCH=1 node scripts/light/vessels/gallery-views.mjs "$D/live-touch"
```

The first test casts into the rendered dish, mat and paver triangles at every bearing vertex. It checks the visitor against the exposed slab edges and approaches each rim from 4,096 directions. The botany test conservatively expands the full leaf geometry for wind travel. Air gaps between the two plants on each mount exceed 30 mm on the east stand, 19 mm on the west stand and 75 mm at the window. Moving leaves stay more than 17 mm from the nearest trim.

For each lighting tier, the browser checks 21 views covering morning, high sun, evening and electric light. The three local fields must differ from each other, follow the changes of hour and reproduce the original morning values on return. The automatic camera stays active. Only the six gallery requests are intercepted during staging. The final two passes load everything directly.
