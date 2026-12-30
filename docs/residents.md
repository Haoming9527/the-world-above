# The people of Tamarind Quay

At the East Gate, Mei recognizes Lian and raises one hand. An orchard pencil rides in her apron. The strap ends turn in under the belt, and the turned brim of her hat shades her eyes when she looks up. In the archive, two readers follow a recovered gauge record. Look for the workshop's two wheels and the nursery's grafted cutting embroidered on the staff aprons.

## Working with the cast

[The descriptions](../scripts/residents/wardrobe.py) define eight fictional adults, their faces, clothing and builds. Individual residents vary in stature, proportions, complexion, hair, fabric dye, cadence, gaze and manner of standing. The actor number is a persistent key. Its remainder modulo eight picks a fitted body. Reserve the named staff and guest IDs for their existing roles.

| Body | Name | Clothing or role |
| --- | --- | --- |
| 0 | Nilo | Casual tailoring, archive reader 56 |
| 1 | Sena | Fisherman's knit, ankle boots, hoops, café guest 1 |
| 2 | Arin | Polo shirt, newsboy cap, cargo trousers, optical glasses |
| 3 | Tali | Striped shirt and satchel, café 3, workshop 51 |
| 4 | Mal | Workwear, watch, workshop visitor 52 |
| 5 | Leena | Double-breasted suit, glasses, café 5, nursery 53 |
| 6 | Ezra | Short curls, soft tailoring, café 6, nursery visitor 54 |
| 7 | Yara | Tucked tee and loose trousers, archive reader 55, the fit used for Mei 63 |

The renderer lives in [src/residents](../src/residents/index.js). Street movement, visitor schedules, obstruction logic and the train timetable live with their callers. Supply the garden's cycle factory to enable riders.

```js
const people = await createResidents({ depot, rig, shadows, civic, cycles, survey, quality })
scene.add(people.group)
const pedestrian = { id: 22, s: 0.71, h: 0.11, z: -18.29, yaw: 0, walk: 1, travel: 0 }
const pace = people.describe(pedestrian.id)
function frame(dt, elapsed) {
  pedestrian.travel += pace.speed * dt
  pedestrian.z += pace.speed * dt
  people.update(camera, elapsed, [pedestrian])
}
```

Update the camera's world and projection matrices first. Coordinates and distances use metres. Time uses seconds and angles use radians. Set quality with `people.setQuality(tier)` and release the renderer with `people.dispose()`. Each call to `describe(id)` returns the style, standing height, preferred speed, stride length, starting phase and fitted bicycle scale (`bikeFrame`). The phase is a fraction of the two-step cycle and also synchronizes footsteps.

| Field | Meaning |
| --- | --- |
| `s, h, z, yaw` | Rim distance, ground height and axial distance. Forward at yaw zero is +Z. A positive turn goes toward +X. |
| `matrix` | Optional Three.js world matrix in place of the rim pose. Place the origin on the support plane under the hips. |
| `walk, travel` | Walking weight from 0 to 1 and cumulative distance. Fade the walk weight when stopping. |
| `seat, bench` | Sitting fraction and whether the origin stays fixed at the seat. The reference cushion is 450 mm above the floor. |
| `carriage, bore` | A supplied matrix and full seat default to a train passenger. Explicitly set carriage false for stores and the archive. Bore interpolates from open railway at 0 to tunnel at 1. |
| `service, converse` | Use the fitted work clothes and station gestures, or the standing and seated conversation clips. |
| `greet` | For Mei in service clothes, approach from 0 to 1. A single 1.87 s wave starts above 0.26 and rearms below 0.04. Keep 0.68 m clear around her. |
| `replyAge` | For Mei in service clothes, seconds from the start of her breath. Use −1 when silent. The face returns to rest at 1.689 s. |
| `cycle` | Supply `{ speed, curvature, index, trike }`. Distance measures the rear axle midpoint. Curvature is signed radians per metre, index selects the paint and body. Optional actor `pitch` is positive uphill. |

For a sit transition set `bench: true` and animate `seat` from 0 to 1 over about 1.65 s. Allow about 1.45 s for the reverse. The torso moves 340 mm forward during the rise. The leg clips compensate for that motion. Reserve 180 mm behind the seat origin and 700 mm ahead. Fixed seats, counter contacts and riding keep the surveyed heights. Only the promenade set from 8 through 50 gets the additional free-standing height variation.

## Construction and light

