# The canal meadow

The lowest layer of vegetation grows around the visitor in five batches. The close growth combines individual curving blades with pairs of folded, differently oriented fans of scanned plant tissue. The fans remain fixed to their soil position when the viewer turns. The flowers have a rosette, triangular stalk and cupped head, with separate sprouts in the spaces between the grass. Seed heads and a coarser layer of low clumps extend the soft edge of the field.

## Site and movement

```js
import {createUnderstory} from './understory/index.js'

const herbs = app.herbs = await createUnderstory(app, {
  quality,
  lawn: [[-224, -132, 174, 152]],
  exclude: [[-34, -58.275, 34, 12.2]],
  verge: [{s: 10, z: -74, r: 1.34}]
})
scene.add(herbs.group)
if (herbs.allows(s, z, .39, 8)) {
  app.woods.plant('pear', s, z)
  herbs.verge({s, z, r: 1.38})
  app.woods.commit()
}
herbs.exclude({s: 21, z: -73, width: 1.1, depth: 6, angle: .17, pad: .08})

// Each frame after land.update(camera) and woods.update(camera)
herbs.update(camera)
```

Construct the layer after the landscape, streets, ward and barriers. Keep `group` at the identity transform. `update` reads the active camera matrix, terrain patches and current light rig. `setQuality(0…3)` changes the sampling distance and the density of the closest detail. The atlas size follows `depot.compact`. `stats` counts active tiles, cached tiles, prepared tiles, plant groups, triangles and main-pass draws. `dispose()` releases the layer and removes it from its parent.

The site plan uses arc and axial distances in metres. Supply boundaries at creation or call `lawn`, `exclude` or `verge` with one record. A box is `[sMin,zMin,sMax,zMax]` or `{s,z,width,depth,angle,pad}` with the rotation in radians following the barrier convention. A circle is `{s,z,r,pad}`. Padding defaults to 10 cm on boxes and zero on circles. The circumferential seam wraps. The bins for a chain of individual tree pits cover only nearby cells.

- `exclude` reserves a bed or paved space. The historic intake, cistern and approach to the north bridge are internally reserved. The application adds the current authored zones. Public floors, mapped streets, property aprons, registered barriers and surveyed tree trunks also exclude roots.
- `lawn` gives a maintained area a short, uneven cut. `verge` leaves an area unmown with a soft transition over the edges. It encourages more flowering and a few taller spikes. Hard exclusions always take priority.
- `allows(s,z,margin=.2,height=.69)` checks the base cylinder of a possible planting. Use the root radius plus the desired margin and an estimated height to test overhead structure. The check samples public floors at the centre and on rings around the footprint. Allow space separately for projecting branches, non-solid planting and features absent from the physical site map. This is a siting aid, never a movement or collision solver.

Every patch derives from fixed integer coordinates. A roughly 2 m grid wraps around the complete 2,560 m radius habitat. Each patch mixes smaller colonies with the measured terrestrial cover channels. Elevation, slope, proximity to water, urban use and forest shade influence height, pigmentation and variety. A low-frequency moisture field stands in for the cumulative effect of rainfall and irrigation. The program does not simulate a rainfall history. Dense, long sedge-like growth prefers the littoral bank. The upper reaches carry lower, drier and sparser cover. On cultivated land, `survey.fieldTracks` thins the cover along the two wheel paths and excludes new growth above a wear value of .55. The local placement check also avoids this worn strip.

Roots sit 5.5 mm below the terrain. The nursery evaluates the half-float surveys with the same diagonal split as the renderer. A small local table follows that renderer’s active tessellation so changed triangle sizes on a sloping bank do not leave roots suspended above the water. Edge blades follow the local slope at their base. Their tips bend with the moving air and the growth axis opposes the local gravity vector. The same motion runs in the solar depth pass. Directional transmission, sky access, canopy shade, cloud attenuation, a weak rough reflection and local comparison-filtered shadows provide lighting. The household and tree lighting systems supply the actual incident colours.

