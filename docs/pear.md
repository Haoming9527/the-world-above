# Amberfall Pear • 38

The school catalogue traces a cultivar to 6004. This particular half-standard descends from that line through grafts. Three older limbs carry pairs of younger axes. A visitor can find the seam above the root flare, the rolled edges of three old cuts and a few younger fruiting spurs within reach. Later buds and open flowers occur together. The young [Snyder 47](snyder.md) in Row D is a separate cultivar and has its own inspection, asset pipeline and pollinator.

## Placement

```js
import {createPears, PEARS} from './pear/index.js'
import {toXYZ} from './base/space.js'

const pears = await createPears(assets, rig, {quality, clouds, shadows})
scene.add(pears.group)
pears.add(toXYZ(s, land.height(s, z), z), angle, 5.6, 0)
pears.add(toXYZ(s2, land.height(s2, z2), z2), angle2, 3.9, 2)
pears.commit()

// After rig.set and before shadows.update in the frame loop
pears.update(camera)
```

`add(position, angle = 0, height = 5.6, variant = 0, shade = 1)` accepts an already curved world position at the soil surface. The module derives local vertical from this position, then applies a yaw in radians. Use a separate collision post in the site plan. Multiply `PEARS[variant].trunk` and `.radius` by `height / PEARS[variant].height`. For the companions use heights of 2.6–4.8 m. All dimensions below are metres.

| Variant | Height | Crown radius | Nominal trunk radius | Triangles near / middle / far |
| --- | ---: | ---: | ---: | ---: |
| 0 · Amberfall | 5.60 | 3.06 | 0.200 | 90,314 / 6,064 / 1,426 |
| 1 | 4.40 | 2.10 | 0.120 | 23,862 / 3,088 / 868 |
| 2 | 4.40 | 1.92 | 0.110 | 20,506 / 2,772 / 824 |
| 3 | 4.40 | 2.28 | 0.136 | 25,512 / 3,520 / 1,008 |

At zero yaw the front graft faces local +Z, centred at approximately `(.027, 1.357, .635)`. The side graft faces +X at `(.730, 1.593, −.046)`. A low spur with individual petals grows near `(.746, 1.648, 2.481)`. The neighbourhood supplies paths, clearances, mulch and labels.

`setQuality(n)` accepts tiers 0–3. `stats` reports submitted instances, mesh levels, calls and triangles before shadow passes. `reset()` reuses the loaded library for new placements. `dispose()` detaches the group and releases its geometry, textures, materials and municipal casters.

## Construction

- `scripts/pear/train.py` stores the scaffold angles, scion axes and heading cuts. It generates individual limbs and three matched levels from each growth plan. The crown keeps its open centre. Flower-bearing lateral shoots coexist with upright new growth.
- `scripts/pear/timber.py` blends roots, stock and older forks into one closed isosurface. Separate closed wound profiles grow around dished end grain. The front cut has eleven concentric mesh bands and 15.4 mm of depth variation across its exposed face. New bark closes around the perimeter. Drying checks reach inward across eccentric annual rings. Low shoots carry three-dimensional stems and folded leaves. Amberfall has 29 detailed flower clusters, and each companion has four. They include green calyces, buds, five separately curved petals per open flower and small rising stamens. The four open blooms on the lowest inspection spur carry 80 individual filaments and 160 paired pollen sacs. All five adjacent lateral sprays are separate flower stalks, petals, leaves and buds. The closest remaining tuft sheet is 258 mm from the inspection spur. Less accessible foliage uses folded cutout sprays. Looking through a crown at very close range can expose a sheet edge.
- `scripts/pear/skin.py` builds the bark and shoot atlases. The older stock carries patches of lichen and damp darkening near the soil. Younger cork has lenticels. A few new leaves retain bronze pigment. The cutout margin is filled with nearby pigment before mip filtering. The close petal plate shares the vascular relief generator from `scripts/pear/snyder/silk.py`.
- The shared `scripts/grove/pack.mjs` estimates sky access with 44 directions on close meshes and 28 on proxies, accounting for cutout opacity, then packs quantized Meshoptimizer streams into one gzip file. The formation scripts check 8,298 stem and foliage attachments against tapered parent centre lines. The shipped geometry passes closure, winding, degeneracy, scale, normal and root-wind tests.
- `src/pear/index.js` batches each variant by detail level. Complementary screen-space dithering blends levels across a distance band. The material uses the grove's surface response, with a finer close cork layer, a younger skin across the grafts and broader spectral transmission in the white petals. The live local depth map resolves the branches. The municipal map retains larger or distant blockers. The same wind field drives the colour and shadow passes.
- At middle and long range each spray represents several flowering twigs. One shared normal used to expose the full group to grazing sunlight. The material now estimates projected leaf area from solar elevation and the width of a pixel in world metres. A separate sky term accounts for gaps and internal shade. The fit uses the detailed crown as a radiometric reference. All 56,101 close foliage vertices lie outside the atlas region reserved for broad sprays.

## Rebuild and test

From the project root with the project npm dependencies installed, Python 3.11 and curl available, and an activated Python environment, run

```sh
python -m pip install -r scripts/pear/requirements.txt
python -B scripts/pear/build.py --cache /tmp/amberfall-cache
node scripts/pear/verify.mjs
node scripts/pear/radiance.mjs /tmp/pear-light.json
COMPARE=1 node scripts/pear/profile.mjs /tmp/amberfall-captures
LOG_DEPTH=1 QUICK=1 node scripts/pear/profile.mjs /tmp/amberfall-log
```