The build reads the mesh, joints and shape targets as data. It fits whole outfits, removes covered skin, resamples cuffs and shirt edges, and bends the panels across each elbow and knee. A separate chart holds each exposed portrait. Lips, lids and brows have independent displacements. Compressed target normals turn with the moving features. Facial roughness and the square root of positive local curvature occupy two nibbles in a free joint byte. The renderer integrates a wider red diffuse response around curved skin, measures the path through the ears and checks illumination on the opposite surface. The film over the iris has its own normal, and the pupil contracts with daylight.

Hair uses fitted shells, tapered locks, individual silhouette curls and fine hairs at the temples. The hair direction comes from a structure tensor over the fitted texture. Its doubled angle remains continuous through a half-turn. Highlights follow that direction. The near shader resolves finer strands, curl relief, pores and yarn slubs when a pixel is smaller than those details. The fabric charts retain the original stitch and fold contrast under a change of dye.

The neutral body's ambient visibility uses 256 samples per vertex. A curled hand carries different visibility and surface normals from an open hand or a handlebar grip. In the shops, ten survey stations each have six directions at three heights. Each direction has RGB responses for overhead light, four solar positions and the lamps. The archive adds 20 page samples and 24 arm samples. These use the same local geometry as each room and 32,768 samples with four bounces. Passenger lighting follows the cabin's local up vector and transitions to a warmer field inside the tunnel.

The renderer combines the street's light volume, the live reflection cube, the distant architectural shadow and the nearby moving shadow. A filtered shadow lookup on resolved skin suppresses stripes from narrow forms such as the hat brim. Beyond the detailed shadow region, the projected silhouette follows the light and the length of each limb through the actor’s coverage fade. The projection follows the Spindle crown and north landing, respects the edges of the ferry deck and uses the elevation texture on surveyed ground. Each point is projected back along the solar ray after elevation correction. A single GGX estimate per cast includes the sunlight that a walker blocks near the grazing reflection on the decking.

[Pedestrian contact](../src/residents/shadows.js) estimates how much of the diffuse sky each moving body hides from the pavement. It fits heel and toe centres to the decoded shoes. Separate ankle and toe transforms carry them through each step, with the recorded minimum height limiting contact during the swing. The shader combines the projected solid angles of those forms, the legs and the trunk. At grazing angles it averages three samples across a pixel. The street shadow map reduces the diffuse share in direct sunlight. Riders, seats, staff and passengers retain their fitted contacts.

For a walker with a `footing(s,z)` function, probes 319 mm from the body centre find the grade of the support. The lower body follows this tangent. The head, torso and arms counter-rotate at the moving hip centre, with a slight uphill lean. `node --test tests/commute.test.mjs` verifies planted feet, hip position, arm separation and coverage at full scale.

The diffuse contact approximation uses a local support plane and an evenly lit hemisphere. It cannot follow small kerbs or resolve individual nearby lamps. With the development server at port 5178, `node tests/shoe-light.mjs` checks the WebGL pass against 256 cosine-weighted rays per point through the deformed walking mesh. It samples 5,120 points across eight bodies and eight phases. The reference treats cutout geometry as opaque. Set `WORLD_URL` for another server.

## Movement and fit

The gait uses 80 sampled poses with a 61.25% stance interval, heel loading, toe rollover, alternating hip height and counter-rotation through the shoulders. The distance clock survives culling. Each fit has 32 standing poses, a 24-interval sit transition and 32 seated poses plus its work, reading or conversation movements. The archive actors look along a line before returning to its start. Breathing, saccades and blinks use separate clocks. A blink closes over 65 ms, pauses for 10 ms and opens over 133 ms. A visitor can draw a staff member's attention. The renderer recovers each eye centre from the tear film displacements, aims the head around the neck joint, then computes the small remaining rotation for each eye. The two eyes converge on a visitor, a line on the archive sheet or a work surface. Signed whole numbers in the gaze attribute store half the angle difference between the eyes. The fractional parts carry the average. This fits in the original two floats. When the staff glance down they check the breakfast tray, pears, repair log or nursery stock.

When the Moon Room bell catches her attention, Mei [turns in two steps](../src/residents/turn.js). The shoulders lead, the inside shoe lifts, then the other foot follows as the weight transfers. The feet and their contact shadows stay in the original ground frame. This avoids rotating the loaded tread through her slightly different width scale. Both legs use the fitted thigh and calf lengths. The return step anticipates the gentle sway of the standing clip. A second chime can hold her attention without reversing a shoe that's already moving.