The high tier submits five batches plus up to three local shadow casters. Individual near blades reach 5.51 m, the folded fans 13.34 m and the coarsest growth 31.1 m. The compact distances for these layers are 3.92, 7.72 and 14.3 m. In willow clearings the two crossing panels of the last layer remain visible farther out. For low viewpoints the outer cull distances can reach 29, 41.5, 63.1 and 78.01 m on levels 0 to 3. The extra distance tapers as the nearest surveyed willow recedes from 39 to 77 m and as the observer rises from 5 to 10 m above the bank datum. At road and parcel edges this layer shrinks to fit inside the verge. Its clearance includes the second spray’s lateral offset and the peak wind deflection. Each clump fades in height over a different distance. High elevations cull the layer entirely. Close view changes under about half a metre or five degrees can reuse the buffers while the frame still updates foliage and light. The small foliage is a hybrid. Fine stems and selected blades are explicit geometry. Viewed from very low or grazing angles a folded spray can still reveal its flat cross-section.

## Surfaces and credits

The field material loader replaces only `meadow-c.webp` and `meadow-n.webp` with their equivalents from `public/understory` or `public/understory/compact`. A two-metre square combines a close scan of trampled stems and retained creeping plants. The linear mean stays within .0017 per channel of (.1381, .1812, .0577). Both versions use OpenGL tangent normals. The live diffuse atlas contains 32 elements on an 8 × 4 grid. Colour propagates into the transparent margins before encoding. The viewer loads one atlas and one set of ground maps. Desktop uses 1,217,772 bytes. Compact uses 244,530 bytes. All six distributed files together occupy **1,462,302 bytes**.

