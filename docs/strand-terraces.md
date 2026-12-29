# North Strand terraces and landing stages

## Why the waterfront looked empty

At the opening camera, a parked cycle or pair of chairs has only a handful of pixels. Originally the small civic objects stopped drawing before that distance. Under the existing shelters the viewer could see pavement through precisely the parts of the image where parked cycles, tables and their shadows should have been.

The north bank now keeps the existing last geometry level for a short list of civic groups alongside its public walk. Their nominal reach is 573 m at preset 2, scaled by 0.72, 0.85, 1 or 1.13 with the quality preset. The radius has 10% outward hysteresis. The policy applies to the new loading bays and selected existing north-side furnishings. The cart and fountain keep their normal distances. Cell rejection, frustum tests, near-view detail and the local contact shadow limits still apply. There is no new sampler, request, level or distant pixel enlargement.

An open sightline still needs a useful destination. At the mill a garden shortcut runs between a pair of open iron leaves. Loading cycles sit beneath a pitched timber shelter. Toward the east bank the long charge rails have a metal barrel roof and an enamel sign. Three inverted boats rest on a separate cradled rack. The produce seller and two tables at the inn share the worn promenade, leaving a passage through the space between them. One additional western table has a parasol. There are five new three-bay racks in total and five individual parked cycles. No existing walking lines, service runs or permanent trees move.

## Observations and provenance

