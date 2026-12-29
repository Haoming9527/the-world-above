# The rail guideways

The tracks follow the two [surveyed routes](network.md) through the same cylinder as the rest of the landscape. The railway uses [one alignment and timetable](railtime.md) for the visible rails, [passenger vehicles](transit.md), station thresholds, turnbacks, lights and listener. A traveller looking down from the other side of the habitat sees the same bridges they can pass underneath at street level.

## Physical dimensions

All track work uses metres in a local frame with +Z toward increasing centreline distance `d`, +Y upward from rail top and +X to the side. A car moving in the positive direction uses x = −2.15. The other track runs at +2.15. The alignment measures 21,244.459 m on Express and 17,733.236 m on the closed Rim. Distances follow the interpolated curves in world space, accounting for the reduction in circumference with height.

| Part | Geometry |
| --- | --- |
| Running rails | 1.435 m between inner faces. Head width 70 mm, web depth to foot 171 mm. Seats, clamps and paired concrete bearers repeat every 650 mm on plain line. |
| Traction and water | The central shielded induction strip is 90 mm below rail top, leaving 259 mm below the car shoes on level track. A recessed channel carries water between the tracks. Exterior drainage and service trays run along the underside. |
| Emergency path | Inner edge at 3.88 m, outer edge at 5.16 m, surface 0.42 m above rail. Rails, call boxes and staggered lights follow the path. |
| Station | The platform edge sits at 3.65 m and floor at 1.10 m. Crossheads reach 8.35 m to either side. A 1.19 m service landing joins the contracted platform end to the 57.51 m mark on each side. Four 170 mm drops follow at 320 mm spacing. These gates are for maintenance. |
| Structure | The 10.5 m deck is 2.21 m deep, reduced to 1.74 m over the East ramp. The East arch and three Express arches span 83.781, 106, 123.209 and 141.847 m. |
| Supports | 568 Express and 326 Rim support positions sit on 970 shafts including pairs and supplementary steel forks. Each shaft uses the radial vertical through its own footing. The 44 narrow steel supports and eight supplementary shafts have separate grout beds, anchor rings, washers and nuts. |
| Lining | Clear half-width 5.74 m to the side wall. The elliptical arch springs at 2.11 m with a 4.56 m rise. The path carries a fire main, rails, light fittings, marked refuges and pressure doors. Fans and suspended cable trays hang from the crown. |

The two sets of Express points use the timetable's actual crossover and stock-rail positions. The visible state changes while the service is clear. The switch motor throw is instantaneous. The rail and clearance tests describe this fictional model only. They establish neither structural capacity nor operational safety.

## Integration

[connectRoutes](../src/mobility/traffic.js) creates the guideways after the survey and before the street materials copy its uniforms. A minimal sequence with an existing application, timetable and train renderer is shown below.

```js
import { createTracks } from './tracks/index.js'

const tracks = await createTracks(app, railtime)
app.scene.add(tracks.group)
tracks.setQuality(app.settings.tier)

function update(camera, elapsed, pinned) {
  const cars = railtime.update(elapsed, camera, { maxCars: 96, pinned })
  tracks.shade(cars)
  // Place the camera on the train here if the visitor is riding.
  tracks.update(camera)
  app.rig.inBore = tracks.stats.inBore
  transit.update(camera, cars, railtime.states)
}
```

* `tracks.shade` updates each car's actual position `boreDistance` along the Rim, plus its daylight attenuation `bore` from 0 to 1. The attenuation is also available as `tracks.boreAt(route, d)`.
* `stats.inBore` controls camera adaptation. It uses the projected solid angle of a circular opening with the actual cross-sectional area. Its value at the portal plane is 0.5. Overflying the hillside leaves the outdoor exposure intact.
* `stats.enclosed` permits the scene to hide exterior layers. Both portals must be optically blocked. Every direct ray to a portal passes through a sequence of transverse sections. The test projects oversized rectangular bounds for those sections and intersects the intervals on two angular axes. A disjoint interval proves occlusion. Ambiguity keeps the exterior visible. A free-flight camera must also clear the floor, sides and curved roof. Streamed and cached pages inherit the group's assigned camera layer on every installation.
* `tracks.update(camera, true)` or `settings.freeze` prepares all requested detail immediately for a capture. Normal frames advance geometry in small batches and prioritize the surface under the camera. `stats.visible` counts visible batches per tier, `queued` counts deferred pages, `lastBuildMs` reports elapsed scheduling and generation time when a job ran, and `triangles` and `draws` estimate the primary colour pass. `farBytes` and `cachedBytes` count typed geometry buffers, excluding renderer copies and texture allocations.

### Cutting into the survey

The Orchard mouths are at d 565.550 and 1747.929. Ridge opens at d 8886.497 and 13652.945. [cuts.js](../src/tracks/cuts.js) computes the four retaining walls and injects matching excavation masks into the survey colour and solar depth materials. The roof over a bore is still terrain. Only the entrances need cutting. A separate vertex operation limits the depth of terrain tile skirts where they could break through the lining.

