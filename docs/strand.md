# The North Strand and the mill gardens

For the flower market, garden entrances, reading shelter, clock, cutter, cable yard and overflow works, see [the updated waterfront and service stair](frontcourt.md).

For the garden gate, new landing equipment, wind sleeve, dining tables and their earlier visibility and timing checks, see [the waterfront terraces](strand-terraces.md).

The route from Spindle Bridge uses an at-grade junction at the feathered north end of the raised apron. Both banks keep the old pedestrian survey. A new walk follows the river around the inn where the two ends previously turned away into the housing. The service streets keep their transport rights of way and have no new crossings.

## Design evidence

[Henriksdalshamnen by AJ Landskap](https://landezine.com/henriksdalsamnen/) shows how broad pale paving, interrupted tree pits and grouped seating let a quay serve as a street. Photographs by Kasper Dudzik and AJ Landskap. [Fredriksdal by Kjellander Sjöberg](https://kjellandersjoberg.se/en/projects/project/fredriksdal-2/) informed the transition from the transit structure to planted courts, ground-floor glazing and service walks. [Hammarby Sjöstad](https://www.hsef.se/en/hammarby-sjostad/) and [the lakeside path in Spiez](https://www.spiez.com/en/destinationdata-details/poi/strandweg) provided district and landscape context.

No reference photographs, building models or copied surface maps were incorporated. The plan uses the existing swisstopo-derived footprint register credited in the project source. The new geometry, sign lettering layouts, reservations, paths and glazing are generated in source. Shared stock includes the project's stone, wood and plaster surfaces, civic fixtures, plant library, character rigs, fonts, shadow system and scene-dependent glass reflection. Their licenses and provenance follow the original registers.

## Construction

The owning entry point is `src/land/estate/yards/strand/index.js`. It adds an optional `land.city.strand(app)` call alongside `land.city.servicePath(app)` after the ward, civic furniture and grove are available and before understory creation or grove commit. It returns the ground exclusions for the understory. Each call after the first returns the same set without reinstalling the shop geometry, people or obstacles.

- `plan.js`, `mews.js` and `lots.js` set out runs, crossings, new gate openings, door alignments and garden equipment in intrinsic metres along the band and axis. Each original house keeps its survey position. The shortened wall sections are validated against their actual binary coordinates before any collision, return geometry or detail is generated.
- `field.js` adds an 8 m cell directory to the shared parcel texture. Its lookup distinguishes footways, squares, household paths and garden beds. A single signed distance to joined paving drives the margin, stamped quartz courses, stains and drain lines. Compacted gravel in kitchen gardens has porous edges. Tree wells are cut around actual planted roots. The ground receiver reuses the existing texture samplers. The former footpath decal yields at the new paving, retaining dynamic lamp pools, shade and through roads.
- `page.js` precomputes signed margins, surface transitions and hemispherical shade in occupied 8 m cells. The reconstruction blends four packed samples. The cascaded shadow maps resolve nearby members. Projected building and overhang tests recover the broad silhouettes beyond those maps.
- `detail.js` partitions small fittings into 16 m cells and compacts their existing instance buffers at cell visibility changes. Structural silhouettes and their shadow casters stay registered. Raised beds use the longer plant visibility setting to keep their stems visible in compact mode.
- `houses.js` builds seven glazed extensions and two open canopies over original approaches. The extension foundations, roofs, reveals and recessed doorways are in the parent house's tangent frame. A radial intercept defines the walkable floor on the curved shell. The new business interiors are display bays and entry recesses. Their private inner doors stay closed.
- `courts.js`, `gardens.js`, `canvas.js`, `stock.js` and `lettering.js` make the district's added civic inventory, sheltered market, cold frames, awnings, counters and wayfinding. Existing public seating remains registered separately. The new appointments include six morning café visitors.
- `lamps.js` associates small objects with a dominant downward-facing fixture using distance, orientation and emitting area. The shaded surface receives one diffuse term from this fixture, with the same warm spectrum and day-night weight as its diffuser. This local estimate uses no extra textures or shadow maps. It treats each diffuser as an area projected along its principal axis. Large geometry, room-scale multiple scattering and intervening small object occlusion are outside this estimate.

## Reproduction and checks

Run from the source root after installing the project dependencies. The two generator scripts produce the shipped alignment and nursery tables. To regenerate either file, omit its `--check` switch. Exact underlying binary spans are read from `public/estate/steps.bin`, `public/network/streets.bin` and `public/estate/plots.bin`. No new network request is necessary at runtime. Each test needs the same underlying survey files as the site.

```sh
node scripts/estate/strand/survey.mjs --check
node scripts/estate/strand/nursery.mjs --check
node scripts/estate/strand/project.mjs
node scripts/estate/strand/layout.mjs
node scripts/estate/strand/atlas.mjs
node scripts/estate/strand/cull.mjs
node scripts/estate/strand/clearance.mjs --check
node scripts/estate/strand/corridor.mjs --check
```

Projection uses the physical opening camera. The same station can be selected from an opening trace by supplying `TRACK`. At the 75 bank sections a strip 2.1 m across, 2.3 m at the mill, projects to a median 1.37 px measured perpendicular to its visible centreline. The revised running widths project to 3.09 px at 1920 × 1080. Two former doorways and all nine revised entries have a sightline cosine above 0.4. These are projected dimensions and directions, before trees or other foreground cover.

The plan checks 27 wall adjustments against the original site records, including quantization to the third-metre lattice. The shortest retained section is 1.795 m. All prior seat keys and their public fixture identities are preserved. New approaches use 665 analytical surfaces indexed by 3,741 local references in 510 occupied cells. The densest one has 34 surface entries during preparation. The sampler needs 2,629,472 bytes plus up to 12 bytes of alignment and any partly used texture row. The final survey added 49 trees and 283 low shrubs. Of the 285 older garden plants recorded in `bend.js`, 14 low shrubs moved clear of new paths. All 285 retained their original stock and size. The same placement function feeds both the lighting register and the rendered grove. Individual raised beds carry additional stock above grade.

The analytical and rasterized margins agree within 0.98 mm at the 12,750 sampled grid vertices. A further 11,927 arbitrary edge samples include the eased corners where approaches meet. Median absolute deviation was 0.2 mm, the 95th percentile was 18.4 mm and the largest difference was 143 mm at an acute intersection. In a separate 97,017-probe check all three walking lines stayed inside the reconstructed paving and clear of the planting wells. Adjacent cell edges share identical samples at all 21,875 tested positions.

With the app running, the following commands exercise both camera formats. Set `WORLD_URL` if using a port other than 5178. The browser helpers use the installed Chrome or a binary supplied via `CHROME`.

```sh
export WORLD_URL=http://127.0.0.1:5178/
export OUT=../private/estate/strand/desktop
node scripts/estate/strand/watch.mjs --links --inventory --areas
SITES="$OUT/input.json" node scripts/estate/strand/corridor.mjs --check
OUT=../private/estate/strand/bank node tests/bank.mjs --numbers
export OUT=../private/estate/strand/touch
node scripts/estate/strand/watch.mjs --links --inventory --touch
SITES="$OUT/input.json" node scripts/estate/strand/corridor.mjs --check
OUT=../private/estate/strand/bank node tests/bank.mjs --numbers --touch
```

The desktop and compact builds both passed 90,123 dynamic support and clearance probes over 48 itineraries, including 2,032 m of travel with shared sections. Each sweep checks the centre and offsets of ±334 mm with a 235 mm body radius. The largest vertical change in a stride sample was 151.7 mm at an entry. A denser replay of the static collision register used 667,914 samples and found no penetrations. The test includes the market, thresholds, through streets and household garden aisles. These checks apply to the simulated walker. `tests/bank.mjs` separately checked 96,594 positions on the three existing morning routes and 46 public seats in each camera format.

For false-colour registration views, `--areas` draws the actual receiver shaders with public vehicular lanes red, the new riverside walk green, its squares cyan and service links magenta. The remaining original trails and older civic surfaces retain distinct blue and green masks in this diagnostic. Normal captures are saved before the diagnostic materials are attached.

## Frame timing

Start two independent local copies with the same weather, assets, grove and renderer choices. Use the earlier road and housing files in A and this source in B. Run from the latter.

```sh
export BEFORE_URL=http://127.0.0.1:5363/
export WORLD_URL=http://127.0.0.1:5362/
export OUT=../private/estate/strand/perf
MODES=walk,refresh WALK=96 COUNT=33 RUNS=2 node scripts/estate/strand/paired.mjs
OUT= node scripts/estate/strand/report.mjs ../private/estate/strand/perf/paired.json
```

The browser test preloads separate hot contexts. Every camera alternates build order. Where supported, WebGL 2 timer queries enclose the entire frame and reject disjoint timestamps. The wall fallback drains a batch with a one-pixel readback. Movement follows a deterministic 60 Hz path while advancing the probe scheduler. The separate refresh mode intentionally forces all six glossy cubemap faces and filtering on every eligible street frame. These stress results are not a frame-rate estimate for ordinary walking. Compact runs exercise a portrait touch context on the same desktop GPU. These measurements cannot predict sustained speed or heating on a physical handset.


### Original construction timing before the terraces

The following measurements cover the original promenade and glazed extensions. See [the later terrace measurements](strand-terraces.md) for the additional fittings, market, parked cycles, revised visibility and ground changes.

On the GB10 desktop test machine, Chrome's WebGL 2 timer measured each whole render call. The control and revision used matched scene assets including the trained tree forms. The five camera paths below used two passes of 96 consecutive frames per build in alternating order. The apartment pans in place and the four outdoor stations move across the ground. The figures are milliseconds, before display synchronization. The earlier build used its original house fronts and 2.1–2.3 m bank path. House fronts occlude some of the old garden and wall geometry in the market and landing views. The measured deltas include these changes in visibility. A positive delta means the revision took longer.

**1920 × 1080 desktop, preset 2**

| Camera | Earlier median | Current median | Change | Current 95th percentile |
|---|---:|---:|---:|---:|
| loggia | 12.68 | 12.86 | +0.19 | 13.98 |
| bridge | 13.59 | 14.08 | +0.49 | 17.51 |
| market | 13.84 | 12.75 | -1.09 | 14.44 |
| veranda | 12.90 | 13.40 | +0.50 | 16.64 |
| landing | 13.37 | 11.95 | -1.42 | 14.03 |

**390 × 844 compact browser, preset 0**

| Camera | Earlier median | Current median | Change | Current 95th percentile |
|---|---:|---:|---:|---:|
| loggia | 6.07 | 5.83 | -0.24 | 8.23 |
| bridge | 2.62 | 3.23 | +0.61 | 7.83 |
| market | 2.24 | 2.13 | -0.11 | 4.42 |
| veranda | 2.04 | 2.06 | +0.02 | 4.13 |
| landing | 2.15 | 2.12 | -0.04 | 3.17 |

The separate all-face stress test used 66 frames per build per view. The largest positive change at preset 2 was 0.48 ms, and at preset 0 it was 0.53 ms. Compact timings were sensitive to context and camera order. A separate four-pass compact check used 384 movement and 132 stress frames per view with the landing first. The five median movement deltas ranged from −0.02 to +0.52 ms. The bridge showed the largest increase on both compact checks. In the stress test the direction of the differences varied between runs. Treat small comparisons as directional evidence only.
