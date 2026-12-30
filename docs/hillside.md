# Streets on the upper slopes

The [Röthenbach municipal photographs](https://roethenbach.hi-egov.ch/portrait/roethenbach-im-wandel-der-zeit) show how a pale gravel court meets a narrower dark lane. In the [aerial view of Langnau](https://www.localcities.ch/de/gemeinde/langnau-im-emmental/1769), related roof colours and rows of trees still distinguish blocks after individual window openings become hard to see. These observations informed the material and planting choices. Neither photograph ships with the scene. All geographic measurements and derived layouts use the existing [survey ©swisstopo](../scripts/geography/README.md).

## Following a street uphill

* [Courts](../scripts/ways/courts.py) orients each plot to the surveyed door. The approach stops at the road shoulder or short of the adjacent lease. Garden strips, limestone forecourts, wall beds, shoulders and footpaths follow the occupied ground. The generator resolves nine subsamples per source cell in linear light. The same four detailed plates and one overview serve the renderer. Their combined payload is 12,770,084 bytes.
* The new material coverage begins beyond the central 741 m and fades in by 1,040 m. It excludes mapped rock and active crop cells, preserves the original cultivation bearings and respects the river margin. A comparison with the previous source changed 7,546,396 cells, all outside those protected areas. WebP compression can still alter neighbouring RGB values. The maps describe surface reflectance. At walking distance the surveyed paving and separate stone, soil and vegetation materials still resolve the details.
* [Orchard rows](../scripts/estate/orchard.py) follow the house axes. The planting survey checks the quantized positions against buildings, paths, walled plots, public equipment, older gardens, forest crowns, sky bearings and inspection trails. The 2,217 groups add 5,422 pears, 1,015 planes and 363 pines. They enter the existing nursery, collision system, shadow maps and view-dependent mesh selection. The diffuse register grows by 229,376 bytes. No further texture is allocated for the rows.
* [Roof stock](../scripts/estate/kilns.py) uses a normalized excess of red in the measured roof interiors and local agreement of ridge bearings and dimensions. Two bits select existing clay, slate or sheet materials, or retain the original finish. This is a design choice informed by colour. The survey cannot identify a roof material conclusively. Only the material family survives, with no photographic illumination. The same selection applies to distant solid roofs and close tile courses. It covers 19,325 pitched roofs and leaves the river district intact.

## Solar visibility

The [upright building volumes](../src/land/estate/upland.js) extend visible cast shadows past the wide municipal projection. Terrain and far paving query the same [spatial register](estate-light.md). The ray and receiver both rotate into each lease's tangent frame. The filter combines pixel footprint and the moving aperture's angular size. Its result blends with the municipal map across the map's existing outer transition.

A rectangular volume with the same roof volume as the gable or hip stands in for each distant building. The equivalent rise is stored to the nearest centimetre in the fractional byte of the entrance record. The filter estimates sky access from a finite facade. It does not reproduce every eave, dormer or terrace. The 18–188 m register tapers long grazing shadows. Individual orchard crowns retain the nursery's existing solar range.

The [independent GL check](../scripts/estate/hill-rays.mjs) compares the half-light contour with world-space ray and box intersections on 32 separated leases at six solar times. All 44,967 tested rays agreed, including 4,275 obstructed rays. The check excludes a 4 cm boundary, grazing incidence below 0.02 and the outer attenuation. The substitute roof shape and sky model remain approximations.

## Reproduction

Use the [geographic Python environment](../scripts/geography/README.md) with the aligned rasters in `OWA_GEO`. Keep the original ground, network, forest and [estate surveys](estate.md) in place. Rebuild the base gardens before the boundary survey and fit the new rows after the walls. The rows and the roof table already ship in source form. Omit `--check` to regenerate either one.

```sh
python scripts/ways/groundcover.py --install public/geography
python scripts/geography/validate.py --folder public/geography --surface "$OWA_GEO/reclaimed/groundcover.npy"
python scripts/estate/kilns.py --check
python scripts/estate/orchard.py --check
node --test tests/hillside.test.mjs
node scripts/estate/ground-light/check.mjs
node scripts/estate/roof-checks.mjs
node scripts/estate/hill-rays.mjs
```

The last check needs WebGL 2 and Chrome. The two production walks in `node tests/opening.mjs` exercise desktop tier 2 and emulated touch tier 0. They do not establish physical phone performance.
