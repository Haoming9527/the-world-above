# Render preflight and first visits

The original desktop sweep recorded a 700 ms animation callback at the slope and a 266.7 ms callback at the bridge. After 18 warm-up frames, the longest slope submission was 14.5 ms and the longest measured GPU interval was 15.42 ms. The bridge maxima were 16.5 and 16.56 ms. Both finished at 246 programs. The callback timings alone cannot identify a shader stall.

A second trace caught a 707.6 ms gap between the end of one Strada submission and the start of the next, without a GL call or a reported main-thread long task during that gap. The adjacent frames submitted in 20.0 and 19.7 ms, spent 19.67 and 20.29 ms on the GPU and retained 246 programs. Other browser processes shared the GPU. Scheduling is a plausible contributor. The trace does not establish which process delayed presentation.

Cold visits exposed a separate, reproducible issue. Four lift finishes incurred 347 ms of program waits on first arrival at the Loop. A grove variant cost 181 ms on the first bridge view. Neither event appeared in the original steady-state timing window.

## What changed

- The linear scene pass, representative shadow casters, the high-tier reflection convolution and a zero-instance woodland sample now submit together. The hidden sample carries the real damp-root material. The first forest update detaches it before any draw.
- A WebGL fence gives queued compilation time to retire before the first completion query. The startup chart read happens during that wait. It fills the existing 128 by 128 field cache used by the first vegetation tile. That read previously accounted for 56.9 ms of a 57.6 ms vegetation update near the promenade.
- The preflight checks Three r188 program readiness and resolves uniform and attribute tables before walking. The wrapper restores the prior render target before yielding and retains a public compileAsync fallback. Recheck the wrappers on a Three upgrade.
- Bridges and station lifts built after opening receive the same peninsula lighting as existing structures. This removes seven redundant finish variants. Rounded lift profiles and repeated steel door geometries are shared. Every shaft keeps its own dynamic groups, displays, addresses and drive.
- During the initial downward ride, a desktop visitor on tier 2 or 3 causes up to one large, already-loaded shop texture per idle callback to enter the existing renderer cache. The camera reflection would otherwise request many of those textures at once. The queue stays off on compact and lower-tier profiles. No new image is fetched. The herbarium upload stays deferred until the visitor reaches the promenade.

## Matched browser runs

These traces compare production bundles DqUnk-hp and N-7E4G4u on Chrome with ANGLE OpenGL and an NVIDIA GB10. The 1280 by 720 desktop used tier 2. The 414 by 896 coarse-pointer profile used tier 0 and emulated DPR 2.75. Both ran on the same host. Each sample started in a fresh browser. Other work shared the machine. These are instrumentation results from development, not estimates of physical phone performance.

The continuous camera fixture ran 662 submissions through the apartment, gallery, real lift drive, market, promenade and Loop, then reversed the trip. It advances environmental time by 160 ms per submission to press streaming deadlines. It does not exercise walking physics. Starting from freeze compiles the exposure meter on the first scripted frame. The link counts and status waits below start with the next frame. Waits include driver status and info-log calls of at least 3 ms.

| Quantity | Desktop before | Desktop after | Touch before | Touch after |
|---|---:|---:|---:|---:|
| New program links | 17 | 0 | 14 | 0 |
| Status waits, ms | 194.6 | 0 | 534.5 | 0 |
| Longest boot status call, ms | 1465.8 | 45.6 | 1343.2 | 19.7 |
| Peak gallery submission, ms | 73.5 | 21.3 | 75.4 | 30.8 |
| Peak descent submission, ms | 171.2 | 62.6 | 44.5 | 43.0 |
| Peak market submission, ms | 159.5 | 113.5 | 471.4 | 48.6 |
| Peak promenade submission, ms | 106.8 | 62.2 | 34.9 | 19.8 |
| Peak return submission, ms | 26.6 | 24.3 | 94.9 | 27.6 |
| Submissions ≥50 ms | 6 | 3 | 8 | 2 |
| Submission p95, ms | 25.8 | 24.4 | 24.1 | 29.9 |
| First submitted frame, s | 14.37 | 14.79 | 9.66 | 11.10 |
| Opening GL storage, MiB | 2265.96 | 2265.96 | 909.13 | 909.13 |
| Peak GL storage, MiB | 2564.15 | 2563.23 | 1123.78 | 1123.26 |

