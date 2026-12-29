# Ring bearings

Each 30° station divides the load between two steel masts. The datum of each cast pad comes from the highest point under its circular footprint. The masts meet the rail's lower chord at a common crosshead, with separate saddles on the short mountain reaches. Side ties terminate in the adjacent lower rail. C and D sit closer to the axis than the previous survey to clear the ridge.

The plates are designed as visible parts of the fictional habitat. The clearance tests cover geometry, access and lighting. They do not certify concrete, steel, bearing loads or geotechnical capacity.

## Field observations

- The [DNV tower base photograph](https://www.dnv.com/siteassets/images/20200929-wind-turbine-support-structure-1288x511pxl.jpg) shows the darker shoe, studs, raised coping and granular margin between the steel shell and the field. Here the circular flange sits on a low grout layer, with a separate weather lip, bolt seats and weep recess.
- The [Gibson Bay tower maintenance photographs](https://www.spcinfo.com/projects/nordex-corrosion-repair-wind-turbine-towers-gibson-bay-south-africa) show the scale and finish of outdoor access hardware. Each gallery has a gated ladder facing a path or high ground, a sealed inspection opening and a marked control cabinet. Brackets go into the full-thickness wall below the coping.
- The [viaduct construction photograph in STRUCTURE](https://www.structuremag.org/app/uploads/2025/09/DJI_0373web.jpg) shows cast heads, stabilization of the slope and separate service routes. In the habitat, horizontal pads absorb local grade changes and intermediate beams attach at a common level even when opposing footings are at different heights.
- [BILCO equipment access, pages 14–15](https://www.bilcouk.co.uk/files/downloads/bilco-uk-brochure-2018.pdf#page=8) shows the scale of a two-leaf equipment hatch and the hoisting clearance needed above it. Raised curbs, separate hinge seats and rubber seals protect the expansion-joint covers.

All photographs were studied as references. No pixels are distributed here. All new geometry comes from the source in `src/sky`. The concrete and path scans reuse the existing surface and field material libraries and their credits.

## Service access

Each station has two entries in `anchors.js`. The survey respects house envelopes, rail reservations and both woodland and street trees. `approaches.js` records the resulting short trails and ladder orientations. All 96 pads have a draped gravel margin. Sixty spurs reach an existing lane and 26 connect paired bearings. Ten remote or steep sites have only the gravel margin. No public vehicle access is implied. The paths enter the same street register that drives walking sounds and excludes grass stems.

A lockable ladder reaches each working gallery. An inspection hatch enters each mast, and a pair of sealed doors serves the lowest crossbeam. These restricted service points remain closed. Walking visitors collide with the bases. Free flight retains the normal free camera.

## Contact at a distance

The four rings have radii of 2,010 m, 2,080 m, 2,010 m and 1,974 m. All use 30° structural bays. The circular heads stay level in their own tangent planes. The lower sections extend 73 m below the head datum to intersect terrain on either side of a steep grade. The service walking surface sits at least 1.97 m above the surveyed high point.

`grade.mjs` samples 1,025 points per pad at eleven patch spacings. It intersects the two actual terrain triangles in the local radial frame. The compact mask splits 24 coarse tiles, including both sides of a seam when necessary. The highest tier also protects 13 marginal tiles. The tests give the following worst retained terrain elevations relative to the exposed concrete top. Positive values mean that some soil rises above the edge in the simplified mesh.

| Patch span | Tier 0 minimum range | Tier 1 minimum range | Tier 2 minimum range | Tiers 0–2 | Tier 3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1/4 | 7,000 m | 9,975 m | 14,044 m | +1.64 m | −1.21 m |
| 1/8 | 3,500 m | 4,988 m | 7,022 m | +1.42 m | −0.65 m |
| 1/16 or finer | Varies | Varies | Varies | ≤−0.71 m | ≤−0.71 m |

These distances are to the patch center. A telescope can magnify the remaining discrepancy at an individual distant site. The two A03 pads in the home telescope field remain above grade at every spacing. The terrain renderer adds no draw calls for this mask.

## Structural detail and light

The eye frustum selects complete structural stations. The solar atlas has separate casters so turning away cannot remove a shadow. In the fields, rays to the current aperture pass through a station and meridian test before intersecting the tapered legs, vertical footings and connecting head. A narrow band on the adjacent shell uses the actual sheared conical section of its neighbor. That keeps the crescent of daylight on the round surface smooth at grazing incidence. Other occluders use the municipal atlas outside this band.

The 144 expansion joints use the ring geometry at long range. Additional hardware appears within 220 m and accurate small parts within 116 m. Hysteresis releases those levels at 244 and 136 m respectively. At six terminal sockets the hatches turn 90° to clear the incoming stays. The service roof and apron receive short shadows from the enclosure and covers in their own tangent plane.

The shader chart stores 96 foundation vectors and 12 reach vectors. The survey includes the combined upper bound for each linked program. Each matrix column and each active sampler counts as a full vector. This deliberately conservative sum includes both stages. The WebGL 2 fragment allowance follows [OpenGL ES 3.0, table 6.32](https://registry.khronos.org/OpenGL/specs/es/3.0/es_spec_3.0.pdf). The portable minimum is 224 vectors.

## Reproduction

Run the existing Vite server. From the project root, set `WORLD_URL` to its address if different from `http://127.0.0.1:5178/`. Each command uses the project's existing runtime and development dependencies.

```sh
node scripts/sky/grade.mjs
node scripts/sky/splices.mjs
node scripts/sky/visit.mjs captures/sky
node scripts/sky/audit.mjs captures/sky/survey.json
node scripts/sky/paths.mjs captures/sky/survey.json captures/sky/approaches.js
cmp src/sky/approaches.js captures/sky/approaches.js
Q=0 node scripts/sky/visit.mjs captures/sky-mobile
COVERAGE=1 Q=2 N=20 node scripts/sky/perf.mjs captures/sky/timing.json
```

The visit records the game canvas and exports an occupancy survey from the running world. The audit checks the physical chart metric, ring height, actual decoded vegetation extents, the bound on all sway terms, house and traffic clearances, attachment bounds, walking contact at the seam and solar sector selection throughout the day. The path generator writes only the requested file. Check the result visually before replacing an existing schedule.

The timing script compares the same scene with the supports hidden, the geometry enabled and both geometry and analytical terrain shadows enabled. The street register is held fixed. It measures the depth pass separately. With `COVERAGE=1` the test harness also switches among the original, compact and strict terrain decisions in the development server's response. No diagnostic toggles are shipped to visitors. The paired figures reverse draw order between successive observations. They isolate individual features. Tier 0 uses browser touch emulation on the available GPU.

After a survey change, use `node scripts/sky/grade.mjs captures/sky/coverage.js` to regenerate the mask. Verify both generated files before updating the source. A running collector branch also enables the sleeve and flange part of the splice test.
