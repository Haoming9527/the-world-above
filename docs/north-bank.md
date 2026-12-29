# The north bank willows

The wooded spit across the river uses the same roots, path reservations and collision radii as the surrounding survey. Of the 215 trees in its central tract (s −270 to 395, z −488 to −221), 140 are willows. Their management history varies from wet hollows with short new growth through mature standard trees to older pollards along the water.

## Photographic evidence

The [Helmholtz Centre for Environmental Research's view of the Elbe](https://www.ufz.de/export/data/2/78446_elbe_luftbild.jpg) shows a dark, continuous lower tier interrupted by much taller light-facing shoots. The regrowth of white willow at Rohr has a distinct pattern of divided leaders and open ground below the canopy in [W. Lazowski’s field photograph, figure 105](https://www.interreg-athu.eu/fileadmin/be_user_uploads/WeCon/ATHU77_Endbericht_WeCon_Burgenland_2020_T2.3_.pdf#page=46). The [Cambridge willow charter](https://www.cambridge.gov.uk/media/3xih2kk5/charter-for-willows.pdf#page=1) documents old pollarded stems on the Cam with younger shoots spreading from raised pruning heads.

All three photographs informed observation only. The new meshes, placement choices, branch histories and shadows are original. The bark and sprig textures are the existing [grove materials](grove.md), with creators, source links and CC0 terms in the [grove manifest](../scripts/grove/sources.json). The occupied sites come from the [woodland survey](forest.md), including landscape data ©swisstopo.

## Construction

[The stewardship register](../src/forest/river.js) assigns the leading groups to specific tree records. Smaller neighbours respond to a former low channel crossing the spit. The grade and current river surface stay fixed. The register modifies 226 trees in the wider area. The planted diameter stays within each existing reservation. The full-resolution ground map retains the original extent of litter and root competition. The directional shadows follow the new crowns.

[The branch generator](../scripts/forest/river.py) grows one tall, asymmetrical white willow with a low spreading lateral branch and one pollarded tree with four regrowth fans. Forty-four instances carry connected geometry through three branch levels. The five solar directions on their most distant shoots come from a ray test against the detailed tree, including the leaf texture cutouts. The existing bank sunlight map receives their individual forked silhouettes. The simplified sprays use a broader lobe for reflected sunlight to represent variation in blade angles over a twig. The same animation as the other trees keeps the foot of each root fixed.

The first two levels contain 21,582 and 2,842 triangles on a white willow and 17,514 and 2,258 on a pollard. The third level contains 866 and 734 respectively. The two resident families share the grove shader and its texture bindings. Six indexed meshes use 1,377,239 bytes of decoded vertex and index arrays. The additional compressed file is 435,353 bytes. No new material images or texture units are required.

The neighbouring gardens keep their surveyed stems and maximum dimensions. [Individual pruning schedules](../src/grove/avenue.js) select the previous winter's cuts and maturity of the spring leaves. The trees still share a finite number of branching habits. At long range, the individual trees pass to joined stand representations. This transition follows the same staggered windows as nearby woodland. It approximates canopy mass and the positions of bright and shaded groups. It cannot preserve the topology of each fork from kilometres away.

## Reproduce the geometry and physical checks

Install the [grove dependencies](grove.md#rebuilding-and-checking) and Node packages first. Keep the current `public/grove/sprigs.webp` or regenerate the grove before running the willow builder. The builder uses its alpha channel to cast shadows.

```sh
C=$(mktemp -d)
python3 scripts/forest/river.py --cache "$C/willows" --out "$C/forks.bin"
cmp public/forest/forks.bin "$C/forks.bin"
python3 scripts/forest/river-masks.py "$C/willows" "$C/projection.png"
node scripts/forest/forks.mjs
node scripts/forest/river.mjs
node scripts/forest/verify.mjs
```

The [attachment check](../scripts/forest/forks.mjs) groups the decoded timber by welded mesh edges, then tests for intersections between the resulting surfaces. All 606 pieces form one connected structure per tree and level. The [street test](../scripts/forest/river.mjs) checks winding, closed branch surfaces, motion below ground, five-direction sunlight values, placement along local up and contact with the actual terrain. Conservative bounds on branch displacement and triangle clipping leave at least 0.608 m of lateral clearance across the tested pedestrian routes below 2.23 m. The exercise covers the added models on the existing street and entrance survey. It does not simulate a dynamic tree or a deformable body.

The [projection chart](../scripts/forest/river-masks.py) shows the two forms side by side, with detailed, intermediate and simplified shoots left to right. Eight viewing directions include ground sight lines, oblique sun and overhead light. At these angles coverage on the coarser levels is 89.7–104.2% of coverage on the detailed tree. The overlap between consecutive masks is at least 65.9% by intersection over union.

## Browser checks

Set `WORLD_URL` to the development server with a trailing slash. The optics fixture needs source modules. The opening walk also works with the bundled build.

```sh
export WORLD_URL=http://127.0.0.1:5178/
node tests/opening.mjs "$C/opening"
node scripts/forest/margins.mjs "$C/north" --river --limit
node scripts/forest/margins.mjs "$C/touch" --river --compact --limit --views track,boat,edge
node scripts/forest/silver.mjs "$C/sun" glass polls later edge shade up
node scripts/forest/river.mjs "$C/sun/leases.json"
node scripts/forest/margins.mjs "$C/gpu" --river --views loggia,glass,boat,edge,pollard --frames 37 --skip-images
node scripts/forest/margins.mjs "$C/compact-gpu" --river --compact --limit --views track,glass,boat,edge,pollard --frames 31 --skip-images
QUICK=1 node scripts/forest/profile.mjs "$C/profile"
LOG_DEPTH=1 QUICK=1 node scripts/forest/profile.mjs "$C/log-depth"
```

The [optical test](../scripts/forest/silver.mjs) isolates the new trees by switching only the leaf output between black and white in a diagnostic shader. Separate renders retain or remove the reflected lobe. It measures display luma at the same positions and exposure. On the narrow dawn view, 1,604 of 315,534 samples exceeded 187 on an 8-bit scale when the coarse sprays inherited the finish of individual blades. With the aggregate finish 278 exceeded that level. Median luma changed from 87.2 to 87.0. Looking up through the individual branches, the readings were unchanged. These values describe relative differences within the renderer, without a claim of photometric calibration.

## Measurements

The table reports milliseconds measured in Chromium on a GB10. Each column shows the previous planting followed by the version with the new trees. Two runs per build were interleaved in the order old, new, new, old. Entries are the mean of the two medians. Each desktop run took 37 whole-frame GPU timer samples at 1920 × 1080, alternating with 37 measurements of individual draws. The woodland sum includes the surveyed canopy, distant stands, branches, resident willows and understorey. The whole scene includes other rendering work, including the exposed gardens and their trained planes. Draw timing does not measure presentation rate, walking code or end-to-end input latency.

| View | Full desktop | Surveyed woodland |
|---|---:|---:|
| Balcony | 15.25 → 15.40 | 0.64 → 0.75 |
| Narrow field of view | 14.63 → 14.90 | 0.93 → 1.35 |
| Surface of the river | 15.74 → 15.82 | 0.70 → 0.89 |
| Water’s edge | 19.22 → 18.02 | 6.58 → 4.73 |
| Beside the pollard | 18.48 → 17.97 | 7.07 → 6.08 |

At the balcony the willow passes took 0.139 ms. Their branches replaced some of the distant directional tree projections. The scene submitted 730 draws compared with 726, including two new willow groups. Under the trees, rendering a full-resolution frame still exceeded 16.67 ms. The browser can adjust resolution when frame time rises.

The compact profile ran on the same GB10 in Chromium's touch emulation at 390 × 844. Both builds used the 16-unit compatibility path. Each pass took 31 samples of each kind. These measurements indicate rendering cost under the compact settings. They cannot establish a frame rate or a memory limit on a physical phone.

| View | Full compact | Surveyed woodland |
|---|---:|---:|
| Touch opening | 7.25 → 7.35 | 0.24 → 0.28 |
| Narrow field of view | 5.03 → 5.04 | 0.15 → 0.19 |
| Surface of the river | 3.50 → 3.66 | 0.21 → 0.25 |
| Water’s edge | 3.31 → 3.25 | 0.57 → 0.43 |
| Beside the pollard | 3.30 → 3.27 | 0.93 → 1.29 |

The [isolated scene](../scripts/forest/browser.js) additionally exercises compact and desktop paths in reversed and logarithmic depth modes. It compares sub-canopy light with and without the nearest shadow map, the response to a wind time step and the change from day to night. It also checks the chart seam, the effect of quality changes on the solar texture and release of the resident shadow batches.
