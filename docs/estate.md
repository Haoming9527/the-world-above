# The World Above · Private streets and the city above Tamarind

The view across the canal starts with the narrow twin houses over the old spillway. Their two glazed links differ in height and use. Beyond them the residential stacks retreat into terraces, a series of oval galleries marks the research district, and the copper service cores support masts and collector fields. Aster Works yards have service gates, clerestory roofs and small pedestrian wickets. The roads, buildings, vestibules, front lights and private paths share the same terrain survey.

The [survey](../scripts/geography/README.md) and all derived positions carry **©swisstopo** under the [Swiss open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices). Keep that acknowledgement with redistributed copies. The new code generates the building geometry, lettering, privet material and pavilion irradiance sheet. The common [material scans](fieldmats.md) are CC0, and the [window interiors](windows.md), [plants](grove.md) and [street furniture](civic.md) have their own credit notes.

## Photographic references

The references below were studied for design and construction. No reference photograph is shipped in the estate assets.

- The [Matte roofs](https://commons.wikimedia.org/wiki/File:Bern_Mattequartier_rooftops_from_Munsterplattform_Switzerland.jpg), [Falkenplatz eaves](https://commons.wikimedia.org/wiki/File:Wohnhaus_Falkenplatz_16_Bern.jpg), [Herrengasse masonry](https://commons.wikimedia.org/wiki/File:Bern_Herrengasse_23-1.jpg) and a [renovated roof in Spiez](https://dachdecker-berneroberland.ch/reference/efh-grubweg-1-3700-spiez/) informed the mix of shapes and the depth of shutters, dormers, flashings and overlapping pans.
- The [Grimshaw factory at Vitra](https://homepages.bluffton.edu/~sullivanm/germany/weilamrhein/vitracampus/grimshaw/factory.html) informed the factory gate hierarchy and the rolled sheet cladding. [Atelier 5's Halen](https://atelier5.ch/fileadmin/user_upload/atelier5/arbeiten/1961_Halen_Herrenschwanden/Atelier5_1961_Halensiedlung_Herrenschwanden.pdf), [its garden fronts](https://commons.wikimedia.org/wiki/File:Halen_015.JPG) and [Piet Oudolf's gravel walks](https://commons.wikimedia.org/wiki/File:Vitra_Campus_Garden_Piet_Oudolf_03.jpg) informed the edges between paths and private ground. The leaf pairs follow photographs of [oval-leaved privet](https://www.arborix.be/fr/ligustrum-ovalifolium-1).
- [Euro Inox, Pedestrian Bridges in Stainless Steel, p. 19](https://www.imoa.info/download_files/stainless-steel/euroinox/Pedestian_bridges.pdf?m=1448475430#page=21) and [HDA’s Taikoo Place Walkway](https://www.hda-paris.com/project/taikoo-place-walkway/) guided the longitudinal edge beams, accessible metal soffit panels and reflected colours beneath the sky bridges.
- The section and grain direction of the rooftop grips follow [Sarnafil T](https://irl.sika.com/en/construction/roofing/single-ply-membranes/accessories/walkways/sarnafil-t-walkwaypad.html) and [Sarnatred V](https://usa.sika.com/en/construction-products/53343/accessories/sarnatred-v-2-5.html). The tile dimensions, hardware layouts and patterns are original to Aster.
- [SkyVille at Dawson](https://woha.net/project/skyville-dawson/) and [MVRDV's Valley](https://mvrdv.com/media/uploads/MVRDV_Portfolio_General_LQ%281%29.pdf#page=52) informed open courts, bridge floors and asymmetric setbacks. The [Hopewell Centre](https://hopewellcentre.com/eng/pdf/HC_Brochure.pdf) shows how narrow, straight glazing units make a round tower. [Arup's Bosco Verticale](https://www.arup.com/en-us/projects/bosco-verticale/) and the [One Central Park collector supports](https://www.steel.org.au/getattachment/72eb7c3b-7768-4dc2-91b3-cbf824151276/One_Central_Park_stAust_Dec16.pdf) informed structural planting and roof equipment.

- [Oberhofen on Lake Thun](https://www.schweizer-illustrierte.ch/gesellschaft/thema/oberhofen-im-kanton-bern-ist-das-schoenste-dorf-der-schweiz-2018) and the [view along its shore](https://www.plattformj.ch/artikel/234795/) informed the planting at the water, the scatter of clay and slate roofs, and the colour change between covered aprons and open grass.

- [The Midtown East waterfront](https://commons.wikimedia.org/wiki/File:New_York_City_skyline_of_Midtown_East_from_across_the_East_River.jpg) and [the skyline from Wall Street](https://commons.wikimedia.org/wiki/File:Midtown_Manhattan_Skyline_seen_from_Wall_Street.jpg) informed the size of individual pane reflections, the stepped shadows beneath service galleries and the contrast of stone against dark curtain walls.

- The [commercial handrails at Penn Fencing](https://pennfence.com/outdoor-living/railings/commercial-railings/) show how the tube returns to the supporting member. [Trondheim’s Posten Moderne entrance](https://www.trondheim.kommune.no/tema/bygg-kart-og-eiendom/bygging/byantikvaren/universelt-utformede-innganger-i-historiske-bygninger/sidestilte-innganger/posten-moderne-pomo/) and the [Halliday + Baillie HB580 detail](https://www.hallidaybaillie.com/au/wp-content/uploads/sites/10/2023/12/HB-NZ_HB580_Stair-Rail-Bracket.pdf#page=1) informed the bronze sockets and their shoulders. [Access Trails’ Tualatin Hills photographs](https://www.accesstrails.org/overview/tualatin-hills/characteristics.html) informed the transition from compacted gravel into an older walking surface.

## Geometry and rendering

The city entry point is [town.js](../src/land/town.js). The 36,760 structures include industrial and utility buildings. Of these, 38 have tall cores and 20,884 have pitched roofs. Each occupied shell is rigid in its local tangent frame. For a point displaced by `x` along the tangent at height `h`, the corresponding change in chart coordinate is `2560 * atan2(x, 2560 - h)`. The layout contracts both axes of a rotated footprint before adding its eaves or cladding. Foundation depth follows the lowest terrain under a facade. The first tread follows samples across the doorway, allowing for the fall across the pavement.

[Plans](../src/land/estate/plans.js) choose broad uses. [Landmarks](../src/land/estate/landmarks.js) and [crowns](../src/land/estate/crowns.js) set out the upper structures. [Near geometry](../src/land/estate/near.js) replays the same plan only for nearby homes. The same apartment key selects blinds, rooms and occupants on the broad facade and in the recessed frame. Straight chords follow each oval's true dimensions. Tile relief becomes separate geometry at close range. The exposed attic, office and store interiors are view-dependent window representations. These buildings are exterior architecture and remain closed to entry. The furnished apartment and accessible public interiors have dedicated geometry elsewhere.

The primary camera submits a visible prefix of the active details. Auxiliary views and the sunlight atlas see the full list. A retained camera packet covers 8 m of translation and up to 3.48 degrees of rotation with a conservative expansion of each page's bounding sphere. A projection change forces a fresh selection. Static pages share the caster data and require 3,557,680 additional bytes per CPU or GPU copy of the visible batch. The surrounding plots update their outer list at 27 m intervals, retaining a separate nearby set for every tier transition.

[Roof schedules](../src/land/estate/service.js) place 16,291 flues opposite the dormers, with at least 347 mm clear of each ridge. The zinc flashings share the same cut lines with the contact shadows and the weather marks on 10,920 dormers and 14,403 roof lights. A total of 1,167 inspection runs join raised hatches to ventilation housings with 6,841 chevron grip pads. The surface has an 8 mm drainage space between pads. A further 16 small hatches have no room for a run. The 3,102 lower terraces have hardwood grips, 106,532 posts and steel infill. The handrail height is 1.161 m above the finished paving, with 77 mm between infill bars. Stains on the stone follow the actual trough and scupper positions, including the omitted module for maintenance access.

The [near shadow pass](../src/land/estate/cast.js) closes the buildings behind their frames. It draws only the exit faces of the main volumes within 44.1 m of the camera. This covers the 14.4 m receiver area, 26 m blocker overlap, up to 2.85 m of movement and an allowance for trim. The pass adds 108,672 bytes of instance storage, reuses the original sections and needs no extra sampler. Together the camera selection, nearby casters, roof flashing data and increased fitting allocations add 3,868,336 bytes per copy at compact startup or 4,980,400 bytes after a compact device requests the maximum tier. This measures instance arrays on CPU and GPU separately. It excludes generated geometry caches, driver storage and unrelated resources.

[Sky bridges](../src/land/estate/soffit.js) span 14 gaps between tower wings. Their 28 bearings penetrate the support lines by 146 mm or more. The 756 removable panels each store two diffuse form factors at each corner, representing the projected areas of the opposing vertical wings. The remaining downward hemisphere samples the court and local ground cover. The analytical values were checked at 504 points against 33,030,144 cosine-weighted rays. Maximum absolute error was 0.000158 before packing. Interpolation over the plates introduced an RMS error of 0.00183 at 6,804 interior samples. It approximates the end walls by rectangles.

## Windows over the Express

[Service galleries](../src/land/estate/louvers.js) fit the surveyed tower cores at their 3.48 m floor interval. The stepped court has drying rooms on both elevations. The oxygen laboratory carries a separate bronze riser, while the bridge rooms of the paired towers each have a deep visor. Fan galleries have a separate intake, condensate runs and a protected floor. These fittings project over the street edge of each upper wing, inside its own plot. The terrace audit checks them against existing planters, tree stems and plant access. The mass audit found 175,712 supporting contacts across 170,561 volumes. It found connections beneath all 244 tower plantings.

The same [glazing finish](../src/land/estate/finish.js) serves close and distant panes. Coating ages are correlated over installation runs. Spot replacements, the slope of the pressure plate and adjoining tenants' shades vary on different scales. The view-dependent reflected ray intersects the inner world, the end caps and the advected cloud layers. A nearby housing volume can replace that long ray. Near windows intersect the survey grid directly. The longer views test two [candidate walls](../src/land/estate/lookout.js) in the direction of the reflected ray. Each test uses the actual tangent frame, plan, height and exterior colour. This represents the bounding volume and its lit window bands. Individual branches, balconies and household objects are too small for this pass.

At shallow angles the raised seams mask one another. We add their unresolved slope variance to the roofing finish and weight the specular term by geometric visibility from both the lamp and the camera. The [radiance check](../scripts/estate/photometry.mjs) uses the actual morning walk and four instrumented material passes without changing the main camera. It bins a patch of surfaces over the far roof run between 320 m and 3.2 km in range. All the bright samples were on upward-facing surfaces. In the fixed desktop sample 155 fragments exceeded a linear red value of 1.1 before air and film response. After filtering, 53 did. The highest measured value changed from 13.1 to 6.2. Two exposed collector panels still catch the lamp. These values are quantized observations in the renderer’s radiance units.

The [ray test](../scripts/estate/mirror-check.mjs) casts 721,116 rays from glazing-height positions. It compares each shortlist to unpruned intersections against all surveyed neighbors in range, with 30,115,836 reference tests. It found the same closest volume or open sky for 97.37% of the rays. Among rays actually meeting a wall, 89.39% found the closest match. No shortlisted hit replaced open sky. A two-candidate approximation can miss a small silhouette or choose a farther building. Its eight direction pairs occupy 2,359,296 extra bytes per CPU or GPU copy of the parcel texture. The close view still traverses the local cells directly.

## The opposite bank

The street and rooftop views use one schedule of residential windows. Lime render, porcelain and brick have different bay sizes, head heights and sill levels. Where the opening is too wide for paired shutters, residents can draw a roller outside the frame. The household number sets the drop in both detail levels. At arm’s length a pair of tracks guides the fabric onto a bottom rail. The blue, ochre and faded flax tones come from each building’s fabric order. The lintel shades the upper courses, damp settles on the ground-storey masonry, and repairs to the fired pans follow the rows on the roof.

[Horizon sampling](../src/land/estate/horizon.js) measures the diffuse sky hidden by neighbouring buildings at four points on each wall. The five-ray quadrature spaces the directions uniformly in the sine of the azimuth. At each direction the highest visible roofline screens part of the sky. Integrating that projected area gives four 3-bit values, carried in the upper bits of the existing bay schedule. It costs 295,128 bytes of CPU storage and requires no additional texture. It approximates distant neighbours by their occupied volumes and does not resolve dormers or individual trees.

[Garden walks](../scripts/estate/waterfront.py) follow the crest behind the flood wall. Paving connects both sides of the bridge approach, then gives way to gravel under the western grove. The east route turns inland around an occupied property and resumes at the next right of way. Short terminal branches end at seats facing back along the path. The [north-bank guide](../src/land/estate/routes/sign.js) is a two-sided enamel plate on a bronze post. The seed and lettering use the public signs on Tamarind Quay.

The [promenade API](../src/land/estate/routes/promenade.js) reads the same packed spans as the street shader. Call `promenade(app, graph)` after loading the roads and civic fittings. It returns 15 ordered polylines and 177 walkable graph edges. Omit the graph to use only the physical survey. The 46 seat contacts use the exact local frames and elevations of the timber seats and café chairs. The crowd manager and the visitor’s seating action share those anchors.

## Viaduct walk

A [295 m inspection walk](../src/land/estate/yards/service.js) turns back on the 3.7 m shelf under the Express. The public street and the garden footpath are one storey below that shelf. The first ramp climbs 3.96 m from its western survey mark. Plan coordinates are along-track, across-track and height in metres, at 45 degrees to the cylinder chart. Each mitre has an exact inverse. The walls, handrails, gravel tread and walking support share this map. The [cross steps](../src/land/estate/yards/steps.js) lead from the lane above the market past pier EX 1022 to the upper houses. There are 52 risers across three flights. The final landing has a crossfall to meet the existing paving. The bordering homes, streets, terrain heights and rail coordinates stay in place.

Call `land.city.servicePath(app)` once after placement and before `woods.commit()`. Spread the returned masks into the meadow exclusion list. The walk registers walking surfaces through the ward deck index. The existing audio system hears gravel, concrete steps and the original garden paving on exit. The [three traction cupboards](../src/land/estate/yards/boxes.js) identify the piers they serve. The guide plates use the municipal enamel drawing code. [Contour planting](../src/land/estate/yards/planting.js) uses the shared pear and shrub meshes with an independent random stream. No new image or audio files are required.

[Handrails](../src/land/estate/yards/grip.js) follow eight runs of the walls and stairs. The 48 mm copper tubes turn down on a 74 mm centreline radius into sixteen bronze sockets. There are 284 supports including the sockets. On the packed mesh, upward ray tests found all 284 seated 5.70–6.35 mm into the coping or the upper tie. The exposed upper arc wears smooth between the splices. Less handled areas retain an oxidised finish. The end blocks carry the same masonry courses around the corners. [The finish shader](../src/land/estate/yards/cut.js) uses the existing enamel map and vertex colour. The tubing, screws and supports share the metal draw call.

The [approach profile](../src/land/estate/yards/threshold.js) lowers the old western datum by 70 mm and the eastern one by 51 mm. The tread continues 269 mm and 266 mm beyond those marks, respectively, and disappears into the existing path. The walking support follows whichever surface is higher in this overlap. A further 26,656 probes compared the packed gravel triangles with the rendered terrain model and the height beneath the player’s feet. The greatest mismatch was 4.61 mm on a curved section and 0.52 mm within 430 mm of either end. The buried edge was at least 2.42 mm below the adjoining terrain. The patterned drain strip is flush with the adjacent compacted gravel. The slots are a material detail. No cut in the collision surface is needed.

The route check uses the live collision registry and `world.support`. Each pass checked 128,058 standing positions and found zero unresolved steps and zero body corrections. The measured maximum running grade along the main walk was 7.070%. The largest discrete rise on the crossing was 146.42 mm. Twenty-four runs steered the actual player along the treads and both approaches at walking and running speed in both directions, including turns onto the stairs. The runs at 30 and 60 Hz covered 1.606 km in total without stalling. The four survey marks are 23–164 mm from an adjoining road, stone path or gravel track. Both extended ramp ends overlap the adjoining surfaces. The planted contour has 26 flowering pears and 521 shrubs. A conservative 12.9 m by 6.34 m envelope beneath rail top has a minimum 2.37 m vertical margin to their bounding crowns. The wall, tread and metal meshes use 2,424,048 bytes of attributes and indices before driver allocation. The three enamel labels reuse the existing wayfinding artwork and fonts.

## Ground records

| Shipped file | Bytes | Use |
| --- | ---: | --- |
| `steps.bin` | 388,750 | 36,953 entrance spans serving 36,708 properties, 1,742 service lane segments and 180 spans on the garden walks |
| `plots.bin` | 458,988 | 34,951 boundary segments, 1,014 courts and 3,424 furniture sites |
| `privet.webp` | 574,306 | Procedural privet normal, pigment and surface relief |
| `pavilion.webp` | 179,854 | Visibility, indirect light and lantern return for the structural kit |

The remaining 52 buildings did not have a clear route under the packing and clearance rules. Ground planting uses 8,753 accepted garden sites and 6,800 [hillside trees](hillside.md), plus 244 specimens on the towers. The [fixed north bank planting plan](../src/land/estate/yards/bend.js) adds 12 pears and 273 shrubs in gaps between the original boundaries, outside paths and seating areas. The [extension along the frontage](../src/land/estate/yards/strand/flora.js) supplies another 28 pears, 17 planes, 4 pines and 283 shrubs. Together these plans place 617 plants. The taller riparian woodland is [surveyed separately](north-bank.md). The clipped beds and hedges use their own leaf geometry. Courtyards include 212 shade houses, 244 service shelters, 125 public hardstands, 167 planting beds and 266 front pads. The same spatial index supplies paving, clearance and exclusion for ground cover.

Each path segment is ten bytes little-endian. The first two bytes are kind and width in decimetres, followed by signed int16 endpoints `s0, z0, s1, z1` in thirds of a metre. Kind 5 uses set stone and 6 uses fine gravel. The court file starts with ASCII `AWP1`, then three unsigned little-endian 32-bit counts for edges, courts and furniture. Edges and courts use 12 bytes per record and furniture uses eight. See [grid.js](../src/land/estate/yards/grid.js) for the reader. Estate furniture entries in `land.city.amenities` carry `managed: true` because their barriers are already registered.

## Route graph

After public streets, building barriers and furniture have loaded, the transport manager may build the [optional graph](../src/land/estate/routes/index.js) once. It reads the existing street arrays and the eight ordinary bridge decks. The separate transfer court has its own circulation. A module worker builds the graph where available. The same code runs locally when workers are unavailable.

```js
import {createWaysGraph} from './src/land/estate/routes/index.js'
import {toXYZ} from './src/base/space.js'

const graph = await createWaysGraph(app)
const trips = graph.catalogue(0, 0, 1270, 'cycle', {
  count: 8, seed: 87, candidates: 127, loop: true
})
for (const trip of trips) {
  const pose = trip.sample(17.8, 0)
  const world = toXYZ(pose.s, pose.h, pose.z)
  console.log(trip.request, world, pose.yaw, pose.pitch, pose.steering)
}
```

The single component contains 146,117 nodes, 155,087 unique edges and 3,414.71 km of measured centreline. Positions resolve to 1/131072 m internally. The graph includes 20,726 intersections and 18,600 snapped joins. Topology takes 5,551,786 bytes and lazy length, grade and width arrays take 3,411,914 bytes.

- `nearby(s, z, radius, mode)` returns edge IDs ordered by proximity. `node(id)`, `edge(id)`, `links(nodeId, mode)` and `supports(edgeId, mode)` expose connectivity. Edges distinguish chart width, contracted physical width and available width after endpoint fitting. A bit mask lists permitted users.
- `tour(id, mode, {distance, seed, loop, reverse, attempts})` fits a route. Each corner needs room for the turning radius, vehicle body and available headroom. An impossible circuit returns `null`. The `catalogue` generator keeps trying other starts and suppresses excessive overlap. A successful `trip.request` can be replayed with `graph.tour(request.id, request.mode, request)`. Store trips between frames. The caller schedules traffic and handles interactions between moving actors.
- `trip.sample(metres, lateralMetres = 0, out = {})` wraps closed trips and clamps open ones. The result contains `s, z, h, yaw, pitch, curvature, steering, speedLimit, edge, kind, width, lateral, distance`. The contact is the foot position or rear axle midpoint. Local +Y points toward the axle of the habitat. Local +Z points forward and +X right at zero yaw. Positive pitch climbs. Signed curvature uses a 1.3 m baseline. Steering is `atan(wheelbase * curvature)`. Distance and speed are physical metres and metres per second. The requested lateral offset is limited to the verified corridor.

| Mode | Bit | Minimum physical width | Minimum turn radius | Maximum speed | Route classes |
| --- | ---: | ---: | ---: | ---: | --- |
| walk | 1 | .91 m | .31 m | 1.45 m/s | Public and private paths, except terminal stoops |
| cycle | 2 | 1.86 m | 3.8 m | 5.6 m/s | Public ways, including suitable shared footpaths and bridges |
| trike | 4 | 2.52 m | 4.8 m | 4.4 m/s | Motor streets |
| bus | 8 | 5.26 m | 7.68 m | 7.7 m/s | Wider motor streets, usually open trips |

## Regeneration and verification

Run from the project root after installing the Node dependencies and the Python environment described in [the network guide](network.md). Use Python 3.11, the pinned `scripts/network/requirements.txt`, and a C++17 compiler for the light bake. OpenMP is optional. These commands compare the result against the shipped data. Omit `--check` in the same order to rebuild all four assets. The first step writes the entrance spans and the third appends the lanes. The bake uses 160 directions per sample at 34 samples per metre, using the same geometry as the interactive shelter.

```sh
python scripts/estate/steps.py --check
python scripts/estate/gardens.py --check
python scripts/estate/plots.py --check
python scripts/estate/orchard.py --check
python scripts/estate/privet.py --check
python scripts/estate/pavilion.py --check
python scripts/estate/yard-clearance.py
node scripts/estate/physical.mjs
node scripts/estate/tectonics.mjs
node scripts/estate/roof-checks.mjs
node scripts/estate/soffits.mjs
node scripts/estate/fitting-budget.mjs
node scripts/estate/check-works.mjs
node scripts/estate/density.mjs
node scripts/estate/horizon.mjs
node scripts/estate/mirror-check.mjs
node scripts/estate/screen-checks.mjs
node scripts/estate/bay-budget.mjs
node scripts/estate/routes/verify.mjs --count 12
node scripts/estate/returns.mjs
```

The support checks use convex sections and test for a continuous connection to a foundation at every detail band. They do not simulate stress, fire loads or structural failure. The footprint checks found a minimum 195 mm margin to a lease boundary. A route audit across eight districts sampled 405,341 positions over 128.45 km, including 96 walking loops, 62 cycle loops, 18 trike loops and 68 open bus trips. It found no obstacle contacts, off-road samples or seam drift in this set.

With the development server at `http://127.0.0.1:5178/`, use the following commands for browser checks. Set `CHROME` to a local Chrome executable when required. The city profiler measures the district draw alone after warming the renderer. The camera test alternates the visitor camera with an unrestricted probe at the same transform. For two source revisions, `paired.mjs --control <old source> --prior <old assets> --override <new source> --plan <new assets>` uses two hot browser contexts and alternates which one draws first. The source directories contain the modules under `src/land/estate` and the asset directories contain the files under `public/estate`. The stream test times CPU updates. Full application captures, including the apartment, come from `world.mjs`.

```sh
node scripts/estate/world.mjs --output ../private/estate/main
node scripts/estate/world.mjs --touch --q 0 --width 832 --height 482 --output ../private/estate/touch
node scripts/estate/culling.mjs
node scripts/estate/shadow.mjs --count 38
node scripts/estate/profile.mjs --trees --roads --pair --count 38 --views upper,terraces,dawn,tower,spire,flight,grove,pavilion,door,shutters,shop,street,gable,night
node scripts/estate/stream.mjs
node scripts/estate/flux.mjs
node scripts/estate/routes/browser-checks.mjs
node scripts/estate/shore.mjs --paths --views open,across,near,front,street,night,guide,bower,cafe
node scripts/estate/service.mjs --views
node scripts/estate/service.mjs --touch --views
node scripts/estate/photometry.mjs
node tests/bank.mjs
```

The rails and walking surfaces are generated at startup. To reproduce the [viaduct geometry checks](../scripts/estate/returns.mjs), run `node scripts/estate/returns.mjs` from the project directory. It measures tube radii, normal continuity, winding, socket embedment and contact with the supporting structure. It also samples 303,800 points at the approaches. The [browser route check](../scripts/estate/service.mjs) samples the packed terrain and gravel mesh against the live player support and captures 18 fixed cameras with `--views`. Set `WORLD_URL` to the local Vite development server URL if it differs from the default.

To compare two revisions, first run the browser check with `OUT=../private/before` on the earlier revision for each device. On the later revision run the following commands. They verify that the shared camera poses, clock values, existing road links and plant positions agree. They write `pair.png` in each output subdirectory with the previous view on the left. The rows show the east approach, the upper landing and the bend.

```sh
OUT=../private/after COMPARE=../private/before node scripts/estate/service.mjs --views
OUT=../private/after COMPARE=../private/before node scripts/estate/service.mjs --touch --views
```

For the morning route, `node scripts/estate/paired.mjs --views waterfront --count 25 --control <prior source> --prior <prior assets>` reproduces the 12 poses from [the waterfront stations](../scripts/estate/stations.mjs). The renderer uses the current working tree for the second draw. It discards the first ten frames after a camera change. Add `--cut` to include the viaduct walk and `--count 28` for the later window-reflection timing. A direct comparison needs two copies of `src/land/estate`, one for the earlier source and one in the project.

The screen audit examined 679,423 eligible openings. It found 214,396 lowered rollers. The narrowest measured bottom-rail clearance to the sill was 160 mm. A separate comparison of 14,336 wall positions with 1,849,344 independent angular rays found mean absolute error 0.043 in the upper sky fraction, with 95% at or below 0.118.

[Bay capacity](../scripts/estate/bay-budget.mjs) bounds every horizontal bin at all four ranges, counting every occupied bay on a wall if any part of the wall could face the viewer. At the longest setting the upper bounds are 676 roller blinds, 877 shutters, 66 doors and 123 retaining panels. The corresponding capacities are 720, 920, 80 and 160, plus 80 porch hoods. A compact device keeps these same limits when the visitor switches quality. The revised allocations save 434,976 bytes on desktop and 5,088 bytes on compact settings for each CPU or GPU copy.

The before and after allocation checks used ten camera poses per tier. Draw, triangle and instance counts matched at both tiers. At tier 0 all 4,010,240 pixels matched exactly. At tier 2 a single byte step separated 19 of 20,736,000 pixels, within the 22 one-step differences in a repeat of the same build.

The roof audit checks 2,044,677 pieces across the three progressive fitting levels. It found all 12,408 handrail corners seated. The capacity test sums the possible fittings in each of 5,242,880 chart bins at four qualities, using the full altitude interval admitted by the near selector. The initial four stream runs included 48,384 camera positions and 24 tier changes, with no overflow in fittings, garden components or shadow casters.

The component measurements used Chrome on an NVIDIA GB10 with ANGLE OpenGL. During the initial commissioning run the 14 paired views at tier 2, 1920 × 1080, averaged 515,980 triangles and 17.5 calls for the camera, versus 871,922 triangles and 53.6 calls for the unrestricted probe. The means of the per-view GPU medians were 1.47 ms and 1.75 ms, respectively, with 38 samples per view and variant. These are city draw timings only. System load and other render passes affect frame times. The separate 55-view comparison at 736 × 414 checked 16,758,720 pixels with identical depth. Two colour samples at tier 2 and one at tier 0 differed by more than two byte levels.

A second comparison paired the prior streets and façades with the new promenade, blinds, sky integration and building finishes. Each value is the mean of 12 per-view GPU medians after 25 timed frames. The tighter packet allocations were applied after this run and do not change the submitted geometry. The tier 0 difference is too small to establish a speed change.

| Quality | Pixels | Previous city | Updated city | Updated triangles | Updated draw calls |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | 832 × 482 | 0.463 ms | 0.461 ms | 391,753 | 13.25 |
| 2 | 1920 × 1080 | 1.473 ms | 1.624 ms | 560,109 | 14.58 |
| 3 | 1920 × 1080 | 1.642 ms | 1.797 ms | 717,097 | 15.67 |

The balcony pose alone cost 1.803 ms on tier 2, up from 1.575 ms. These timings include the instanced homes, towers and yards. Terrain, trees, other neighbourhoods, portal reflections, shadow updates and camera processing are outside the measured pass.

The shadow check reads back the actual comparison texture around a hatch at seven solar positions. It skips the filter transition and checks the clearly lit and occluded regions against the projected solid. All 32,984 lit samples and 7,565 shaded samples agreed at both tested qualities. The five-view mean increase in median GPU time for the city shadow draw was 0.025 ms at tier 2 and 0.006 ms at tier 0. The touch captures used a browser viewport and emulated touch input on the same GPU.

The final paired run includes the Express walk, inspection galleries, new solar blinds and the additional pane reflections. Chrome used ANGLE OpenGL on the same NVIDIA GB10. Each value is the mean of 12 station medians, 28 timed frames per variant per station. The query encloses the city draw alone, including the three walk meshes, with the grove, terrain, municipal shadow update, lighting bake and camera processing outside the query. The compact frame size emulates a smaller display on the same GPU.

| Quality | Pixels | Earlier district | With walk and glazing | Updated triangles | Updated draw calls |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | 832 × 482 | 0.392 ms | 0.541 ms | 427,624 | 16.00 |
| 2 | 1920 × 1080 | 1.596 ms | 1.896 ms | 599,392 | 17.33 |
| 3 | 1920 × 1080 | 1.767 ms | 2.092 ms | 757,830 | 18.42 |

The tier 2 balcony measurement went from 1.813 to 2.183 ms for the district draw. A preliminary version tested every parcel along a 75 m reflected segment and took 2.657 ms at this station. Its own baseline was 1.836 ms. The final test keeps the full traversal for close-up panes. Building the direction table and new tower parts added about 0.10 s to the first district setup on this host. The compact run uses touch-scale resolution on desktop hardware.