The 12 texture sources carry the [Poly Haven CC0 1.0 licence](https://polyhaven.com/license). The [source manifest](../scripts/understory/sources.json) identifies each original and its SHA-256 digest.

- Rico Cilliers made [Grass Bermuda 01](https://polyhaven.com/a/grass_bermuda_01) and [Grass Medium 02](https://polyhaven.com/a/grass_medium_02).
- Rob Tuytel and Rico Cilliers made [Grass Medium 01](https://polyhaven.com/a/grass_medium_01), [Dandelion 01](https://polyhaven.com/a/dandelion_01), [Nettle Plant](https://polyhaven.com/a/nettle_plant) and [Weed Plant 02](https://polyhaven.com/a/weed_plant_02).
- Amal Kumar made [Periwinkle Plant](https://polyhaven.com/a/periwinkle_plant).
- James Ray Cock and Jenelle van Heerden made [Flower Gazania](https://polyhaven.com/a/flower_gazania).
- Jenelle van Heerden and Rico Cilliers made [Flower Empodium](https://polyhaven.com/a/flower_empodium) and [Flower Stinkkruid](https://polyhaven.com/a/flower_stinkkruid).
- Charlotte Baglioni made [Withered Grass](https://polyhaven.com/a/withered_grass) and [Leafy Grass](https://polyhaven.com/a/leafy_grass).

Observed references include [the riverside park in Takatsuki](https://www.takatsuki-network.com/archives/49228233.html), [a dandelion and clover lawn](https://skkfield.hatenablog.com/entry/2026/04/06/224750), [flowering ground cover at Tomioka Park](https://www.hama-midorinokyokai.or.jp/park/tomioka/details/post-303.php), [Fasaneriesee](https://www.behance.net/gallery/143561131/Fasaneriesee), [bent sedge at the water’s edge](https://gobotany.nativeplanttrust.org/species/carex/torta/) and [riparian meadow surveys](https://www.npms.org.uk/content/online-training). These guided the sizes, clump structure and gaps in the small colonies. No photographs from these reference pages are distributed.

## Rebuild and verify

Use the project root, the installed npm dependencies and a Python 3.11 environment. Rebuilding requires curl and network access. Running the experience uses only the shipped maps.

```sh
python3.11 -m venv /tmp/understory-tools
/tmp/understory-tools/bin/python -m pip install -r scripts/understory/requirements.txt
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 /tmp/understory-tools/bin/python -B scripts/understory/build.py --cache /tmp/understory-cache --out /tmp/understory-built
diff -qr public/understory /tmp/understory-built
node scripts/understory/verify.mjs
```

A clean download reproduced all six files byte for byte. The Node checks cover 1,000 terrain contacts, 1,000 indexed boundary samples, seam wrapping at two terrain resolutions, triangle area, atlas coordinates and total byte count.

With the development server running, choose its local origin using `LOCAL_URL`. The default is `http://127.0.0.1:5178`. Set `CHROME_PATH` if necessary.

```sh
PERF=1 TEST=1 node scripts/understory/profile.mjs /tmp/meadow
COMPACT=1 PERF=1 TEST=1 node scripts/understory/profile.mjs /tmp/meadow-touch
VERGE=1 VIEWS=verge,pit,strip node scripts/understory/profile.mjs /tmp/avenue
ORCHARD=1 VIEWS=hero,stock,graft,spur,orchard,pearDawn node scripts/understory/profile.mjs /tmp/pear-study
```

The latter two are optional planting exercises in an isolated page. Their trees are temporary and do not affect the authored production site. Each capture records the running WebGL2 world. `PERF` uses disjoint timer queries around the foliage draws for 36 moving frames after seven warmups at each location. The table includes the local depth pass and any active reflection draws. It gives incremental GPU time in milliseconds, not a total frame rate.

| Route | High GPU median / p95 | Compact GPU median / p95 |
| --- | ---: | ---: |
| Along a paved walk | .347 / .441 | .036 / .118 |
| Open lawn | .586 / .900 | .046 / .264 |
| Meadow | .575 / .709 | .047 / .102 |
| River margin | .166 / .292 | .021 / .091 |
| Low flight | .285 / .527 | .037 / .250 |

Both tests ran in Chrome on ANGLE with an NVIDIA GB10. High used 1920 × 1080 and four samples. Compact used a 480 × 854 emulated touch viewport on the same computer. Phone hardware will differ. A separate launch measured a .777 ms lawn median with a 3.03 ms p95 during concurrent work. The update cost was below browser clock resolution for the median frame. Its p95 ranged from .5 to 1.3 ms on High. Individual-blade frustum tests reduced the median submitted lawn geometry from about 360,000 triangles to 294,252 in this walk.

The two scripted inspections checked 88,930 and 23,391 stem positions respectively. No tested root floated above the active mesh or entered a tested street, reserved area, parcel apron or public slab. The measured no-mow test raised the same site's mean tuft height from 10.1 cm to 32.0 cm. The live visitor walked 2.60 m, ran 4.25 m, entered free flight to 52.27 m and landed with an eye height of 1.62 m. Additional checks covered wind motion, the difference in lit pixels with local shadows disabled, direct-light response, all four quality levels and WebGL errors. After the detailed quay heights moved into the packed terrain survey, a third run sampled 92,685 stems. All 92,685 tested roots touched the active terrain, with a maximum placement error of 0.040 mm. Results describe the layout at test time. Later paths or buildings may require a new unobstructed test walk.

## Willow clearing check

Five views of the opposite bank tested the extended panels against the terrain facets actually selected by the adaptive mesh. In the integrated path and seating test, all 45,129 High observations cleared road strips, parcel limits and public floors. The largest computed vertical difference from the intended 5.5 mm burial was under .001 mm. The same five poses on the emulated compact viewport passed 5,926 observations. These are repeated visibility samples, including plants that appear in multiple views. The Node verifier checks the projected reach of both crossing panels with the strongest gust and ripple acting together.

From s −87, h 3, z −317 facing s −63, h 6, z −363 the original coarse layer was almost completely faded by 25 m. On High the new visible tufts averaged about 18 cm tall at 25–30 m in the staged path test. This single layer took .046 ms of median GPU time over 49 frames at 1920 × 1080 on the GB10. The allocated instance array grew from 393,216 to 786,432 bytes in a matched walk. Near the bank, moving the viewpoint by .53 m per sample cost about .6 ms per meadow update. A cold move from another site took 13.4 ms to populate its cells. The flowers, blade and seed-head ranges are unchanged.
