# Quay Works Nº 6

Walk west along the water from Pier 2. An open brick arch frames a brass pointer hanging over a settling tank. The west gallery holds a running delivery pump. The case in the opposite gallery lets a visitor see the rotation of Aster VIII in less than a second.

This is the irrigation works whose keepers left the [rain cards at the Quay Archive](archive.md). The first watch dates to 14 May 5936. The archive's retired gauge and the delivery gauge here are separate instruments. The latter, Q.W. 318, reads 142 kPa. A note at the landing steps on 22 April 6341 asks for the brass seal mentioned in the reading room.

## Visiting

| Place | What to look for |
| --- | --- |
| Front rail | Read the small plate, then watch the sixty marks on the suspended spin clock. |
| East gallery | Read the plumb line experiment, then press the red release. The bob drops, the catch rings and a carriage returns it to the magnet. |
| West gallery | Inspect the live service pressure on the brass dial above the split casing. |
| Rear aisle | Turn the red wash handle. The bypass opens for ten seconds. The wider stream takes time to reach the pool. |
| Outside | Rest under the reused louvres or on the bench facing the river. Look for the planted beds on the old filter laterals. |
| River screen | Compare the two white staffs beside the inclined rack and read the keeper's explanation. |
| Landing | Follow the two sloping walks or the shorter stair to the [Oriole](flotilla.md) notice. The locked gate keeps visitors clear of the lines. The passenger boat calls at Pier 2. |

The ten actions use the town's normal look-and-interact controls. There are seven resident positions, including three seats. The approach, grass thresholds and berthing apron share the same collision and walking map as the rest of Tamarind.

## Fabric and references

The building has three unequal bays, nine groin vaults, open entrances on four sides and a roof lantern through the central vault. Each web, diagonal rib, reveal, sill and louvred vent has physical depth. The piers continue across the pool edge. The geometric fanlights cast their own moving shadows. The lamps on the hangers light the brass at night. Dirt on the lower courses follows splash height, joints and the drain shoes. Oxidation is strongest on exposed vertical metal. The upper bearing surfaces of the rails retain more gloss.