The service apron flares at each hip. At rest Mei opens her left shoulder by 5.8° and her right by 2.3° to keep the relaxed fingers clear of its side edges. The arms move slightly farther out during the weight transfer. As she raises a hand, the correction fades so the wave keeps its original arc. The turn check also tests triangle contact at the fingers and forearms through the standing, stepping and greeting poses.

Mei's [whistle](../src/residents/whistle.js) draws the corners inward, brings the lower lip slightly farther forward than the upper lip and opens a small passage between them. Her eyelids narrow gently and still close fully in a blink. She holds the lip shape across the pause between the first note at 0.086–0.614 s and the second at 0.843–1.543 s. The pose uses time from the garden, so looking away cannot restart a note.

On the nearest tier, the answer uses its own index list on the same fitted body. The inner mouth follows every sample of the outer lip along the UV cut. Long edges that cross the opening split into shorter ones. Both charts share movement and shading normals. The original four index lists still draw every other pose and person. The extra positions and normals occupy 45,056 bytes in the existing grip texture. Colour and shadow passes read the same deformation.

The orchard bib follows cross sections of the actual shirt. Shoulder tapes inherit the skinning weights at their contacts. The trouser waistband narrows at the flanks. On the walk to the gate either thigh can lift the apron. The vertex shader bends the skirt near the advancing knee and sends a fraction of the lift across to the other side. It transforms the normal with the inverse transpose of that bend. The pocket and pencil stay together.

[Cycle geometry](cycles.md) and the [moving chassis](civic.md) share their dimensions with [the rider solver](../scripts/residents/cycling.py). Standard wheelbases are 1.14 and 1.49 m. Frames scale between 0.901 and 1.0 and the seat post can lower by 55 mm. One 170 mm crank, the 50-to-22 chain ratio, the tyre contact and the actual contact points on the bars determine the rider's pose. The build fits 48 crank positions, 13 steering positions and 17 stages of foot placement. A 2 mm survey of the leather shapes the loaded trousers. A cyclist banks with the frame in a turn. The cargo trike stays upright. The left foot lands as a bicycle stops. A trike can keep both feet on the pedals. The front wheel follows its longer path in a turn. The two trike rear wheels follow the differential. The fork lamp steers with the handlebar. Its beam uses the transformed lens, incidence angle and range to illuminate the road.

## Rendering budget

One compressed 24-byte vertex stream per body supplies four progressively simplified index lists. The browser reads meshoptimizer data and delta-compressed pose samples from a gzip stream. A dual quaternion palette holds 22 joints per resident. The shader indexes its row in a 44 × 384 floating point texture. Coordinates relative to the eye go to the projection matrix to limit jitter far around the rim. The world matrices still drive light and shadow coordinates. The glasses and their individual lenses use the same head transform.

| Quality | Walker detail distances in metres | Interior and fixed limit | Local street limit | Cycle limit |
| --- | --- | --- | --- | --- |
| 0 | 5.6, 12, 28 | 113 | 424 | 181 |
| 1 | 7, 17, 38 | 150 | 451 | 201 |
| 2 | 8.7, 23, 51 | 207 | 517 | 230 |
| 3 | 11, 28, 66 | 277 | 581 | 268 |

The regional walking limit is 316 m. This keeps the fade inside the 369 m streaming radius during a 27 m reload interval. At a lens-adjusted distance of 78 m, [the outdoor shader](../src/residents/street.js) keeps the coarsest fitted mesh, all four skin weights, clothing and individual dyes. It uses a filtered diffuse lookup with the full lighting model and omits subpixel facial and fibre work. The eight outdoor patterns share one pose texture.

A long lens extends the detailed tiers. The outer 15.4% of draw range uses a screen-space coverage fade shared with the chassis. A pool holds 12 bicycles and four trikes. The 384-row limit applies after distance, frustum and shadow selection. Prioritize nearby actors in the input if a scene can exceed those limits.

On a narrow lock of hair, a single covered sample can fall far from the texture coordinate at the pixel centre. Colour, normal and shadow lookups use a covered point. A limit on the texture footprint keeps the filter within the chart padding. With the development server at port 5178, `node tests/hair-atlas.mjs` checks the pigment on moving strands before the scene lighting and film pass. Set `WORLD_URL` for another server.

The two WebP charts occupy roughly 100 MiB decoded as RGBA with mipmaps on desktop. The compact loader requests 1536 × 1440 and 768 × 720 bitmaps, about 14.1 MiB with mipmaps. Browsers without bitmap resizing retain the original images. Compact vertex normals use normalized signed bytes, saving about another 1.6 MiB. This choice follows the loading profile. A live quality change switches geometry and shadows.


