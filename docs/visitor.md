# The visitor on the handrail

An adult Eurasian tree sparrow (*Passer montanus*) scans the balcony, occasionally calls and hops along the fumed oak. If the visitor comes within 1.12 m the nearer eye turns towards them. The bird crouches, pushes off and banks down outside the glass. It waits 69–113 seconds and returns in daylight once the viewer is inside the apartment.

## Scene integration

```js
import {createVisitor} from './visitor/index.js';
const visitor = await createVisitor(depot, rig);
visitor.body.position.set(-.6, 55.094, -6.465);
scene.add(visitor.body);

// Once each frame, after rig.set and before rendering.
const cue = visitor.update(elapsedSeconds, deltaSeconds, camera.position);
if (cue) sound.play(cue === 'call' ? 'sparrow' : 'wings', visitor.body.position);
```

The group is anchored on the centre of the 79 mm deep rail. Keep it level with the rail along world X. The detached skeleton uses millimetres, positive Y up and negative Z forward. The controller rotates the bird and moves it relative to the fixed anchor. For deterministic inspection use a fourth argument `{forceAway: true}` to initiate departure. Rewinding the clock restarts the visit.

## Anatomy and light

- A continuous neck joins transverse breast sections to horizontal head sections. A cervical pivot carries part of each glance. The jaw, eyes, nictitating membranes, feather tips, hocks and toes move independently where anatomy requires.
- Each wing has nine full primaries, nine secondaries and overlapping rows of coverts. Twelve rectrices form the tail fan. Individual shafts rotate at their roots and the distal primary shafts flex on recovery. The two shanks use inverse kinematics with fixed segment lengths. Each foot has three forward toes and an opposing hallux with separate distal joints.
- The 32 ms launch push and 26 ms landing compression match the velocity of the flight curve at toe-off and touchdown. The short hops follow ballistic arcs at 9.81 m/s². Wingbeats, banking and the return path are authored approximations. No aerodynamic solver runs in the browser.
- Daylight drives the feather transmission and an analytic corneal reflection. A strip integral estimates the warm first bounce from the rail. The 1.8 mm tarsus is smaller than a room shadow texel, so a local shader also tests the sunlight ray against the articulated legs and a vertical depth field of the actual toes. That supplement fades at the rounded edge.
- The crown has 224 overlapping, tapered tufts that follow the skull. Two normalised bytes per vertex locate a tip or barb within each patch. The rig regenerates those coordinates at load time for both packed and editable geometry. The surface normal sets the broad scattering angle. Fine relief breaks up highlights. Sunward tips transmit warm light where the direct beam reaches them. Irregular shaft lengths, rounded tail vanes and alpha-to-coverage break up the outline as the bird turns.
- The feet are staggered by 6.98 mm. Each digit flattens at the fleshy pads, arches slightly between them and ends in a curved claw. The shadow field covers 52 mm in 192 texels. Each occupied texel contributes once to a projected solid-angle estimate, so duplicating vertices at a seam cannot darken the rail. The field follows the first and last 22 mm of vertical travel. The toes flex in flight, where the nearby shadow of a planted foot becomes an approximation and fades out. The pad masks reflected light at its own contact surface.

## Silhouettes against water

At 1920 × 1080, the morning walk presents the bird across roughly 77 pixels. A covered pixel can contain both plumage and water. A single resolved depth previously let the water replace the whole pixel, or left its uncovered fraction showing the riverbed. In one moving frame, 57 of 208 mixed bird pixels lost the foreground, including five with three of four samples covered. The existing grain, focus, metering, reflection and wake settings stay in use. The final grain term moves the display value by at most 0.9 of an 8-bit step.

When the renderer retains separate multisample buffers, the river reads the resolved scene for reflection and transmission and writes the displaced water depth for the hardware sample test. A neighbouring bed depth can extend a ray when the resolved sample hit the foreground. Each original depth sample still determines visibility. The colour resolve now contains the completed scene. It preserves the original bed depth and the lens distance in HDR alpha. Single-sample targets, direct render-to-texture multisampling and browsers that discard the attachments continue to use the separate water pass. Those paths retain their previous silhouette limits.

