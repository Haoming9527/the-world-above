# Sound in the cylinder

The open slider faces the river. Its position controls both the level and bandwidth of the city reaching the studio. At the threshold the aperture opens out into a stereo field. Blackbirds call from different perches at irregular intervals. Six phrases alternate above wind, ventilation and distant transit. By dusk there are fewer birds and the insects come forward. Closer to the quay, you can locate voices and waves by turning your head.

## Playback

The website uses nine self-hosted environmental MP3 banks and an optional radio recording under `public/audio`. Visitors need no account or third-party audio service. The first trusted input unlocks Web Audio. A short fade precedes suspension on mute or a hidden document. The sound remains optional.

| Method | Use |
| --- | --- |
| `createAudio()` from `src/audio/index.js` | Build a silent controller. Pass `{portable: true}` to force the lower-memory path. |
| `unlock()` | Call from a trusted pointer, touch or keyboard event. Loading proceeds independently of the animation loop. |
| `setEnabled(on)` | Fade, suspend or restore playback. |
| `update(state)` | Update from the actual camera and movement after collisions. |
| `play(name, xyz, gain, duration)` | Trigger a one-shot cue in world space. Gain and duration in seconds are optional. |
| `status()` and `dispose()` | Inspect resource use and release the graph. |

The frame state includes elapsed `seconds`, camera `position`, `forward`, `up`, `zone`, `hour`, slider fraction `slide`, normalized lift speed `lift`, `waterOn`, walked `distance` in metres this frame, speed `stride` in m/s and `surface`. Supply the unwrapped camera `phase` in radians for tighter footfall synchronization. `flying` silences footfalls. Each surface has seven alternate landings. The material IDs are `wood`, `tile`, `concrete`, `grass`, `gravel`, `deck` for pier boards, `metal` for grating, `rubber` for vehicle floors and `wade` for the shallow pool.

Optional world-space `tap`, `plaza` and nearest `shore` override local defaults. `altitudeAboveGround` can specify local clearance on mountainous terrain. Each entry of `transit` supplies a stable `id`, `kind` of `rail`, `boat` or `drone`, `position` in metres and `speed` in m/s. Pass an empty array to suppress passing vehicles. Omission leaves a low distant crossing in test scenes.

One-shots include `slide`, `door`, `liftDoor`, `latch`, `chime`, `call`, `switch`, `bell`, `paper`, `glass`, `tap`, `wings` and `sparrow`. Trigger `sparrow` once per opening of the bird's beak. Each trigger selects a single 342 ms syllable including the tail. Three takes alternate, always choosing a different one from the previous call.

Use `waterOn` for the kitchen faucet. The [basin source](../src/audio/sink.js) follows the [water solver](../src/kitchen/water.js). Parcels fall 420 mm from the aerator in 218.8 ms and move sideways by 4.30 mm as the apartment turns. The first splash waits for the first parcel, and the stream stays audible until the last one reaches the bowl. A short excerpt of `tap` then drains through the waste basket. A pause or clock jump clears queued changes.

Use `gather` for the opening of the sheers and `drawerZ` for the cutlery drawer handle in the kitchen's local coordinates. [The apartment fittings](../src/audio/domestic.js) emit sound only in response to motion. The two curtain headers follow the weighted centres of their twelve and eleven moving tabs. With the balcony doors open, fast folds of linen make a softer rustle at the loose edges. Each emitter follows the moving free edge about 60 cm above the floor. Its speed comes from differentiating all three components of the [shader’s gust and ripple](../src/home/fabric.js). A [mesh check](../scripts/audio/domestic.test.mjs) compares this speed with finite differences of the displaced panels in 8,010 samples covering two curtains, five gathers and three door openings. A second check verifies that the sound is intermittent and fades when the glass closes.