* The piers, lateral daylight and still reflections draw on Lisbon's [Mãe d'Água das Amoreiras reservoir](https://www.epal.pt/EPAL/en/menu/water-museum/permanent-collection-and-associated-heritage/m%C3%A3e-d%27%C3%A1gua-das-amoreiras-reservoir) and [Open House Lisboa photography](https://www.agendalx.pt/events/event/open-house-lisboa-2023/).
* [Crossness](https://crossness.org.uk/beam-engines/) and [Historic England's photographs](https://heritagecalling.com/2019/03/28/the-story-of-londons-sewer-system/) informed the painted castings, polished bearings and works monogram. [Sarah Bertochi's photographs of Boston's Metropolitan Waterworks Museum](https://sarahbertochi.com/new-blog/2016/12/1/discover-the-metropolitan-waterworks-museum) informed the brick entrance, pale string courses and arches.
* The casing joint, two independent saddles, guard over the coupling and pipe flanges follow the arrangement in [KSB's Omega sectional drawings](https://live-commerce-proxy-e2e-sales.ksb.com/rest/v2/ksb/users/anonymous/odata/disfile?application=PDF&checksum=53ad563150bf10436519fa9d1f809465d83d3329539ff74a82c320e7bc549240&documentNumber=1384.3940&documentPart=EN&documentType=YTO&documentVersion=13&extension=PDF&mimetype=application%2Fpdf&salesOrg=1023#page=9). The [Upper Columbia screening study](https://www.ucsrb.org/wp-content/uploads/mdocs/ucrtt%20fish%20screening%20presentation.pdf#page=31) guided the coarse rake upstream of the fine screens.
* The landing takes cues from [commercial berthing at Fort William](https://www.gaelforcegroup.com/sectors/marinas-pontoons/commercial-berthing) and [Carbost pier](https://carbostwaterfront.weebly.com/gallery.html). The [University of Washington study of Westergasfabriek](https://courses.washington.edu/gehlstud/gehl-studio/wp-content/themes/gehl-studio/downloads/Winter2010/Westergasfabriek.pdf) informed the reuse of filter beds and the planted walks.

The references supplied visual and engineering context. All geometry, signs, lettering layouts, shading code and computed light data for this site are original to the project. No reference photographs or manufacturer drawings are distributed. The scans are shared with [the dwelling](surfaces.md) and [the surrounding landscape](fieldmats.md) under their listed CC0 terms. Trees and shrubs use the [grove](grove.md). The canvas lettering uses [Manrope](https://github.com/googlefonts/manrope) and [Newsreader](https://github.com/productiontype/Newsreader) from the project font packages, both under SIL Open Font License 1.1.

## Survey and motion

The local origin is `(s,h,z) = (−119,0.119,−95)` in [habitat coordinates](engineering.md). +X follows increasing rim arc, +Y is radially inward, and +Z points away from the river. The building and gardens lie between `s = −166…−78` and `z = −118…−65`. The landing and screen fit the 75 m opening in the quay between `s = −164` and `s = −89`. Asset coordinates are set out on this chart, then bent around the actual 2,560 m cylinder.

* With `ω = √(9.80665/2560)`, the double-sided pointer returns once per 101.5172 seconds of elapsed simulation time.
* In `experiment.js` the low-pressure case is fixed to a tangent frame. The released sphere retains the inertial velocity of its point of release. Rotating that straight trajectory back into the moving instrument gives a 138.272 mm lag over a 3.8 m drop in 0.881467 seconds. The 1.07 s delay gives the visitor time to look up before the latch opens. The return stroke is motor-driven.
* In `hydraulics.js` the same rotation acts on water leaving two vertical nozzles at 1.13 m/s. The predicted 1.268 m fall takes 0.406344 s and ends 25.115 mm behind the nozzle. The jet radius varies inversely with the square root of the instantaneous speed. The surface disturbance follows the water's arrival. Air entrainment, the spray crown, the coarse rake and the gauge readings are visual models. The app does not solve a hydraulic network or fluid dynamics.
* Two 16.6 m grades with an intermediate 2.2 m rest bridge the 1.619 m level change to the deck. The stair has eleven 147.18 mm rises. Each walk onto the grass drops 113 mm in 3.19 m. The remaining lip is 6 mm. Two mooring heads meet the existing tender lines at `z = −143.652`. The transfer is a fixed public landing with a protected service apron. The vessel retains the [local line and heave model](flotilla.md).

## Rendering and reproduction

`src/intake/index.js` exports `intake(app)`. Construct after the shared quay decks and before committing vegetation. The returned `visitors` feed the resident renderer, `setQuality(0…3)` follows the display selector, and `update(camera,dt)` runs after the street shadow atlas. The aperture, ambient radiance, atmosphere, filtered town reflection probe and shadow maps all come from the main renderer.

Static surfaces use 34 near batches and 352,518 triangles before visibility tests. At distance the same vertex buffers use 11 batches and 25,070 triangles. The pointer, carriage, bob, button, lever, jets, droplets and water are independent of those totals. Grove and resident counts belong to their shared renderers.

The basin is a 12.314 × 13.568 m curved surface with an optical depth of 2.787 m. A reflected camera uses the entire wetted rectangle as an off-axis near plane, with a maximum 7.41 mm deviation between its tangent plane and the actual surface. It captures the building, nearby vegetation, residents and surveyed terrain. It omits the distant detailed city and dock equipment. Fresnel reflection, refraction to the walls and floor, extinction, sun glints and ripples are view-dependent. When the eye stays still, the renderer reuses the full rectangular image between moving-scene updates. A translation of half a reflection texel requests a fresh map. The mapped response fades into the distant water approximation from 21 to 28 m.

The production light solve used 354,588 opaque faces, including 3,080 emissive triangles and porous foliage proxies. It traced 2,048 paths per receiver, 766,019,584 paths in total, with up to five diffuse bounces and four solar directions. The 374,033 receivers retain skylight, lamp light, four bounced solar terms and two chromatic channels. A single 895,880-byte grayscale WebP stores the eight planes. The measured encoding error was 2.55 code values RMS. Direct sun and the moving silhouettes remain live.

Build the [shared transport tracer](../scripts/transport/README.md) once. The Python step uses NumPy, Pillow, OpenCV and SciPy from the existing lighting pipeline. From the source root, regenerate the data after any change to static geometry or emission.

```sh
mkdir -p ../private/intake
bash scripts/transport/build.sh ../private/intake/bake
node scripts/intake/export.mjs ../private/intake/light
python3 scripts/intake/solve.py ../private/intake/light ../private/intake/bake
```

The distributed table is `public/intake/radiance.webp`. Visitors need only the browser assets. A normal visit requires no ray-tracing libraries.

## Verification

Run the browser checks with the development server at `http://127.0.0.1:5178/` or set `URL` to its base address.

```sh
node scripts/intake/check.mjs
node scripts/intake/district.mjs
node scripts/intake/optics.mjs
node scripts/intake/exercise.mjs ../private/intake/desktop
TOUCH=1 Q=0 node scripts/intake/exercise.mjs ../private/intake/touch
node scripts/intake/measure.mjs
node scripts/intake/capture.mjs ../private/intake/gallery approach water water@22 experiment gate
```

The integrated browser tests ran 13 local trips and seven approaches, covering a combined 869.964 m. The longest continuous trip climbed from Pier 2 and finished at the cistern rail. The 10,244 promenade probes encountered no obstruction or grade change. Another 2,561 probes along the river rail detected precisely the ramp, stair and screening walk. The grade change in one simulated running step across any new lawn entrance stayed under 8 mm.

The geometry test casts 2,965 paired floor and headroom rays. Minimum clearance along those routes was 3.056 m. The deepest ray below the nominal deck struck a bearer 45.5 mm down through a 6.2 mm plank joint. The simulated foot spans the joint. Additional rays checked the opening in the roof, both marked staffs and the three occupied bench surfaces. The 2,402 line-end samples over 120 seconds remained in the bollard waists, with horizontal variation under 3.35 mm. Independent straight-line inertial checks agreed with the drop and jet trajectories within a micrometre.

The app responded to all ten keyboard interactions at 1,260 × 708 and all ten tap interactions at 412 × 866. The pressure dial, clock, instrument labels and gate sign were inspected from the working camera. Switching tiers in the same session produced 768, 1,088, 448, 284 and then 768 pixel-wide reflection targets. The measured projected coordinates of the tangent rectangle differed from the water UVs by at most 0.000068. No WebGL errors were reported.

### Frame measurements

These are full-app frame times at the four indicated viewpoints in headless Chrome on an NVIDIA GB10 using WebGL 2. Each sample includes a one-pixel synchronous readback. The test warmed each view and interleaved 36 frames per condition. Both viewport sizes ran on the same desktop GPU. The smaller one uses Chrome touch emulation and gives no measure of physical phone performance.

| View | 1,280 × 720, tier 2 median / p90 | 412 × 866, tier 0 median / p90 |
| --- | ---: | ---: |
| Moving beside the water | 10.1 / 14.0 ms | 14.3 / 17.1 ms |
| Standing still beside the water | 8.8 / 10.5 ms | 12.7 / 17.9 ms |
| Entrance | 8.6 / 10.0 ms | 11.3 / 15.8 ms |
| Tender | 10.7 / 12.1 ms | 11.8 / 15.3 ms |

Suppressing the extra reflected scene pass brought the moving water medians to 8.4 and 11.7 ms. The optimized stationary view refreshed the reflection 12 and 7 times respectively over 36 frames at a simulated 60 Hz. The main water shader continued to run every frame. Timing varies with other GPU activity, resident visibility and camera position.