The desktop lift built the first market shaft in 21.7 ms, previously 77.3 ms. Five complete lift assemblies gave identical positions, normals, UVs, material names and indices. Their combined independent storage fell by 2,076,800 bytes. The global transforms at 221 steps remained identical. Seven cabin plaques on both profiles passed text, layout and upload tests. The gallery chart remained e271d134.

A separate forward and reverse desktop run covered 33 stationary views. New links after the meter fell from 22 to one. The first Loop submission peak fell from 577.7 to 84.3 ms and its eight late programs disappeared. The first bridge peak fell from 199.1 to 51.8 ms with five fewer late programs. The remaining link appeared at the pier on the boat shadow pass and waited 8.3 ms. Both opening frames were 99.688% nonblack. Across 33 framebuffer checks, 29 hashes matched. Among 12 lossless PNG pairs including the Loop, bridge and slope, the largest change was one 8-bit step, affecting at most 39 RGB channels in a frame.

Opening time and presentation remain variable. The freeze fixture waits for all terrain detail before the first draw. The ordinary launch streams that detail in the background. The touch p95 and both first-frame times above increased under differing concurrent load. A separate desktop pair reached the first frame at 16.14 and 14.14 seconds respectively. A 636 ms between-callback gap also occurred on the optimized return. Neither the instrumented draw timing nor a program count can guarantee display pacing. GL storage here sums nominal allocated texture, renderbuffer and buffer bytes. It excludes driver padding, shader binaries, image decoder caches, JavaScript and compositor memory.

## Reproduction

Build the source under test first. Set DIST to an alternate production directory to compare two bundles without touching either. Use FIRST only for framebuffer checks because synchronous readback can perturb pacing. Timing controls accept W, H, FRAMES, WARMUP, Q and FREEZE. Set FREEZE=0 to allow a normal streaming launch before the test holds simulation time.

```sh
npm run build
WALK=1 LEDGER=1 node tests/preflight.mjs ../private/checks/walk.json
WALK=1 LEDGER=1 TOUCH=1 Q=0 W=414 H=896 DPR=2.75 node tests/preflight.mjs ../private/checks/touch.json
FIRST=1 REPEAT=1 LEDGER=1 PIXELS=seat,balcony,loopfloor,bridge,slope node tests/preflight.mjs ../private/checks/views.json
node tests/preflight-report.mjs ../private/checks/walk.json ../private/checks/touch.json
node tests/cabin-geometry.mjs
```

An optional first argument to the cabin geometry check is a second complete source tree. It compares every attribute, index and sampled transform of those five assemblies. To inspect aerial and rail performance, use the general performance and memory fixtures as well.

## Loading the six room charts

The chart packer submits its single shader as soon as the renderer is available and flushes the queue while source assets load. The effect is measurable in fresh browsers with normal terrain streaming. The timing ledger reports the first shader-info lookup on the program named `Irradiance chart channels`. With compilation delayed until the first batch arrived, that call took 208–213 ms in two touch runs and 128–172 ms in two desktop runs. Starting the same compilation earlier brought those ranges to 6–7 ms and 22–35 ms. The program count and allocated storage were unchanged between these two variants.

| Production bundle | Desktop first frame, s | Desktop GL, MiB | Touch first frame, s | Touch GL, MiB |
|---|---:|---:|---:|---:|
| BdPovpaU, before packing | 11.53–11.74 | 2221.70 | 9.72–9.93 | 899.16 |
| CfnQhZD3, packing on demand | 11.58–11.64 | 2128.57 | 9.26–9.67 | 875.87 |
| ZzYvhgkc, early compilation | 11.53–12.05 | 2128.57 | 9.30–9.40 | 875.87 |

These launch traces used 1440 by 844 at Q2 and the same touch emulation as above, two runs each. All ran from local production builds with the allocation ledger active. Opening time includes initialization, decoding, geometry, scene compilation and texture upload. The early program wait fell consistently. Total startup time, especially on desktop, remained sensitive to other work on the host. See [the storage notes](memory.md) for exact lightmap and material tests.

