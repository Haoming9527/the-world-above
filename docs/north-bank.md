# The north bank willows

The wooded spit across the river uses the survey's original roots, path reservations and trunk collision radii. The [stewardship register](../src/forest/river.js) covers 226 trees between arc positions −190 and 138 m and axial positions −518 and −337 m. Their seasonal state and the course of a former channel are original planting decisions for this habitat.

## Reference photographs

The [Helmholtz Centre for Environmental Research's view of the Elbe](https://www.ufz.de/export/data/2/78446_elbe_luftbild.jpg) shows a dark, nearly continuous lower tier interrupted by taller light-facing shoots. The bank planting keeps a high canopy on the shoulders of two lower hollows. In [Trianel's view of woodland in low sun](https://www.trianel-erneuerbare.de/referenzen/trianel-windpark-sundern), the light picks out groups of fresh shoots together. Leaf age in the habitat follows the cut and water table. Mature upper crowns retain a cooler green.

White willow at Rohr shows divided leaders and open ground below the canopy in [W. Lazowski’s field photograph, figure 105](https://www.interreg-athu.eu/fileadmin/be_user_uploads/WeCon/ATHU77_Endbericht_WeCon_Burgenland_2020_T2.3_.pdf#page=46). The [Cambridge willow charter](https://www.cambridge.gov.uk/media/3xih2kk5/charter-for-willows.pdf#page=1) documents old pollarded stems on the Cam with younger shoots spreading from raised pruning heads.

These photographs informed observation only. The meshes, placement choices, branch histories and shadows are original. The bark and sprig textures use the existing [grove materials](grove.md), with creators, source links and CC0 terms in the [grove manifest](../scripts/grove/sources.json). The occupied sites come from the [woodland survey](forest.md), including landscape data ©swisstopo.

## Construction

All stems in each hollow respond to the same cut, including named specimens. Loss of crown spread follows the amount of wood cut. Already short pollards retain their broad pruning heads, while older trees on the windward side keep large lateral branches. A group of taller, slender planes rises behind them. Broken light encourages patches of scrub below the younger trees. Seven root cells at the path fork have mown shoulders. Tree span stays within each reservation, and the full-resolution soil map retains the original litter and root extent in the park.

The [branch generator](../scripts/forest/river.py) grows one asymmetrical white willow with a low spreading lateral branch and one pollard with four regrowth fans. [Two weeping forms](../scripts/forest/streamers.py) inherit their detailed and intermediate meshes from the grove. At their third level the same branch endpoints support folded sprays and trailing skirts. The five directional light coefficients on each simplified spray come from tracing the detailed tree with leaf cutouts. Existing raised planes complete the six families with physical branches at all three levels.

| Form | First level triangles | Second | Third | Trees |
|---|---:|---:|---:|---:|
| White willow | 21,582 | 2,842 | 866 | 32 |
| Pollard | 17,514 | 2,258 | 734 | 16 |
| Weeping willow 0 | 29,368 | 3,998 | 1,170 | 4 |
| Weeping willow 1 | 29,368 | 3,998 | 1,242 | 6 |
| Plane 2 | 22,814 | 2,938 | 626 | 2 |
| Plane 3 | 20,698 | 2,478 | 574 | 9 |

The eight indexed meshes in `forks.bin` use 1,508,191 decoded bytes. The compressed file is 489,017 bytes, including 53,664 bytes for the two additional weeping silhouettes. They reuse the grove materials and texture bindings.

The simplified sprays represent many blade angles. Their reflected solar lobe broadens with the variance of those angles, and their diffuse response includes a dispersed component. In the projected canopy, the stored directional sky and shadow data already account for exposure at the tips. Partial coverage controls the area contributing to a pixel. Bank shrubs use the measured surface footprint of each pixel to broaden the lobe between 1.4 and 6 cm, keeping the individual blade finish at close range. Atmospheric transmission, cloud shadows and the sun position stay common to the rest of the landscape.

At long range the branches and other projected crowns hand over together to the [woodland stands](forest.md). These preserve the main masses, gaps and mean leaf age. They lose the topology of each individual fork. Neighbouring urban trees retain their own [pruning schedules](../src/grove/avenue.js).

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

The [attachment check](../scripts/forest/forks.mjs) welds timber edges and tests for intersections between the resulting surfaces. The 668 pieces form one connected structure in each of the eight meshes. The test also recovers the midpoints of the decoded weeping sprays and measures the distance from each hinge to the branch or spray that supports it. Across 288 spray bases and 424 hanging attachments, the largest gap at rest is 0.341 mm in the unscaled model. The [street test](../scripts/forest/river.mjs) checks winding, closed branch surfaces, motion below ground, lighting coefficients and alignment with local gravity. It plants both detailed levels for every tree in the register and the third level for each of the 69 retained trees. All 521 placements intersect the measured terrain.

Below 2.23 m, clipped triangles leave at least 0.375 m of lateral clearance after allowing for branch motion. The 477 resident shrubs leave at least 0.345 m, using the widest radius across all three meshes plus a sway allowance. These are conservative bounds against surveyed paths. The test omits individual blades of grass.

The [projection chart](../scripts/forest/river-masks.py) compares four willows from eight directions at ground level, oblique angles and overhead. Coverage at the coarser levels is 83.0–104.2% of the detailed tree. Intersection over union between consecutive masks is at least 65.8%.

## Browser checks

Set `WORLD_URL` to the development server with a trailing slash. The diagnostic fixtures use source modules. The opening walk also works with the bundled build.

```sh
export WORLD_URL=http://127.0.0.1:5178/
node tests/opening.mjs "$C/opening"
node scripts/forest/compartment.mjs "$C/trees" loggia glass
node scripts/forest/compartment.mjs "$C/touch-trees" --compact track
node scripts/forest/margins.mjs "$C/north" --river --limit
node scripts/forest/margins.mjs "$C/touch" --river --compact --limit --views track,boat,edge,pollard
node scripts/forest/silver.mjs "$C/sun" glass polls later edge shade up
node scripts/forest/silver.mjs "$C/shrubs" --brush
node scripts/forest/river.mjs "$C/sun/leases.json"
node scripts/forest/margins.mjs "$C/gpu" --river --limit --views loggia,glass,boat,edge,pollard --frames 31 --skip-images
node scripts/forest/margins.mjs "$C/compact-gpu" --river --compact --limit --views track,glass,boat,edge,pollard --frames 31 --skip-images
QUICK=1 node scripts/forest/profile.mjs "$C/profile"
LOG_DEPTH=1 QUICK=1 node scripts/forest/profile.mjs "$C/log-depth"
```

The [compartment test](../scripts/forest/compartment.mjs) first captures a settled view. It then holds the camera and exposure fixed and changes the light output of one group at a time between black and white. Green marks surveyed trees, purple marks the six resident families, orange marks urban planting and pink marks distant stands and blue marks the nearby branches and undergrowth. The map labels the strongest contribution at samples where the green channel moved by at least 26 levels out of 255. The [solar test](../scripts/forest/silver.mjs) additionally isolates the reflected and transmitted light on physical foliage. These tests compare results within the renderer.

In the 8.82° dawn view, 1,908 of 435,235 tree samples exceeded a display luma of 187 on an 8-bit scale when each whole spray reflected light with the roughness of a single blade. With the aggregate lobe 32 exceeded that level. Median luma changed from 83.9 to 83.7. Looking upward through the close branches gave the same readings in both cases. Of 92,404 shrub samples in the narrow dawn view, the corresponding counts were 318 and zero. Median shrub luma was 72.5 in both.

The [isolated scene](../scripts/forest/browser.js) exercises compact and desktop paths in reversed and logarithmic depth modes. It compares sub-canopy light with and without the nearest shadow map, wind response, daylight, the chart seam, quality changes and release of the resident shadow batches.

## Rendering cost

For the isolated planting revision, the desktop balcony view grew from 749 to 753 scene draws and from 5,461,261 to 5,485,985 submitted triangles. The touch opening grew from 536 to 540 draws and from 2,715,423 to 2,734,615 triangles. Both used the same original buildings, paving and sky.

The table gives the median GPU milliseconds for woodland draws in one run with 31 samples per view in Chromium on a shared NVIDIA GB10. The desktop used quality 2 at 1920 × 1080. The compact run used quality 0 with a 390 × 844 touch viewport and a 499 × 1080 drawing buffer. The tests capped each shader stage at 16 texture units. They time the branch, undergrowth, projected crown and stand draws on this hardware. They exclude terrain, simulation, presentation and the cost of loading the scene. Physical phone performance and whole-frame timing need separate measurements.

| View | Desktop | Compact |
|---|---:|---:|
| Opening at the balcony or track | 0.72 | 0.27 |
| Narrow view over the water | 1.10 | 0.14 |
| Surface of the river | 0.62 | 0.17 |
| Water's edge | 5.03 | 0.29 |
| Beside the pollard | 8.78 | 0.66 |
