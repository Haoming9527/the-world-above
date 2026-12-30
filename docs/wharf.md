# The wharf conversions

The first survey registers the foundations. The
[conversion schedule](../src/land/estate/wharf/orders.js) then assigns
building sections to individual leases. The old shop names, principal
entrances, treads, survey axes and public circulation remain in place.
In the morning light, the line of the viaduct runs between the warehouses
and the new upper storeys of the nearest houses.

## Photographic observations

The photographs informed the construction. The game contains no pixels
from them.

- Across [Lugano](https://commons.wikimedia.org/wiki/File:Lakefront_Lugano_2017-05-29_12.57.39.jpg)
  and [Paradiso](https://commons.wikimedia.org/wiki/File:Paradiso.jpg),
  a dark bay often extends through several storeys beside a much lighter
  wall. This suggested treating whole groups of winter rooms as a single
  projecting section, with the floor edges returning behind the glass.
  At [Küsnacht](https://commons.wikimedia.org/wiki/File:K%C3%BCsnacht_seen_from_Lake_Zurich,_Zurich,_Switzerland_julesvernex2.jpg)
  a patch of trees can separate two groups of houses with surprisingly
  different roofs. The older gables at the inn and the end of the walk
  remain intact.
- [Hammarby from above](https://stockholmskallan.stockholm.se/teman/staden-vaxer/2000-talet/)
  shows paired vents behind parapets and deep terraces on lower roofs.
  In the [view from the water](https://arbetet.se/2025/09/23/arbetsgivare-duckar-ansvar-for-skyddsrum-fler-borde-ta-saken-i-egna-hander/)
  several bays can fall into shadow under one slab. These observations
  suggested the roof courts and long chiller banks.
- The projecting rooms on MVRDV’s [Borneo 12](https://www.mvrdv.com/projects/161/borneo-12)
  and [Borneo 18](https://mvrdv.com/projects/162/borneo-18) have substantial
  lower edges. The bottling hall uses this detail on two bays below a
  brick gable. The light verge and radial brickwork around the attic
  window take their proportions from [10–12 Hanover Quay](https://omahonypike.ie/projects/10-12-hanover-quay/).
- On [La Cité Maraîchère](https://www.archdaily.com/972872/la-cite-maraichere-in-romainville-ilimelgo),
  photographed by Guillaume Mauduit Lecomte, parallel glazing bars set the
  rhythm of the roof. The market uses two glass ridges, each with paired
  gutters, downpipes and metal pressure bars.
  The dense, low crop in [Agra Tech’s greenhouse photographs](https://agratech.com/blog-detail-commercial-greenhouse-manufacturer.html?pid=29)
  and the gaps between the [propagation benches at Sjaak van Schie](https://cpvo.europa.eu/en/news-and-events/news/plant-breeding-success-stories-Sjaak-van-Schie)
  informed the dark plug trays visible behind the market windows.
- At [Fredriksdal](https://kjellandersjoberg.se/en/projects/project/fredriksdal-2/)
  curved glazing can run continuously behind a slab edge. The laboratory
  above the shops uses 32 actual flat chords per level. A stair with
  pressed glass lights projects beyond those chords at the rear.
- The [Brussels brewery photograph](https://www.beercity.brussels/home/2022/brussels-breweries-economic-crisis)
  shows corrugated jackets, a cross connection over the two malt bins and
  rising feed pipes curling back to meet the top flanges. Here the cones
  sit inside insulated skirts on the dry store.

## What changed

Storey counts exclude roof plant, glazing over the growing benches and
the unheated attic. The setback is the horizontal distance from the end
of the original building to the next occupied floor.

| Lease | Earlier → now | Setback | Work |
| --- | ---: | ---: | --- |
| 23770 | 4 → 5 | 5.83 m | Drying court, bronze galleries and paired extract stacks |
| 12604 | 2 → 1 | | Low shop and roof hatch |
| 11087 | 3 → 1 | | Low workshop with twin fans |
| 14536 | 2 → 3 | | Laundry and glazed ridge |
| 3702 | 1 → 4 | 14.61 m | Exchange with three flues, a winter room and a shared garden |
| 1599 | 1 → 1 | | Two kiln roofs and paired exhausts |
| 24573 | 7 → 4 | 5.16 m | Weaving rooms and two long roof lights |
| 24150 | 7 → 9 | 3.74 m | Slim warehouse with an enclosed bay beside the sun screens |
| 9166 | 4 → 1 | | Dry store with two elevated malt bins and an inspection landing |
| 28536 | 3 → 6 | 7.36 m | Water-side entrance, four upper floors, rooftop stair and cooling plant |
| 8051 | 3 → 1 | | Twin greenhouses above the market |
| 15277 | 3 → 4 | 5.37 m | Bottling hall, pressed glass stair and oculus |
| 14005 | 2 → 1 | | Shop and glazed lantern |
| 11228 | 3 → 3 | | Deep bronze bays and a roof light |
| 17481 | 3 → 5 | | Rounded laboratory above an existing shop |
| 18765 | 2 → 4 | 3.08 m | Two repair lofts facing a shallow terrace |

The upper rooms sit on actual slabs. Seven courts have continuous guards
and their own doors. Sixteen raised troughs hold five pear trees
and 33 smaller shrubs from the existing wind-animated nursery. Three of
the courts have shared tables and benches. Separate structural and close
parts carry the pitch of the growing houses through to their pressure
bars, the width of the sill through to its nosing, and the centreline of
each feeder through to the arc above its bin.

The primary door stays at its surveyed bay. The additional door on 28536
occupies column 1 of 7 on face 2, counting from zero. Its centre is
7.352158 m to the left of that face’s midpoint, in the local outward
frame. The sill is 109–114 mm above the surveyed grade across the approach.
The public path and court are separate from the house. Doors, interior
views and greenhouse stock use the existing façade rendering system.
Flight can approach the upper openings. Releasing flight finds a
supported place at ground level. The terraces and rooms add no walkable
interiors and do not change the navigation rules.

## Keep both distances aligned

The distant envelope and the nearby joinery share a door column. The flat
wall’s section field carries its original finish in the low six bits. A
nonzero upper value identifies one additional opening by side and bay.
The door bit, the four three-bit sky samples and the bay are independent
in the vertex output. The test also packs the maximum sky value to catch
any loss of the door column.

A split wall retains the four sky samples for its entire building. The low
ten bits of the floor field carry four bits each for section storeys and
total storeys. The final two identify a lower section, an upper section,
or a plinth below taller commercial floors. This lets the shader place the
room at the correct height within the whole building. Ordinary unsplit
walls retain the original count. The survey test compares the near and
distant sky evaluation at 644 actual opening centres on 23 sections.

## Reproduce the checks

Run these in the project directory. Point `WORLD_URL` at the development
server and `OUT` at a writable scratch directory.

```sh
node --test tests/hillside.test.mjs
node scripts/estate/wharf.mjs
node scripts/estate/physical.mjs
node scripts/estate/tectonics.mjs
node scripts/estate/roof-checks.mjs
node scripts/estate/housing-fit.mjs
node scripts/estate/housing-batches.mjs
node scripts/estate/bay-budget.mjs
node scripts/estate/screen-checks.mjs
node scripts/estate/fitting-budget.mjs
node scripts/estate/wharf-flight.mjs
node scripts/estate/wharf-flight.mjs --touch
```

The route test uses Chrome and the live movement and landing routines.
It advances the visitor for 24 ticks at 60 Hz on each approach, checks the
aim against the opening and repeats the standing collision test after
landing. It also attempts to land from 50 positions across each doorway.
That check caught a steep approach at 24150. Moving the court to the
other end of the same warehouse removed the problem.

The separate circulation check measures access within the architecture.
From each of the seven upper doors it finds a connected path to the outer
guard and to every seat and planting trough. The 100 mm grid admits only
horizontal and vertical steps. Inflating the visitor by half a step at
both ends of each segment covers the space between samples. The smallest
gap between furniture or troughs and the fixed posts, wall returns or
guards is 206 mm.

The support checks include the oriented sections of the glass roofs,
the radial brick ring, the curved feed pipes, grilles and service
fittings. In the survey test the full lease rectangles are enlarged by
half the guideway sample interval before measuring the shortest distance
to the Express. This leaves at least 19.85 m horizontally to the centreline.

```sh
node scripts/estate/world.mjs --base "$WORLD_URL" --width 1440 --height 810 --q 2 --views "$(node scripts/estate/wharf-poses.mjs --entries)" --output "$OUT/entries"
node scripts/estate/world.mjs --base "$WORLD_URL" --width 1440 --height 810 --q 2 --views "$(node scripts/estate/wharf-poses.mjs --details)" --output "$OUT/details"
node scripts/estate/world.mjs --base "$WORLD_URL" --width 1440 --height 810 --q 2 --views "$(node scripts/estate/wharf-poses.mjs)" --output "$OUT/route"
```

## Check the walk from the room

The first pass uses the full scene depth to find the visible leases.
Run both commands once against the unmodified application at `cb8242e`
and once against the new one. Keep the two output directories separate.
Use the new copy of `wharf-hits.mjs` to read both sets together.

```sh
WORLD_URL="$OLD_WORLD_URL" OUT="$OLD_OUT" node scripts/estate/housing-light.mjs
WORLD_URL="$OLD_WORLD_URL" OUT="$OLD_OUT" node scripts/estate/housing-light.mjs --touch
node scripts/estate/housing-light.mjs
node scripts/estate/housing-light.mjs --touch
node scripts/estate/wharf-hits.mjs "$OLD_OUT" "$OUT"
```

The walk uses W for desktop movement and a touch gesture in Chrome’s
portrait emulation. The masks sample physical render pixels before any
resizing for the browser. A pier, tree or other house occluding the
target keeps the pixel out of the count. The comparison requires the
same eye, quaternion, field of view, clip planes, canvas size, film age,
time of day and elapsed time. It stops at age 308 on desktop and 129 on
touch. These were the results for the building work in isolation, before
the new public courts, other districts or a lighting bake.

| Walk | Render | Left, top, width, height | Converted leases visible | Earlier samples | New samples |
| --- | --- | --- | ---: | ---: | ---: |
| Desktop | 1920 × 1080 | 1035, 706, 884, 193 | 16 | 13,874 | 17,053 |
| Portrait | 749 × 1620 | 0, 878, 749, 220 | 8 | 5,303 | 6,838 |

The full desktop frame still required 631 draws. Submitted triangles
rose from 3,862,799 to 3,888,367. Portrait required 625 draws, with
3,146,987 and 3,171,945 triangles respectively. The masks measure
visible coverage, including what disappeared behind a taller wall.
Inspect the two colour frames at their normal size as well.

## Measure the cost

Set `OLD_ESTATE` to the absolute path of the earlier
`src/land/estate` directory. Use the normal Vite dependency cache.
The comparison keeps both Chrome contexts warm, alternates render order
and rejects disagreements in camera pose or clocks. The GPU queries
cover the whole frame, including the moving walk from 400 ms onward.
At the seven waterfront stations the eye crosses a short baseline twice,
with 48 frames per pass. The touch walk advances at 30 simulation steps
per second to match the photograph. Both sets of passes at the waterfront
advance at 60. The first two runs reverse which application is launched
and measured first. These stepped, uncapped measurements estimate
rendering cost. The last two commands measure browser playback
separately, with 96 animation frames at each stop and a small change in
gaze.

```sh
node scripts/estate/wharf-paired.mjs
OUT="$OUT/repeated" node scripts/estate/wharf-paired.mjs --reverse
node tests/perf.mjs "$(node scripts/estate/wharf-poses.mjs --playback)" "$OUT/live-desktop.json"
node tests/perf.mjs "$(node scripts/estate/wharf-poses.mjs --playback --touch)" "$OUT/live-touch.json"
```

The original [housing comparison](housing.md) also isolates the cost of
drawing the buildings alone. Its reduced-size tier uses a landscape
fixture, separate from portrait touch playback.

```sh
node scripts/estate/paired.mjs --base "$WORLD_URL" --control "$OLD_ESTATE" --override src/land/estate --output "$OUT/city" --tiers 2,0 --cut --views "$(node scripts/estate/housing-poses.mjs --bench)" --count 32
node scripts/estate/paired.mjs --base "$WORLD_URL" --control src/land/estate --override "$OLD_ESTATE" --output "$OUT/reverse" --tiers 0,2 --cut --views "$(node scripts/estate/housing-poses.mjs --bench)" --count 32
```

### Isolated results

The following full-frame GPU measurements used Chrome 159 on NVIDIA
GB10 with ANGLE OpenGL. The desktop walk ran at tier 2, portrait at
tier 0 with CDP touch input. Both used the same GPU. Portrait emulation
cannot establish performance on phone hardware. Histograms combine both
launch orders and compare the original application at `cb8242e` to the
standalone wharf changes before the shared lighting bake.

| Path | Frames per version | Earlier median | New median | Earlier p95 | New p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop walk | 566 | 15.815 ms | 15.125 ms | 22.169 ms | 20.345 ms |
| Desktop waterfront | 1,344 | 9.658 ms | 9.571 ms | 14.958 ms | 13.958 ms |
| Portrait walk | 232 | 14.432 ms | 13.298 ms | 19.228 ms | 18.007 ms |
| Portrait waterfront | 1,344 | 4.954 ms | 4.344 ms | 8.237 ms | 7.659 ms |

The desktop walk exceeded the 16.67 ms frame budget on some frames.
Timing varied with launch order, particularly over the first 40 frames.
Do not infer a speed increase from these differences. Close to the garden
door the median full frame rose by 0.214 ms on desktop and 0.106 ms in
portrait. At the nursery it fell by 0.293 and 1.400 ms respectively.

The housing-only comparison showed a small increase. Averaging the
nine pose medians in both orders gave 2.713 → 2.758 ms at tier 2 and
0.890 → 0.916 ms at tier 0. Each pose median covers 32 measured
draws. The largest change was facing the nearby sliding shutters of
28536, adding 0.195 ms at tier 2 and 0.078 ms at tier 0.

With a production build served by Vite preview, the two playback
commands measured 60.000–60.004 frames per second across all seven
waterfront stops in both profiles. The p95 presentation intervals
were 16.7–16.8 ms. The initial room measured 50.089 fps in desktop and
60.004 fps in portrait. At the desktop seat, p95 submission time was
20.2 ms, GPU time was 15.978 ms and the p95 presentation interval was
33.4 ms. The controller for adaptive resolution was disabled for these
measurements.
