# Light around the apartment plants

In the installed apartment the red earthenware bearing ring spans radii of 96 to 107 mm. The body reaches a radius of 208 mm and the lip rises 294 mm above the floor. The larger [stoneware planter](botany.md#the-pots-at-the-window) reaches a radius of 259 mm and a height of 393 mm. Its saucer bears on the floor at radii of 131 to 152 mm. Both profiles vary around the circumference. A tapered cylinder used in the first lighting survey extended 31 mm past the real foot and stopped short of the curved body. That buried the closest floor samples and left a narrow, hard-edged ring. The installed survey uses the actual ceramic, saucers, folded reservoir trays, soil, mulch, rigid stakes and anchored bark of all seven plants.

## Build the apartment

This stage yields the complete base lighting for the next [curtain pass](linen-light.md). Keep the scratch directory, including the raw measurements. The curtain pass builds and installs the final files.

Run from the application directory with Node 22 or later, Python 3.11 or later, a C++17 compiler and Chrome with WebGL 2. Set `CHROME` if Chrome is outside `/usr/bin/google-chrome`. Reserve about 2 GB of scratch space. The original botanical assets and their generation scripts are in `public/botany` and `scripts/botany`. Rebuild those first if their models or atlases change.

```sh
npm ci
python3 -m venv ../work/env
. ../work/env/bin/activate
python -m pip install numpy pillow opencv-python-headless
npm run dev -- --port 5178
```

In a second terminal, activate the environment and build a [standalone tracer](../scripts/transport/README.md). The portable CPU version works without a GPU SDK. The reference run used `OPTIX_INCLUDE=/path/to/OptiX-SDK/include bash scripts/transport/rebuild.sh optix "$EXE"` in place of the CPU build. CUDA without OptiX is another supported backend. The full solve launches 3.63 billion primary paths before the separate knitwear, ceramic and verification passes, so GPU acceleration substantially reduces build time.

```sh
. ../work/env/bin/activate
D=../work/apartment
EXE=../work/transport
bash scripts/transport/rebuild.sh cpu "$EXE"
bash scripts/light/vessels/bake.sh "$D" "$EXE"
```

Use a fresh directory for each run. If the surfaces have changed, regenerate the [oil finish](timber.md) and [textiles](loom.md) before acquiring geometry. Their per-stave tint and draped chart shape are part of this solve. Set `WORLD_URL` for a different local development server. The bake script captures the apartment, solves its floor, walls, furniture and air, checks independent geometry and projected coverage, then traces the ceramics individually. It checks both plate sizes and every installed byte of the new vertex stream in `$D/finished`. The `$D/packed` intermediate contains the same room with the garden still lit by its coarse air grid. The record of final checks and SHA-256 digests is `$D/verified.json`.

| Setting | Default | Function |
|---|---:|---|
| `VESSEL_DENSITY` | 58 | Chart sites per metre before local scale factors |
| `VESSEL_SPP` | 1,024 | Paths per room and air receiver |
| `VESSEL_BOUNCES` | 5 | Maximum diffuse bounces after the receiver |
| `VESSEL_ANCHOR_SPP` | 4,096 | Paths per rigid garden vertex |
| `CONTACT_SPP` | 8,192 | Paths per comparative support site |
| `RAYS` | 65,536 | Independent projected-area samples per angular test |

Low-sample experiments may fail the numerical limits. An installed cache with a different chart density also needs its matching metadata. The verifier rejects comparisons between different layouts.

## Reading chair and rug

Every vertex of the fixed pullover can see a different part of the window or a small lamp between adjacent folds. The garment uses the standard diffuse transfer stream with more paths for this short range of vertices. The room collector reads `mesh.userData.lightSamples` and records the exact range of vertex receivers in `meta.json`. At most one additional solve runs per requested range. When the main path count already meets the requested value the range keeps its initial result. An untagged scene takes the ordinary path.

The pullover contributes 16,558 triangles and 10,150 receivers. The fabric's vertex colours carry its dye. The solver uses the linear mean of the knitted yarn map, [0.666, 0.655, 0.629], as a multiplier, matching the sampled product of dye and yarn. The base run uses 1,024 paths and the pullover requests 8,192. The cloth pass adds 83,148,800 paths. It changes the measured light in the vertex rows while preserving chart placement, the air grid and neighbouring rows. The final file stores the same twelve bytes per vertex at either path count. The four buttons on the table and four feet of the chair additionally receive a [live projected contact](rug.md) in the sun.

The following checks use the same scratch directory and executable as the bake. They cover receiver addressing, mixed chart and vertex geometry, preservation of sharp boundaries and the untagged path. The remaining tests measure the coefficients, shadow on the chair and rug contact.

```sh
node --test tests/light-focus.test.mjs
python scripts/light/test_refinement.py
python scripts/light/test_seams.py
python scripts/light/rug/test_drape.py "$D"
python scripts/light/check_seams.py "$D" "$EXE"
python scripts/light/check_focus.py "$D" "$EXE"
node scripts/light/chair_contact.mjs "$D" "$EXE"
python scripts/light/rug/support.py "$D" "$EXE"
```

`check_focus.py` verifies the selected positions and byte stream. It compares the 1,024-path control in `focus-0.base` and the refined result in `focus-0.lit` to a separate 32,768-path estimate using a new angular scramble. The report is written to `focus-0.json`. Error is the root mean square luminance difference divided by the root mean square reference luminance across all 10,150 points. This avoids dividing by the nearly black value at the deepest point of a fold.

| Light contribution | 1,024 paths | 8,192 paths | 8,192 with shared samples |
|---|---:|---:|---:|
| Sky | 2.857% | 1.677% | 1.621% |
| Dawn bounce | 2.747% | 1.229% | 1.182% |
| Lamps | 9.146% | 3.466% | 3.363% |

These are convergence measurements before square-root quantisation. The reference still has sampling noise. In the full room export the garment's mapped fabric and geometry enter every solve as stationary reflectors and blockers. Its transfer is held fixed while the visitor sits down. The directional shadow remains live.

`chair_contact.mjs` removes just the indexed pullover triangles for a control trace. The comparison uses 2,048 paths per point with matching seeds at 2,605 chair vertices whose normals point within 60° of the nearest cloth. At the 702 sites within 5 mm of the pullover, the chair received 5.5% of the bare-chair sky light, 5.2% of the dawn bounce and 0.9% of the lamp light. At 100–200 mm the corresponding ratios were 93.4%, 98.5% and 78.9%. The script writes all six distance bands to `chair-contact.json`.

## Identical points and normals

The centre of each wool pad has 65 vertices. The texture layout needs these separate corners. Their diffuse receivers are physically identical. In a low-light close view the uncorrelated numerical noise at the corners produced streaks along the triangles. Relative standard deviation in lamp luminance at the centre of the seat was 9.37%, and on the back pad it was 8.36%.

The rebuild script calls `chair_receivers.mjs` to locate the actual 4,290 upholstery and piping receivers by comparing all positions and normals against the assembled chair. `seams.py` measures their transport with 32,768 paths each. This adds 140,574,720 paths without changing the static geometry, lightmap dimensions, shader cost or moving light grid. A higher main path count takes precedence.

All static vertex records with the same six float32 position and normal components share a single estimate. Positive and negative zero are equivalent. The estimate is the mean in linear space weighted by path count, before colour compression. The shader applies the material tint later. This operation combines 132,550 receivers in 43,279 groups. One unit in the last place, a changed normal or the opposite side of thin fabric keeps a point separate. The sky grid, charts and individual ceramic contacts are handled independently. The merged records reduce the compressed room stream by 261,269 bytes. The original solution stays in `response.bin`. The final unencoded response and path counts are recorded in `corrected/response.bin` and `coincident.json`.

`check_seams.py` independently sorts the positions and normals by numeric value. It verifies every pooled transfer against the sum of path contributions, every untouched record and every encoded vertex byte. Both visible wool centres now have zero variation between their duplicate vertices. Against an independent 65,536-path reference at 3,844 distinct sites, normalised RMS error fell from 3.116% to 1.682% for sky light, from 3.469% to 1.715% for the dawn bounce and from 9.671% to 2.128% for the lamps. The results are recorded in `chair-accuracy.json`.

To inspect this change in isolation, run the following after `check_seams.py`. It uses the original unpooled vertex records for the control while retaining all other light data.

```sh
CONTROL="$D/before-seams" VIEWS=readingLamp,readingDay,true node scripts/light/vessels/views.mjs "$D" "$D/chair"
CONTROL="$D/before-seams" VIEWS=readingLamp,readingDay,true TOUCH=1 node scripts/light/vessels/views.mjs "$D" "$D/chair-touch"
```

## Preview the base calculation

By default the paired captures compare the installed files to the candidate. Setting `CONTROL="$D/packed"` isolates the change in shading of the vessel itself. The two sets are served to separate local browser contexts by overriding the apartment light requests for each profile. The captures include the seated sunrise pose, two directions at floor level, standing height, artificial light, balcony trays, the library shelf and the tomato saucer.

```sh
node tests/leaf-room.mjs
node scripts/light/vessels/swatch.mjs
CONTROL="$D/packed" node scripts/light/vessels/views.mjs "$D" "$D/views"
CONTROL="$D/packed" TOUCH=1 node scripts/light/vessels/views.mjs "$D" "$D/mobile"
python scripts/light/vessels/install.py "$D/finished" --report "$D/base.json"
node scripts/light/vessels/check.mjs "$D" "$D/finished"
```

For final installation use this directory as `R` in the [linen rebuild](linen-light.md#rebuild). The installer accepts both layouts. Leave the destination empty when verifying the intermediate four-map base. The finished apartment has five maps per tier plus `details.bin` and `index.json`. Other interiors and the station square are independent. See the [compact plate guide](compact-light.md) for the cross-room regression.

## How the transfer is divided

The collector in `src/light/export.js` uses the garden weights to select triangles whose three vertices have zero stem motion, blade motion and tissue fraction. `fixtures.js` transforms the decoded vertices into the room frame, preserving the installed yaw and scale. Its area samples convert atlas sRGB to scene-linear coefficients before applying the interpolated tint. A sampled cutout in a fixed face raises an error. Direct sun, live shadows, transmitting leaves and view-dependent reflections continue to run in Three.js.

The contact survey uses the complete scene. Movable materials have a coarser field at 50 cm spacing. One knot lay inside the tall planter at (−3, 0.17, −2.75) m. It reported no sky in all directions. Its separate air solve measured a mean sky response of 0.0807. The correction retraces six directions at 49 nearby knots without the botanical solids and fades between the shader's 15 cm sampling offset and the botanical visibility radius of 35.5 cm. This removes duplicate self-occlusion in the local air estimate. The floor and shelves keep the full geometric shadow.

The planter pass appends 12 square-root-encoded bytes per anchored vertex to the existing room stream. The curtain pass later adds six more in a separate block. A second visibility measurement of the rigid surfaces alone separates the additional occlusion by leaves from the visibility already in the room solve. The shader uses the measured static transfer for those vertices, retaining the original specular occlusion. Wind-driven or transmitting vertices use six [local volumes](leaf-field.md). The shader samples the light arriving at both faces of each blade. A mixed stem triangle interpolates the two responses. An incomplete stream, a moved plant or changed geometry selects the ordinary probe grid for the entire garden.

## Physical checks and limitations

The [decoded surface checks](../scripts/botany/planters.mjs) test the current ceramic profiles, soil and exposed roots. Run them before baking the room. The [garden build](botany.md#build-and-test) includes those checks.

### Window pair with woven roots and exposed soil

The current lighting survey contains 866,355 non-plant triangles and 28,986 rigid garden faces, of which 2,036 and 69 respectively have zero area. The optical survey recovered the decoded vertices within 0.268 µm. All seven pieces sit within 0.50 mm of a supporting surface, including the tile clearance of the balcony tomato tray.

The projected-area test compared 42 sites, each with 65,536 rays, against independent geometric integration. The maximum error in the fraction of obstructed sky was 0.000351. The comparison below measures sky irradiance 13 mm beyond the bearing surface divided by the same site's irradiance with the garden removed. The contact test uses 8,192 paths at 1,408 sites. The legacy column substitutes the original proxy shapes at their former coordinates. The plate columns include WebP compression and texture filtering.

| Receiver | Legacy | Current geometry | Full plate | Compact plate |
|---|---:|---:|---:|---:|
| Shelf succulent | 0.994 | 0.913 | 0.886 | 0.765 |
| Tall tree saucer | 0.000 | 0.255 | 0.297 | 0.255 |
| Red earthenware | 0.000 | 0.476 | 0.475 | 0.387 |
| Herb trough | 1.000 | 0.745 | 0.779 | 0.516 |
| Flower trough | 1.000 | 0.748 | 0.777 | 0.520 |
| Tomato saucer | 0.413 | 0.011 | 0.015 | 0.036 |
| Calathea | 0.000 | 0.530 | 0.533 | 0.436 |

The coarse filter darkens narrow herb and flower supports beyond their physical contact. The fully resolved sky gradient is clearest on the tree's floor. At 4, 13, 38, 90 and 250 mm beyond its saucer, the measured fractions were 0.190, 0.255, 0.479, 0.720 and 0.876 respectively. In linear units the lower 8 mm of the pot received a mean of 0.00298 against 0.04250 above 25 mm. The red pot measured 0.00357 and 0.04511 at those heights.

The GB10 OptiX trace at 3,549,263 points took 149.97 s including transfers. The knitwear refinement took 4.37 s and the upholstery refinement 16.90 s. Tracing the 18,045 anchored points took 4.71 s. None of the twelve coefficients clipped. The largest per-channel RMS encoding error was 0.000619. The anchor stream alone costs 111,109 gzip bytes and 903,336 bytes of interleaved GPU data, including empty records at the moving vertices.

### Historical reference solve

The following transfer and storage measurements describe the earlier vessels and canopy.

The reference scene contained 848,869 non-plant triangles and 28,094 fixed garden faces. This count includes the two shaped [rug surfaces](rug.md) and the [individual timber colours](timber.md). The tracer omitted 2,193 degenerate triangles. An independent decoder matched all fixed positions within 0.27 micrometres. The five floor or shelf pots and two balcony trays have measured support gaps of 0 to 0.50 mm. The largest is the existing tomato saucer clearance over the terrace tile. Some calathea bearing points cross narrow gaps between boards.

An independent CPU ray test measured projected angular area toward each object, away from it and straight up at two distances. In 42 comparisons against a unit white sky and black plant geometry, the greatest discrepancy in blocked irradiance was 0.000306. A second comparison sampled 1,408 support points with identical paths in the room with no vessels, with the four historical cylinders and with the measured meshes. These are relative sky responses 13 mm outside the measured foot. The last two columns also include the delivered compression and bilinear filtering.

| Receiver | Historical | Measured geometry | Full plate | Compact plate |
|---|---:|---:|---:|---:|
| Shelf succulent | 0.995 | 0.913 | 0.896 | 0.762 |
| Tall tree saucer | 0.000 | 0.187 | 0.223 | 0.204 |
| Red earthenware | 0.000 | 0.443 | 0.425 | 0.337 |
| Herb trough | 1.000 | 0.745 | 0.784 | 0.519 |
| Flower trough | 1.000 | 0.747 | 0.775 | 0.519 |
| Tomato saucer | 0.414 | 0.011 | 0.015 | 0.036 |
| Calathea | 0.000 | 0.530 | 0.530 | 0.437 |

Compact filtering widens the contact shadow on the narrow tray ledges. At 65 mm from the red pot the geometric sky response fell from 0.666 to 0.595 as its curved body covered a larger angle. The calculations model diffuse transport and approximate the moving foliage's mean local visibility. They do not trace caustics or every leaf position over time.

On the GB10 with OptiX the 3,524,970-site room trace took 134.53 s including transfers. The pullover refinement took 7.09 s. The upholstery solve added 14.42 s. The rigid vertex trace took 3.27 s for 17,159 vertices. These elapsed measurements include transfers and concurrent browser work. No anchor coefficients clipped. Maximum root mean square coefficient error was 0.000625. A separate WebGL swatch calibrated against the white material's diffuse response agreed with the six decoded lighting terms to within 0.0001.

The complete apartment uses 4,094,272 encoded bytes at full resolution and 3,685,242 at compact resolution, including its shared geometry lighting stream. The anchored payload adds 102,780 gzip bytes to the new room solution. The interleaved vertex stream occupies 898,428 bytes for the seven complete garden meshes. Desktop and touch-emulation variants used eight or ten vertex slots of 16, with no additional sampler or draw call for the anchored lighting. Touch emulation measures compatibility on the development GPU.
