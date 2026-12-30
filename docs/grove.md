# The planted district

The trees look different from the footpath, the high terraces and a window above the canal. At ground level the eye catches pruning scars, the seams between new and older bark, exposed buttresses and the thin ends of branches. Looking down reveals the light on the top of the same crown. The buildings and terrain supply the planting positions.

## Reference photographs

[WOHA’s PARKROYAL Collection Pickering](https://woha.net/project/parkroyal-on-pickering/) and photographs by [JL Travel Lounge](https://www.jltravellounge.com/Travel-Blog/1508-PARKROYAL-on-Pickering) show the difference between the nearly continuous green surface seen from above and the irregular fringe seen at the edge of a terrace. That distinction informed the planting at parapets.

The broad, raised crown and occasional bare lower limb of the pine follow the [Emilia-Romagna tree catalogue](https://serviziambiente.regione.emilia-romagna.it/abacoalberi/dettaglio/pinus_pinea) and [NC State Extension photographs](https://plants.ces.ncsu.edu/plants/pinus-pinea/). The [Danish tree register](https://www.dendron.dk/dtr/detaljer.asp?Individual_ID=1527) and [Lille’s Parc de la Citadelle](https://parcdelacitadelle.lille.fr/en/map-around-me/plane-tree) show the daylight gaps between major leaders in mature planes. The willow rises from a dark framework before hanging in irregular strands like those in [The Tree Center’s photographs](https://www.thetreecenter.com/weeping-willow/).

The second willow’s broad fork and intermittent hanging sprays follow [Asurnipal’s spring photograph at Bregenz](https://commons.wikimedia.org/wiki/File:Bregenz-Wocherhafen-spring-Salix_alba-12ASD.jpg). Daylight reaches between the leaders and exposes the bent shoulder of the trunk.

The flowering trees borrow the low branching of a [working orchard](https://acountryfarmhouse.blogspot.com/2011/05/blossoming-orchards.html) and the pale petals and coloured anthers of a [European pear](https://commons.wikimedia.org/wiki/File%3AEuropean_Pear_flower.jpg). Below them, [Pittosporum](https://rslandscapedesign.blogspot.com/2010/01/pittosporum.html), [Japanese forest grass](https://www.heijnen-planten.nl/hakonegras-hakonechloa-macra-pot) and [wall ivy](https://www.eggert-baumschulen.de/de/hedera-helix.html) supplied the references for clipped, arching and trailing growth. These photographs were used for observation only.

The ferry walk takes its cues from the uneven forks and broken shadows over the steel planters on [Old Street](https://tonkinliu.co.uk/promenade-of-light-2), the broad timber seating at [Lake Constance](https://www.euroform-w.com/en/news/2020-08-25/new-custom-made-seating-island-at-lake-constance) and the changes in planting density along the [Chicago Riverwalk](https://landezine.com/streetlife-recommendation-chicago-riverwalk-east/). The young yellow-green tips against dark copper foliage follow the [RHS photographs of Pittosporum 'Tom Thumb'](https://www.rhs.org.uk/plants/77301/pittosporum-tenuifolium-tom-thumb/details). All four references informed the design only.

## Placing the plants

```js
import {createGrove, GROVE} from './grove/index.js'
import {toXYZ, groundQuat, Y} from './base/space.js'
import {Quaternion} from 'three'

const grove = await createGrove(depot, rig, {quality, clouds, shadows})
scene.add(grove.group)
const rotation = groundQuat(65).multiply(new Quaternion().setFromAxisAngle(Y, .8))
grove.add('plane', toXYZ(65, 0, -34), rotation, .94)
grove.commit()

// Every frame after the camera and the sun have moved
grove.update(camera)
shadows.update(camera)
```

Use world metres for the position and a quaternion that maps local +Y to the local up direction. Keep `grove.group` at identity. The optional scale can be a positive number or a positive `Vector3`. A fifth argument selects variant 0 or 1. Omit it or pass −1 to choose deterministically from position. The optional sixth argument scales the incident light, useful in sheltered bays. Input transforms are copied.

For a `shrub` or `ivy` seen across open water, an optional numeric seventh argument increases the distance to the final fade by that factor. The default is 1. This changes only the last layer with 72 triangles per shrub or 96 per ivy. The high detail, shadow and frustum limits are unchanged.

The [Express and North Strand beds](terrace-shrubs.md) use `'border'` in that seventh slot. These green shrubs share one more closed mesh level at range and keep leaf casters through 82, 98, 122 or 138 m by quality.

An eighth argument, `retain`, sets a minimum distance in world metres to the centre of the final fade for low plants or the end of the middle branch level for trees. The default is zero. On the promenade, 190 m keeps the companion plants and middle branches visible through 165 m on all quality settings, then fades them through 215 m. The ordinary frustum test remains active.

Each species has two independently grown forms for general planting. The nominal measurements are available in `GROVE`. The trunk value is a radius for layout near the base. Flared roots spread farther.

| ID | Height or drop in m | Crown radius in m | Trunk radius in m | Close triangles | Middle triangles |
|---|---:|---:|---:|---:|---:|
| `plane` | 16 | 7.50 | .340 | 33,128–33,440 | 3,966 |
| `pine` | 17 | 8.16 | .339 | 30,372–31,092 | 3,998 |
| `willow` | 13 | 7.00 | .364 | 29,368 | 3,998 |
| `pear` | 7 | 3.38 | .166 | 31,960 | 3,422 |
| `shrub` | 1.8 | 1.20 | .062 | 8,784 | 828 |
| `grass` | .92 | .635 | 0 | 7,888 | 852 |
| `ivy` | 2.2 | .86 half width | 0 | 4,224–4,616 | 680–760 |

For exposed urban sites, select an additional trained form explicitly. The fifth argument accepts 2 for a low-forked plane, 3 for a higher plane with a lost leader and 2 for a winter-pruned pear. These have the normal species envelope. Shrub 2 grows on the second shrub skeleton with copper leaves. The same argument is named `variant` in the district planting helper. A stock register in [avenue.js](../src/grove/avenue.js) identifies cuts by species and survey point. Other surveyed trees keep their original selection from 0 and 1.

Place the origin at the soil surface. For ivy, use the parapet edge at the top of a wall. Its local +X runs along the parapet and +Z points out from the wall. The first stems begin just behind the cap. Fresh growth reaches about .53 m above it and individual strands hang up to 2.2 m below it. Leave clearance for the nearest leaves and the breeze.

Call `setQuality(0…3)` to change detail distances, `reset()` to remove the plantings while retaining the library and `dispose()` to release the complete collection. `stats` tracks active cells, submitted instances, triangles and draws. The street shadow maps receive dedicated alpha-tested casters automatically. Omit the grove from any separate opaque registration pass.

A second layer can pass `source: grove` in the options to share the decoded library. An optional `range` pair gives the world distances where that layer starts and finishes fading. The optional `detail` multiplier scales the distances between detail levels. Dispose of each layer independently.

## Geometry and light

Eight [growth histories](../scripts/grove/habits.py) describe the major limbs. An older plane has an open lower crown after pruning. A younger tree sends up a replacement leader. One pine retains an almost bare spur below a wind-flattened umbrella, the other carries two tiers. Each limb directs clusters of twigs toward its outer buds. Both near meshes use the same scaffold. A smooth distance field joins the trunk, roots, cut limbs and structural forks into one closed surface. Smaller closed sweeps intersect their parent collars. Bark projection follows the grain of each limb and blends three projections across the structural joints. Twig groups are built from the leaf cutouts credited below. Selected leaf tips continue out of the twig plane from a point on its stem. Individual grass blades bend and twist in three dimensions.

A ray pass through the final triangle mesh and the leaf opacity map estimates sky access at each vertex. The close meshes use 44 directions. The middle and ground cover meshes use 28. Wind bends the exposed tips faster than the boughs. The same deformation and cutouts run in the shadow shaders. The renderer combines the baked sky access with directional light, roughness, a GGX reflection lobe, approximate leaf transmission, local shadow maps, cloud attenuation and atmospheric extinction.

For planted trees in the street shadow maps, the middle branch mesh covers a radius of 84, 108, 146 or 166 m depending on quality. Beyond that radius a single depth-only draw projects the same tree silhouettes into the sun through 312, 353, 436 or 519 m. This projection rotates with the sun and interpolates between two side views and one overhead view. The result retains gaps between leaders even on a distant receiver. The surveyed forest draws the same shadow projection from its own spatial pool.

A 92 m spatial grid and per-plant spheres restrict submissions to the camera and nearby shadow casters. Complementary pixel masks crossfade adjacent levels. The first two levels use instanced branches and shoots. The next tree level is a single 6 × 8 surface with 96 triangles displaced by the leaf depth. Each tree becomes a two-triangle projection at long range. A full-size plane tree at quality 2 and a vertical field of view of 58° crosses levels around 34, 129 and 517 m. Plant size, lens and quality adjust these distances. At the third level a shrub uses 72 triangles and grass or ivy uses 96. Small plants fade from view as they shrink.

The depth and horizon levels share three side projections at 60° intervals and a fourth from above. A software rasterizer generates the projections from each actual tree with 144 × 144 pixels per view and six samples per axis. The projected density preserves a proportion of very narrow visible branches. A multisampled colour target uses alpha to coverage for fine edges. On a single-sample target, a short dithered threshold replaces the hardware mask. A solar depth test through the leaves records four oblique irradiances and one from above. The shader combines them using the current sun direction and the plant’s orientation, then applies weather and air. These levels approximate internal parallax. The detailed geometry returns as the camera approaches.

For other distant plantings, `grove.canopy` is the sRGB pigment and ambient visibility sheet with straight coverage alpha and `flipY=false`. Its 576 × 1152 pixels form a 4 × 8 grid. Rows run from the top in paired variants of plane, pine, willow and pear. `GROVE[id].row + variant` gives the row. For standard upright UV, sample `(vec2(column,row)+vec2(uv.x,1.-uv.y))/vec2(4.,8.)`. The elevation tiles span 1.4 tree heights horizontally and one height divided by .88 vertically, with the root at upright UV (.5,.06). The last column spans a square of side 1.4 heights over the root in XZ. The second map, `grove.canopyFinish`, stores normal slopes, relative depth and the zenith coefficient.

### Crossing the ferry walk

The 17 riverfront beds and four approach beds keep their existing openings in the deck. Five round-ended steel basins sit on timber over the service hatch. Five have a timber ledge and a separate end hatch. The remaining eleven retain the older stone coping. The planting density responds to the available soil around the root flare. Grass favours the overflow, while shrubs crowd the sheltered end. Rejected root positions leave bare patches. Each position and orientation stays fixed as detail changes.

The additional [growth histories](../scripts/grove/trained.py) have four or five main leaders and carry upright spring shoots along the old limbs. On the river the separated forks remain legible from both banks, so even the smallest of the three levels uses a closed mesh for the wood and groups of cutout leaves. The larger solar projection retains an individual branching caster. Each distant spray inherits sky access from the nearby detailed shoots. Five additional rays at each source leaf measure access from four low angles and the zenith. The shader interpolates those samples in local tree space as the light moves and uses the more obstructed of this estimate and the live shadow map.

Other street trees retain their usual distance levels with one additional optical constraint. A tree subtending roughly 1/41 of the image height or more keeps its branching mesh longer, up to a transition centred at 154, 176, 218 or 265 m by quality. Distant woodland uses the original distribution and distances. The nominal switch distances above apply to that woodland before its own density and range controls.

## Rebuilding and checking

The project includes the complete runtime files under `public/grove`. Rebuilding uses Node, Python 3.11, curl and network access for the source maps. Run from the project root after installing its locked JavaScript dependencies.

```sh
node scripts/grove/verify.mjs
node scripts/grove/clearance.mjs
CHROME_PATH=/usr/bin/google-chrome node scripts/grove/profile.mjs /tmp/grove-captures

python3.11 -m venv /tmp/grove-tools
/tmp/grove-tools/bin/python -m pip install -r scripts/grove/requirements.txt
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 /tmp/grove-tools/bin/python -B scripts/grove/build.py --cache /tmp/grove-cache --out /tmp/grove-output
node scripts/grove/verify.mjs /tmp/grove-output
diff -qr -x compact public/grove /tmp/grove-output
```

The `compact` subdirectory contains reduced versions of the four bark and leaf textures. Both graphics paths share the complete canopy sheets.

Omitting `--out` writes the production directory. Omitting `--cache` uses temporary storage. `--preview` reduces the number of visibility samples for quick iteration. Each downloaded source is checked against the SHA-256 digest in [the source manifest](../scripts/grove/sources.json).

`verify.mjs` decodes the distributed binary and checks dimensions, normalized normals, atlas bounds, root anchoring, zero-area triangles, closed timber edges and the byte and triangle budgets. `profile.mjs` renders an isolated test district with 10,000 plants. It measures coverage and linear light response at a fixed projected size across four sun angles and three camera directions. It also records wind and daylight changes, tests the shadow lost when one tree is removed and checks for WebGL errors.

## Isolated rendering measurements

For the original isolated benchmark the eight full-size runtime files totalled 6,124,455 bytes. See [the newer plane and updated transfer totals](#shade-along-the-ferry-walk) below. A clean regeneration from verified source scans matched all eight files byte for byte. The reduced texture alternatives total 1,131,160 bytes in place of 1,617,115 bytes, giving a compact transfer of 5,638,500 bytes. All 43 source meshes passed the geometry checks. On a headless Chrome session using ANGLE on an NVIDIA GB10, the following results used 40 moving frames per view after eight settling frames. Frame time includes a one-pixel readback to wait for completion. Both tests ran on the same GPU. The smaller viewport emulates touch and reduced textures. The diagnostic scene contains only plants, a receiver, a parapet and the light and shadow systems.

| View | Quality | Plants submitted including overlaps | Grove draws | Grove triangles | Median and p95 frame time in ms |
|---|---:|---:|---:|---:|---:|
| Bank, 1920 × 1080 | 2 | 2,546 | 30 | 1,114,496 | 7.8 / 9.6 |
| Rooftop, 1920 × 1080 | 2 | 2,080 | 14 | 694,064 | 5.3 / 7.4 |
| Above, 1920 × 1080 | 2 | 1,488 | 2 | 68,494 | 3.8 / 5.0 |
| Bank, 480 × 854 | 0 | 1,103 | 19 | 274,758 | 2.2 / 3.7 |
| Rooftop, 480 × 854 | 0 | 1,063 | 10 | 195,688 | 1.3 / 2.1 |
| Above, 480 × 854 | 0 | 859 | 1 | 1,718 | 1.5 / 2.3 |

The fixed-projection tests included both variants of all four trees, three sight lines and four solar angles. Relative to the closest mesh, projected area averaged 97.3%, 92.4% and 91.6% on desktop. Corresponding mean linear luminance ratios were .889, 1.211 and 1.183. The compact path had 97.4%, 91.6% and 90.9% area and .907, 1.229 and 1.200 relative luminance. At a single unfavourable angle the least area was 76.7% of the reference. The two distant levels approximate interior depth. A telephoto view may still resolve soft edges or see a small change in the apparent spacing of twigs.

Removing a single tree from a 176 × 176 light-only receiver released 4,036 shadowed pixels on desktop and 4,393 on compact. Selecting shadow casters from 193 m above the same spot retained 4,096 and 4,351 shadowed pixels respectively. Both paths passed the wind, light and WebGL checks.

## Planted district checks

### Earlier tree and canopy calibration

The controls used the same planted locations, camera, sunrise, weather, image size and simulated time. Replaying the apartment walk and the touch route from [the opening test](../tests/opening.mjs) produced identical positions, poses, field of view, clock and door travel. The automatic light meter changed by .0026 EV at the balcony and .0096 EV on the narrow screen. Additional positions covered a daylight promenade, the shaded bank, a hillside, flight over the treetops and dusk. All four quality settings retained casters for the 17 promenade trees. On the compact touch approach 125 small plants in the visible raised beds survived the distance test. Omitting avenue tree casters reduced occlusion at 14,836 of 93,696 depth samples in a 122 m by 48 m patch of promenade, including 6,946 that changed from an obstruction over one metre deep to less than ten centimetres.

For the following comparison, GPU timers accumulated the duration of grove, woodland and shrub draws in the operating district. Both configurations forced a street depth refresh every frame. Each run used 31 moving frames after warmup. The compact render area was 499 × 1080 on the same GB10. These measurements exclude unrelated scene passes and browser presentation.

| View | Earlier median ms | Revised median ms | Revised p95 ms | Revised CPU update median ms |
|---|---:|---:|---:|---:|
| Balcony, desktop | 1.126 | 1.358 | 1.502 | .39 |
| Above the promenade, desktop | 1.991 | 1.899 | 2.271 | .24 |
| Across the river, desktop | 1.156 | 1.431 | 1.490 | .21 |
| Touch approach, compact | .189 | .258 | .584 | .25 |
| Above the promenade, compact | .484 | .459 | .760 | .15 |
| Across the river, compact | .274 | .350 | .373 | .09 |

For motion checks the camera moved across the shore, orbited a tree group, advanced from 201 m to 37.2 m, rose over the crowns and receded from 720 m to 1,200 m. These sequences covered 267 frames per version. In the central 578 × 244 crop, the largest adjacent-frame mean absolute change of the green channel on approach was 21.29 steps in 8-bit colour. The greatest local excess over the two neighbouring changes was .19 on approach and .39 over the full set. The measure can detect a broad abrupt change. It cannot rule out shimmer on a single blade.

The revised balcony path submitted 79 measured draws, including shadow refreshes, up from 77. Across the tested views the estimated increase in mesh, instance and mipmapped canopy arrays was 2.97 MB. Shared arrays were counted once. This estimate excludes driver bookkeeping and unrelated scene buffers. Physical phone performance remains unmeasured.

### First planting of the ferry walk and river bend

The first three additional trained trees added 696,115 bytes to the compressed geometry. The low-forked plane has 22,814, 2,938 and 626 triangles as viewed from near to far. The higher plane has 20,698, 2,478 and 574. The pear has 20,974, 2,370 and 574. The three meshes at each level share the original leaf and bark scans. The close and middle levels use a single tissue tag for leaves. The last level has an extra tag and five bytes of directional visibility per vertex.

The [clearance test](../scripts/grove/clearance.mjs) reconstructs the avenue at the same size and orientation as the site. In that planting all 21 trees and 325 companion plants sat inside the soil margins. The lowest tree vertex over the walking strip beside a bed is 2.41 m above grade at rest. The largest possible wind displacement has an upper bound of 123 mm. Testing every tree triangle with its own displacement allowance leaves the first 2.20 m above the paving clear of branches and leaves. The same test against the lamp fixtures, with a minimum allowance of 55 mm, found no contacts.

At a reference height of about 120 pixels the three trained forms retained 92.5% to 108.9% of the close canopy area across quality 0 and 2. Mean linear luminance ranged from 80.6% to 93.5% of the close form. At a reference height of only 23 pixels, coverage ranged from 81.2% to 110.8% and luminance from 82.5% to 109.5%. Each ratio compares a single alternate level with the close mesh, averaged across twelve lighting and viewing combinations.

On the 499 × 1080 touch approach all six partly or fully visible ferry trees resolve into 3D branches. The previous settings used depth shells and distant projections. To isolate direct shade we toggled each tree and low crop in the two solar maps. At the same sunrise the fractional shadow on a 96 × 34 m test plane through the paving increased from 82.2 to 87.7 m². This is an equivalent area on the plane, including hidden parts. Groundcover contributed 30.7 m² when measured separately. The contributions overlap. In the actual image, excluding pixels occupied by the plants themselves, 1,320 pixels brightened by more than four levels of 8-bit luma upon removal of the casters, compared with 849 previously. At the 10° sun elevation most of the high crown shadow falls farther inland than the visible strip. At the extreme left of the frame the tree shadow extends out of view. On the right it also crosses the pavilion roof.

For a combined test the new strand and its walkway trees were present. In the 1920 × 1080 loggia view, all 20 visible trained specimens on the far bank had corresponding branch casters. Removing just those casters released 202 m² of equivalent direct shade along dry land above the waterline in the 640 × 228 m test region. The probe used the terrain height and local up vector every .25 m. The narrower view at street level uses the same plants and a tighter solar projection. The recording includes only the effects of the light masks, independent of the sky probe and the material shading.

At five further locations the test switched off the local sun and street projection casters separately and then together. Each of the three bed designs showed contact shadows on the soil, the rim and the adjacent paving. Restoring both maps reproduced the four near views exactly and the far bank to within one 8-bit step. Switching quality from 2 to 1, 0, 3 and back to 2 kept all 17 ferry trees in the solar map, with no WebGL errors.

Four moving camera runs followed a trained plane, a pear on the west point, a second plane on the east bank and the ferry terrace from across the water. The camera covered 33 to 457 m in the first three tests and circled at 137 m in the fourth. In 330 frames every selected trunk had a single valid detail level or a complementary pair of draws. The largest mean change in the green channel between adjacent central crops, after compensating for image scale, was 10.37 levels in 8-bit colour. The previous forms reached 8.50. The largest local excess over the mean of the neighbouring changes increased from 1.17 to 2.20. The new finer silhouette carries more high-frequency detail and some isolated leaf tips can still shimmer.

### Cost of the ferry planting changes

Both sets of timings used the same district, time, camera and quality settings on a GB10 in Chrome. The only changes were the new plants, planters and their rendering. The three moving views used 31 frames each, forcing a solar map update on every frame. The GPU columns add the timed grove and woodland draws, including the casters. The CPU column covers movement and visibility updates in the woodland system. The median increase in GPU time ranged from −.134 to +.219 ms. The arrays holding geometry, instances and shared canopy sheets grew by 2.25 MB. Driver overhead was not measured.

| View | Earlier GPU median ms | Revised GPU median ms | Revised GPU p95 ms | Revised CPU median ms |
|---|---:|---:|---:|---:|
| Balcony, desktop | 1.518 | 1.593 | 1.791 | .59 |
| Above the promenade, desktop | 2.092 | 1.959 | 2.754 | .35 |
| Approaching the far bank, desktop | 1.657 | 1.876 | 1.938 | .30 |
| Touch approach, compact | .320 | .456 | .644 | .29 |
| Above the promenade, compact | .517 | .564 | 1.191 | .17 |
| Approaching the far bank, compact | .430 | .485 | .999 | .11 |

The [riverbank benchmark](../scripts/riparian/terraces.mjs) measured complete GPU frames separately at 1920 × 1080, with regular lighting updates and 24 frames per view. The balcony median rose from 12.62 to 12.86 ms. Looking through overlapping shrubs from the shelf, the median rose from 14.13 to 14.22 ms, with 5.66 ms spent on low vegetation. The sunset footpath rose from 17.11 to 17.36 ms, exceeding a 60 Hz frame budget at this resolution. Adaptive resolution was disabled for these comparisons. These are GPU times only and do not establish rates on physical phones.

Replaying both complete [opening routes](../tests/opening.mjs) under control conditions retained the exact camera pose, lens, simulation time and sliding door travel. The meter changed by −.0055 EV at the touch approach and −.0012 EV at the desktop loggia. The bedroom exposure remained unchanged.

## Depth and leaf coverage

At walking height a single line of sight can intersect many leaves. Each needs its own wind deformation, outline and sunlight. The nearest covered sample can be found before evaluating detailed bark, foliage, bounced light, reflections and atmospheric scattering. That saves the most work when looking along a planted bed or through a hedge.

In the full desktop renderer at levels 2 and 3, this pass becomes active when a visible planting's bounding sphere has an estimated diameter above 36% of the image height. The estimate is the radius divided by the eye-to-centre distance, multiplied by the camera's vertical projection scale. Neighbouring plants admitted solely to cast a shadow cannot trigger it. Compact clients, logarithmic depth, the two lower levels and distant woodland keep the single shading pass.

Both passes share geometry, texture maps, transforms and one linked shader program. The first writes depth at each covered sample. The second uses an equal-depth comparison and retains the same cutouts, transitions and multisample coverage. Repeating the mask matters at exact depth ties. The index buffers, wind, light probes and shadow casters are unchanged. The counters `stats.draws` and `stats.triangles` include the additional work, broken out as `stats.primed` and `stats.depthTriangles`. The instance counts and detail levels still describe the plantings.

### Verification

With the project running, use `node scripts/grove/samples.mjs` on a desktop with reversed depth. The default target is the local development server on port 5178. Set `WORLD_URL` to test another instance. This check isolates the planted group in the running world and compares the resolved colour, alpha and 32-bit depth of each pixel at identical wind and lighting times. For a negative control the test withholds the first pass while keeping equal-depth shading active.

In Chrome with four samples at 1920 × 1080, five comparisons from the doorstep, evening path, market, river shelf and doorstep at night found zero differing colour, alpha or depth values. At the doorstep the group covered 1,035,808 pixels. Withholding the depth pass changed 989,438 of those depth values. Both materials used the same linked program in all five views. Preflight warms that one camera program for both materials.

Across 12 full-scene desktop images, 17 of 24,883,200 pixels differed by one 8-bit level. The sun maps matched exactly. In 12 compact touch simulations, every resolved pixel, HDR buffer and sun map matched after the rail geometry queue had drained. The CPU comparison used 280 camera and quality combinations. All 404,008 plant instance submissions and 1,000,792 solar caster transforms matched the previous renderer.

### Camera-pass timings

Use `node tests/street-timer.mjs '{"frames":24}'` to replay the standard views. The timer alternates whole GPU frames with groups of submissions. Its intervals include state changes and the timers themselves can affect batching. The table reports milliseconds for the planted group in the main camera pass, with the additional depth submissions included. It excludes other types of woodland, street shadow updates and GPU presentation.

Headless Chrome on the GB10 ran two pairs of compiled builds at 1920 × 1080, level 2, with adaptive resolution disabled. The second pair reversed the order. Each cell gives the earlier and revised timings from 48 readings per build and view. The shelf is an additional view on the riverbank. Run it with `node tests/street-timer.mjs '{"frames":24,"views":{"shelf":{"pose":[[-77,-2.2,-322],0.405,-0.034],"hour":9.9}}}'`.

| View | Group median ms | Group p90 ms | Whole GPU frame median ms | Group draws |
|---|---:|---:|---:|---:|
| doorstep | 5.389 → 2.571 | 5.710 → 2.630 | 16.11 → 14.24 | 31 → 60 |
| shelf | 5.407 → 2.556 | 6.113 → 3.300 | 14.66 → 12.55 | 23 → 44 |
| amber | 2.805 → 1.845 | 3.572 → 1.911 | 17.45 → 16.65 | 26 → 50 |
| market | 1.955 → 1.528 | 2.022 → 1.579 | 13.53 → 12.83 | 19 → 36 |
| veranda | 1.072 → 0.719 | 1.099 → 0.741 | 12.77 → 12.53 | 13 → 24 |
| loggia | 0.517 → 0.572 | 0.552 → 0.602 | 13.52 → 13.57 | 22 → 42 |
| morning | 0.513 → 0.514 | 0.562 → 0.544 | 12.00 → 11.54 | 14 → 14 |
| wheat | 0.022 → 0.024 | 0.084 → 0.085 | 10.87 → 11.04 | 2 → 2 |

At the doorstep, submitted triangles increased from 619,530 to 1,229,200. Avoiding repeated shading more than offset that cost. The smaller loggia view cost 0.055 ms more in the planted group. On the evening path the whole GPU frame median of 16.65 ms leaves little margin at 60 Hz. These timings do not measure sustained frame rates. The compact run used 24 readings on the same desktop GPU with touch emulation. Its doorstep group median was 0.918 ms before and 0.920 ms after. Physical phone performance remains unmeasured here.

## Shade along the ferry walk

The first plane west of Pier 2 has a long, low limb reaching over the lawn. Five leaders carry unequal lengths of new growth. The tree on the other side of the gate is younger and lower. The [London plane photographs](https://www.treesandshrubsonline.org/articles/platanus/platanus-x-hispanica/) show the range of crown shapes that can develop even in a planted avenue. The [Chicago Riverwalk](https://www.architecture.org/online-resources/buildings-of-chicago/chicago-riverwalk) informed the close spacing of trees, benches and foot traffic beside the water. These photographs were used for observation only.

The mature tree has an additional [growth history](../scripts/grove/trained.py) and three meshes of 24,062, 2,938 and 626 triangles. The coarsest still carries measured canopy transmission for five light directions. It shares the existing bark and leaf textures. The compressed geometry grew by 266,617 bytes, bringing the eight full-size files to 6,391,072 bytes against a 6,428,340 byte limit. The compact set weighs 5,905,117 bytes. Regenerating the full-size files from verified source scans produced identical bytes. All 46 meshes passed the geometry checks.

At a projected height of about 120 pixels, the two reduced representations of the mature plane kept 92.6% to 105.9% of the close mesh's area and 80.3% to 88.6% of its mean linear luminance. At 23 pixels the ranges were 90.1% to 106.5% and 75.4% to 102.7%. These are ratios of means taken over three viewing directions and four sun angles at quality 0 and 2. The coarsest model can look darker at long range.

The [paving](../src/harbour/wear.js) follows the turns of the two cycle routes, the approach to the stair and ramp, and the damp edges of the rain beds. The pattern varies the diffuse reflectance of the stone, continuing across the joints. It receives the current light and shadows. Grasses and evergreen shrubs occupy the sheltered ground behind the rain beds. The grass stays cut short beside the cycle rack and through the gates.

Run `node --test tests/ferry-walk.test.mjs` to check the grade, traffic marks and clearances at the grass verge. Run `node scripts/grove/clearance.mjs` for the 21 avenue trees and 328 companion plants. The moving triangles, including the clear parts of the leaf cards, are tested against four approach corridors. Those cover the views of the ramp signs, garden gate and ferry boarding area. The test also checks root contact, containment in the beds and clearances around the lamps. At full sway the lowest overhanging tree vertex was at least 2.38 m above the paving. Each tree triangle cleared the 2.20 m walking envelope.

In Chrome at 499 × 1080, the two trees flanking the ferry entrance changed 2,709 and 754 pixels by more than four levels of 8-bit luma in the morning approach. Previously those counts were 1,547 and 1,663. At 11:48 the two crowns contributed 58.5 and 3.1 m² of shade on the 96 × 34 m receiver through the paving, previously 22.8 and 17.0 m². The full row's contribution rose from 99.4 to 142.4 m² at that hour. At sunrise it fell from 87.7 to 74.1 m² on the same patch as the taller tree cast its shadow farther inland. This local measure excludes parts already shaded by the surrounding geometry. Individual contributions overlap.

### The ferry approach in motion

Aligning the two trees at their stems lets us compare what the walker sees at the scale of the promenade. On the balcony approach, the intersection of the two morning silhouettes occupied 14.6% of their union, down from 36.0%. For the shadows by the landing in daylight, that fraction fell from 28.3% to 4.4%. The contrast comes largely from the difference in maturity. Enlarging the younger tree to the same span and allowing a mirror image brings silhouette overlap back to about half.

In the same view, switching the docked Gannet off and on changed 794 pixels by more than four levels of 8-bit luma with the avenue hidden. With the avenue visible the count went from 594 before the planting changes to 724 afterwards. Both trees now clear the top of the shelter. Part of the lower hull remains hidden by foliage beneath it.

Two browser walks approached the ferry from opposite directions. The keyboard walk went down the stairs and returned up the ramp. The touch walk followed the ramp and came back by the stairs. Both reached the boarding action and returned to the upper promenade. Straight lines between recorded stops cover at least 140 m and 153 m respectively. The tests also checked the original apartment walks. Camera position, orientation, timing and door movement matched the original samples. The largest exposure change was .0020 EV on desktop and .0052 EV in the smaller viewport.

The moving camera then receded from 15.74 to 410 m over the water, taking 169 samples of each tree at each of two quality settings. Both trees remained visible at every sample. Across the transition to the coarsest level, the mature plane's mean displayed luma changed by +3.2% on desktop and +1.3% in the smaller viewport. The nearer transition on desktop reduced it by 11.1% over 15 positions. These measurements include the atmosphere and perspective changes along the flight. The fixed-size test above isolates the mesh response.

A separate check cycled through all four quality levels five times in each viewport, alternating the wide view and a close view of the younger tree. No WebGL errors occurred in those 180 observations. The final detail weights matched the starting weights when the camera and quality returned to their original settings.

### Rendering cost at Pier 2

These measurements compare the earlier planting with the isolated promenade changes in the full district. Chrome used ANGLE on one NVIDIA GB10. Desktop ran at 1920 × 1080 and quality 2. Touch used a 390 × 844 emulated viewport, a 499 × 1080 drawing buffer and quality 0 on the same machine. The two builds shared the earlier indirect light maps.

Each pass warmed the view, then measured 31 moving frames with WebGL 2 timer queries and a fresh street shadow map on every frame. The smaller group covers the trees, understory, their shadow draws and quay paving. Separate passes measured this group and the whole frame. Times below are GPU milliseconds, shown before and after. They exclude simulation, display refresh and input latency.

| View | Frame median | Frame p95 | Planting and paving median |
|---|---:|---:|---:|
| Desktop · Loggia | 18.32 → 18.62 | 19.21 → 19.98 | 2.03 → 2.08 |
| Desktop · Above the plaza | 17.14 → 17.49 | 18.52 → 18.51 | 2.10 → 2.36 |
| Desktop · Cycle rack | 16.68 → 17.16 | 17.77 → 18.16 | 2.24 → 2.54 |
| Desktop · Tree base | 14.72 → 15.77 | 16.27 → 16.83 | 2.54 → 2.73 |
| Touch · Balcony approach | 8.28 → 11.36 | 11.10 → 12.88 | 0.71 → 0.75 |
| Touch · Above the plaza | 8.55 → 8.84 | 11.04 → 10.52 | 0.66 → 0.90 |
| Touch · Cycle rack | 7.35 → 8.92 | 9.76 → 10.52 | 0.88 → 0.94 |

The change in median time for the selected draws ranged from +0.045 to +0.302 ms across these seven views. The largest frame difference was on the emulated touch approach, where the whole frame rose by 3.08 ms and the measured group by 0.045 ms. Those separate passes do not establish the cause of the larger change. With a forced shadow refresh, three of the four updated desktop medians exceeded the 16.67 ms budget for 60 frames per second. Physical phone performance requires separate testing.

## Scan credits

The source materials are available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The original geometry, arrangements and procedural flower drawings were created for this scene. The tree names describe their growth habits. Some leaves and bark use close visual analogues.

* [Poly Haven’s licence](https://polyhaven.com/license) covers [Japanese Sycamore](https://polyhaven.com/a/japanese_sycamore), [Bark Willow 02](https://polyhaven.com/a/bark_willow_02) and [Japanese Zelkova Bark](https://polyhaven.com/a/japanese_zelkova_bark) by Charlotte Baglioni, and [Pine Bark](https://polyhaven.com/a/pine_bark) by Dimitrios Savva.
* Rico Cilliers created [Grass Medium 02](https://polyhaven.com/a/grass_medium_02), [Shrub 02](https://polyhaven.com/a/shrub_02) and [Shrub 04](https://polyhaven.com/a/shrub_04) for Poly Haven. Rob Tuytel and Rico Cilliers created [Pine Tree 01](https://polyhaven.com/a/pine_tree_01). The generator extracts foliage from the maps of these models.
* [CGBookcase](https://www.cgbookcase.com/textures/) provided [Maple Leaf 01](https://www.cgbookcase.com/textures/maple-leaf-01) for the plane, [Green Leaf 07](https://www.cgbookcase.com/textures/green-leaf-07) for the pear and [Redcurrant Leaf 02](https://www.cgbookcase.com/textures/redcurrant-leaf-02) for the reshaped ivy foliage.

