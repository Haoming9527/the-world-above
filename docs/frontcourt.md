# From Spindle Bridge to the service stair

The view across the river looks straight into a strip of land between the promenade and the elevated line. From the water, the most conspicuous colours belong to the limestone in full sun, the two canvas roofs among the pear trees, the dark glass of a reading shelter and the rolled iron of a header tank. At street level, follow the brick paths from the water to the entrances. The path through the folded gates passes a timber pergola under ivy on its way to the garden door of 28536. The main entrance remains on the far side.

## Photographic studies

These photographs informed the layout, construction and materials. All geometry, canvas markings and signs were made for this scene. The photographs are reference material only.

* In [Giuseppe Cerro’s lake view of Morcote, p. 33](https://www.morcoteturismo.ch/Go-Ticino-Morcote-ein-Erlebnis-fr-Anspruchsvolle-8d8c8d00#page=3), small groups of pale parasols punctuate the dark shoreline. [Morcote from the opposite bank](https://app.borghisvizzera.ch/wp-content/uploads/2019/11/borghi-mag-articolo-morcote.pdf#page=2) shows the stone retaining edge. At [Fredriksdal](https://kjellandersjoberg.se/en/projects/project/fredriksdal-2/), paths, tree wells and changes of paving subdivide the courts right up to the building line. Here the public trail keeps the original trees, passes through openings in existing walls and branches onto individual landings.
* [Shambles Market](https://stuartcanvas.co.uk/case-study/new-canopies-for-shambles-market/) and [Auckland Fish Market](https://www.structurflex.com/projects/auckland-fish-market/) show how the eaves connect to slender steelwork. The flower sellers have different pitches, hems, tables and stock. The scapes and ray florets follow the [NC State gerbera photographs](https://plants.ces.ncsu.edu/plants/gerbera-jamesonii/common-name/gerbera-daisy/).
* The inverted roof and glazed screens at the book exchange draw on [Bexhill’s promenade shelters](https://millimetre.uk.net/our-work/bexhill-shelters/). The valley gutter drains behind the shelves. The rolled cloth shoulders and inset page blocks draw on [Åsta’s close study of book bindings](https://commons.wikimedia.org/wiki/File:Book_spines.jpg). The open ends let people reach the bookcase from the landward path even with all four bench places occupied. [Daphne Yun’s photographs of the restored Wise clock](https://www.nps.gov/articles/restoration-of-wise-clock-aka-riis-park-memorial-clock.htm) and [the paving at Whitley Bay](https://www.tobermore.co.uk/professional/wp-content/uploads/tobermore-case-study-no48-whitley-bay-sea-front-promenade-tyne-wear.pdf#page=3) informed the meeting place further along the walk. The four dials show local simulation time and light up at night.
* [The Lucerne boathouse](https://commons.wikimedia.org/wiki/File%3ASee-Club_Luzern_Boathouse.jpg), [the gaff cutter Samphire](https://www.livetts.co.uk/news/classic-gaff-cutter-samphire-joins-the-livetts-fleet/) and [adjustable trailer supports](https://www.southcoasttrailers.co.uk/fin-keel-lifting-keel-boat-trailers) informed the dry berth. The 7.1 m cutter rests on a keel shoe and four bilge pads. Each tyre meets the surveyed apron. The boom fits inside a sewn cover.
* [Stored cable reels](https://www.pexels.com/photo/outdoor-storage-of-industrial-cable-reels-20609457/) and [axle stands](https://www.rg.com.au/products/drum-stands/) informed the upper delivery yard. Seven drums carry different lengths of cable. Their cheeks, hubs and skids sit on separate plinths. The cheeks of the timber drums are cut from individual boards.
* [Butterley spillway, Wessex Archaeology](https://www.wessexarch.co.uk/sites/default/files/2018-03/Butterley%20Spillway.pdf#page=29) shows shallow bowed drops, a stone cap and a grass embankment. Here two closed penstocks leave a dry, fourteen-course overflow channel beside a twenty-riser maintenance stair. The round tank stands beyond the crossing. Its masonry base, pilasters and riveted laps follow studies of [Meranburn](https://www.cabonne.nsw.gov.au/files/sharedassets/public/council/access-to-information/community-heritage-study-heritage-study-of-cabonne-lga.pdf#page=165) and [Byron Bay, figures 96–97](https://www.byron.nsw.gov.au/files/assets/public/hptrim/land-use-and-planning-planning-local-environmental-plans-working-documents-lep-2014-amendments/26.2017.5.1-planning-proposal-public-exhibition-version-post-gateway.pdf#page=197). The service step leads around the orchard to its valve chamber. The cutter, valves and books are fixed scenery. The seats, hand movement, night lighting, footsteps and collisions are live.

## Reproduction

Run from the project root. Start Vite separately. Set `OUT` to a private directory outside the distributed assets. The basic checks exercise supports, joints, boundaries and packed survey records without a browser.

```sh
export WORLD_URL=http://127.0.0.1:5178/
export OUT=../private/frontcourt-check
mkdir -p "$OUT"
node --test tests/frontcourt.test.mjs
OUT="$OUT/plan.json" node scripts/estate/strand/layout.mjs
node scripts/estate/strand/atlas.mjs
for task in survey nursery clearance; do node scripts/estate/strand/"$task".mjs --check; done
for task in filter drainage mooring; do node scripts/estate/strand/"$task".mjs; done
node scripts/estate/returns.mjs
```

The route sweep stops outside 17 primary doors and the garden door. Its walking samples use the running application's collision grid. The table test invokes the gaze, sit and release actions for every café place and the eight new bench places. The tree checks use the live inventory and the actual crown geometries wherever broad envelopes overlap.

```sh
export VIEWS=loggia,stalls,flowerBox,gardenGateE,reading,books,haul,bag,clock,winders,bywash,tank,gauge
node scripts/estate/strand/watch.mjs --inventory --links --doors --tables --clock --dial --capacity
OUT="$OUT/portrait" node scripts/estate/strand/watch.mjs --touch --device --inventory --links --doors --tables --clock --dial --capacity
export SITES="$OUT/input.json"
node scripts/estate/strand/bank-coverage.mjs
node scripts/estate/strand/corridor.mjs --check
node scripts/estate/strand/stair.mjs
for mode in '' '--touch'; do
  node scripts/estate/strand/stairwalk.mjs --views $mode
  node scripts/estate/service.mjs $mode
done
```

The old four-bit ray count would overflow in a cell with 17 casters. The count now occupies five bits. Each exact 24-bit float integer has 19 remaining bits for the relative RGBA address. The first invalid starting displacement is 2,097,152 float words. The packing test exercises counts 15 through 17 and both sides of the address limit. Run `--capacity` after integrating parcel or skyline changes. It inspects the final GPU upload array and all four header populations, including the gap to the indirect-light field.

### Checking the former wall

The opening at 28536 removes the first section of wall 27685. In an earlier light field the blocked sky from the old wall left dark dots across clean paving. Check the new field on the paved approach between the folded gates. The camera stands at (170.474, −374.094), looks toward (169.61, −382.031) and uses pitch 0.027 for the entrance and −0.564 for its paving at local hour 9.117.

```sh
node scripts/estate/strand/gate-light.mjs public/estate/basin.bin --profile --check
VIEWS=gardenGateE,gateFloor OUT="$OUT/portal" node scripts/estate/strand/watch.mjs
```

The binary reader matches the terrain shader’s corner decoding and bilinear reconstruction. Its 27 probes cross 2.55 m of the opening, comparing the original wall line to parallel strips 0.831 m on each side. The old solve had a median centre-to-neighbour ratio of 0.278. At (169.477, −377.090) the decoded sky moment was 0.065, with 0.586 and 0.710 on either side. With the painted gate and rebuilt bank light the median is 1.003 and the minimum is 0.949. At the same position the three readings are 0.631 at the centre and 0.562 and 0.646 on either side. The gate and paving views show the joints between the flags continuing across the former wall without a line of dark marks. The `--check` flag tests for a median below half the adjacent values.

### Checking the ironwork and timber

The [painted gates on page 37 of Lost Art’s survey](https://www.lostart.co.uk/pdf/fencing-gates-and-railings.pdf#page=37) show broad green faces and much brighter highlights on the folded rims. The garden gate retains the small-scale steel texture under a dielectric coat. The bronze pins and hanging rings have their own material. Look at the upper anchor in the brick, the lower anchor in the projecting stone plinth and the opening through each key plate.

[Bespoke Green Oak’s photographs](https://bespokegreenoak.wordpress.com/2012/11/28/green-oak-pergola-installation/) show where the pegs emerge on a knee brace. [Barnwood’s examples](https://barnwoodcarpentry.co.uk/portfolio/oak-pergola/) show how the rafters bear on a header. Follow the grain along each beam, up the brace and across the exposed ends. The bookcase, its shelves and the lining of the shelter use the same directional mapping.

```sh
export VIEWS=gardenGateE,gardenGlance,gardenFootPin,gardenEscutcheon,gardenRafter,gardenTenon,gardenShoe,winders,books,soffit
OUT="$OUT/fittings" node scripts/estate/strand/watch.mjs --inventory --links --doors --tables
OUT="$OUT/portrait-fittings" node scripts/estate/strand/watch.mjs --touch --device --inventory --links --doors --tables
```

Only the boxes requesting a grain axis or an eased edge need the additional finish data. The surface normal turns near the edge and the turn is filtered to the projected pixel footprint. The outlines, contact surfaces, collision boxes and light solver positions stay fixed. The small hardware is separate geometry that receives exterior light and drops out with distance. The transport solver uses the corrected diffuse reflectance of the full-sized painted steel members. A material change there requires a new bank solve.

## Same-camera measurements

Serve the earlier build at `BEFORE_URL` and the current build at `WORLD_URL`. Use the current measurement scripts for both. The native walk delivers a W press or a genuine Chrome touch event, then advances the application to the same tick. The terrain diagnostic preserves visibility and writes four extra floating targets after the original frame has been saved. Negative alpha marks the underlying hardscape class. Mixed edges are classified by their central sample. An extra pass for the candidate renders world positions on opaque shop meshes. The structure mask bins these by footprint, omitting glass and cutouts. Meshes, atmospheric transport and display reconstruction can change the final colour.

```sh
export BEFORE_URL=http://127.0.0.1:5179/
for mode in '' '--touch'; do
  WORLD_URL="$BEFORE_URL" OUT="$OUT/before" node scripts/estate/strand/frontcourt.mjs $mode
  OUT="$OUT/after" node scripts/estate/strand/frontcourt.mjs --structures $mode
done
python3 scripts/estate/strand/survey-frame.py "$OUT/before" "$OUT/after"
export VIEWS=loggia,stalls,reading,haul,clock,tank,winders,bywash
export Q=2,0 DELIVERY=1
OUT="$OUT/forward" MODES=walk,refresh RUNS=2 WALK=48 COUNT=18 node scripts/estate/strand/paired.mjs
env BEFORE_URL="$WORLD_URL" WORLD_URL="$BEFORE_URL" OUT="$OUT/reverse" MODES=walk RUNS=1 WALK=72 node scripts/estate/strand/paired.mjs
python3 scripts/estate/strand/timing.py "$OUT/forward" --reverse "$OUT/reverse" --reference "$OUT/before"
```

The Python reader uses NumPy and Pillow. Each `change.png` contains unscaled before and after crops followed by three times the absolute RGB difference. `materials.png` compares the scene samples. `survey.json` reports the key, counts and 10th, 50th and 90th percentiles. The terrain counts refer to scene samples. The change counts refer to output pixels. The two resolutions differ on the touch layout.

The separate timing test records GPU queries around application steps on the approach, then alternates two hot builds at each street camera. The moving camera uses the ordinary reflection scheduler. The refresh series forces all probe faces and measures a more expensive operation. Chrome touch emulation exercises layout and controls on the same host GPU.

## Isolated measurements

The control used the earlier North Strand at cb8242e. Both builds used the same baked maps and upper storeys for this comparison. The revised shelf, bank structures, door approaches and planting were active in the trial. The visible range of the North Strand shop batch still ends at z = −290.204 m, clear of the central district capture at z = −271 m.

The 1920 × 1080 balcony test counts pixels in the 884 × 193 rectangle beginning at (1035, 706). The matching portrait test spans the width of the 499 × 1080 output at y = 585–728. At the desktop camera, the market, pergola, shelter, cutter, clock, tank, drums, bywash and stair account for 2,456 visible mesh samples in the survey. The original open terrain class falls from 14,323 samples to 12,509. The median linear luminance before haze is 0.151 on limestone and 0.071 on brick. A change greater than 12 in any display channel occurred on 4,072 desktop pixels and 314 portrait pixels in the two rectangles. On portrait only the market and gate fall inside the horizontal field.

At both quality tiers Chrome reached 18 entrances, with 64,587 supported entrance samples and no lateral collision corrections. The stair test walked or ran 48 trips over 1,277 m, crossed 120 grates and drove into 14 guard rails with no stalls. The viaduct test took 128,334 samples including three tracks across the new kerb opening in each direction.

The timings below pool both orders of the approach, then three passes at eight fixed street and balcony locations. Each cell gives GPU p50 and p95 in milliseconds. Google Chrome 159 used WebGL 2 on an NVIDIA GB10. The touch screen and controls were emulated. Slow frames on the initial approach exceeded one 60 Hz refresh interval for both builds.

| Sequence | Samples per build | Earlier | With waterfront |
| --- | ---: | ---: | ---: |
| Desktop approach | 566 | 15.28 / 22.20 | 16.04 / 19.15 |
| Portrait approach | 232 | 14.21 / 18.24 | 14.58 / 18.74 |
| Desktop moving views | 1,344 | 12.04 / 15.14 | 11.30 / 15.17 |
| Portrait moving views | 1,344 | 5.55 / 11.62 | 5.71 / 11.88 |
| Desktop forced refresh | 288 | 33.01 / 35.59 | 32.07 / 34.69 |
| Portrait forced refresh | 288 | 15.61 / 22.64 | 14.68 / 23.18 |

Rendering changes the amount of previously visible scenery, particularly behind the tank and shelter. Individual results vary with camera and run order. The first desktop approach in each pair took longer. These are whole-frame comparisons on one workstation. They cannot establish sustained mobile performance or isolate the cost of any one mesh.