The two packed builds also avoid constructing a second rounded box when merging vertices. The source of the merge is a plain geometry view of the attributes and index. This saved 93–94 ms in a Node microbenchmark generating 900 boxes. The optional comparison in `tests/cabin-geometry.mjs` checks 240 combinations of size, radius, UV transform and detail, including clipped bevels. All attributes, indices, groups and chart metadata matched.

```sh
DIST=dist STARTUP_ONLY=1 FRAMES=2 node tests/memory.mjs ../private/checks/startup
node tests/cabin-geometry.mjs ../control
```

## Staging program creation

The rail tunnel cuts affect the terrain vertex shader. Once the transport and street layers are complete, the first pass can submit their programs and the finished interiors. The station, promenade and gardens are still under construction. The cooperative housing texture arrives during that work. Uploading it immediately forced a 1001 ms wait in one trace, inside `texSubImage2D`. It now enters the renderer when compilation has finished, before the first draw. All six room charts remain resident. A separate trial that deferred archive lighting made four synchronous transfers, totaling 66.1 ms, in one frame of a rapid flight down from 54 m. That trial was rejected.

The following pair used the relit apartment in bundles WwwZwWxG and Bif8MLDV. Both had the same image decoder, materials and geometry. With the GPU quiet, scheduling was control, candidate, candidate, control. The second pair reversed the order of the profiles. Each entry is a fresh production launch with GL allocation tracking, normal asynchronous terrain streaming, adaptive scaling off and the same display profiles as the preceding table.

| Profile | First frame, original order, s | First frame, reversed order, s | Mean, s | Opening GL inventory |
|---|---:|---:|---:|---:|
| Touch, single stage | 9.250 | 9.591 | 9.421 | 888.23 MiB |
| Touch, two stages | 8.527 | 8.707 | 8.617 | 888.23 MiB |
| Desktop, single stage | 11.352 | 11.004 | 11.178 | 2139.26 MiB |
| Desktop, two stages | 10.883 | 10.890 | 10.886 | 2139.26 MiB |

One separate desktop trace measured 185 scene programs created in the first stage and 60 in the second, plus the earlier chart packer. The interval from creation of the last queued program to the ready marker fell from 1832 to 576 ms. This interval includes the completion polling, shader reflection and final texture transfer. The first draw used 281 programs, 332 textures and 1521 geometries in both traces. A second trace type with optional shader source checksums matched all program pairs on both profiles. The touch framebuffer matched at all 21 room and time-of-day combinations. Eighteen of 21 desktop framebuffers matched. The differing frames were in the apartment. The two lossless apartment PNG pairs saved at dawn and night changed 24 and 14 channel values by a single 8-bit step.

These numbers use submissions on the development host. One additional run with concurrent browsers waited 532 ms for a Lido texture and reached the touch first frame 136 ms later than the control. Neither the staging gain nor the result on this host predicts startup on an individual phone.

```sh
DIST=dist W=1440 H=844 Q=2 FREEZE=0 VIEWS=seat FRAMES=1 WARMUP=1 CHECKS=0 TIMER=0 node tests/preflight.mjs ../private/checks/queue.json
DIST=dist FIRST=1 SIGNATURE=1 REPEAT=1 WARMUP=2 FRAMES=2 node tests/preflight.mjs ../private/checks/variant.json
node tests/preflight-report.mjs ../private/checks/queue.json
```

Set `SIGNATURE=1` in both runs when comparing generated shader sources. The comparison uses shader lengths and checksums grouped by linked program, ignoring submission order. Leave that option off for timings. The report groups bursts separated by more than 150 ms to make the submission pattern visible. Other work on the host can split a burst.

## First visits beyond the square

A repeat of the 33-view route in the relit habitat exposed four remaining reasons to link a program after the visitor starts moving.

- A bicycle at the pier uses a skinned depth material with a texture map. The shadow sample now uses the same skinning and map.
- The boat's local sun camera owns a scene outside the main hierarchy. It compiles against a real hull. The depth render target is still created on the GPU only when a vessel enters range.
- A housing block visible from the bridge sets the shadow side independently of its color material. The sample now honors that side.
- The shopfront placeholder had no vertex attributes. Empty position and normal attributes supply the same program inputs as the streamed display. They contain zero vertices.