### Timing the resident renderer

```sh
node scripts/residents/bench.mjs '{"directory":"../work/day","frames":240,"warm":60,"groups":["empty","near","far","both","fleet","traffic"]}'
node scripts/residents/bench.mjs '{"directory":"../work/small","width":390,"height":844,"touch":true,"quality":0,"frames":240,"warm":60,"groups":["empty","near","far","both","fleet","traffic"]}'
node scripts/residents/bench.mjs '{"directory":"../work/night","hour":22.3,"frames":240,"warm":60,"groups":["empty","traffic"]}'
```

Chrome 159.0.8154.112, WebGL2 through ANGLE via NVIDIA GB10 OpenGL 4.5.0, Linux arm64. This isolated fixture renders the cast, moving cycles, concrete ground, shadows and the film pass. It omits the buildings and route simulation. All 240 disjoint timer queries returned after 60 warmup frames per case. Frame submission ran uncapped. Times include the empty scene cost. The 390 × 844 test used the compact profile with touch emulation on the same computer. It gives no physical handset frame rate.

| Daytime workload | 1920 × 1080 tier 2 GPU median / p95 in ms | 390 × 844 tier 0 GPU median / p95 in ms |
| --- | --- | --- |
| Empty | 2.20 / 5.00 | 0.27 / 0.95 |
| 30 nearby | 3.83 / 5.11 | 0.85 / 1.71 |
| 150 distant | 2.38 / 3.39 | 0.50 / 1.41 |
| All 180 walkers | 4.29 / 7.59 | 1.07 / 1.97 |
| 16 cyclists | 2.62 / 5.63 | 0.65 / 1.51 |
| All 196 | 4.92 / 6.04 | 1.35 / 2.43 |

With 196 actors the desktop median was 84 draws and 1,348,518 triangles. The compact median was 79 draws and 679,570 triangles. CPU update time was 0.4 and 0.2 ms respectively. At 22.3 hours, with lamps lit and without the solar shadow, desktop GPU median and p95 were 4.61 and 6.28 ms. Timer noise and other GPU work affect small differences between samples.

The compact test spaces distant rows 5.56 m apart to keep the whole group inside its 113 m range. The desktop uses 7.4 m. In an earlier comparison at the same 7.4 m spacing, the compact profile drew a median 156 walkers. Using a coarser caster for the 28 mm shadow texels reduced total triangles from 707,192 to 473,847, with the same 49 draws. GPU median fell from 1.06 to 0.57 ms.

## Rebuilding

The 5,250,712-byte public resident package comprises `quay.bin` for geometry, pose samples and light probes, `cloth.webp` for colour and cutouts, and `weave.webp` for tangent detail. The installed site uses these files directly. Only a rebuild needs the source archives. Their hashes are pinned in [library.py](../scripts/residents/library.py). The generator downloads them on the first build and checks the pack manifest for every included asset. It also writes `layout.json` and the upstream `credits.json` to the work directory.

Start in the site directory with the project's Node dependencies installed. This build used Node 24.15, Three.js 0.188.0, meshoptimizer 1.3.0, Python 3.11.15, NumPy 2.4.6, SciPy 1.17.1, Pillow 13.0.0 and OpenCV 5.1.0. [Light transport](../scripts/transport/README.md) builds with C++17. On a machine without a supported NVIDIA GPU set `CPU_ONLY=1` for the build command. For the archive print, set `URW_FONTS` to the folder containing the four OpenType faces listed below if they are outside `/usr/share/fonts/opentype/urw-base35`.

```sh
mkdir -p ../work
bash scripts/transport/build.sh ../work/bake
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=3 python3 scripts/residents/build.py \
  --cache ../work/residents/cache --work ../work/residents/data \
  --baker ../work/bake --out public/residents
```

The room surveys ship in [counter.json](../scripts/residents/counter.json). Rebuild them if the rooms, lamps or contact points move. Update the coordinates in [counter.mjs](../scripts/residents/counter.mjs) together with the actor positions. With Vite running at port 5178, run this sequence before rebuilding the residents.

```sh
node scripts/light/capture.mjs ../work/cafe 56 cafe
node scripts/light/capture.mjs ../work/workshop 58 workshop
node scripts/light/capture.mjs ../work/grafts 55 grafts
node scripts/light/capture.mjs ../work/archive 56 archive
node scripts/residents/counter.mjs ../work/bake ../work/counter \
  ../work/cafe ../work/workshop ../work/grafts ../work/archive
cp ../work/counter/counter.json scripts/residents/counter.json
```

