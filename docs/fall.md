# Windfall on Tamarind Terrace

A pear on Elm Street leaves a pale drift along the stone band. Pine Prospect catches paired needles, woody spurs and dropped cones. Dry plane and willow leaves remain in sheltered edges of Orchard Green and Willow Hollow.

## Evidence and scale

The photographic references were used for observation. Their pixels are absent from the distribution.

- [Flowers over a sidewalk](https://unsplash.com/it/foto/un-albero-con-fiori-bianchi-su-di-esso-accanto-a-un-marciapiede-pbeP4D3EbVE) and [blossoms after rain](https://ameblo.jp/garaneko1959/entry-12962063521.html) show the much denser accumulation beneath one crown, irregular seams and a few separated petals. The latter photograph shows cherry blossom. The [Pyrus communis description](https://www.treesandshrubsonline.org/articles/pyrus/pyrus-communis/) informed the flower size. Individual petals are typically 9–14 mm long here.
- [Vila Real de Santo António](https://www.minube.net/place/mata-nacional-de-vila-real--a964121) supplied the path-level reference. [Stone pine in the Gymnosperm Database](https://www.conifers.org/pi/Pinus_pinea.php) describes the paired needles, sheath, broad cone and opening of the fertile scales. [Italian field photographs](https://www.funghiitaliani.it/topic/72489-pinus-pinea-l/page/2/) and [KKL's stone pine](https://www.kkl.org.il/wild-flower/plants/286.aspx) informed the slope, timber colour, seed recesses and weathered shield. The scene uses approximately 10–17 cm needles and 8–13 cm fallen cones.
- [Plane leaves on a street in Levin](https://www.nzherald.co.nz/horowhenua-chronicle/news/london-plane-tree-leaves-clogging-levin-streets-raising-the-ire-of-retailers/3KJ2SLMZKRCDPKD6NERHHAUGWY/) show curled brown margins and accumulation beneath the kerb. Only sparse old leaves remain in Tamarind's April setting.

All geometry, pigmentation, venation and contact fields in this module are original procedural assets. No additional runtime downloads, external models or image licences are required.

## Integration

Create the layer once after the district, all public surfaces and the herb layer. Its return value is synchronous.

```js
import {groundFall} from './fall/index.js'
const fall=app.fall=groundFall(app,quality)
scene.add(fall.group)
screen.engines.push(fall)
```

Call `fall.update(camera)` after `herbs.update(camera)` in the regular view update. The layer supports `setQuality(tier)`, `dispose()` and `stats`. The view contains no new barriers. In particular, the tiny material on the ground never affects the support solver, collision or footstep sound.

`src/fall/wind.js` samples measured path ribbons and the tree inventory. The long tail of each downwind footprint depends on species, crown radius and a per-tree stage of release. Heavy cones remain under their source. The path bands catch clustered material, with occasional pieces crossing the walking line. Areas occupied by private buildings, closures, beds, fittings, the Lido and Bathers Walk stay reserved. Slot setbacks and mouth widths keep the rain channels open. The first visit to a cluster builds its placements. Clusters beyond the local cache are released and regenerate deterministically.

`support.js` checks the public floor at each position and around its footprint. A packed 2 m index refers back to the rendered public triangles. A radial intersection with the actual chord resolves the fraction of a millimetre between the ideal arc and the wearing surface. Turf uses the land survey and the fine terrain triangles. For the rolled verge and transverse street slope, the module places each object’s three low contacts on the rendered triangles. It turns the object to match that plane and then checks the other low points before accepting it. Objects have a small depth tolerance of 0.13 mm on hard surfaces and 0.21 mm on turf. Heights of the wearing courses stay unchanged.

`margins.js` fills gaps at outer mitres where the original planting rectangle ends inside the path. It adds narrow exclusions along the true edge through `app.herbs.exclude`. The visible issue on the Old Survey bend near s −112, z 118.9 was a displaced leaf foot emerging through a raised course even though its tuft centre was outside.

`forms.js` builds the twelve templates in millimetres. `scripts/fall/seat.mjs` computes a support orientation on each convex hull using signed volume for closed wood and surface mass for thin tissues. The chosen face contains the projected centre of mass. This avoids per-frame mesh processing. `scripts/fall/geometry.mjs` checks the orientations, the opposed winding at every closed edge, nonzero triangle areas and static balance. `finish.js` uses the same aperture, daylight, cloud and near shadow uniforms as the adjacent landscape. The smaller pieces project their silhouettes onto the local supporting plane at close range. Cones use the scene's moving shadow map. The low tier keeps the baked contact response and disables the extra direct-shadow passes. A compact device also gets reduced geometry. Only raised edges of light leaves and petals tremble.

`scripts/fall/contact.mjs` measures the fraction of diffuse sky obscured by each template at points on the ground. It projects the three-dimensional silhouette along 512 cosine-weighted directions. The small single-channel contact maps are embedded in `src/fall/contact.js`. The local occlusion follows the installed size and yaw and contains no path image or fixed sun direction. Regenerate after changing the shapes.

```bash
node scripts/fall/seat.mjs
node scripts/fall/geometry.mjs
node scripts/fall/contact.mjs
```

## Verification

Run the app in development on port 5178 and run the following commands from the project root. Each launches one Chrome instance. `LOCAL_URL` can specify another local development origin.

```bash
PERF=gutter,flower,walkpine,close,leaf node scripts/fall/profile.mjs ../private/fall/desktop
COMPACT=1 PERF=gutter,walk2,close node scripts/fall/profile.mjs ../private/fall/touch
```

`VIEWS` accepts comma-separated poses from `scripts/fall/probe.js`. A `-base` suffix shows the same view with the added ground meshes hidden. The poses include standing, low-flying, macro, dawn, day, evening and night views. `validate.js` reconstructs the seeded drifts, compares repeated transforms and independently ray-tests support against the original paving triangles. It also tests the vertices nearest the drain openings and checks protected parcels, actual grass instances and displaced blade feet. It then switches through four quality tiers, flies to apartment height, returns and checks instance counts and clipping.

The integrated district pass on 29 December used Chrome ANGLE OpenGL 4.5 on a shared NVIDIA GB10. The 1920 × 1080 High run measured 51 moving frames at each pose. CPU values use 33 batches of 20 republished camera poses. GPU values sum `EXT_disjoint_timer_query_webgl2` measurements for this layer's real scene draws including contact and shadow draws. They measure this effect alone. The camera continues to meter the rendered scene, so removing a dark near-camera object can change exposure across a comparison frame.

| View | Visible instances | CPU median (ms) | GPU median (ms) | GPU p95 (ms) |
| --- | ---: | ---: | ---: | ---: |
| Elm Street, standing | 755 | 0.045 | 0.035 | 2.409 |
| Elm Street, close | 855 | 0.040 | 0.051 | 0.121 |
| Pine Prospect, standing | 141 | 0.010 | 0.034 | 0.073 |
| Stone pine cone at 24 cm | 156 | 0.010 | 0.073 | 0.163 |
| Orchard Green leaf curl | 4 | 0.005 | 0.041 | 0.063 |

All five GPU medians fell below 0.25 ms. The street view had a high p95 on the shared machine. A second 51-frame run of the same view measured 0.034 ms median and 0.087 ms p95. The cause of the earlier spike remains undetermined. The 456 × 854 touch-emulated Low run measured 0.005–0.007 ms median on the same desktop GPU. Physical phone timings remain unmeasured. The path index occupied 1,039,764 bytes and the largest measured instance cache occupied 157,360 bytes. The module used about 173 KB of source including generated data, or 71 KB gzip before bundling.

The placement test found 15,821 supported pieces on public paths and 12,177 on turf. The independent check measured 191,897 low support vertices. The lowest contact on each paved specimen was 0.078–0.138 mm above the triangle. On the turf the nominal height residual was −0.405 to +0.431 mm, within the difference between surveyed and rendered terrain. There were no unresolved supports, objects crossing the slot mouths, blocked centres or changes between repeated seeded builds. A 393-pose grass sweep after the mitre fix found zero centre intrusions and zero crossings among 3,022,368 tested blade feet. Those counts include repeat observations along the walking lines. The four-tier run exercised 1,172 placement views without capacity clipping and recovered the street view after every ascent.

At very low sun angles the narrow projected shadows fade to the contact field. The silhouettes follow the rest shape while free edges move slightly. Grass can partially cover material deposited on the lawn. Counts depend on the current public survey and planting inventory.