| 33-view round trip | New links | Driver status waits ≥3 ms | Program count after return |
|---|---:|---:|---:|
| Desktop Q2, Bif8MLDV | 3 | 140.2 ms | 284 |
| Desktop Q2, yPwBR1lh | 0 | 0 ms | 282 |
| Touch Q0, Bif8MLDV | 4 | 99.4 ms | 279 |
| Touch Q0, yPwBR1lh | 0 | 0 ms | 277 |

Each program pair in the new build matched an existing pair by generated source length and checksum. The two removed pairs were the incorrect housing side and the unused display placeholder variant. All 34 GL storage checkpoints on each profile matched, including opening and return. All 33 touch framebuffers matched. On desktop 24 of 33 hashes matched. Lossless pairs saved for the Loop, bridge, slope and seed shop were identical. At the seat before and after the trip, 12 and 15 channel values respectively differed by one 8-bit step. The other seven differing desktop hashes were not saved as PNGs.

Fresh browsers repeated the tour after integration. Both also covered the 662-frame lift journey in both directions with no new programs after metering. The 1280 by 720 desktop submission p95 was 22.7 ms and the touch p95 was 18.8 ms. Three submissions exceeded 50 ms between the two profiles. The desktop descent reached 50.5 ms during shop reflection uploads. Touch reached 59.4 ms in the court during a reflection update and 56.7 ms entering the market while uploading civic textures. Desktop also had a 316.5 ms gap between submissions in the gallery. Other clients shared the host during these tests. Dependable frame pacing and physical handset performance require separate measurements.

`ASSERT_WARM=1` rejects new programs on the scripted route. It allows the exposure meter on the first step of a frozen launch. The report separates the first scripted frame from later driver waits. The following examples exercise 17 viewpoints followed by the preceding 16 in reverse order.

```sh
DIST=dist W=1440 H=844 Q=2 ASSERT_WARM=1 REPEAT=1 FIRST=1 SIGNATURE=1 LEDGER=1 WARMUP=2 FRAMES=2 TIMER=0 node tests/preflight.mjs ../private/checks/tour-desktop.json
DIST=dist TOUCH=1 W=414 H=896 DPR=2.75 Q=0 ASSERT_WARM=1 REPEAT=1 FIRST=1 SIGNATURE=1 LEDGER=1 WARMUP=2 FRAMES=2 TIMER=0 node tests/preflight.mjs ../private/checks/tour-touch.json
```

Add `PIXELS=seat,back-seat,loopfloor,seedshop,bridge,slope` to save those lossless frames. Compare traces of the same profile with `node tests/preflight-report.mjs before.json after.json`. Optional shader signatures sample the complete source with FNV-1a over JavaScript character codes. Keep a separate pixel comparison because matching sources can still produce different images.

## Outlying vegetation

The train and shop tour reached two program variants that the downtown sweep missed. One appeared in the archive's shadow pass. Another appeared near the Rim Line bore. A dedicated camera route now visits the archive, the first Snyder blossom, reed beds, four directions at the tunnel, the embankments and the high forest. It starts in the apartment, visits 15 additional poses and reverses them. It changes camera positions abruptly to expose first-use costs.

The comparison script requires Python 3 and Pillow. Run the same command for each bundle, using a different `DIST` and output filename. Leave off `ASSERT_WARM` on the control capture. Use `TOUCH=1 W=414 H=896 DPR=2.75 Q=0` in place of the desktop profile to exercise the compact path.

```sh
OUTSKIRTS=1 DIST=dist W=1440 H=844 Q=2 ASSERT_WARM=1 SIGNATURE=1 WARMUP=1 FRAMES=2 TIMER=0 FIRST=1 REPEAT=1 LEDGER=1 PIXELS=archive,blossom,reed,water,shrub,edge,bank,distant node tests/preflight.mjs ../private/checks/outlying.json
node tests/preflight-report.mjs ../private/checks/control.json ../private/checks/outlying.json
python3 tests/preflight-compare.py ../private/checks/control.json ../private/checks/outlying.json
```

This compares the multiset of linked shader signatures, per-stage live and uploaded bytes, and RGB values for the selected lossless frames. The report lists any other differing hashes without saved pixels. Use `--max-step 1 --max-removed 2` only to reproduce the earlier downtown comparison that retired two unused variants.