For a custom receiver, create `makePortals(railtime, network.rim.tunnels, survey.height)` and merge the returned `uniforms`. The built-in `createTracks` already does this. The fragment stage uses two uniform arrays of four vec4s, `railCutAxes` and `railCutCurves`. Each curve represents a cubic centreline correction relative to a chord. The vertex stage reads `railRoof`, a 2048 × 1 RG32F array of axial position and lower height limit. Include `skirtGLSL` in the vertex program and `cutGLSL` in the fragment program. Both snippets are exported from [tracks/index.js](../src/tracks/index.js).

```glsl
// Vertex. A negative skirt depth normally seals a terrain tile.
float skirt = clearCrown(sz, h, originalSkirt);

// Fragment. Use the same survey UV in the solar and colour passes.
if (railCut(vec2(16084.95438638, 20480.) * (vT - .5))) discard;
```

The elevation profile samples both banks every 0.5 m. An upper envelope replaces small depressions and joints in the coping. The mask edge remains between the wall faces throughout each entrance.

## Light and material response

The exterior uses the municipal and near-field solar shadows, cloud cover, circumferential air path, a roughness-dependent microfacet reflection and an analytic ray intersection with the cylinder survey for reflected landscapes. Wear follows wheel contact, water runoff, concrete shutters, expansion joints and soot accumulation. Beam spill is restricted to the track side of the deck. On natural ground away from Tamarind, a local sky visibility estimate uses the dimensions, orientation and height of nearby supports. Seven support profiles cover every possible 30 m search sphere without a texture lookup.

[returns.mjs](../scripts/tracks/returns.mjs) solves diffuse light exchange in a periodic 12 m section. It divides the lining, ledges, floor and raised track bed into 106 cross-section elements and 24 longitudinal slices. It checks line of sight, integrates the axial inverse fourth-power kernel analytically, balances the symmetric exchange matrix and accumulates 13 diffuse returns. The result is a 16 × 10 × 24 RGBA8 volume of mean and directional light, occupying 15 KiB. [radiance.js](../src/tracks/radiance.js) adds the direct diffusers, angular falloff, hardware shadows, emergency lights and rough reflected lamps at draw time. The train reuses the same volume and lamp phase.

The diffuse solution approximates a straight, repeating section under nearly neutral lamps. It omits moving cars and individual small fittings from the baked exchange. Sunlight at entrances and train headlamps are evaluated separately. The angular reflections on steel approximate the apparent size of each source. The survey reflection omits nearby moving objects.

## Rebuilding and checking

Run from the application root after installing the Node dependencies. The first two checks regenerate the data in memory and compare it with the shipped versions. Add `--install` to the respective command to replace [supports.js](../src/tracks/supports.js) after a route change or [probes.js](../src/tracks/probes.js) after changing the light bay.

```sh
node scripts/tracks/build.mjs
node scripts/tracks/returns.mjs
node --test tests/tracks.test.mjs
node scripts/tracks/geometry.mjs
node scripts/tracks/cpu.mjs
```

The support planner uses the entire street graph, bridge widths, ramps, station reservations and open water masks. The geometry inspector reads the quantized vertex and index arrays generated for the renderer. A full scan over 424 spatial sections and three geometry tiers checked 25,505,210 triangles and 27,931,752 vertices. Every triangle had nonzero area, consistent material assignment and winding. All sampled bounds enclosed their geometry.

| Measurement | Result |
| --- | ---: |
| Maximum lateral / vertical error at near rail crowns | 0.271 / 0.244 mm |
| Maximum chord midpoint deviation | 0.947 mm |
| Minimum overhead fitting above full rolling envelope | 5.121 m above rail top |
| Nearest side fitting at vehicle height | 3.880 m from centreline |
| Blade and frog clearance behind the flange | 14.4 mm |
| Minimum buffered separation from streets, bridges and ramps | 0.1412 m |
| East soffit height / headroom above ramp | 7.2598 / 4.0763 m |
| Minimum headroom under greenway forks | 5.1311 m |
| Excavation half-width range | 6.2169–6.2511 m |
| Minimum coping above bank / skirt limit above crown | 0.8103 / 0.3910 m |
| Diffuse solver closure / reciprocity error | 9.44 × 10⁻¹² / 1.39 × 10⁻¹⁷ |
| Uniform white enclosure error / RMS difference at finer integration | 5.24 × 10⁻¹⁴ / 0.00234 |

The browser harness loads the native Three.js assets locally in Chromium. The isolated tests intercept their own requests and run without Vite. `live.mjs` exercises the integrated application at `WORLD_URL`, defaulting to `http://127.0.0.1:5178/`. It uses keyboard or touch boarding at Tamarind, advances a passenger to the observation bay, rides at 16×, changes time and quality and returns through both tunnels. Output folders receive captures and timing JSON. Set `CHROME_PATH` for the isolated harness and `CHROME` for the integrated runner if Chromium is installed outside `/usr/bin/google-chrome`.

