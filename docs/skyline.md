# Towers beyond the river

In the first view from the loggia, two short bridges span the gap between the wings above the spillway. Look left for a dark mill with two flues and a lighter tower with three openings of different heights. Look to the right of the bright relay for the garden tower. Its two upper setbacks and the opening below its crown are difficult to see through the morning glare. In flight, the light through those gaps moves across the rooms and the piers.

## Reading the photographs

- In [Jonas Eriksson’s Singapore sunrise](https://unsplash.com/photos/sunrise-over-a-hazy-cityscape-with-a-ferris-wheel-CC0hHbfihyQ), a break in the machinery on a distant roof still admits the sky after the light has almost washed out the windows. In [Rumi’s Hudson waterfront photographs](https://brunch.co.kr/@acacia1972/935), broad changes in tone, individual bright returns and offsets in the roof line survive across the water.
- [SkyVille at Dawson](https://woha.net/project/skyville-dawson/) and [photographs of its terraces](https://www.gooood.cn/skyville-at-dawson-singapore-by-woha.htm) show how shafts, columns, planting and shade break up the long elevations of a tall residential group. The opening has a floor, a deep edge above and a usable route out of the core.
- At roof level the [CSIRO plant rooms](https://www.deltaroofing.com.au/projects/csiro-plant-rooms) have small ventilation openings in tall panels and ladders standing clear of the skins. [Safetylyne’s inspection platforms](https://www.safetylyne.com.au/permanent-roof-access-systems-for-hvac-cooling-tower-maintenance) and [Italia-80 screens](https://www.archiexpo.com/prod/lang-fulton/product-160222-2122005.html) provided examples of the spacing between a duct, the walk and the handrail.

At the native 1,023 × 683 size of the Hudson view with the long pier, the narrow silhouette near x = 945 grows from nine dark pixels at row 325 to thirteen at row 345. By then the windows are hard to pick out. At the same scale the dark faces of two towers have local luma variation of 2.41 and 2.38 display levels, measured as below in rectangles (540, 303, 12, 44) and (940, 338, 11, 39). Compression, camera grain and illumination also affect those numbers. They give a useful sense of scale without prescribing a contrast target.

These are visual references. All structures are built in metres from the habitat’s own lease plans. No external photographs ship with the towers.

## What reaches a pixel

An isolated housing pass identified these leases in the normal walking view. Distances are rounded from the loggia to the surveyed base. The footprint columns show the median projected size of a pixel on the original walls, in bays by storeys.

| Lease | Range | Desktop | Portrait | Built changes |
| --- | ---: | ---: | ---: | --- |
| 257 | 2,837 m | 1.89 × 0.78 | 2.78 × 1.18 | Narrower air intake, paired exhaust stacks, a gallery open above the lower wing and splayed end screens |
| 153 | 2,741 m | 1.16 × 0.77 | 1.72 × 1.16 | Shared gardens spanning two, four and three storeys, enclosed stair and equipment gantry |
| 644 | 815 m | 0.33 × 0.23 | 0.50 × 0.35 | Original spillway bridge and both wings |
| 66 | 1,015 m | 0.31 × 0.29 | 0.44 × 0.44 | Original adjoining tower |
| 48 | 4,289 m | 2.08 × 1.21 | 2.29 × 1.84 | Two transfer halls, stepped upper rooms, continuous shaft and return gallery |
| 5527 | 2,643 m | 1.20 × 0.74 | 1.83 × 1.13 | A screened head on the old vertical duct, with the roof fan in the clear bay |
| 14031 | 2,445 m | 1.50 × 0.69 | 2.49 × 1.06 | Two exhaust stacks and a side landing separate its crown from the next laboratory |

In the original desktop view the full-width intake of 257 occupied 484 of its 1,189 housing samples. At 153 the mean weight of the area-averaged finish on the windows was 85%. At 48 it was over 99%. A smaller field of individual lit windows cannot be read reliably at those distances.

Office glazing and apartment banks of at least three floors in the tower index retain the same work schedules, vents and blind positions as their fitted panes. Once the pixel reaches 0.385 of a storey, it begins to share these properties with adjacent panes. By 0.724 storey it uses the overlap of a rectangular footprint with up to four cells. The estimate limits each footprint dimension to one bay or one floor. Above that, neighbouring centres stand in for larger groups. The shorter roof terraces on ordinary houses keep their original finish. The information fades to the ordinary district average with distance. A strip light covers 9.4% of its aperture. The coarse pass integrates that share before applying the shade, the glass transmission and the existing reflected ray. The glass and room are attenuated together by the same air as the stairs and garden edges.

The oblique end screens have real thickness and produce shadows. The parcel texture indexes the larger, axis-aligned permanent bodies, including the separate parts of the two open towers. Secondary reflections still omit thin metalwork and rotated trim. The small garden trees share the existing nursery. Lift doors, benches, access cages and service platforms are static exterior details. Walking collision still follows each surveyed building footprint.

## Reproducing the views

Run the geometry checks from the site root with the project dependencies installed.

```sh
node scripts/estate/skyline.mjs
node scripts/estate/tectonics.mjs
node scripts/estate/curtain-check.mjs
node scripts/estate/physical.mjs
node scripts/estate/roof-checks.mjs
npm run dev
```

Use another terminal for the live Chrome checks. The mask analysis uses NumPy, SciPy and Pillow. These follow the same keyboard and virtual-stick input as `tests/wake.mjs`. The portrait run uses mobile emulation on the desktop GPU. The 30 and 60 Hz time steps make the walk repeatable. They are unrelated to measured playback speed.

```sh
export WORLD_URL=http://127.0.0.1:5178/
export OUT=../private/estate/skyline
node scripts/estate/skyline-lens.mjs --raw
node scripts/estate/skyline-lens.mjs --touch --raw
# Optional motion traces use separate walks so the renderer stays unmodified
node scripts/estate/skyline-lens.mjs --motion
node scripts/estate/skyline-lens.mjs --touch --motion
python3 scripts/estate/skyline_masks.py "$OUT/desktop" "$OUT/touch"
node scripts/estate/skyline.mjs "$OUT/desktop" "$OUT/touch"
node scripts/estate/skyline-views.mjs --base "$WORLD_URL" --out "$OUT/sites"
node scripts/estate/skyline-views.mjs --base "$WORLD_URL" --tier 0 --out "$OUT/compact"
```

The lens saves the original frame before instrumenting the housing draw. The optional raw file contains seven bottom-up RGBA32F planes in the crop specified by `diagnostic.json`. The planes hold lease, type, face and distance, then footprint, coarse weight and opening ratio, then RGB and glass area, reflected RGB and incidence, atmospheric RGB and occlusion, position and lease key, and transmitted RGB with view cosine. The probe uses the live depth format. A conventional 24-bit target can put a recessed wall in front of its own trim at several kilometres. A single housing sample can still differ from the full frame at a multisampled edge or where trees or other scenery intervene.

The optional motion run records 28 luma frames and their view-projection matrices as the view moves across the skyline. The analysis checks that the starting pose, time, meter and image dimensions match the original run. It projects the world points from the isolated draw onto their starting pixels, rejecting an error above 0.01 px. It then follows these points across the real frames using bilinear interpolation. The reported step is the 95th percentile of the absolute luma change between adjacent frames. It includes exposure changes, motion of the scene and resampling.

The CPU sightline check takes nine samples over a 6 × 2.44 m central section in each of the five large halls. It traces all three geometry sets and the occupied solids sent to the windows. Additional rays must hit the occupied floors just above and below, pass through the short mill gallery and hit the two service roofs. The contact check separately tests each member’s support. All seven open decks have a stone finish 22 mm above the exposed structural joint. The geometry checks also cover the surveyed footprint and clearance of the rooftop fans and collectors from tall metalwork.

## Matched observations

The same loggia walk was recorded on both sides of the change in Chrome on an NVIDIA GB10. Desktop used a 1,920 × 1,080 drawing buffer at tier 2. Portrait used a 390 × 844 touch viewport with device scale 2 and a 499 × 1,080 drawing buffer at tier 0. Each comparison matched the camera matrices, exposure meter, clock and air uniforms.

| Lease | Desktop local variation, before → after | Portrait, before → after | Roof rise in the desktop image |
| --- | ---: | ---: | ---: |
| 257 | 1.93 → 2.55 | 1.98 → 2.09 | 4 px |
| 153 | 0.76 → 2.74 | 0.73 → 2.02 | 7 px |
| 48 | 0.65 → 0.77 | 0.61 → 0.75 | 4 px |
| 5527 | 0.69 → 0.87 | 0.68 → 0.78 | 7 px |
| 14031 | 1.10 → 1.18 | 0.56 → 0.56 | 3 px |

The check also projects the middle of each opening into the live first-hit masks. It samples a 6 × 2.4 m central rectangle in the large courts and a 2 × 2.4 m rectangle at the mill. Each of these six openings admits background samples at both sizes. Across all six projected rectangles, 29 of 31 distinct desktop pixels and 13 of 17 portrait pixels pass through. All of those rays hit the buildings before the change.

Local variation is the standard deviation of display luma after subtracting a Gaussian mean with σ = 3 pixels. The mean uses only that building’s mask. The measurement stays two pixels inside its edge, falling back to one on very small shapes. The roof column measures movement of the topmost sample. The last two small buildings change mainly at the outline. The garden tower beyond the relay still has little interior contrast in the direct glare.

Across the 8,478 original desktop samples of 644 and 66, the largest difference was one step per 8-bit channel. The same held for their 3,674 portrait samples and the three desktop sky, relay and water regions in the [curtain wall study](curtain-wall.md).

On the two left towers the motion test covered 10.6–10.9 pixels horizontally on desktop and 6.3–6.6 in portrait. The 95th percentile step on 257 rose from 1.07 to 1.29 levels on desktop and from 1.62 to 1.69 in portrait. On 153 it rose from 1.02 to 1.11 and from 1.32 to 1.44. For comparison, the two closer towers measured 1.20 and 1.49 on desktop, 1.62 and 1.88 in portrait.

## Cost

The minified entry bundle grew by 14,714 bytes in the isolated build. Housing reached 12 active texture samplers on both profiles. The change adds no camera pass, atlas or texture binding.

The paired comparison used eight stations in two orders. The second run reversed both station order and quality order. For each station the timer encloses 32 city draws after warmup in each of two Chrome contexts. The shadow map is prepared before timing. Other scenery, shadow refresh and post-processing are outside those queries. Each entry is a mean of station medians in milliseconds.

| City draws | All eight, before → after | Loggia, before → after |
| --- | ---: | ---: |
| Desktop, tier 2, 1,920 × 1,080 | 2.158 → 2.123 | 2.486 → 2.529 |
| Compact, tier 0, 832 × 482 | 0.589 → 0.607 | 0.918 → 0.953 |

The loggia draw still used 12 calls at each tier, with 1,676 more triangles. The other stations were the mill, sail, crossing, night, orchard, gallery and landing in `skyline-views.mjs`.

The complete production build was also measured with `tests/perf.mjs` on the same GPU. Each station used 18 warmup frames followed by 96 frames with a gentle head turn and adaptive resolution disabled. With the camera at the loggia, desktop playback averaged 58.78 fps before the change and 57.61 and 58.18 fps in the two revised runs. The GPU’s 95th percentile at that station went from 16.14 ms to 17.25 and 17.08 ms. The 60 fps target remains out of reach for some frames in this view. The sail, orchard and night stations averaged 60 fps, as did all four stations under portrait emulation. Physical mobile hardware may perform differently.