The wXyftHlZ control includes the revised canopies. Six late links on both profiles came from the outlying brush, two surveyed crown levels, the Snyder pear's sun and transmission passes and the riverbank reed shadow. In CyxkUM8a the renderer sees those programs during preparation. The four zero-instance forest samples share real layer materials and the actual crown geometries. They are detached before the first forest draw. The petal camera's render target still waits for the close inspection.

| Metric | Desktop control | Desktop prepared | Touch control | Touch prepared |
|---|---:|---:|---:|---:|
| Links after first frame | 6 | 0 | 6 | 0 |
| Status waits ≥3 ms in those views, ms | 590.9 | 0 | 433.4 | 0 |
| First view at tunnel, ms | 456.4 | 43.7 | 182.1 | 43.5 |
| First westward turn there, ms | 177.2 | 13.7 | 169.5 | 11.0 |
| Program pairs by return | 288 | 288 | 283 | 283 |

These route measurements shared the GPU with other processes. A wait can include other jobs ahead of that shader. All shader signatures, 32 GL storage and upload checkpoints per profile and eight selected lossless frames per profile matched. The touch sweep also matched all 31 full-frame hashes. The desktop sweep matched 27. Four hashes differed in the apartment, upstream and in the woods. The selected PNGs did not include those frames.

A separate serial launch with normal background terrain loading retained 931,378,199 tracked GL bytes on touch and 2,243,228,431 on desktop at the first draw, unchanged from the control. Startup took 8.313 and 8.539 s on touch and 15.947 and 12.216 s on desktop, control then prepared. The touch opening included six more programs and took 226 ms longer on that run. The desktop trace contained a single 4,579 ms long task in the control and a 1,076 ms task at the same point in the prepared run. One pair does not establish a desktop startup improvement.

## District sun and quality changes

One additional shader appeared on first train arrival as the district evolved. A five-step solar sweep reproduced it in the apartment at 13.7 h. A proxy with positions alone needs a different program from a mesh that uses the same lighting material and has normals. Compiling the entire district shadow scene added an extra unused variant. The renderer now prepares a single non-instanced proxy without normals for each affected material. In the CI2bKhPx and C52cHYQB comparison, all 288 shader signatures, 12 GL checkpoints and 11 touch framebuffer hashes matched. The new link disappeared. It had waited 1.6 ms in the control.

```sh
SOLAR=1 VIEWS=seat,balcony,pier,toward,bridge,court TOUCH=1 W=414 H=896 DPR=2.75 Q=0 REPEAT=1 FIRST=1 SIGNATURE=1 LEDGER=1 WARMUP=1 FRAMES=4 TIMER=0 PIXELS=seat,pier,bridge,court DIST=dist ASSERT_WARM=1 node tests/preflight.mjs ../private/checks/solar.json
DIST=dist ASSERT_WARM=1 CHECK_TILES=1 node tests/memory.mjs ../private/checks/rail
node --test tests/preflight.test.mjs
```

The solar fixture changes the hour every frame in the sequence 6.3, 10.6, 13.7, 17.6, 20.8. The saved images are the last frame at each camera position. The rail fixture checks actual shader creation outside explicit quality changes. It includes 23 stages, shops and trains, six tier changes and a return to the starting room. See [the memory measurements](memory.md). The Node tests check rendering order, fallback behavior, deferred atlas transfer and compiler inputs without a GPU.

## Image uploads during the first descent

Shop windows entering the lift reflection brought a second cost after linking. Chrome could spend tens of milliseconds in a single `texSubImage2D` call, even after an image element had completed `decode()`. Constructing a bitmap from that element could still block the main thread. Decoding the encoded Blob in advance allowed the browser to work asynchronously. In an eight-source microbenchmark, uploads of the graft register, archive bindings and herbarium took 41.4, 36.6 and 27.7 ms through image elements, then 7.3, 4.6 and 2.2 ms through prepared bitmaps. Every base-level RGBA checksum matched.

The loader retains the ordinary image element and reuses the same encoded response for selected maps. The pear illustration and copper normal map occur in multiple rooms. Keeping those two in the native image cache eliminated two repeat requests in Chromium. The compact ASTC path retains priority. Unsupported orientation, failed fetch or decode, concurrent modification and hardware-dependent resizing all retain a native image path.