The build downloads only the eleven hash-checked scan inputs listed in `scripts/pear/sources.json` and the selected entries of `scripts/grove/sources.json`. `--out` accepts a separate output directory. `--preview` reduces the sky probes for look development. The retained cache includes `plants.json` with exact graft and cluster locations. Two production builds, one with an empty cache, matched byte for byte. The full-size files total **2,385,272 bytes**. Compact mode selects the reduced maps under `public/pear/compact` before downloading, for a total of 2,030,917 bytes including the common geometry.

The browser script serves local files through Playwright routing. Set `CHROME_PATH` if Chromium is elsewhere. It tests 26 pears with the actual terrain, settlements, river, skies, film response and moving light rig in a diagnostic layout. The application places the real school orchard separately. Both reverse-depth and logarithmic-depth WebGL2 paths passed. On Chrome with ANGLE and an NVIDIA GB10, measured frame times below include a synchronous GPU readback. Each row used 40 measured frames after four warm-up frames. The compact run used a touch viewport on this same GPU. These diagnostic runs shared the GPU with other development work.

| View | Desktop 1920 × 1080, tier 2, median / p95 ms | Compact 480 × 854, tier 0, median / p95 ms |
| --- | ---: | ---: |
| Amberfall approach | 12.8 / 16.6 | 4.1 / 6.5 |
| Flower inspection | 15.6 / 19.5 | 5.0 / 7.2 |
| Along a planted row | 14.7 / 18.6 | 4.2 / 6.4 |
| Overhead | 8.9 / 12.7 | 3.1 / 4.7 |

With orchard visibility alternated on identical camera paths, the desktop median increased by 1.5 ms on approach and 3.0 ms at the flowers, including the submitted branch casters. CPU updates were at most 0.1 ms at p95. These measurements describe the diagnostic layout only.

The transition test holds the rendered view fixed while a second camera selects the mesh. It measures three angles and three light times per variant. Mean coverage ratios were 97.7% and 102.2% on desktop and 97.9% and 102.3% on compact. Mean linear luminance changed by at most 3.5% on desktop and 4.2% on compact. In a separate light-only pass over a white receiver, wind changed 9,599 shadow samples out of 384 × 384. The geometric silhouette changed at 8,263 samples in the near-tree test, with two changes in its lowest 24%. The transform test included both sides of the circumferential seam and measured a worst placement error below 0.12 mm.

### Radiance of distant clusters

`radiance.mjs` checks the atlas assignments against the decoded mesh. It uses floating-point render targets to compare linear luminance at fixed distance against the detailed model in a 512 × 512 target. The three younger trees are viewed from three angles under eight sun positions with both texture sets. At 121 m, the 48 × 48 target places about 32 pixels across the nominal height of a 4.4 m tree. For the three smallest targets the test integrates four sample positions per pixel.

| Dawn target | Earlier mean luminance relative to the detailed tree | Revised ratio |
|---|---:|---:|
| Full, 48 × 48 | 1.662 | 1.027 |
| Compact, 48 × 48 | 1.636 | 1.012 |
| Full, 32 × 32 | 1.759 | 1.029 |
| Compact, 32 × 32 | 1.705 | 1.002 |

Across seven mesh and resolution combinations and all tested sun positions, mean brightness was within 9.0% of the reference. Projected area can still differ by up to 13% across those averages. A test isolating individual trees omits cast shadows from their neighbours. In eight matched in-world inspections, including the grafts and the first flower, the worst difference was one 8-bit colour step.

To inspect the actual garden with the production depth of field, run the following with the full app running locally and adjust `LOCAL_URL` if needed. It activates both orchard inspections through their registered actions.

```sh
LOCAL_URL=http://127.0.0.1:5178 VIEWS=old-graft,old-day,pear-cluster,spur-day node scripts/pear/snyder/profile.mjs /tmp/orchard
```

## Sources and licensing

The tree plans, wound geometry, flowers, bud plates, end grain and packing scripts are original project work. All external texture inputs are CC0 1.0. Charlotte Baglioni's [Bark Willow 02](https://polyhaven.com/a/bark_willow_02), [Jolcham Oak Bark 01](https://polyhaven.com/a/jolcham_oak_bark_01) and [Japanese Zelkova Bark](https://polyhaven.com/a/japanese_zelkova_bark) supply colour, relief and roughness under the [Poly Haven licence](https://polyhaven.com/license). The leaf texture and opacity derive from cgbookcase's [Green Leaf 07](https://www.cgbookcase.com/textures/green-leaf-07). These are botanical material studies adapted to the cultivar.

The visual references below were consulted for shape and colour only. Their photographs are absent from the distribution.

- Framework, crown and spacing follow the [RHS guide to training young apples and pears](https://www.rhs.org.uk/fruit/apples/pruning-new-trees), the [RHS guide to older trees](https://www.rhs.org.uk/fruit/apples/renovating-old-trees), and [Van den Berk's cultivated Charneux pear photographs](https://www.vdberk.be/inspiratie/fruitbomen-kopen-de-complete-gids/).
- The paired scions and cambial roll were informed by [Vaismedžių skiepijimas](https://www.viskas.lt/straipsniai/1028-medziu-skiepijimas), [LynOaken Farms' graft photographs](https://www.lynoakenfarms.com/at-the-core/grafting) and the analogous apple technique described by [Penn State Extension](https://extension.psu.edu/apple-top-working-managing-the-new-grafts).
- Flowers, young leaves, old bark and fruiting spurs were studied in [NC State Extension's Pyrus communis photographs](https://plants.ces.ncsu.edu/plants/pyrus-communis/), [Trees and Shrubs Online](https://www.treesandshrubsonline.org/articles/pyrus/pyrus-communis/) and [Heritage Fruit Trees' Beurré Bosc](https://www.heritagefruittrees.com.au/beurre-bosc-pear/).