The drawer rails travel 335 mm in 470 ms. A stop excites the beech tray, utensils and drawer front together. The [modelled spoon](../src/kitchen/casework.js) is 188.5 mm long with a 4 mm handle. Its first pitch estimate is 570 Hz using a strip approximation and typical [316L steel properties](https://nickelinstitute.org/media/3856/fabrication-of-high-performance-austenitic-stainless-steels.pdf#page=17). The bowl and compartment contacts make the actual modes uncertain. Opening the drawer makes the high partials clearer. A reversal partway along the runners produces no stop impact. The cloth, runner and steel sounds take 99,328 bytes of generated PCM in total.

## Tamarind Quay and the passenger services

The `place` or `title` string identifies the covered market, Second Bloom and the reading room. Conversations come from a table under the awning. Cups, taps and the hot water urn are placed separately along the counter. The reading room screens the street and occasional pages turn near its two desks. Mooring lines and water slapping against hulls are localized at the express berth and the intake. Pass the shared survey array as `river` to follow the entire waterway. The audio engine indexes its 1,744 stations once and interpolates the nearest wet point, including the surface below a bridge. An explicit `shore` takes priority.

Pass `crowd.live` as `passers` and `stations.active` as `platforms`. The [pedestrian sound model](../src/audio/people.js) uses each walker's distance, stride and animation phase. Only the two nearest within eight metres can sound a heel contact. Their foot positions stay fixed on the ground while each sound fades. The contact position selects the surface under that shoe, including the two expansion plates on Spindle Bridge and the change from the pine trail to stone in the clock court. An occupied bench can produce an occasional quiet rustle near the listener. Pass `controls.focus` as `focus` for seat transitions. A soft rustle precedes contact with the seat. Abandoning the transition early cancels that contact.

Pass `crowd.cycles` as `cyclists`. Only the closest two moving bicycles or trikes within 12.7 m sound. Two sources follow each one. The [rolling sound](../src/audio/cyclists.js) mixes coarse and fine pavement noise with occasional grit. The drive emits a soft pulse for each [belt tooth engaging](https://www.pfeiferindustries.com/troubleshooting/timing-belt-unusual-excessive-noise). The [rendered cycle](../src/cycles/drive.js) has 120 belt teeth, a 50-tooth front pulley and a 22-tooth rear pulley. At 5 m/s on a 350 mm radius tyre this gives about 50 pulses per second. The trike uses equivalent final gearing. Frame scale, velocity, coasting and Doppler shift change the sound. The profile matches the [pedalling animation](../src/residents/pedal.js) when the rider stops turning the crank below 2.5 m/s and resumes above 0.921 m/s. The synthetic tyre spectrum and level are estimates. These two mono buffers add 317,440 bytes on approach and no file transfer.

When riding, set `aboard` to an object with `kind` of `rail` or `boat`, actual `speed` in m/s, `gate` from 0 closed to 1 open, and `tunnel` from 0 outside to 1 fully inside a bore. Use the rail timetable's `door` or the ferry's `1 - v.gate`. Pass `trainId` to exclude the current vehicle from the exterior mix. The ferry defaults to Gannet. Clear `aboard` upon leaving.

The gate changes how much of the exterior reaches the cabin. Speed drives the wheel, traction motor, propeller and bow wave layers. The rail signal sounds once as the doors close. A contact sound accompanies the ferry pressing into the berth fender, before its gate opens. Scripted events can also call `play('intercom', position)` and `play('dock', position)`. The controller suppresses duplicate triggers. Sudden timetable changes and camera jumps discard velocity estimates, preventing unintended Doppler sweeps.

[The transport and street edit](../scripts/audio/commute.py) combines the existing field recordings with original synthesis. It adds one 878,733-byte file on the route out of the apartment. The five morning apartment files total 3,139,137 bytes. Approaching the neighborhood adds the 942,885-byte district bank. The public tap occupies a further 53,136 bytes inside the existing quay file. East Lido uses those same recordings.

## In the garden and the public halls

At the Old Seed Garden the pear trees rustle on opposite sides of the path. Footsteps change from stone to packed gravel at the brickwork. The rollers follow the actual speed of each gate leaf, including stops and reversals. On the first blossom a mason bee goes quiet as soon as it folds its wings. The open side, roof light and round windows of the Moon Room admit more sound than the solid panels. The bell remains audible through the timber blades behind the bench.

At Swift House two different swift calls move across the roof. The market opens near 05:30. Trade falls away at noon, then the last scissor cuts, paper and washing stop around 13:00. At Quay Works the bypass changes one of the two returns, the delivery pump responds to load, and the escapement ticks 60 times in one revolution of the habitat. For sources inside either hall, the [acoustic paths](../src/audio/sites.js) estimate where the direct ray crosses the wall. A blocked ray reaches the listener by the edge of the arch. That changes apparent direction, travel distance, treble and level.

Wind beside the weather mast follows the derivative of the animated rotor. Across Spindle Bridge separate wind fields follow the two rows of stays, footsteps click on low expansion plates, and the pear crowns come into range at the far end. Along the waterfront the benches, guide sleeves, mooring and intake screen have their own positions.

In the warm pool at East Lido a foot displaces water before the spray falls back. Seven excerpts from the wave recording cover the heel contact as the water deepens. Three overlapping sectors preserve the total weight and centre of the eight moving jets. Inside a changing stall the water sounds come through the door. The rollers travel with the handle. As the enamel leaf closes, the upper slats still admit some sound from the pool.

| Frame state or cue | Connection to the scene |
| --- | --- |
| `cedar` and `flush` | Normalized east gate displacement and return valve opening |
| `bee` | Live blossom object, including the bee's world matrix, visibility and wing amplitude |
| `lido` and `springs` | Mean flow and an array of eight impact points, each giving rim distance, elevation, axial coordinate and relative flow |
| `cabins` | Six sliding doors from `lido.cabins.doors`, including the current displacement in metres |
| `play('fountain', point)` | One 4.2-second cycle at a public drinking tap, including a 74 ms valve delay and 189.56 ms of jet flight at rim elevation |
| `play('dropHit', point)` | Impact at the catch, followed by the vertically moving return carriage |
| `play('flower-roll', point)` and `play('flower-latch', point)` | Hand crank with linen blind and latch on the oak flower press |
| `plummet` | Seconds since the Pine Prospect regulator last released its sphere, including the negative warning interval |
| `play('plummet-release', point)` and `play('plummet-strike', point)` | Detachment at the jaws, followed by the instant the saddle receives the ball |
| `play('brass-bell', point, gain)` | One impact when the clapper touches the shell. A second strike adds to the existing vibration |
| `play('mei-reply', mouth, gain)` | One complete pair of lip whistles at Mei’s mouth in world coordinates. Use a gain of 1 |

### The landing bell

The [sound generator](../scripts/audio/resonator.py) reads the [same profile and clapper](../src/seedgarden/hammer.js) as the visible bell. A finite element calculation resolves the elastic modes of the 184 mm bore shell by circumferential order. The fine mesh has eleven elements through the wall. The model predicts 3.4685 kg of brass and a contact point 40 mm above the lip. Of the modes below 5 kHz, the largest frequency change between the two finest meshes was 0.391%. Prominent calculated frequencies include 785, 1,745, 2,520 and 2,605 Hz. The two 3.969-second takes change the strike angle while retaining the same frequencies.

The model assumes [C85300 brass](https://alloys.copper.org/alloy/C85300), Poisson ratio 0.34 and a fixed crown. A [Hertz contact estimate](https://meyer1.pages.iu.edu/TAB_2/web_p309f06/experiments/18_Coll_Spheres.pdf) gives a 0.163 ms impulse for the 17.5 mm radius iron striker at 0.52 m/s. The calculation neglects compliance of the wall during contact. It uses approximate radiation from surface motion and assumes damping, slight mode splitting from casting variation and a small contact rasp. See [finite element bell synthesis](https://www.nature.com/articles/s40494-021-00620-2) and [Rossing on bell acoustics](https://www.jstage.jst.go.jp/article/ast1980/10/5/10_5_241/_article/-char/en). Mesh convergence measures the numerical model. The fictional casting has no measured reference pitch.

### Mei’s reply

The [family signal](../src/seedgarden/signal.js) listens for two physical contacts of the clapper. Its reaction time includes the outward travel of the bell sound. When [Mei turns](../src/seedgarden/shift.js), the game supplies her mouth position once. The mixer delays the reply by its return flight time, keeps it in place as the listener turns and tests the Moon Room walls in the direction of travel. In the shed her voice has short reflections. By the gate the longer outdoor reflections follow it through the open side.

The [whistle generator](../src/audio/mei.js) approximates the mouth as a resonating cavity with two small openings. [Imaging and acoustic measurements of oral whistling](https://journals.physiology.org/doi/full/10.1152/japplphysiol.00902.2016) inform how tongue movement changes the pitch. The cavity sizes, pressure variations, air noise and timings are original design choices. The disturbance at the lips passes through the same changing resonance as the tone. No performer, recording or external synthesis service is involved.

The breath starts at the call. The first whistle sounds from 86 to 614 ms. The second sounds from 843 to 1,543 ms, slightly lower and softer. The last air fades by 1,689 ms. The game generates one 12 kHz mono buffer at the first nearby reply and reuses it. Playing the landing bell by itself leaves this buffer unallocated.

### The Falling Minute

At Pine Prospect the 12 kg sphere takes 1.704 seconds to fall. The saddle catches it at 16.42 m/s. A 630 mm hydraulic stroke absorbs the impact in 76.7 ms. During that stroke a separate maple-faced hammer strikes a hanging bronze bar. The [audio renderer](../src/audio/minute.js) places the catch at the foot of the mast and the chime 690 mm to one side. Their source times differ by 52 ms. Each adds its own travel time to the listener. The quiet return drive follows the empty carriage down, waits at the saddle and lifts the ball at a lower speed.

The [finite element solver](../scripts/audio/bronze.py) uses the [same geometry](../src/plummet/measure.js) as the artwork. The 560 × 72 × 23.5 mm bar weighs 8.310 kg with the assumed [C90700 bronze](https://www.concast.com/c90700.php). A [free beam](https://euphonics.org/2-2-beam-vibration-and-free-free-modes/) hangs from cords near the first bending nodes. The slender beam estimate for that mode is 264.49 Hz. Including [shear and rotary inertia](https://www.acs.psu.edu/drussell/publications/rossing-russell-elastic.pdf#page=2) gives 262.803 Hz. Refining from 256 to 512 elements shifted the first ten bending frequencies by at most 0.112%.

The 90 g mallet moving at 2 m/s acts through a 16 mm radius face. The contact model gives 0.437 ms of excitation. It assumes a [cross-grain maple stiffness](https://research.fs.usda.gov/treesearch/62244) of 1.55 GPa, a Poisson ratio of 0.34 and three degrees of effective sideways force. Cord damping, acoustic radiation, the relief valve and drive levels are estimates. The two original synthesized sounds require an extra 582,432 bytes of mono PCM on first nearby use and no audio download. The release mechanism and drive reuse the existing banks.

## Orchard at Night

The sleeve on the nightstand dates this entry in the Tamarind Community Archive to 6327. It is number 07 in the East Bank series. Set the boolean `radio` to play the recording through the Aster Field 3 on the nightstand. This is the only source of music. Pass normalized `front` and `bath` door openings for changing transmission through the hallway and washroom partitions.

The 114.54-second piece follows a resident walking through an orchard with a recorder. A musician tries out a three-note phrase in a pavilion. Footsteps pass through wet grass, a tram crosses the water and the recorder moves under the eaves. Rain almost covers the musician's answer. On the way back, individual drops keep falling from the branches.

[The edit and original score](../scripts/audio/archive.py) combine field recordings with a synthesized plucked instrument in open D. The instrument model includes finger position, two-stage damping, beating, bridge noise, slides and a resonant wooden soundboard. Changes in propagation delay, level and reflected sound follow the recorder's path. A mono mix with softened bass and a broad cabinet resonance feeds the single driver behind the grille. The live renderer applies the receiver's orientation, distance loss and room reflections. When a listener walks away, an inaudible voice can be released. Upon return the broadcast continues from the elapsed audio clock.

## Physical and perceptual references

- [Locher et al., 2018](https://www.mdpi.com/1660-4601/15/1/149) measured typical exterior-to-interior traffic level changes of 10 dB with open windows and 28 dB with closed windows. These informed the indoor exterior bus gain and stronger treble filtering behind glass. Local appliances have their own direct path. The total indoor mix therefore remains audible.
- [NASA Glenn on sound speed](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/speed-of-sound-interactive/) informed the 295.15 K air model. Travel time uses approximately 344.4 m/s. Moving transport is heard slightly behind its position through a short constant-velocity approximation. The ratio of sound speed to sound speed plus radial velocity sets the pitch shift. Pressure falls approximately with inverse distance, with finite gain near each source.
- [Web Audio spatialization](https://developer.mozilla.org/en-US/docs/Web/API/PannerNode) supplies binaural filtering for localized desktop one-shots, the radio, the mason bee, the intake returns and the Lido jets. The camera basis follows local gravity around the cylinder. Ambient beds, vehicles and the portable path use [equal-power stereo panning](https://developer.mozilla.org/en-US/docs/Web/API/StereoPannerNode). The two synthetic stereo impulse responses approximate the room and street. Acoustic propagation through arbitrary buildings and a full wave simulation of the rotating shell are outside this model.
- [Richardson and colleagues on plucked strings](https://www.ioa.org.uk/system/files/proceedings/be_richardson_sah_bryant_j_rolph_w_weston_plucked_string_sound_analysis_and_perception.pdf) informed the beating partials and separate, short-lived body modes. The [Visaton FRS 5 X](https://www.visaton.de/en/products/drivers/fullrange-systems/frs-5-x-8-ohm), a 5 cm driver with a 190 Hz resonance, provided a size and frequency reference. The fictional receiver has its own modeled response.
- [Passenger train measurements in tunnels](https://www.acoustics.asn.au/conference_proceedings/ICSV14/papers/p421.pdf) informed the additional reflected energy in the train. [Metro wheel and rail measurements](https://www.mdpi.com/2076-3417/11/23/11190) informed the broad rolling spectrum. [Ferry cabin measurements](https://www.ioa.org.uk/system/files/publications/D%20BORELLI%20C%20SCHENONE%20T%20GAGGERO%20E%20RIZZUTO%20ACOUSTICAL%20BEHAVIOUR%20OF%20A%20PASSENGER%20CABIN%20OF%20A%20RO-PAX%20VESSEL.pdf) informed the low-frequency hull resonances. The habitat's vehicles use their own modeled spectra.
- [Common swift sonagrams](https://www.avocetta.org/down/bvq/) informed a high, rough call ending in a short falling trill. [Calibrated insect recordings](https://kobra.uni-kassel.de/server/api/core/bitstreams/7db395d1-46eb-4fed-a257-4db935cfbe16/content#page=7) informed the red mason bee’s strong second partial above a roughly 187 Hz wingbeat. [Hovering honeybee kinematics](https://pmc.ncbi.nlm.nih.gov/articles/PMC1312389/) informed the quicker pollinators. All three sounds are synthesized.
- [FHWA on vortex shedding](https://www.fhwa.dot.gov/publications/research/infrastructure/bridge/05083/chap3.cfm) gives a reference for the wind at the 44 mm stays. At 3.48 m/s, a Strouhal number near 0.2 gives about 16 Hz. The audible sound is the turbulent wake and weak harmonics. [Cup anemometer aerodynamics](https://pmc.ncbi.nlm.nih.gov/articles/PMC3386737/) informed the nominal wind estimate at the roof.
- [University of Cambridge on dripping taps](https://acoustics.eng.cam.ac.uk/dripping-taps/) informed the brief bubble resonances at the return spouts. A 1 mm radius bubble in water at atmospheric pressure rings near 3.28 kHz. The [generator](../scripts/audio/district.py) varies the radius and decay across the stream.

## Rebuild and check

The browser-ready banks are included. Regeneration also needs the project's Node dependencies to read the bell geometry and the [public tap trajectory](../src/civic/flow.js). The verified environment used Python 3.11, NumPy 2.4.6, SciPy 1.17.1, soundfile 0.14.0 and FFmpeg 6.1.1 with libmp3lame. For offline regeneration, unpack `The-World-Above-CC0-recordings.zip` beside the project to create `../audio-sources`, as described in [Asset credits and source archives](credits.md). The script verifies each file against its SHA-256 digest. Rebuilding from the verified cache reproduced all ten MP3s and the cue index byte for byte on the development machine.

```sh
npm ci
python3 scripts/audio/render.py --cache ../audio-sources
OPENBLAS_NUM_THREADS=1 python3 scripts/audio/resonator.py
OPENBLAS_NUM_THREADS=1 python3 scripts/audio/bronze.py
node --test scripts/audio/*.test.mjs
AUDIO_CHECK_DIR=../sound-check/desktop node scripts/audio/check.mjs
AUDIO_CHECK_DIR=../sound-check/touch node scripts/audio/check.mjs --touch
python3 scripts/audio/measure.py ../sound-check/desktop ../sound-check/touch
```

Run `bronze.py --write` to update the mode table after changing the bar, sphere or catch. The default invocation checks the installed table.

The component check needs the project's Playwright dependency and Chrome. Set `CHROME_PATH` for a custom executable. It intercepts a local test origin and serves the component and its dependencies in memory. Setting `AUDIO_CHECK_DIR` saves a 45-second apartment route, a 31-second radio and sparrow check, the [122-second transit itinerary](../scripts/audio/itinerary.mjs), a [175-second neighborhood tour](../scripts/audio/district.mjs) and a 35-second bell test. The output includes stereo WAVs, individual float32 channels and level reports. Omit the variable to run assertions without writing files.

The [live check](../scripts/audio/live.mjs) also needs a running development server. It visits the real scene, places the camera at each listening point and advances the interactions in real time. A temporary AudioWorklet records only the webpage’s stereo mix after the master fader. It requests no microphone input. Run `npm run dev -- --port 5178` in one terminal and these checks in another. The `--street` flag selects a shorter route through the promenade, station and warm pool. Use `--sink` for the apartment bench, sheers, slider, drawer and kitchen tap, `--cycles` for a passing rider on their live route and `--minute` for Pine Prospect. The [mechanism test](../scripts/audio/minute.mjs) separately renders two isolated strokes and two mixes on a walk up to the mast, using the real regulator. The [reply test](../scripts/audio/mei.mjs) isolates the sound of the whistle, the surrounding garden with two bell strikes, and their combined playback. It uses the actual reply clock. These checks default to port 5178. Set `AUDIO_TEST_URL` for a different development origin.

```sh
AUDIO_CHECK_DIR=../sound-check/sink node scripts/audio/live.mjs --sink
AUDIO_CHECK_DIR=../sound-check/cycles node scripts/audio/crossing.mjs
AUDIO_CHECK_DIR=../sound-check/route node scripts/audio/live.mjs --cycles
AUDIO_CHECK_DIR=../sound-check/minute node scripts/audio/minute.mjs
AUDIO_CHECK_DIR=../sound-check/mei node scripts/audio/mei.mjs
AUDIO_CHECK_DIR=../sound-check/pine node scripts/audio/live.mjs --minute
AUDIO_CHECK_DIR=../sound-check/live node scripts/audio/live.mjs
AUDIO_CHECK_DIR=../sound-check/live-touch node scripts/audio/live.mjs --touch
python3 scripts/audio/measure.py ../sound-check/live ../sound-check/live-touch
node scripts/audio/occupancy.mjs ../sound-check/occupancy.json
node scripts/audio/occupancy.mjs ../sound-check/riders.json --cycles
```

The [decoder check](../scripts/audio/decoder.html) runs separately in a browser at `http://127.0.0.1:5178/scripts/audio/decoder.html` during development. It renders the eight generated cues at their different sample rates, checks the bounds of all 130 recorded cues and renders a bell strike to a six-second stereo buffer. Append `?path=portable` to exercise just the lower-memory path.

## Component verification

Chrome 159 on the Linux development machine tested a real-time gesture, mute and resume sequence and five deterministic routes through the same Web Audio graph using `OfflineAudioContext`. The environmental files total 6,044,301 bytes, or 7,196,346 bytes including the radio. Seven effects synthesized locally occupy 999,200 bytes after visiting every location. Mei’s optional reply adds 81,072 bytes for a total of 1,080,272 bytes of generated PCM. The table lists decoded file buffers separately from that extra memory. The loading test recorded zero requests before unlocking. The 1,152,045-byte radio recording loaded only on first use. Repeated switches caused no duplicate requests. The walk test used the application’s player and verified that steps stop against a wall.

| Setting | Environment buffers | Including radio | Walk loudness | Walk peak | Radio test loudness | Radio test peak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop at 32 kHz | 77.88 MB | 92.61 MB | −26.5 LUFS | −10.6 dBTP | −28.9 LUFS | −12.9 dBTP |
| Chrome touch emulation at 24 kHz | 58.41 MB | 69.46 MB | −27.0 LUFS | −10.7 dBTP | −31.4 LUFS | −15.5 dBTP |

The transport test uses cuts between selected real timetable segments. Train R01 and the Gannet ferry each triggered their respective closing signal and fender impact once at 17, 25, 60 and 96 updates per second. At a constant 25 m/s, the left channel measured 2.37 dB louder inside the Orchard bore than in the open. Chrome measured an average of 0.062 ms per desktop audio control update on this itinerary. The 122-second mix measured −28.1 LUFS with a −9.4 dBTP peak on desktop and −28.2 LUFS with a −9.6 dBTP peak on the lighter path.

In the 175-second neighborhood test, the desktop mix measured −27.1 LUFS with a peak of −6.3 dBTP. The portable mix measured −27.4 LUFS with a peak of −6.4 dBTP. A desktop control update averaged 0.090 ms in this test. Up to eleven ambient tracks were active. Opening the bypass raised the right-channel level near the return spout by 4.81 dB. At the Lido the final surge from the eight jets raised the right channel by 3.74 dB relative to idle. The test uses the same [jet trajectory solver](../src/lido/hydraulics.js) as the visible water.

At 1.26, 5.97 and 24.26 m from the bell, the stronger channel of the isolated desktop recording measured −29.71, −35.89 and −46.63 dBFS RMS over the first 790 ms. Turning toward the opposite wall exchanged the dominant ear. Two pulls produced two impacts, including at 17 updates per second.

In the reply test the listener faces the bell with Mei 20.38 m behind and to the right. The return trip took 59.17 ms. With both strikes still ringing, the isolated whistles were 13.36 and 10.93 dB above the background in bands around 1,350 and 1,170 Hz. The corresponding portable values were 13.20 and 9.97 dB. At one metre the first note averaged −24.13 dBFS RMS on desktop and −24.65 dBFS on the portable path. Turning the listener around reversed the stronger ear. These are digital output levels in Chrome, independent of the physical speaker and listening volume. The first call on desktop took 2.9 ms in this run, including buffer creation and scheduling.

Tests of the [decoded resident models](../scripts/audio/people.test.mjs) place the predicted contact within 13.5 mm of the sole patch centre at each strike. In a separate [35-second stress test](../scripts/audio/occupancy.mjs), sixty synthetic walkers circled inside an eight-metre radius for 24 seconds. Each audio path admitted 93 contacts from the two nearest walkers and zero after the crowd moved away. At 60 calls per second, the 95th percentile for the JavaScript audio update during that crowded interval was 0.2 ms on desktop and 0.1 ms on the lighter path.

Repeating that stress test with another sixty simulated cyclists kept the 95th percentile at 0.2 ms on both paths. Both admitted 93 footsteps and used at most eleven active tracks and three overlapping one-shots. The [separate crossing test](../scripts/audio/crossing.mjs) renders a commuter and a cargo trike passing a stationary listener in opposite directions. At 4.91 m/s the commuter sounded 6.35 dB stronger in the left ear on approach and 6.31 dB stronger in the right ear on departure in the isolated desktop recording. At the closest point, both riders raised the level of the full scene without masking the morning birds.

On desktop the sound of the radio reached the left ear 0.542 ms before the right. After turning, the right ear led by 0.646 ms. The stronger channel measured −27.3 dBFS near the receiver and −43.7 dBFS at the far side of the room. The open and closed washroom positions measured −46.5 and −64.5 dBFS. These are RMS levels over different musical passages. Separate tests compare the transfer functions at a fixed position and verify continuity across the open balcony threshold. The radio fell silent in the lift and when switched off.

In separate live Chrome checks on the development site, a 108-second tour measured −28.0 LUFS on desktop and −28.4 LUFS under touch emulation. Peaks were −9.5 and −12.1 dBTP respectively. Incidental sounds vary between visits. During the desktop recording, the bee's 342–413 Hz band fell 5.18 dB as its wings folded. Two bell strikes lifted the 770–800 Hz band by 19.92 and 16.99 dB over its level before the first strike. In each recording, the valve click, flowing water and final drops independently matched the public tap recording to within one output sample of the same start time. A later check of 221 public taps found the predicted jet travel time within 3.62 ms of the recorded timing across elevations and slopes.

In the integrated Lido scene, walking and then running 11.44 m across the warm pool produced twelve contacts with the water on both paths. The spring wheel produced one lever sound at each end of the 14-second cycle. In the first changing stall, closing the door lowered the stereo mix by 13.70 dB on desktop and 13.57 dB under touch emulation. In the 2,250–6,900 Hz band the drops were 25.56 and 25.98 dB.

During two additional live apartment checks both panels moved twice, and the cutlery sounded once at each end of the drawer run. Opening the slider raised the 2,500–7,350 Hz band by 40.07 dB on desktop and 40.39 dB under touch emulation. At the faucet the delays from opening the valve and closing it to corresponding events at the basin were 220 ms and 225 ms on both paths, within one update of the water flight. Neither check loaded the street or radio assets.

In the live Pine Prospect test, one pull of the lever produced a release and one saddle impact. The sound of the bar reached the listener 51.60 ms later on both desktop and touch emulation. In the two real recordings the spectral peak fell at 262.75 Hz using a 0.25 Hz grid. Compared with the preceding background, the 256–271 Hz band rose by 20.10 dB and 16.45 dB respectively. Peak levels were −9.8 and −10.5 dBTP. A [regulator test](../scripts/audio/minute.test.mjs) exercises consecutive manual and automatic releases at 17, 25, 60 and 96 updates per second.

Both Chrome 159 and Linux WebKitGTK 2.52.6 passed the decoder check. Chrome discarded the encoder padding. WebKitGTK retained 1,105 leading samples at 32 kHz and 829 at 24 kHz. Comparing the decoded signals to the sound files by cross-correlation confirmed the loader's offsets for all ten banks. All eight generated sounds rendered without clipping. Peak sample levels in the six-second bell mix were below −18 dBFS on both engines.

The sample rates refer to the stored buffers. The checks produced 48 kHz stereo output. FFmpeg measured loudness on that output. Touch emulation exercises the lighter path on desktop hardware. The WebKitGTK result covers audio decoding and offline rendering. These tests do not measure frame rate, output volume or latency on a physical phone.

## Recording credits

The three house sparrow takes are cuts of [TheKingOfGeeks360's house sparrow recording](https://freesound.org/people/TheKingOfGeeks360/sounds/861888/) on Freesound, released under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

The following recordings are by Joseph Sardin, [BigSoundBank](https://bigsoundbank.com/). The [publisher's license](https://bigsoundbank.com/licenses.html) identifies them as CC0. Selected excerpts were trimmed, filtered, mixed, crossfaded, resampled and encoded. Each source page, download URL and digest is listed in [the recording manifest](../scripts/audio/sources.json). The original pavilion music, ceramic signals, mechanical partials, landing bell, Mei’s whistles, wingbeats, swift calls, contact layers, pressure beds and reflection responses were synthesized specifically for this project.

| Use | Source recordings |
| --- | --- |
| Footsteps | [Man Footsteps on the Wooden Floor](https://bigsoundbank.com/man-footsteps-on-the-wooden-floor-s0165.html), [Steps (slipper on tiling)](https://bigsoundbank.com/steps-slipper-on-tiling-s0179.html), [Footsteps on gravels #1](https://bigsoundbank.com/steps-on-gravels-s0510.html), [Footsteps, Shoe on Concrete](https://bigsoundbank.com/footsteps-shoe-on-concrete-s0514.html), [Steps in the short grass](https://bigsoundbank.com/steps-in-the-short-grass-s0854.html), [Steps on a wooden floor #2](https://bigsoundbank.com/steps-on-a-wooden-floor-2-s1516.html) |
| Cabinetry, doors and service equipment | [Opening/Closing an sliding door](https://bigsoundbank.com/opening-closing-an-sliding-door-s0336.html), [Faucet #3](https://bigsoundbank.com/faucet-3-s0652.html), [Air/water heat pump, front](https://bigsoundbank.com/air-water-heat-pump-front-s1232.html), [Elevator, 6 floors](https://bigsoundbank.com/elevator-6-floors-s1712.html) |
| Table and paper | [Glass, Placed on Table](https://bigsoundbank.com/glass-placed-on-table-s1204.html), [News paper, pages](https://bigsoundbank.com/news-paper-pages-s1250.html) |
| Air, city and river | [Passing tram #1](https://bigsoundbank.com/passing-tram-s0278.html), [Wind in the Trees](https://bigsoundbank.com/forest-wind-in-the-trees-s0904.html), [Small waves, rocks and beach](https://bigsoundbank.com/small-waves-rocks-and-beach-s1445.html), [City garden atmosphere](https://bigsoundbank.com/city-garden-atmosphere-s2457.html), [Mountain stream #1](https://bigsoundbank.com/mountain-stream-1-s2754.html), [Crowd of 50-60 People #1](https://bigsoundbank.com/crowd-of-50-60-people-1-s3515.html) |
| Ambient wildlife | [Birds waking #2](https://bigsoundbank.com/wake-birds-2-s0935.html), [Field cricket](https://bigsoundbank.com/field-cricket-s1020.html), [Flight Bird #1](https://bigsoundbank.com/flight-bird-1-s2891.html), [Cicadas](https://bigsoundbank.com/cicadas-s3002.html) |
| Rain on the archive recording | [Forest at Night After Rain](https://bigsoundbank.com/forest-at-night-after-rain-s0555.html), [Summer Rain on Terrace](https://bigsoundbank.com/summer-rain-on-terrace-s1019.html) |
| Blackbird phrases | [Common Blackbird #2](https://bigsoundbank.com/common-blackbird-2-s3475.html), [Common Blackbird #9](https://bigsoundbank.com/common-blackbird-9-s3482.html), [Common Blackbird #14](https://bigsoundbank.com/common-blackbird-14-s3487.html), [Common Blackbird #18](https://bigsoundbank.com/common-blackbird-18-s3491.html), [Common Blackbird #23](https://bigsoundbank.com/common-blackbird-23-s3496.html), [Common Blackbird #28](https://bigsoundbank.com/common-blackbird-28-s3501.html) |