* At startup, at most three images decode per batch. The working allowance is 60 MiB of RGBA8 on desktop and 16 MiB on compact, or one larger plate if required. The first decode overlaps shader linking. Transfers wait for the existing fence. An experiment submitting an image during compilation had to wait about 240 ms inside GL.
* On desktop at quality 2 or 3, the descending passenger prepares the next two shop sources. The existing queue submits at most one texture per rendered frame. The herbarium still uploads on demand. On compact, only five sources prepare in advance, all with demand-driven GL allocation.
* Three gets the final orientation, unassociated alpha and unchanged color-space settings. After upload the loader restores the original image and callback, then closes the bitmap. An unused bitmap expires after 18 seconds. The one-shot startup queue declines later requests.

### Measurements

Production bundles ran in fresh Chrome 159.0.8154.112 processes on Linux ARM64 with the NVIDIA GB10. The 1,920 × 1,080 view uses quality 2 at DPR 1. The 390 × 844 touch view uses quality 0 at DPR 2 on the same computer. Mobile thermal and driver behavior remain unmeasured.

The two bundles used identical assets and the same snapshot of the scene. The native reference `index-BOF0BOtJ.js` retains the preceding image loader and idle queue. The candidate `index-D3bM5lfK.js` uses the current transfers. Each walks 662 deterministic frames from the apartment via the lift through the market and back. The fixture advances simulation time by 160 ms per rendered frame, deliberately shortening the time available to prepare materials. Its frozen launch waits for fine terrain before submitting the first frame. Regular entry streams those tiles later.

Two isolated pairs of walks per profile ran in opposite orders, for four browser launches per profile. Callback spacing pools 544 same-leg intervals from descent through the Loop, leaving out the synchronization between legs. Upload totals are per-run means of instrumented `texSubImage2D` calls lasting at least 3 ms. Smaller transfers are outside the counter. A high call time can include waiting for earlier GPU work.

| Observation | Desktop, native → prepared | Touch, native → prepared |
| --- | ---: | ---: |
| Startup uploads, ms | 2,534.0 → 1,385.1 | 813.8 → 557.4 |
| Route uploads, ms | 227.6 → 74.8 | 80.1 → 25.2 |
| Longest single route upload, ms | 50.9 → 24.2 | 17.8 → 5.6 |
| Callback interval p50, ms | 20.1 → 19.8 | 16.8 → 16.8 |
| Callback interval p95, ms | 29.3 → 28.2 | 21.7 → 21.8 |
| Callback interval p99, ms | 51.7 → 49.3 | 40.4 → 33.9 |
| Intervals at least 50 ms | 6 → 5 | 2 → 0 |

The desktop outlier remained substantial. Several smaller shop maps entered the reflection together at descent frame 46. The herbarium still took 22–23 ms on its first full draw with a prepared source. The worst outbound interval moved only from 72.6 to 71.9 ms. The upload savings do not translate directly to a frame-rate gain.

Mean first-frame submission in the frozen fixture moved from 13.678 to 13.438 s on desktop and 8.737 to 8.711 s on compact. One isolated live desktop pair submitted in 11.624 and 11.359 s. Two extra live starts per profile sharing the GPU with other tasks were highly variable. One of them spent 666 ms in a 1,024 × 1,024 bitmap upload. That stall did not recur during isolated tests and its cause is unresolved. The evidence for shorter startup is weaker than the evidence for faster street uploads.

A separate pass measured exactly matching upload and allocation counters at 19 checkpoints in each profile. All 310 desktop and 305 compact program signatures matched. No new shader linked after the first manual frame. The monitored 65 desktop and 24 compact image requests transferred 26,682,102 and 9,901,115 bytes respectively, identical to the reference.

| Profile | Image stores checked | Mip levels matched | Logical GL opening → peak | Extra decoded RGBA peak, startup / ride |
| --- | ---: | ---: | --- | --- |
| Desktop | 67 | 746 | 2,360.8 → 2,674.3 MiB | 60 / 37.31 MiB |
| Compact | 25 | 258 | 857.4 → 1,065.7 MiB | 16 / 15.91 MiB |