For a raw bed read, inject `installFrameProbe` from `tests/raw-frame.mjs` into the Playwright page, then call `drawForwardFrame(destination)` there. It reads the resolved forward colour immediately before water in the same draw. Rooms that skip water use the completed frame. There is no runtime readback.

## Fine feathers and feet

One camera pixel spans about 8.31 mm at the rail from the bed, 4.15 mm at 4K and 1.63 mm after the morning walk at 1080p. The tarsus therefore projects to roughly 0.22, 0.43 and 1.1 pixels respectively. The first view can convey leg contrast over a couple of rows. Individual scales and toes resolve as the viewer approaches.

A narrow triangle can cover a subsample while missing the pixel centre. Extrapolating its attributes to the centre sometimes placed the texture lookup on a different tract and even produced negative pigment. The sparrow materials use centroid interpolation for colour, texture coordinates, surface normal, view position and plume coordinates. The rasterizer chooses a covered location for those inputs. The pigment square roots also enforce nonnegative inputs. The same scene optics then integrate the bird, the timber and the water.

## Regeneration and checks

Run from the project directory. The texture generator uses Python with Pillow, NumPy and SciPy. The browser checks use Playwright Core and an installed Chrome. Set `CHROME_BIN` for an alternate executable.

```sh
python3 scripts/visitor/plumage.py
node scripts/visitor/pack.mjs
node scripts/visitor/check.mjs
node scripts/visitor/check.mjs --source
node scripts/visitor/browser.mjs
node scripts/visitor/browser.mjs --compact
```

After editing the construction functions in `src/visitor`, rebuild the packed mesh. Its decoder uses Meshopt and gzip. Change `RIG_VERSION` in `cache.js` if the patch layout changes. The browser can execute the original construction functions if the cache version differs or decoding is unavailable.

Run these checks against a local development server. The visit exercises an approach, departure, wait and landing. The water probe draws a diagonal foreground with known radiance and lens distance over open water. It reads linear HDR before bloom or display conversion.

The optics check uses the project's shared Chrome launcher, which accepts `CHROME` for an alternate executable. It follows keyboard or touch input through eight sample offsets at each stop and checks every HDR channel around the bird before the river pass. The compact reproduction preserves the two-sample offset that exposed a negative blue value on a flight feather at frame 128, pixel (226, 713) from the top left of a 499 × 1080 target.

```sh
export WORLD_URL=http://127.0.0.1:5178/
node scripts/visitor/visit.mjs "$WORLD_URL"
node scripts/visitor/optics.mjs
node scripts/visitor/optics.mjs --compact
node scripts/visitor/optics.mjs --compact --original-phase
node scripts/visitor/optics.mjs --4k
node tests/river-samples.mjs
node tests/river-samples.mjs --compact
node tests/river-samples.mjs --compact --single
```

At 1280 × 720 with four samples, the separate pass erased the marker in 661 of 1,350 mixed pixels. At 390 × 844 with two samples it erased 210 of 420. Retaining depth preserved the marker in all mixed pixels and every fully covered pixel on both runs. The 90th percentile absolute error in the linear red channel fell from 3.992 to 0.0018 on desktop. The compact single-sample result matched its control. No stored lens alpha changed.

A separate diagnostic held the walking camera still at 6.742 seconds and applied the marker to the revised bird itself, with its normal coverage and contact shadow. The control lost the marker in 54 of 201 mixed pixels. Retaining depth preserved it in all 201, including the six three-quarter-covered pixels the control lost. Keeping the camera still disabled lens jitter, so these counts differ from the moving frame above.

| Measurement | Result |
|---|---|
| Bill to tail, extended wingspan, tarsus | 141.25 mm, 211.23 mm, 17.80 mm |
| Mesh and skeleton | 25,485 vertices, 26,686 triangles, 213 joints |
| Packed rest geometry and two WebP maps | 1,228,186 bytes combined |
| Single-sided contour triangles | 9,306 with outward winding |
| Departure and arrival speed | 1.460 m/s and 1.226 m/s |
| Sampled poses and grounded poses | 9,758 total, including 7,050 grounded |
| Minimum tested feather clearance, planted toe drift | 2.30 mm and 0 mm |
| Bearing surfaces of eight digits and two heels | 0.489–1.652 mm² per pad |
| Furthest toe or claw from rail centre | 25.40 mm on a 55 mm flat |
| Projected toe area and integrated proximity occlusion | 142.08 mm² and 135.86 mm² |
| Maximum neck boundary error after quantization | 0.00212 mm |
| Controller median | 0.030 ms per update |
| Isolated GPU median and 90th percentile | 0.217 ms and 0.244 ms |
| Compact settings GPU median and 90th percentile | 0.150 ms and 0.171 ms |

