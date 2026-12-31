# Aster Works

Walk past the pear trees to the Moon Room. The cart under the roof still carries its empty shopping sack. The blue courier on the grass is carrying a small orchard parcel. Press the bronze button on the drinking fountain, then try the shaded bench facing the trees. A little farther out, look for the same workshop’s seed emblem on the postal trikes and collection cabinets.

## Construction studies

These photographs informed the original models. The street uses newly built geometry and lettering. No pixels from the studies are included.

* [Gazelle Grenoble](https://flyingdutchman.bike/products/gazelle-grenoble), [Altinnova parking stations](https://www.altinnova.com/en/products/cycle-parking-bike-racks-racks-and-cradles/electric-bike-charging-points/altao-parco-ebike/) and the [Ursus Jumbo stand](https://ursuscycling.com/products/jumbo-kickstand) informed the enclosed guards, shoe positions and twin folding legs. The freestanding courier shares its wheel, pannier and drive dimensions with the [Quay cycle fleet](cycles.md).
* The [Pashley ALECS](https://www.pashley.co.uk/products/alecs) and [Multi-Trike concept](https://www.pashley.co.uk/blogs/pashley/innovative-chain-less-multi-trike-cargo-concept) informed the compact rear deck, independent wheel guards and large door markings. One van carries a locked insulated box. Another has screw-fastened boards and a waxed cover drawn down by webbing.
* [Andersen shopping trolleys](https://www.shopping-trolley.ch/en/collections/andersen-shopping-trolley-scala-shopper/products/andersen-shopping-trolley-scala-shopper-jella-blue) have a telescoping handle, a stiff tray and a soft bag that tapers as its top folds in. A gusseted canvas shell carries a separately sewn outside pocket. The straps bridge the creases under tension.
* The [Vestre URBAN bench](https://www.vestre.com/products/seating/urban-benk) and [KONG seat](https://www.vestre.com/us/products/seating/kong-seat) informed the gap between slats, eased end grain, setback steel legs and accessible height. The [Fermob bistro chair](https://www.francecorner.com/21939-fermob-bistro-folding-chair-wood-and-metal-25-colors.html) suggested slim folding stock, pivots and rubber ferrules. The [HVILAN bollard](https://www.vestre.com/uk/products/bollard-guard-and-wall/hvilan-bollard) suggested the collar under the turned cap.
* [Barcelona’s public fountain inventory, page 15](https://www.catedraaigua.cat/wp-content/uploads/2025/02/20250124_fonts_publiques_bcn_Vfinal.pdf#page=15) and [Atlantida](https://www.urbidermis.com/urban-furniture/atlantida/) informed the glaze inside the stone bowl, exposed drain, brass sleeve and the contrast between handled and oxidized metal.
* The [BLOC](https://www.vestre.com/products/litter-bins/bloc-recycle) and [URBAN](https://www.vestre.com/products/litter-bins/urban-recycle) recycling stations have recessed folds and protective lips. All three openings here lead into enclosed chutes. An [InPost cabinet survey, page 4](https://docs.planning.org.uk/20241002/23/SKFD0NCYGGE00/dyo521cwb2v38alf.pdf#page=4) informed the unequal door heights, rain hood and hand-level collection screen.

## Placing objects

`src/civic/index.js` exports `createCivic(app,{sites,cycles})`, `civicFrame`, `civicBarrier`, `civicFootprints`, `civicSeats` and `civicTap`. Await the factory once. The application supplies the shared depot, light rig, barriers, renderer scene, camera and settings. The default cycles factory comes from the garden. `src/quay/common.js` installs the tap and seat interactions on the same local frames. The lockers, bins and cart are scenery.

### Borrowing bicycles

Face a parked bicycle and press **E** to ride it. Press **E** again to leave it where you stop. Each bicycle keeps its paint, cargo and location for the rest of the session. **B** calls a separate personal bicycle.

The current inventory includes 476 docked and 605 freestanding bicycles. [Parking](../src/riding/parking.js) measures each bicycle from its installed front axle, splits the rack collider into charging hardware and occupied bays, and removes a borrowed bicycle from all detail levels. The [exit test](../src/riding/access.js) checks clearance for the visitor and the bicycle. At the mill, the courtyard fence leaves little space behind the rear wheel, so the bicycle turns through a vacant side bay.

### Site dimensions

| Site kind | Reserved width × depth × height, metres |
| --- | --- |
| `bicycle` | 2.00 × 0.82 × 1.18 |
| `rack` | 2.58 × 2.08 × 1.18 |
| `cart` | 0.56 × 0.48 × 1.14 |
| `fountain` | 0.82 × 0.84 × 1.38 |
| `recycle` | 1.62 × 0.78 × 1.33 |
| `parcel` | 1.84 × 0.68 × 1.96 |
| `bench` | 1.95 × 0.74 × 0.94 |
| `bollard` | 0.22 × 0.22 × 0.88 |
| `cafe` | 2.08 × 1.10 × 0.93 |

Each entry can specify `{kind,s,z,h,yaw,seed,slopeX,slopeZ,managed,frame}`. Supply arc distance `s`, axial distance `z` and optional height `h` in metres. Place the origin at the foot of the object, with +Z facing the visitor. Positive yaw turns +Z toward +X. The grade parameters are the derivatives of height along the cylinder’s arc and axis. The frame applies this tangent plane before turning. For raised decks supply the original `Frame` as `frame`. The explicit transform takes precedence over the surveyed slope and preserves the construction plane. Keep the scalar coordinates for site lookup. For a site whose barriers are already registered, pass `managed:true`. Optional `vehicles:[0,null,3]` parks two bicycles in the three-bay stand. The lone courier accepts `load:true` and `direction:1` reverses its parking direction.

Estate placements in `app.land.city.amenities` use the same [terrain sampler](../src/understory/habitat.js) as the plants. At higher elevations the terrain’s half-precision samples may be several centimetres below the full-precision design grade. During installation a least-squares fit aligns the rigid assembly with 4–18 points on its physical supports. A 0.29 mm bedding allowance covers rounding of the instance matrices. The shadow plane follows the top of the bedding. The fitted transform is keyed to the original site object so seat, valve and flow calculations all use the same installed frame. The survey retains its original dimensions when a bicycle leaves. The collision grid tracks which bays are occupied.

Use `manager.update(camera,dt)` once per frame and `manager.setQuality(n)` for tiers 0 through 3. `manager.stats` exposes nearby cells, visible installations, instance count, tiers, batches, updated buffers and submitted triangles. A bench or café has two seated anchors in `civicSeats[kind]`, each in `[x,y,z,yaw]` order with the seat 450 mm above the ground. Use `civicFrame(site).offset(...anchor)` for the contact transform.

`manager.pour(site)` starts the 4.2 second fountain cycle. A spring plunger travels 6.7 mm. The water inherits the nozzle’s inertial velocity, accelerates relative to the rotating chart, narrows with increasing speed, and reaches the drain in about 190 ms. On a level street at the datum the cross-drift is 3.42 mm. The shader traces an entrance and exit ray through a round jet or small detached droplet at a refractive index of 1.333. The local probe approximates transmitted radiance with some background retained to limit close-range parallax errors.

## Moving vehicles

`src/civic/ride.js` exports `createRide(cycles,{depot,index,trike,compact,saddleDrop,load})` and `rideDimensions`. The asynchronous factory returns `{body,drive,setQuality,skeleton,dimensions,headlight,dispose}`. A bicycle draws once per pass, a trike twice. Place the model inside a +Z-facing actor with `body.rotation.y=Math.PI` and `body.position.z=dimensions.wheelbase`. This puts the actor origin under the rear axle. For rider fitting the native cycle still faces −Z with the front axle above the origin. Colour index wraps at six. Set `trike:true` with `load:'harvest'` or `load:'freight'` to override its default load.

* The bicycle wheelbase is 1.14 m and the width allowance 0.66 m. The trike is 2.335 × 0.89 m on a 1.49 m wheelbase. Its 55–406 rear tyres have a loaded radius of 259 mm, with their centres 726 mm apart.
* `drive({spin,crank,steer,rightPitch,leftPitch,saddleDrop,coverage,frontSpin,yawTotal,lamps})` accepts absolute values. Angles are in radians. Negative spin and crank are forward, the right pedal starts at the top, negative pedal pitch lowers the toe and positive steering turns left. Saddle drop is 0–55 mm, passed in metres. The steering axis passes through `[0,.742,.168]` in the direction `[0,1,.364]`.
* Set `spin` to negative rear travel divided by the 350 mm rolling radius. `frontSpin` can use the longer track of the steered wheel. `yawTotal` is the unwrapped heading change about +Y for the trike differential. With uniform scaling divide travel by the scale before computing spin. Keep heading angles unchanged. The 50/22 pulley ratio sets the return pulley and belt travel. The material restores the flattened tyre patch after wheel rotation. `coverage` controls the distance fade from 1 to 0. The traffic system controls range and rider motion.
* `lamps` controls the luminous surfaces from 0 to 1. Tail lamps, upper box markers and the headlamp have separate emission masks. `headlight` supplies a local `position`, a unit `beam` vector pitched down by 9.5° and a `bone` index. Transform this point and direction by `skeleton.bones[bone].matrixWorld` and then `body.matrixWorld`. The lamp under the market basket follows the fork, while the courier lamp sits on a fixed bracket. The residents system projects the forward pool of light onto the road.
* The 12 joint matrices carry rigid assemblies. The front wheel turns about the inclined steering axis, with compression along the same axis to retain contact as the wheel leans. The pedals pivot on their own shafts. Rear trike shafts advance by the centre travel plus or minus the half-track times accumulated heading, so the inner wheel turns more slowly. Paint variants share the same joint and position buffers. Call `dispose()` on the returned rig when retiring it permanently. The shared geometry belongs to the fleet.

## Surfaces and shadows

The close assemblies include actual rebates for the sorting chutes, a depressed drain and brass outlet on the fountain, fasteners beneath the chair frames and a creased outside pocket on the shopping cart. The 1,024 px atlases combine stone, enamel, metal, timber, canvas and printed signage. Colour uses sRGB. Normal direction, roughness and metalness use linear data. Variation follows contact and exposure, including warmer polished brass at the button, oxidation at the pipe shoulder, waterline staining in the basin and traces of kerb spray on low metal panels.

The offline bake casts 56, 26 or 14 cosine-weighted rays per vertex out to 331 mm for the close, street and distant meshes. A separate 192 × 192 contact map per shape integrates the first blocker in 144 directions out to 803 mm. The generator checks each shape against 1,728 independent BVH intersections within 0.2 mm. These maps supply short-range occlusion. The street rig supplies sun, shadow, reflection and district illumination. A shared bicycle ground map uses the courier wheel and guard profile for both models. Moving residents have their own contact treatment.

The runtime groups sites into 78 m cells in curved world coordinates. It rejects distant cells, checks each nearby placement against the view and selects among three mesh levels, with a fourth for fixed bicycles and chargers. Hysteresis avoids switching repeatedly near a threshold. Close casters behind the viewer stay available for reflections and shadows. A cycle fully outside the expanded frustum skips its finest level. Each batch keeps stable instance slots and updates only changed buffers. An unchanged view reuses the previous batches unless a fountain is active or the quality changes.

## Measurements

The WebGL 2 trial used headless Chrome on an NVIDIA GB10. Each position had ten warm-up pairs, then 56 measured frame pairs alternating between the enabled test group and bare paving. A one-pixel readback forced GPU completion on each frame. The rig used the project film pass and precomputed the view’s reflection and shadow resources before timing. The traffic pass exercised 12 bicycles and four tricycles without riders.

| View | 1,456 × 910 tier 3, added median / p90 | 844 × 528 tier 1, added median / p90 |
| --- | ---: | ---: |
| Two bicycles at the charging rail | 0.40 / 0.90 ms | 0.20 / 0.50 ms |
| Facing away from that rail | 0.20 / 0.50 ms | 0.10 / 0.50 ms |
| Same rail from 8.33 m | 0.30 / 0.70 ms | 0.10 / 0.50 ms |
| Street furniture from 27 m | 0.10 / 0.30 ms | 0.00 / 0.30 ms |
| Sixteen moving vehicles | 0.90 / 1.40 ms | 0.50 / 0.80 ms |

These are isolated incremental timings. The smaller viewport used touch emulation on the same GPU. The last digit reflects rounding and small deltas can fall below timer resolution. In a paired development test the offscreen cycle change reduced submitted triangles in the rear-facing parking view from 225,518 to 69,264. The final model with the revised fork uses 69,732 in that view.

A second trial used the live application. At 3,560 street placements in 1,404 cells the tier 2 mean per sampled position was 5.11 batches and 31,047 triangles. The largest submissions were 21 batches and 301,010 triangles. Tier 0 averaged 4.03 batches and 17,244 triangles with maxima of 16 and 285,642. Timing 5,760 updates in blocks of 160 gave median CPU costs of 0.009 and 0.008 ms per view respectively, excluding camera preparation and rendering. These costs vary as the district grows.

The five new files in `public/civic` total 405,975 bytes before transfer compression. The shared cycle library uses 8,187,724 bytes of vertex, index and instance data in the test configuration. The complete static catalogue and initial pool allocations add 3,655,020 bytes. All moving bike variants add 5,579,560 bytes and both trike loads across six colours add 3,108,996 bytes. This 20,531,300 byte estimate excludes extra pool pages, textures, bone matrices, driver overhead and CPU objects.

## Physical checks

* The construction audit covers 39 assembly and level combinations. It tests finite triangles, consistent winding, matching lighting data, seat contact, open chutes, foot placement, valve travel and the cylindrical tangent frame across the chart seam. Maximum steering and saddle adjustment sweeps gave minimum gaps of 4.89 mm from basket to head tube, 6.80 mm from lamp to fork and 67.86 mm from saddle to rack.
* Turning and rolling tests evaluate pedal position and pitch on both sides, tyre compression, the rear differential across scaled riders, independent joint state, shared geometry and all three light masks. The browser projects the source through the steered fork and reads nine display pixels at the lamp face. Matching dusk views measured code values of 252 lit and 138 unlit on desktop, 250 and 136 in the smaller view.
* The live street exercise opens the valves at the Moon Room and the highest estate fountain, checks automatic shutoff, sits at a bench and stands back up. It checks the browser and WebGL error queues, verifies the asset requests, checks for stale cycle lighting and then surveys all placements. It moves the camera directly between the test locations.

The [independent contact calculation](../scripts/civic/contacts.mjs) decodes the elevation data and intersects actual close-mesh support vertices with the two triangles of each nearby terrain cell. It follows the finest local terrain subdivision at the visitor’s position. Of 3,400 estate placements, 190 initially had every contact more than 10 mm above the terrain. After fitting, all had contact. Across 146,818 distinct samples the largest upward error fell from 67.15 to 0.424 mm. Maximum bedding depth was 8.34 mm. Across all 213 estate fountains the stream centre struck within 24.27 mm of the drain centre, inside the 38 mm opening radius. Five repeat installations of the complete estate in Chrome took a median 7.5 ms, including yields to the event loop.

A separate audit checked 155 Quay furnishings against the original construction planes of their raised platforms. The largest absolute error was 0.00054 mm over 5,816 distinct support samples in the stored instance transforms. This checks alignment to the design plane. Hardware vertex processing and depth tests introduce additional rounding. All seven fountains on those platforms struck within 16.57 mm of their drain centres. The remaining five objects in the old seed garden contributed 136 samples against the grass or Moon Room floor. Each was within 0.13 mm of its support, bringing the entire survey to 152,770 samples.

## Reproduction

Use the project Node dependencies, Python with NumPy, SciPy and Pillow, and the Debian `fonts-urw-base35` package for the material atlas. Build the [building](surfaces.md) and [outdoor](fieldmats.md) maps first if they are missing. The installed runtime files need no generation step. From the source root run

```sh
python3 -m venv ../civic-tools
../civic-tools/bin/python -m pip install -r scripts/surfaces/requirements.txt scipy==1.17.1
../civic-tools/bin/python scripts/civic/atlas.py
node scripts/civic/joints.mjs
node scripts/civic/bake.mjs
PYTHON=../civic-tools/bin/python node scripts/civic/paving.mjs
node scripts/civic/joints.mjs --check
node --test tests/civic.test.mjs
node --test tests/riding-parking.test.mjs
node scripts/civic/verify.mjs
node scripts/civic/storage.mjs
```

If the shared bicycle meshes change, also follow the [cycle and workshop cache instructions](cycles.md#reproduction-and-checks). Start `npm run dev -- --port 5178` in one terminal. With Chrome available, run the browser tests in another. `CHROME` selects the executable and `CIVIC_URL` selects a development server. `CIVIC_VIEWS` can limit the isolated captures to a comma-separated list of names.

```sh
for test in inspect motion profile journey
do
  CIVIC_DIR="../civic-check/$test" node "scripts/civic/$test.mjs"
  CIVIC_DIR="../civic-check/$test-touch" node "scripts/civic/$test.mjs" --mobile
done
```

The parking survey runs its own local server. `node tests/riding-world.mjs` checks a walking approach, pickup and dismount space for every bicycle in the loaded city. It then rides the mill bicycle using keyboard input. After `npm run build`, `node tests/riding-world.mjs dist` repeats the mill ride on the production bundle.

## Credits

The geometry, labels, icon drawings and assembly scripts were made for this experience. The seed emblem follows [the Quay’s signage](../src/quay/wayfinding.js). The [cycle library](cycles.md#sources-and-rights) supplies the shared frames and parking hardware. The following texture inputs are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

* The [architectural library](surfaces.md) supplies Jenelle van Heerden’s [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01), [Rough Linen](https://polyhaven.com/a/rough_linen) by colormass and Rico Cilliers, [Concrete Wall 009](https://polyhaven.com/a/concrete_wall_009) by Charlotte Baglioni and ambientCG’s [Metal 009](https://ambientcg.com/a/Metal009).
* The [street library](fieldmats.md) supplies Rob Tuytel’s [Floor Tiles 02](https://polyhaven.com/a/floor_tiles_02) and [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate).

Printed labels use [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts) Nimbus Sans Regular and Bold and Nimbus Mono PS Bold. The Debian package credits URW Software and URW++ Design & Development under the GNU AGPL v3 with a font exception. Only rasterized lettering is included in this atlas.