The GL totals include buffers, textures and renderbuffers. Compact still exceeds 1 GiB during this route, a real constraint for lower-memory devices. The bitmap column measures only additional prepared surfaces. Every one closed before route completion. Host decoder caches, short-lived decode workspaces and private GPU driver allocations are outside these counters.

All nine compact PNGs matched. Across nine desktop captures, four RGB channels differed by one 8-bit level in two return views. Repeating an unchanged control had already shown six such one-level differences. A negative test on the earlier matched scene rejected one fetch and three bitmap decodes. It preserved all 258 compact mip levels and the nine saved camera images.

### Reproduction

The included control builder disables the bitmap selectors while retaining the current scheduler. It passed the same shader, texture, endpoint and GL storage checks as the historical reference. It leaves the source untouched and requires an unused output directory. Build both bundles from matching assets. Use a distinct trace name for each. For the touch profile replace the viewport variables with `W=390 H=844 DPR=2 TOUCH=1 Q=0`.

```sh
npm run build
node --test tests/loading.test.mjs tests/portable.test.mjs tests/preflight.test.mjs
export CONTROL=../private/checks/images-native CANDIDATE=dist
node tests/native-images.mjs "$CONTROL"
export W=1920 H=1080 DPR=1 TOUCH=0 Q=2
export WALK=1 SIGNATURE=1 LEDGER=1
DIST="$CONTROL" node tests/preflight.mjs ../private/checks/ride-native.json
DIST="$CANDIDATE" node tests/preflight.mjs ../private/checks/ride.json
node tests/preflight-report.mjs ../private/checks/ride-native.json ../private/checks/ride.json
DIST="$CANDIDATE" WALK=0 LEDGER=0 SIGNATURE=0 FREEZE=0 VIEWS=seat WARMUP=1 FRAMES=1 TIMER=0 CHECKS=0 node tests/preflight.mjs ../private/checks/entry.json
```

Use a separate pass for the synchronizing texture and PNG reads. The Python comparison requires Pillow. Keep the same dwell in both traces so the background transfer queue has time to finish. For failed fetch and decode tests, follow the instructions in the next section.

```sh
export DWELL=430 UPLOADS=1 PIXELS=wake,descent,court,market,promenade,Loop,back-market,ascent,back-wake
DIST="$CONTROL" node tests/preflight.mjs ../private/checks/images-native.json
DIST="$CANDIDATE" node tests/preflight.mjs ../private/checks/images.json
python3 tests/preflight-compare.py ../private/checks/images-native.json ../private/checks/images.json --max-step 1 --max-changes 8
unset DWELL UPLOADS PIXELS WALK SIGNATURE LEDGER
```

The test reads every mip level of each monitored texture through a temporary framebuffer. Since `16cbcfd` the inventory includes both resolutions of the curtain plate and nine extra compact images. The Lido faience mask uses normalized RG8. Its RGBA readback supplies blue zero and opaque alpha alongside the original two channels. Each level uses one order-sensitive checksum and a second sum. The comparison includes dimensions, internal format, source path and duplicate stores. It also checks resource timing entries, released bitmaps, endpoint poses, program signatures, live GL storage by object kind and cumulative uploads.

## Preparing for an early exit or flight

A visitor can fly straight to the market without waiting for the lift. The full-size tier 2 and 3 renderer now starts preparing 24 already downloaded street materials during idle periods. It waits for 3.4 seconds of simulation in the room, or begins earlier on opening the door, descending or taking off. It decodes one source, checks again after the asynchronous work, and transfers it on another idle callback. A normal draw always has the original image if it arrives first. Failed decodes, a quality reduction or lost context do not force a new upload. Compact and low-tier renderers avoid the new queue.

A matched desktop run used the same scheduling with HTML images in the control and prepared bitmaps in the candidate. The visible result held across 321 shader signatures, 73 image stores, 811 mip levels, 71 monitored requests, 20 GL checkpoints and 18 route endpoints. Eight of nine 1080p PNG pairs matched exactly. Three RGB components differed by one level during the ascent. The two traces each transferred 27,972,902 bytes of monitored images. The additional prepared bitmap surfaces peaked at 60 MiB during launch and 16 MiB during the walk. All closed.