## Checking fit and appearance

These tests decode the public data. The last two launch WebGL2 in Chrome on the running development site. The [preview](../scripts/residents/preview.html) isolates a single outfit or a crowd in the yard light. The [street fixture](../scripts/residents/cafe.mjs) loads the full game. Supply a `shots` object with local eye and target coordinates and a place or rim frame. Optional `follow` values `bike` and `trike` move that frame to the nearest active commuter. Set `meter` to true to use the game's exposure.

```sh
node scripts/residents/verify.mjs
node scripts/transit/passengers.mjs
for check in expression whistle turn portrait attention focus sight eyewear garden hem ride lamp
do
  node "scripts/residents/$check-check.mjs" || exit 1
done
node scripts/residents/optics-check.mjs 2
node scripts/residents/optics-check.mjs 0
```

| Test | Observed range or error |
| --- | --- |
| Sole and seat | At four samples per gait frame, stance height error ≤1.13 mm and total loaded tread drift ≤1.94 mm. Lowest seated support heights ran from 448.90 to 451.68 mm. |
| Rail | 620 riders over 151 cars. The minimum door clearance was 295 mm. The central passage was at least 540 mm wide. |
| Hands at the apron | Across 48 paired pulls at 24 Hz, the sampled fingers, palms and forearms stayed clear of the apron and trousers on all four mesh levels. A separate sweep of 394,565 cuff rays found at least 2.37 mm of clearance at the left sleeve and 1.11 mm at the right. |
| Standing turn | At the bench and the gate, ten paired pulls at 24–60 Hz kept at least one sole down. The largest measured horizontal tread drift was 0.11 mm during the steps and 2.20 mm while settling into idle. Knee flexion stayed within 6.5–35°. |
| Hat, sleeves and bib | No hair, hats or frames crossed any of 441 forward rays per eye. At Mei's wave the closest sampled cuff gap was 1.01 mm. Jaw vertices cleared the upper workwear panels by ≥32.75 mm in the central sight tests. The apron stayed ahead of the trousers by ≥1.34 mm across 1,728 sampled poses at three detail levels. |
| Facial motion | Mean angular error against the posed geometry fell from 11.73–13.91° with fixed normals to 1.36–2.61° with the compressed normal targets. The integrated diffuse response to a constant environment agreed with the Lambertian reference within 8 × 10⁻¹¹ before quantization. |
| Whistle | The lip seam measured 0.27 mm at rest, 3.43 mm during the first note, 2.42 mm in the pause and 3.38 mm early in the second note. The close mesh had no open edges on moving skin. All 56 vertex copies across UV cuts followed their partners. No lip crossings or inverted faces appeared in 13 sampled stages of the motion. |
| Eyes | All 16 eyes closed in all six fixation tests. On the GPU target a blink hid all 3,632 visible eye pixels. Pupil response stayed within a 1.44–2.93 mm radial band. The direct and indirect specular coefficients each agreed with their targets to less than half a byte. |
| Fixation | All 1,386 sampled reading rays reached the desk documents during active reading. Over seven gestures the median sight error was 0.05–0.32°. Mei's two central corneal patches averaged 1.19° and 0.67° from the nearby visitor on the GPU target. |
| Cycling | Knee flexion 32.61–113.79°, grip errors ≤0.21 mm, pedal contact errors ≤0.66 mm, minimum crank clearance 2.81 mm. The planted shoe stayed within 0.45 mm of the road. The 20 s ride included 3–6 blinks per rider. |
| Lamps | Across 672 poses the source agreed with the lens within 0.10 mm. The projected centre met the road within 0.71 mm of the ray intersection. |

These are discrete checks against the authored poses and surveyed placements. Clothing uses fitted, skinned layers with a few local contact corrections. The eight recurring faces, fine hair cutouts and simple mouth animation are visible at conversation distance. Speech has no phoneme synchronization. The road beam uses the local support plane and can pass over small kerbs. A changed chair, bicycle or route still needs its own fit check.

## Sources and credits

