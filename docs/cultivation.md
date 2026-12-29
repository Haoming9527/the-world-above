# From the loggia to the harvest

The wheat above the east towers grows in the same places you can land. There are two useful ways to see the farms. Follow the cut by Nursery Bridge to the footpath. For a much faster survey, fly to the hillside above the orchard and look past the city. Distances below are metres on the unrolled lining. The field used for close tests is at s 2924, z −2887. A more oblique example lies at s 3478, z −3070.

## Looking at working land

In [Comet Photo's 1982 view of west Bern](https://www.fhnw.ch/plattformen/tagungstadtentwicklung/wp-content/uploads/sites/123/2020/02/WS1_Eveline_Althaus.pdf#page=2) the fronts of the residential blocks stand out against quite narrow field and road boundaries. The paired oblique [Fribourg views](https://www.kund.ch/uploads/publikationen/Freiburg_ein_Kanton_von_oben_betrachtet_k.pdf#page=46) show different colours on adjoining holdings, long shadows from mature hedgerows and parallel marks that continue almost to the field ends. The [overhead view of a tractor turning around trees](https://www.csernozjom.com/humuszmentes) and [low sun over a wheat field](https://www.extrakt.se/energikrisen-kastar-nytt-ljus-pa-det-fossilberoende-jordbruket/) informed the distinction between deep twin ruts and much shallower passes. No pixels from these photographic studies are distributed with the world.

From the balcony the median pixel on the visible farms beside the tall buildings spans roughly 5 m on the ground. A 24 m pass can still be distinguished there. The earlier shading faded every pass out before the camera could see these fields. The revised [crop model](../src/land/crops.js) integrates a pair of wheel tracks over each pixel footprint across the drill. As the two tracks fall below the resolution of the view, their total area still changes the colour of the field. A parabolic window goes over to the period mean before aliasing. The [relief shader](../src/land/relief.js) also reads the 8 by 10 m height field directly where its slopes would be lost on the coarser triangles. The slope is transformed by the local radial frame, accounting for the contraction at altitude.

## Land and seed

Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo. See the [geography source and build guide](../scripts/geography/README.md) for attribution, inputs and reproduction. The farmland editing step is deterministic. It follows the estimation of field bearings and precedes the construction of the quadrant mipmaps.

* [Survey](../scripts/ways/plots.py) isolates 3,569 fields including 3,055 with a measured row direction. The remaining 514 use a fitted long axis. Neighbouring fields can have the same row direction while retaining separate planting.
* [Harvest](../scripts/ways/harvest.py) brings the imagery from different flights into one growing season using average pigment inside each field. There are 507 predominantly ripe and 214 predominantly turned fields in the classification. Interior variations, rain damage and changes in soil colour remain. No reserved road or roof sample may be recoloured. In 2,796 larger fields the pass returns on a 12 m headland.
* The 2,048² land texture stores bearings in its lossless alpha. A moving patch on the CPU provides the same bearings to the [seed drill](../src/understory/sowing.js). The nominal row spacing is 166.7 mm, with random lateral spread and emergence. The two sets of wheel marks are on 18 or 24 m centres. Each root is an intrinsic coordinate. The same root is regenerated even when it is reached from a different direction. Narrow uncut stems can project into the tyre channel.
* [Wheat](ears.md) has three shoots at the crown. A distant spray uses the same plant generator and sky exposure integrated from 24 directions. At a high angle the viewer sees more of the grain and less of the shaded lower stem. The coarse receiver rises into the exposed cereal heads where those are unresolved, leaving the actual shadows between rows and in wheel tracks. The motion of the shaded side follows the wind in the near stems.

The grain and fallow classifications describe Aster's crops at this point in its calendar. They make no claim about how particular Swiss farms were being used. Hedges and public roads follow separate data. The thin markers beyond individual plots are service paths and cut verges. Seasons do not change as the visitor moves the clock. The far surface uses filtered coverage, so individual stems and shadows disappear with distance. Plant population and radiance are approximations.

## The Nursery Bridge approach

Two survey strips joined the bridge deck to the walking route, but the service road stopped short of both aprons. A cart had to cross between 17 and 33 m of uneven land. The [approach](../src/ways/nursery.js) now takes the heading of each deck and joins the incoming street on a tangent. [Grading](../src/ways/grading.js) shapes a short cut into the bank in the full and half-float surveys. The transition is part of the ground used for walking, planting, runoff, street markings and shadows. The approach curves are built with the other bridge aprons. They do not change the compressed street graph.

On the two curved joins, the largest measured grade was 6.44% and the largest cross slope was 2.19% in 132,561 samples. Another 103,000 samples extended 50 m along the two incoming streets. The steepest lengthwise grade over those samples was 6.63%. These are properties of the supplied model. The 8 m survey cannot resolve individual kerb falls.

## Reproduction

Run the following after `npm ci` in the source directory. The browser test uses a floating-point WebGL 2 target in Chromium. The first command also checks independent subdivision, the seed populations, the leaf vertices and wheel clearances.

```sh
node --test tests/sowing.test.mjs tests/ears.test.mjs
node tests/cultivation.mjs
node scripts/ways/approach.mjs
node scripts/ways/kerbs.mjs
```

The WebGL test compares the actual filtered coverage with the analytic integral and its first Fourier coefficient in 160 cases. It also checks the direction of 18 height gradients on the inner lining. The approach and kerb tests read the delivered street, vegetation and parcel data.


### Crossing a field

[The browser test](../tests/fields.mjs) moves along the drills, changes all four quality settings and climbs to 120 m. Start the local development server on port 5178 and run the following from the source directory.

```sh
node tests/fields.mjs
node tests/fields.mjs --touch
node scripts/ways/samplers.mjs --main http://127.0.0.1:5178/
```

The two measurements use different texture and geometry budgets. The touch run is Chromium touch emulation on the desktop. Both check contact against the actual ground, road clearances, duplicate crowns, the onset of tyre marks and the continuity of the drill when entering a cell. A further 22,680 probes per run compare the sparse field query with direct reads, even along the unrolled seam. The terrain reuses the same height texture in both vertex and fragment shaders to stay within the capped sampler budget described in [the walking survey](ways.md#measured-terrain).


From a low viewpoint the foreground stems previously ended in a smooth band. The final population is nested. A group of four locations retains one existing sample out to a further 57% of the walking range. The choice is deterministic but varies between groups. The projected lower blades disappear first as the crown closes. Crossing a wheel track at a shallow angle also hides the trench behind the ears. The shaded depression remains visible when looking straight along it.

The compact field keeps its closest true models to 2.31 m, its grouped drills to 14.3 m, the broad sprays to 81.5 m and the last selected examples to just under 128 m. Ultra takes these limits to 3.91, 45.51, 94.2 and 147.9 m. The shader reduces the population with height and before these maximum distances. The root fitter follows the actual terrain triangulation. Across 338 eight-metre cells per profile, 2,170 of 8,665 broad locations in the compact field and 3,872 of 15,475 on desktop stayed in the sparse group. Every one matched its full set in all twelve stored parameters. The walk and quality sequence checked 82,827 desktop and 48,132 compact crown positions, with no duplicated locations, crowns above soil or intrusions into a surveyed wheel channel. The deepest sampled crown entered the soil by less than 5.64 mm. Populations can change as public routes are altered.