There is a residency cost. After a 430-frame stay in the room in that development build, the GL inventory rose from 2,367.5 to 2,528.1 MiB, including material needed for a sudden flight. The route peaked at 2,709.2 MiB. Three of the textures, totalling 28.67 MiB, were never sampled on the lift-only trip. A quick exit can still beat the queue, and the first street view can still miss frames. Compare delivered timing separately from texture readback.

For a deliberate failure comparison choose a fresh control output and two fresh trace filenames. Build the control using `REJECT_BITMAP=1 node tests/native-images.mjs "$CONTROL"`. This leaves the affected district images to normal first use in both schedules. Enable `REJECT_BITMAP=1` on the candidate trace as well. The fixture rejects the register fetch and the archive and resident bitmap decodes, then checks ordinary image storage, every mip level and the GL checkpoints. Check the printed list of forced failures.

## Cold connections and progress

One very early batch of 65 preload hints competed with the forest survey and delayed the first street. It finished downloading about a second sooner, with almost no improvement in first frame time. Starting to compile the interior before its final neighbours also increased waiting on the rendering thread. The first revision started three short groups of independent requests alongside construction of the preceding district. Those fourteen hints covered four light tables and ten binary responses. Each used the application's own URL resolver and the request mode of its eventual loader.

A matched local network test used isolated Chrome processes and a loopback HTTP/2 server, a simulated 96 Mbit/s downstream link and 80 ms of added latency. It included a one-use local certificate, normal loading, CPU and GPU setup. Between the updated progress indicator alone and adding the three batches, the first frame was submitted at 17.092 and 15.861 seconds on desktop, then 12.910 and 12.136 seconds on touch emulation. Desktop ran first without the hints. Touch ran first with them. There were no duplicate file requests, GL errors or loading failures. These are single observations of each combination. They do not predict Internet or handset latency.

The register now reports actual progress at the garden, quay, transit, lighting and transfer stages. In this desktop run, it remained on the same reading for up to 2.02 s. The old progress report stayed at 83% for over ten seconds during a similar test. The last draw can still block the browser's main thread for a moment.

To reproduce the cold launch, install OpenSSL and Chrome, then run the following commands after building. The fixture binds only to loopback and removes the temporary certificate and key. The output lists the server requests, browser timing entries, visual progress log, first frame submission, first animation callbacks and GL status. An ordinary playback test measures the subsequent walk.

```sh
MBPS=96 RTT=80 node tests/first-visit.mjs ../scratch/first-desktop.json
TOUCH=1 MBPS=96 RTT=80 node tests/first-visit.mjs ../scratch/first-touch.json
DIST=dist node tests/playback.mjs ../scratch/walk
```

## Starting the next district

When the terrain survey finishes, the browser can request the grove, wave field, forest plots and branch geometry while the application builds the ground and settlements. The four shop lighting payloads start after the forest and river are ready. The transit group now starts before intake assembly. Two Snyder blossom textures join the planting group. All 24 hints are optional. Each of the five groups uses the original request destination and URL resolver. The loaders, retries, readiness checks, shader warmup and first draw are unchanged.

The following medians use the cold HTTP/2 fixture above in fresh Chrome processes on the GB10. Each block ran both builds twice with the order reversed in the second pair. Each comparison uses identical art and a 96 Mbit/s connection with 80 ms added latency. The figures measure navigation through first frame submission, in seconds.

| Revision | Display | Visits per build | Previous | Revised |
|---|---|---:|---:|---:|
| `6a4d618` | Desktop | 4 | 17.090 | 16.220 |
| `6a4d618` | Touch emulation | 4 | 12.852 | 12.413 |
| `16cbcfd` | Desktop | 4 | 17.201 | 16.469 |
| `16cbcfd` | Touch emulation | 4 | 12.999 | 12.260 |

The matched runs had no duplicate requests, failed transfers or GL errors. On a separate attempt Chrome reported ERR_NETWORK_CHANGED for thirteen images. Each image retried once and the world opened, with the first frame submitted at 16.447 s. The affected block was restarted on a stable connection. Chrome sometimes warned about preloads awaiting a later builder. Separate request tracing confirmed that the corresponding consumers used those resources. These are loopback measurements. The portrait profile emulates touch on the same computer.
