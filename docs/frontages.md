# Uphill streets and doorways

Look across the express line from Tamarind Quay. A long block at s 475.5, z −599 overlooks a sloping common. Its avenue has a pale chip seal. The wider through road along the upper edge has a darker running course between cut stone shoulders. The grass meets a gravel setback at the row of trees. Two blocks to the east a concrete service yard opens onto the existing path beside Instrument Repair at s 572, z −565. The west ward uses the same family of materials.

## Looking down the hill

The narrow streets and park edges in these photographs guided the division of the ground. The photographs remain with their respective publishers.

- The [towers on Rue du Valentin, Lausanne](https://cdn.prod.website-files.com/64130f60e2e3906fc18d7c97/6994eaf3a5e5764e952fe784_valentin-30-34-lausanne.jpeg) show light setbacks meeting several grades of much darker pavement. The stone bands at the base of the taller buildings follow this reference.
- [ALOCO's elevated view of stepped housing](https://www.aloco.ch/blog/professionelle-drohnenaufnahmen-immobilien-bern) shows a continuous service apron breaking at planted edges. In [Daheim im senkrechten Dorf](https://www.other-days.ch/projekte/daheim-im-senkrechten-dorf), private paving varies in depth and colour from door to door. The survey fits each extension to its own frontage.
- The worn perimeter and open centre of [Milan Park, Lausanne](https://www.lausanne-tourisme.ch/en/explore/milan-park/) informed the return passes across the common and its gravel bays. [Patrick de Goumoëns's oblique photographs of Ouchy](https://swisscastles.ch/aviation/Vaud/lausanne/g3.html) were a check on how much uninterrupted green remains visible from across the water.

The footprint and right-of-way surveys derive from the [existing register](credits.md). Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo. The close surface uses the existing CC0 Poly Haven scans, principally Rob Tuytel's Brown Mud Rocks 01 and Amal Kumar's Marble Cliff 04. The street passes keep their [original scans and material credits](fieldmats.md).

## Survey and display

[The planner](../scripts/estate/frontages/plan.py) reads the contracted ground floors and actual door choices from [the estate](estate.md). An outer course extends from the wall apron, a width allowance follows a registered entrance walk, or a verge meets an existing public way. The whole width must fit around protected ground. Each successive depth is clipped independently against walls, mature trunks, shrub crowns, public equipment, the transport reservation, the Strand, other plots and a slope mask. A high tree's crown can overhang the soil pit around the trunk. The planner rejects a sampled grade above 15 percent across four metres on a two metre grid.

The [packed survey](../src/land/estate/frontages/runs.js) consists of 12-byte records. Centre coordinates have 1/16 m resolution, full dimensions have 1/64 m resolution and an angle spans 65,536 positions per turn. The last two bytes encode material, use, drainage side and age. Each long court drains to the lower edge averaged over three cross sections. [The index](../src/land/estate/frontages/index.js) appends its directory, expanded planes and references to the existing parcel texture. The 5,170 records and their 24,299 in-cell references occupy 316,300 bytes including the directory. The busiest cell has 26 references. They need no additional texture unit, geometry, draw call or network request.

[The ground pass](../src/land/estate/frontages/surface.js) shades the occupied side of a signed boundary. Directional filtering resolves both sides of the narrower courses. Near the eye, wheel polish, mineral grain, running joints, cast drainage slots and damp edges use the surface's local frame. The split-sum fit for the sky and GGX direct return use the same irradiance and visibility as the rest of the estate. The grade of the inner district also selects loose stone and sparse vegetation on steep banks. Rougher turf stays on those banks. All applications follow the existing terrain, including its transition between survey resolutions.

The existing road overlay draws last at equal depth. Its paths retain priority in the footstep query. The new surface register also controls meadow exclusion. The work changes no elevation sample, collision object, kerb or path alignment. Corners, thickness and drains on these surfaces are flush shading details. They have no separate depth or shadow geometry. The distant chart filters narrow walkways, and incomplete older approaches can still end against grass where the grade or planting precludes a wider return.

## Measurements in isolation

The quantized source records include 1,078 entrance widenings, 1,928 extensions to wall aprons and 2,164 verges. The reserve includes whole rectangles around rounded corners. Taking their union covers 18.68 ha including overlaps with the previous street and apron survey. The Node check below found 46,530 points of contact, 318 long drainage runs, 15,553 accepted garden plantings and 21,075 nearby kerb stones. Across 252,344 independently positioned probes the steepest four-metre grade was 17.22 percent. These samples check for steep slopes. The older approaches can still include steps.

A second walk straight across the common at z −702 produced the same 421 ground positions in both builds. The surface changed from grass to gravel at s 464.00, then to the existing street at 477.71 and the opposing stone walk at 481.59. The earlier street retained priority over the gravel where both registers met.

The 1,920 × 1,080 optical walk reached the same eye, orientation and time as the previous parcel and street shaders. Meter readings differed by 0.00062 EV. Both views submitted 568 draws and 3,679,125 triangles. The desktop parcel texture grew from 1,205 to 1,224 rows. The touch run used a 499 × 1,080 drawing buffer and grew from 1,013 to 1,032 rows.

The table counts output pixels whose largest displayed RGB change exceeded the given number of 8-bit levels. Rectangle coordinates are top-left x, y, width and height. The tight balcony sample includes sky haze, walls and roofs that mask most of the terrain. The elevated and standing views show what changed behind them.

| Capture | Rectangle | Over 3 | Over 12 |
| --- | --- | ---: | ---: |
| Balcony | 1440, 631, 480, 108 | 2,238 | 963 |
| Bluff | 360, 350, 1240, 530 | 157,709 | 106,424 |
| Service yard | 500, 438, 920, 449 | 301,395 | 284,911 |

In a separate desktop run on NVIDIA GB10, 96 warm frame measurements per variant and position gave these median GPU times in milliseconds. The control kept the survey, vegetation and current terrain partition. It omitted the additional shader work at submission. Camera positions matched across each pair. The timer measures stationary draws, so these values describe the cost of shading and exclude normal movement and streaming.

| Position | Full frame, control | Full frame, current | Ground, control | Ground, current |
| --- | ---: | ---: | ---: | ---: |
| Rail | 13.632 | 13.744 | 2.392 | 2.504 |
| Bluff | 9.026 | 9.439 | 1.910 | 2.314 |
| Facing the pavement | 8.291 | 8.948 | 2.548 | 3.261 |

## Checks

From the project root, with the [network Python environment](network.md) and project Node dependencies installed, run

```sh
python3 scripts/estate/frontages/plan.py --check
node scripts/estate/frontages/check.mjs
node scripts/ways/kerbs.mjs
```

Omit `--check` only to regenerate the surface survey. The Python pass checks the quantized outlines against every reservation. The Node pass independently reads production roads, elevation, footings, the parcel directory and the planted plots. It samples nine points per landing where it meets its parent surface and compares every nearby kerb run, tapered end and garden-tree acceptance with the original clearances.

With the project served locally, set `WORLD_URL` to the root URL including its trailing slash. Run

```sh
node scripts/estate/frontages/watch.mjs ../private/checks/frontages
node scripts/estate/frontages/watch.mjs ../private/checks/frontages-touch touch
FRAMES=96 node scripts/estate/frontages/timing.mjs ../private/checks/frontages/gpu.json
```

The first two runs use [the optical walk](../scripts/optics/walk.mjs), then visit the same elevated and ground-level positions. The desktop run also checks the crossing and saves its trajectory. The last run requires WebGL timer queries. It alternates the complete shader with a control omitting the new fragment work. Both keep the current occupancy, geometry and display chain. Separate frames measure the whole scene and the grouped ground draws. Run these measurements on an idle GPU.