- [Photographs of Ascona by Daniel Ciprian Tancu, Ticino Foto](https://www.ticino-foto.ch/en/ascona-lake-maggiore-photography/) show where stall emblems, awnings, poles, table groups and parked cycles break up the pale line of the promenade. Their different intervals and the shadows underneath them influenced the spacing here.
- [FalcoRail cycle shelter](https://www.falco.co.uk/img/EN/products/product_sheet/falcorail__cycle_shelter_uk.pdf#page=3) informed the shallow barrel roof and open forecourt. [Log Kayak Rack](https://www.logkayakrack.com/product/3-place-kayak-canoe-rack-single-sided/) shows the clearance between inverted hulls and independent pairs of arms.
- [AC Designs' walled garden](https://www.acdesigns.ie/the-walled-garden) shows the different scales of masonry piers, planting, a clipped edge and an entrance. [Aura tensile sails](https://auracanopies.com/canopy-styles/sail-shade-canopies/tensile-sail-shade/) and [Sunliner outdoor dining shades](https://www.sunliner.de/en/mpattachment/file/download/id/230/#page=43) informed the high and low corners of the summer cover and the table clearances.
- [SOCOMIX wind sleeves](https://www.socomix.fr/img/product/6690f7f8b68d5-windsocks-and-wind-sleeves-datasheet-en-.pdf) informed the 2.5 m body length and the 400 and 130 mm inlet and outlet diameters.

All new models, lettering layouts, footprints and animations are authored in source. Reused wood, masonry, enamel, cloth, cycles, actors and seats retain the credits and licences of the project libraries. No reference images or vendor assets ship with the site.

## Geometry and movement

The site plan comes from the same floor survey and intrinsic coordinates as the estate. `courtyard.js` establishes the fixtures and their paving and occlusion footprints. `wicket.js` fits the piers, threshold and open ironwork to the mill approach. The eastern entrance still joins the public walk via the existing service line. A second shortcut there would have left too little width between the mature garden and the wall. The four-bit travel wear term in `page.js` and `field.js` shares the existing material word. Its width varies with the available paving. Wear runs toward actual doors and the near edges of the loading bays.

The outlet on the chandlery mast reacts after the hoop when a gust passes. In the local tangent its mean downwind direction follows the grove, proportional to (0.75, −0.64) in band and axial metres. The cloth follows a prescribed gust curve at constant centreline length. Its fixed intake has an actual hoop and bridle. This is a kinematic approximation of cloth in steady prevailing wind. A 30 Hz sweep over three inlet phases checks the whole mesh at 2,808 times. The outlet height ranges from 4.087 to 5.031 m above the base and the maximum tip displacement per sample was 33.4 mm. The nearest tested walking centreline passes at least 1.50 m outside the mast footing.

The mooring test checks 144 contact points across bases and footings. The smallest measured burial was 39.7 mm. Each hull seats within 0.5 mm on its support. The next pair of arms clears the hull below by at least 161 mm and the smallest lateral gap was 113 mm. These are dimensions in the geometry, independent of visibility or camera position.

The opening at the western gate continues over 2.103 m wide gravel for 18.668 m. The mast, awning and the new tables occupy the landward side of the public walk. The north extent of the central district light capture is z = −271 m. The nearest of the 32 North Strand batch bounds reaches z = −290.204 m. The closest new free-standing cycle rack is centred at z = −289.287 m. This local addition does not require rerunning the central district light bake.

## Seats, occupancy and route checks

The six added chairs use the same prompts and anchor data as the existing twelve pairs at the bank. Two morning regulars have IDs 2854 and 2855. They occupy `loading-36-0` during 05:51–07:15 and `loading-36-1` during 05:57–07:27. The seat checks exercise a walk-up, sitting and standing at all thirty pads. At the six scheduled places they also verify a visitor occupying the chair when the regular is due, the regular waiting for release, an unavailable prompt once occupied and release after closing.

A comparison of live populations against the preceding edition kept all 129 prior stationary appointments, 145 moving routes and 634 rail and boat passenger IDs. The two new appointments brought the tested total to 910 without duplicates. The check also reserves 45 possible slots in each of 2,417 on-demand service blocks, a total of 108,765 slots. Route allocation and the original morning service times remain unchanged.

Run from the source root with a local development server. `--street` hides the civic batch for a paired capture at fixed exposure. `--sleeve` hides only the cloth in the colour pass. The paired views lock the clock, exposure and camera position. The test writes the unmodified views first. The before server is needed for the timetable and performance comparisons only.

```sh
node scripts/estate/strand/mooring.mjs
export BEFORE_URL=http://127.0.0.1:5369/
export WORLD_URL=http://127.0.0.1:5368/
export OUT=../private/strand/latest
export VIEWS=loggia,pavilion,wicketCross,chargeBoard,slipFull,trade,cup,after,arm,breeze,lull
node scripts/estate/strand/watch.mjs --inventory --clock --tables --links --sleeve --street
SITES="$OUT/input.json" node scripts/estate/strand/corridor.mjs --check
OUT="$OUT/touch" node scripts/estate/strand/watch.mjs --touch --inventory --clock --tables --links
OUT="$OUT/before" WORLD_URL="$BEFORE_URL" VIEWS=loggia node scripts/estate/strand/watch.mjs --clock --street
node scripts/estate/strand/timetable.mjs "$OUT/before/clock.json" "$OUT/clock.json"
node scripts/estate/strand/timetable.mjs "$OUT/before/clock.json" "$OUT/touch/clock.json"
node tests/opening.mjs "$OUT/approach"
```

## Measurement protocol

The comparison uses two independently served copies at matching weather and time. Opposite order on the second pass reduces first-run bias. Each walk advances a fixed 60 Hz trace and pans between marks. The refresh test repeatedly forces every eligible glossy capture and filtering pass. It measures an artificial load peak. The timing script rejects disjoint query batches. `report.mjs` aggregates the WebGL 2 elapsed-time queries and reports CPU and wall data separately. The 390 × 844 compact control is a touch browser on the desktop GPU. It provides no evidence about the thermal limit of a physical phone.

```sh
export VIEWS=loggia,bridge,market,veranda,landing,charge,slipFull,millrack,trade,pavilion,wicketCross
OUT="$OUT/perf" WALK=84 COUNT=28 RUNS=2 MODES=walk,refresh node scripts/estate/strand/paired.mjs
OUT="$OUT/perf/report.json" node scripts/estate/strand/report.mjs "$OUT/perf/paired.json"
```

## Whole-frame GPU times

This comparison uses the prior edition of the same scene and this terrace revision, served separately. Chrome ran WebGL 2 on a GB10 desktop. Each entry reports the original median, revised median and revised 95th percentile in milliseconds from 168 walking frames per build. Compact and desktop use the same camera movement and the same machine. The opening view pans in place.

| Walk | Desktop 1920 × 1080 before | After | p95 | Compact 390 × 844 before | After | p95 |
|---|---:|---:|---:|---:|---:|---:|
| Opening loggia | 15.43 | 15.27 | 16.52 | 6.84 | 6.16 | 9.84 |
| Bridge end | 14.72 | 14.92 | 17.59 | 3.82 | 3.94 | 7.96 |
| Market | 12.78 | 12.68 | 14.52 | 2.37 | 2.76 | 4.61 |
| Veranda | 13.18 | 13.36 | 17.52 | 3.04 | 3.38 | 7.69 |
| West landing | 12.81 | 12.79 | 14.58 | 2.93 | 2.41 | 5.14 |
| Charge rails | 14.62 | 14.52 | 15.72 | 3.26 | 2.66 | 5.29 |
| Boat cradle | 12.07 | 11.56 | 12.65 | 2.23 | 2.41 | 4.13 |
| Mill cycles | 12.35 | 11.85 | 15.32 | 3.35 | 3.21 | 7.54 |
| Produce stall | 13.93 | 13.11 | 14.28 | 3.14 | 3.19 | 4.82 |
| Inn terrace | 13.38 | 12.52 | 13.67 | 2.87 | 3.00 | 4.48 |
| Mill gate | 15.12 | 12.52 | 15.96 | 2.85 | 3.60 | 7.67 |

The largest walking median increase was 0.203 ms on desktop at the bridge and 0.744 ms on compact at the gate. The mill gate covers part of the background, so the before and after renders have different occlusion. Medians for the repeated full refresh test, 56 samples per view and build, changed by −2.618 to −0.013 ms on desktop and −3.334 to +0.942 ms on compact. The two compact passes varied more than the desktop passes. Changes of a few tenths of a millisecond can be smaller than that variation.

In the paired visibility check, 51 items at the apartment camera cost 8 civic draws and 39,830 triangles. Within the 1,920 × 102 pixel band beginning at y = 790, hiding the furniture changed 1,007 pixels by more than one 8-bit code value in any colour channel and 316 by more than ten. The cloth alone accounted for 8 pixels above ten from the apartment, 11 over the east bank and 216 on the closer eastern approach. The measurement is a visibility check, independent of any preference for the result.