```sh
LIGHT=1 CULL=1 STREAM=610 WIDTH=832 HEIGHT=468 node scripts/tracks/profile.mjs ../checks/rail-geometry
BENCH=90 WIDTH=1920 HEIGHT=1080 node scripts/tracks/profile.mjs ../checks/rail-gpu
MOBILE=1 BENCH=75 node scripts/tracks/profile.mjs ../checks/rail-gpu-touch
WIDTH=1920 HEIGHT=1080 BENCH=120 node scripts/tracks/live.mjs ../checks/rail-desktop
MOBILE=1 BENCH=90 node scripts/tracks/live.mjs ../checks/rail-touch
```

### Measured behaviour

The settings use four quality tiers and three geometry levels. The near and intermediate distance pairs are 45/218, 72/366, 112/628 and 164/888 m before field-of-view adjustment. A wider exit threshold reduces churn at each boundary. The immutable far geometry and its dynamic visible index lists use 14,255,430 bytes. Detail buffers have eviction targets of 12, 20, 38 and 57 MiB. Visible sections stay resident even when they exceed the target.

A shared extrusion builder, indexed strips, reused trigonometric tables and batched fasteners reduced the mean time to construct one complete near section from 6.42 to 2.29 ms on the development machine. The final 95th percentile was 3.17 ms across all 424 sections. Ordinary frames split this work into groups of at most 21 spans. During 6,100 updates advancing 2.4 m each across both routes and all four quality tiers, the page under the cab was present on every frame. The mean track update was 0.19–0.35 ms across the runs.

In Chromium, the directional probe test compared 30,720 floating point values against the CPU reference. Peak error was 0.00003435 and RMS error 0.00000266. Doubling the source distance changed normal irradiance by a factor of 3.99955. The back face received zero direct light. The polished steel highlight exceeded the brushed sample and fell away at an oblique view.

Across 38 isolated tunnel comparisons at 832 × 468, suppressing the exterior changed none of the 14,796,288 pixels. With the entire application active, ten comparison pairs at different times and settings differed by at most one RGB code value out of 255. The fast trip crossed the Orchard entrances with 157 updates, including 33 with the exterior hidden and zero missing close-detail batches.

The measurements below use headless Chrome 159 with WebGL 2 through ANGLE on an NVIDIA GB10, Linux ARM64. Resolution stayed fixed. The integrated runs excluded 18 warm-up frames per view. GPU time uses `EXT_disjoint_timer_query_webgl2`. CPU submission includes a complete simulation and rendering step. Touch mode uses Chromium mobile layout and touch events on the desktop GPU. Physical phone performance remains unmeasured.

| Integrated ride | Frames | Mean FPS | 95th percentile interval | Mean CPU | Mean GPU |
| --- | ---: | ---: | ---: | ---: | ---: |
| Canal, 1920 × 1080, tier 2 | 420 | 60.0 | 16.8 ms | 7.18 ms | 6.12 ms |
| Orchard, 1920 × 1080, tier 2 | 420 | 54.5 | 16.7 ms | 4.55 ms | 2.42 ms |
| Canal, 414 × 868 touch, tier 0 | 90 | 60.0 | 16.8 ms | 4.51 ms | 1.25 ms |
| Orchard, 414 × 868 touch, tier 0 | 90 | 60.0 | 16.8 ms | 4.09 ms | 0.47 ms |

Set `BENCH=420` for the longer desktop run. Two browser frame callbacks arrived 650 and 83 ms apart from their predecessors during that tunnel segment. Both pauses followed frames with no guideway generation or queued work, and Chromium reported no JavaScript long task. Timings include the delays. A separate 120-frame trial included one 333 ms pause over the canal. These samples measure short runs and include browser scheduling variability. In isolated colour passes for the track group alone, mean desktop GPU times were 0.87 ms over the canal and 1.18 ms in the tunnel.

## Photographic references and rights

The [Hamad elevated station](https://rde.it/en/projects/hamad-international-airport-metro-station/) informed the taper of the concrete piers. Photographs of the [Doha Red Line south viaduct](https://www.kalliergos.com/major-projects/doha-metro-red-line-south) informed the bearing pads, drip edges and service runs. The [Gotthard portals](https://www.multivu.com/players/de/7828351-swiss-alps-longest-deepest-train-tunnel/) informed the cuttings and headwalls. The [Lötschberg lining and service path](https://www.tunnel-online.info/en/artikel/tunnel_Between_Aspiration_and_Reality_Building_Management_Automation_in_the_L-1734298.html) and [BLS installations](https://www.bls.ch/de/unternehmen/medien/medienmitteilungen/2013/03-21) informed the seams, distributed light and emergency fittings. These photographs were used for study only.

The guideway geometry, signs, shaders and lighting data are original to the project. The materials reuse the project's CC0 [architectural finishes](surfaces.md) and [ground scans](fieldmats.md), including [Concrete Wall 009 by Charlotte Baglioni](https://polyhaven.com/a/concrete_wall_009), [Metal 009 by ambientCG](https://ambientcg.com/a/Metal009) and [Floor Tiles 02 by Rob Tuytel](https://polyhaven.com/a/floor_tiles_02). Retain **©swisstopo** with the [survey derivatives](network.md) under the [open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices).