The clearance check samples the perch at 120 Hz and the approach and flight at 360 Hz, including launches from each perch heading. An early tail strike during landing led to lifting the fan as braking finishes. CPU and GPU timings are from Chrome WebGL 2 on an NVIDIA GB10 with a 1200 × 900 framebuffer. Each GPU test times 64 frames of the bird and its lighting in isolation. A separate 412 × 915 Chrome touch emulation exercised the integrated compact renderer, departure, waiting outside and landing. All of these timings are desktop measurements.

For the river, 18 interleaved pairs per view compared the separate pass with retained samples at 1920 × 1080 using four samples. The GPU timer covered the river and its colour resolve. Median times were 1.52 and 1.81 ms from the balcony, 3.02 and 3.23 ms by the boat, and 1.25 and 1.51 ms over the shallow shelf. The same two full-screen draws ran in each mode.

## References and credits

All shipped bird geometry, pigment, relief, motion and shading were generated for this project. The following photographs supplied visual references only. The downloadable files contain no photographic pixels or third-party bird model.

- [Laitche’s Osaka profile](https://commons.wikimedia.org/wiki/File:Tree_Sparrow_August_2007_Osaka_Japan.jpg) guided the proportions of the bill, shoulder, crown and folded tail. [Hedera baltica](https://commons.wikimedia.org/wiki/File:Tree_sparrow_%2850221255967%29.jpg), [Charles J Sharp](https://commons.wikimedia.org/wiki/File:Eurasian_tree_sparrow_%28Passer_montanus%29.jpg) and [Imran Shah](https://commons.wikimedia.org/wiki/File:Eurasian_Tree_Sparrow_%28Passer_montanus%29_%2830517591041%29.jpg) informed the cheek patch, wing bars and breast feather tracts.
- [Mildeep’s open wing](https://commons.wikimedia.org/wiki/File:Eurasian-Tree-Sparrow.jpg), [a landing study](https://commons.wikimedia.org/wiki/File:Vrabec_poln%C3%BD.jpg) and [Galina Jacyna’s *Waltz*](https://commons.wikimedia.org/wiki/File:Waltz_%2831982909%29.jpeg) informed feather overlap, toe extension and braking.
- [Lars Altberg’s backlit tree sparrow](https://www.larsaltberg.se/galleri/f%C3%A5glar-2510771) guided the short sunlit crown filaments. [Mezei veréb](https://ng.24.hu/foto/onok-kuldtek/2022/11/29/mezei-vereb-17/) informed the feathered shank, flank tips and folded wing edges. [Peter Ertl’s Feldsperling](https://peter-ertl.com/birds/species/feldsperling.html) and [a tree sparrow on timber](https://kindnessblog.com/2014/02/24/a-touching-story-of-an-old-father-son-and-a-sparrow/) show the splay of weight-bearing digits, opposing hallux, raised claws and translucent sides of the feet.
- [Matsuyama and Iimura’s Japanese tree sparrow measurements](https://www.jstage.jst.go.jp/article/jjo1915/19/87/19_87_79/_article), [Featherbase](https://www.featherbase.info/en/species/passer/montanus) and the [RSPB species account](https://www.rspb.org.uk/birds-and-wildlife/tree-sparrow) guided size and plumage.
- [Small-bird take-off mechanics](https://journals.biologists.com/jeb/article-pdf/215/23/4115/1871936/4115.pdf) and [comparative wingbeat frequencies](https://www.worldbirdstrike.com/images/Resources/IBSC_Documents_Presentations/Frankfurt/IBSC9_WP15.pdf) informed the velocity and cadence. [The Various Ways in Which Birds Blink](https://pmc.ncbi.nlm.nih.gov/articles/PMC10705787/) informed membrane direction and timing.
- [Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE) and [meshoptimizer](https://github.com/zeux/meshoptimizer/blob/master/LICENSE.md) are MIT-licensed. The sparrow and wing sounds belong to the project's separate audio system.