[MakeHuman's asset policy](https://static.makehumancommunity.org/about/license.html) and [MPFB 2.0.18's data license](https://github.com/makehumancommunity/mpfb2/blob/v2.0.18/LICENSE.ASSETS.md) cover the CC0 data used here. The generator reads mesh, skeleton and shape data from [MPFB](https://github.com/makehumancommunity/mpfb2/tree/v2.0.18) and system clothing, skin, hair, eye and footwear data from the [MakeHuman asset packs](https://static.makehumancommunity.org/assets/assetpacks/index.html). Credit to the MakeHuman community, Data Collection AB, Joel Palmius and Jonas Hauquier. The project ships the fitted results. The generator is original and independent of the upstream application and add-on code.

The twelve additional CC0 entries in the pack manifests are credited to their creators.

- MargaretToigo contributed [ankle boots](https://www.makehumancommunity.org/node/1738), the [fisherman's sweater](https://www.makehumancommunity.org/node/1187), [wool trousers](https://www.makehumancommunity.org/node/1194), a [double-breasted suit](https://www.makehumancommunity.org/node/1742), [tucked shirt](https://www.makehumancommunity.org/node/1203), [loose trousers](https://www.makehumancommunity.org/node/1728) and [pearl earrings](https://www.makehumancommunity.org/node/1029).
- EWS made the [hoops](https://www.makehumancommunity.org/node/1242). namuhekam made the [polo shirt](https://www.makehumancommunity.org/node/2909). Cortu made the [cargo trousers](https://www.makehumancommunity.org/node/2798).
- kwnet_at made the [optical frames](https://www.makehumancommunity.org/node/928) and jujube made the [newsboy cap](https://www.makehumancommunity.org/node/78).

The archive page contains rasterized lettering from [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts) using P052 Roman and Italic, Nimbus Sans Bold and Z003 Medium Italic. The fonts are distributed by their authors under AGPL 3 with the font exception. No font files ship in the resident package.

The movement, facial fits, additional hair, brows, lashes, apron threadwork, satchel, orchard hat, pencil, towel and archive print are original work for this project.

## Observational references

The photographs guided proportion, clothing, silhouette and lighting. No pixels from them are in the assets.

- [Copenhagen street clothing](https://www.pexels.com/photo/fashionable-street-style-in-copenhagen-33475807/) and [morning light](https://www.pexels.com/photo/charming-morning-in-copenhagen-street-35799034/) helped set the palette. [Commuters on bicycles](https://www.pexels.com/photo/man-and-woman-riding-bicycle-on-the-street-5466097/) and a [study of knee angle on a bicycle](https://www.mdpi.com/2079-9292/12/3/751) informed the upright riding posture.
- [Hairline](https://www.pexels.com/photo/portrait-of-woman-with-natural-afro-hair-outdoors-33138684/), [tightly coiled hair](https://www.pexels.com/photo/close-up-photo-of-a-woman-with-afro-hair-11400493/) and [backlit facial hair](https://www.pexels.com/photo/close-up-portrait-of-a-bearded-man-12823064/) informed the cast's silhouettes. The orchard outfit draws on a [work hat and apron](https://gonzalessiemens.com/cdn/shop/files/Fat_Uncle_Stills13.jpg?v=1725291929&width=3840).
- Movement studies included [normal gait mechanics](https://now.aapmr.org/biomechanics-normal-gait/), [Fukuchi and colleagues' walking data](https://doi.org/10.7717/peerj.4640) and [blink timing](https://journals.sagepub.com/doi/10.1177/074880680502200105). The generated motion uses our own kinematics.
- The [standing turn study by Khobkhun and Thanakamchokchai](https://pmc.ncbi.nlm.nih.gov/articles/PMC10719272/) informed the order of head, torso, pelvis and foot movements. The amplitudes and timing here are specific to the shorter garden turn.
- The [profile of a performing whistler](https://blog.adafruit.com/2017/04/10/listen-to-the-strange-and-wonderful-sound-of-one-of-earths-best-whistlers-musicmonday/) and a [front view](https://st2.depositphotos.com/13108546/87154/i/450/depositphotos_871549926-stock-photo-portrait-mature-woman-wearing-red.jpg) suggested the small central opening, close-set corners and reflected highlight on the forward lower lip.
- For reflectance and fine form we consulted [Weyrich and colleagues on facial appearance](https://reality.cs.ucl.ac.uk/projects/facescan/weyrich06analysis.pdf), [real-time skin transport](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-14-advanced-techniques-realistic-real-time-skin), [hair shading](https://www.shaderwrangler.com/publications/hairsketch/hairsketch.pdf), [eye geometry](https://disneyresearch.s3.amazonaws.com/wp-content/uploads/20141203013516/High-Quality-Capture-of-Eyes-Pub-Paper.pdf) and the [pupil's light response](https://pubmed.ncbi.nlm.nih.gov/24243473/).

