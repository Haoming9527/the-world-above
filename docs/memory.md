# WebGL storage and startup stalls

## Reproduce

Run these commands from the site directory. The first two commands build and profile a production bundle. Omitting `DIST` profiles `BASE_URL`, which defaults to the local development server on port 5178. Use a fresh output directory for each comparison.

```sh
npm run build
DIST=dist node tests/memory.mjs ../private/memory/run
node tests/memory-report.mjs ../private/memory/run/desktop.json
node tests/memory-report.mjs ../private/memory/before/touch.json ../private/memory/after/touch.json
```

The runner launches Chrome with Playwright. Set `CHROME` to override the executable. Profiles run sequentially in separate browsers. `PROFILES=touch` or `PROFILES=desktop` selects one. `PROFILES=desktop3` starts a separate desktop run at Q3. Each run produces a raw JSON capture and a smaller `.summary.json` with exact byte counts. The latter lists stage totals, live storage by asset family and render role, largest stores, network requests, first-use calls, long tasks and gaps between animation callbacks. `groups[].series` follows the order of `stages`.

The test opens a fresh document with a WebGL2 fixture, checks its byte counts and releases every store. It checks 2D and mutable mip chains, cube faces, 3D and array textures, multisampled renderbuffers, partial buffer writes and compressed sRGB BC1 and BC7 blocks when the extensions are available. The runner then installs the same instrumentation before application code on a fresh navigation. Each stage reconciles its live object list against independent allocation and release counters. An unknown texture format, context loss, GL error, failed request or script error fails the run.

On builds supporting dynamic terrain, the runner waits for pending replacements after each quality change and records a final draw after the swap. On a BC7-capable desktop, `CHECK_TILES=1` additionally requires all four retained handles to match the current quality, including the exact GPU format, byte count and mip count. It also checks that compact profiles and a Q0 downgrade to base terrain have released all four detail stores.

With the full itinerary, set `ASSERT_WARM=1` to reject shader creation outside startup and deliberate quality changes. The trace still counts programs added during a quality switch. A new multisampling mode can change leaf coverage while a move from low to high enables near-focus passes. See [the render preflight checks](preflight.md) for the fixed-quality routes.

For comparison of two **WebP** terrain loaders, measure the startup path and read the actual GPU texture levels after timing. Use `REUPLOAD=1` to recreate each of those textures in the disposable test page and check the retained source. The report command compares the SHA-256 digest of every mip level across builds. Set `PROFILES=desktop3` for both builds when Q2 selects compressed terrain.

```sh
PROFILES=desktop3 STARTUP_ONLY=1 TILES=1 DIST=control/dist node tests/memory.mjs ../private/memory/control
PROFILES=desktop3 STARTUP_ONLY=1 TILES=1 REUPLOAD=1 DIST=candidate/dist node tests/memory.mjs ../private/memory/candidate
node tests/memory-report.mjs ../private/memory/control/desktop3.json ../private/memory/candidate/desktop3.json
```

## What the numbers mean

- **Storage** counts live GL texture levels, renderbuffers including requested samples, vertex and index buffers, dynamic attributes and other allocated buffer stores. Depth24 is charged at four bytes per pixel. Compressed formats use block sizes with the smallest levels rounded to whole blocks. One MiB is 1,048,576 bytes.
- **Uploads** count logical source bytes written through GL calls. The same bytes may be rewritten every frame. Automatically generated mipmaps increase storage without increasing client uploads.
- **Network** uses browser resource timings. Encoded response bodies and browser-reported transfer sizes are separate columns. Cache hits and assets fetched inside a worker may require separate accounting.
- **Timing** includes browser instrumentation overhead. Frame submission, optional disjoint timer queries and CPU calls are recorded independently. A slow program-status query can wait behind unrelated queued GPU work. The material attached to that call identifies where the wait became visible. The timings diagnose stalls and should be kept separate from frame-rate measurements.

Totals represent nominal storage requested through tracked WebGL2 APIs. Native driver alignment, implicit staging, program binaries, browser surfaces, the default drawing buffer, JS heap, decoded images and delayed driver reclamation are outside this estimate. Classifications use source URLs, texture names, framebuffers and Three.js objects where available. A shared handle counts once. Unlabelled storage remains in the totals.

## Rail tour after shader preparation

The C52cHYQB production build used packed room lighting and the additional woodland, blossom and district shader preparation. Both profiles ran in fresh Chrome processes on the GB10. The touch profile emulates a 414 by 896 viewport at DPR 2.75. Desktop uses 1440 by 844 at DPR 1. Neither reading includes program binaries, browser image storage, the JS heap, the compositor or native GL driver overhead.

| WebGL storage, MiB | Desktop Q2 | Touch Q0 |
|---|---:|---:|
| First submission | 2139.66 | 888.47 |
| Initial streaming complete | 2239.95 | 893.74 |
| Balcony | 2241.96 | 894.00 |
| Street | 2403.87 | 981.76 |
| Café | 2404.27 | 1016.71 |
| Cycle workshop | 2409.01 | 1034.79 |
| Grafts | 2461.05 | 1060.98 |
| Archive | 2489.50 | 1075.33 |
| Intake | 2541.73 | 1084.05 |
| Train arrival | 2595.95 | 1112.34 |
| Train cabin | 2641.08 | 1122.71 |
| Tunnel | 2661.63 | 1121.65 |
| First Q3 after streaming | 3039.84 | 1556.81 |
| Peak including tile replacement | 3061.18 | 1556.81 |
| Back home at starting tier | 2615.13 | 1127.26 |

All 23 allocation inventories reconciled. The six quality changes released obsolete terrain stores at every step. The second return to the initial tier differed from the first by +0.02 MiB on desktop and −0.57 MiB on touch. Browser resource entries reported 99.39 MiB in 311 response bodies and 63.61 MiB in 301 bodies respectively, including the tier changes and return trip.

No program was created on the camera route after boot except on deliberate tier changes. The desktop started with 293 programs, the compact profile with 288. Changing tiers introduced one additional multisampling variant on desktop and that variant plus four near-focus programs on touch. The first status checks for changed vegetation coverage waited 192.5 and 186.8 ms respectively. A touch focus program waited 51.1 ms. These calls accounted for all instrumented GL calls over 50 ms after boot in those runs. The actual controls can pause when switching tiers. Avoid using these shared-host diagnostics to estimate a phone's frame rate.

## Earlier integrated production snapshot

The production bundle `index-cWbsA9XI.js` included dynamic terrain selection, compact lighting, revised lettering, the cooperative houses and the boat-shadow fix. These numbers apply to this build and the measured route. Later additions and other combinations of camera, time and resolution can change them. The comparison used Chrome 159 and ANGLE on one NVIDIA GB10. Desktop and emulated touch ran sequentially. Both passed all 23 checkpoints with `CHECK_TILES=1`. The same cold navigation, settlement and camera procedure was used for both. No GL errors, unaccounted stores or failed asset requests were reported.

| Live GL storage in MiB | Desktop Q2 | Touch Q0 |
|---|---:|---:|
| First draw | 2124.66 | 853.91 |
| Initial terrain ready | 2213.77 | 854.55 |
| Balcony | 2215.17 | 854.80 |
| Gallery | 2267.21 | 877.40 |
| Street | 2359.74 | 924.69 |
| Café | 2360.08 | 957.68 |
| Cycle workshop | 2364.78 | 975.76 |
| Grafts | 2416.81 | 1001.94 |
| Archive | 2443.75 | 1016.41 |
| Intake | 2495.00 | 1025.00 |
| Train arrival | 2549.55 | 1053.95 |
| River train | 2568.74 | 1059.92 |
| Cabin | 2569.81 | 1062.84 |
| Tunnel | 2585.05 | 1061.93 |
| Platform after ride | 2584.73 | 1060.55 |
| First Q3 after settlement | 2962.82 | 1454.12 |
| Highest instantaneous storage, including replacement | 2984.15 | 1454.12 |
| Home at starting tier | 2539.20 | 1064.77 |

- Browser-reported response bodies totalled 91.01 MiB across 289 entries on desktop and 57.78 MiB across 279 on touch. Transfer sizes were 91.09 and 57.85 MiB. Each profile uploaded each of its 24 baked lighting plates once.
- The two returns to the starting quality differed by +0.68 MiB on desktop and −0.90 MiB on touch. In both profiles the 24 MiB high-quality local river shadow map was gone after each downgrade. The first Q3 desktop peak exceeded its settled size by one compressed quadrant of 21.33 MiB.
- The largest touch allocations introduced at Q3 were district shadows, camera output and sun shadows. Their individual high points were 144.00, 130.58 and 72.00 MiB. The desktop close-focus allocation was 28.66 MiB. The touch traversal left it deferred. This route does not cover every optional interaction.
- The renderer grew from 220 to 247 programs on desktop and 215 to 239 on touch. Program waits over 100 ms on at least one profile included the East Bridge parapet, an East Station rail, train-station joinery and canal vegetation. Both runs shared the GPU with other work. The initial completion query alone waited 8.08 s on desktop and 6.74 s on touch, substantially longer than in the quieter controlled comparison below. Use the separate performance tests for frame-rate measurements.

## Controlled compact-light comparison

This comparison used two frozen production builds. The only change was the choice of compact interior lighting files for the compact asset profile. Both builds already included early uploads of the irradiance maps and shader warmup against the linear scene target. The desktop terrain used four full-resolution WebP detail tiles in both builds. The numbers below identify this comparison point so later terrain or asset changes can be measured separately.

Chrome 159 on Linux used ANGLE and the NVIDIA GB10. Desktop started at Q2 with a 1440 × 844 drawing buffer. Touch emulation started at Q0 with a 414 × 896 viewport, a device scale factor of 2.75 and a 530 × 1147 drawing buffer. Touch emulation exercised the compact asset policy on the same GPU. Physical mobile hardware remains unmeasured.

Startup used the normal asset-loading path with automatic resolution adjustment disabled. After first draw the script froze the simulation, waited for optional terrain streaming, then placed the real player or camera at repeatable positions. Each stage drew six frames and the arrival sweep drew twelve. These abrupt jumps expose first-use costs that can be spread over multiple frames during a walk. After the train route, both profiles cycled through Q3, Q1, the other starting tier, the initial tier, Q3 and the initial tier again.

| Live GL storage, MiB | Desktop control | Desktop candidate | Touch control | Touch candidate |
|---|---:|---:|---:|---:|
| First draw | 1959.98 | 1959.98 | 1100.49 | 821.12 |
| Terrain ready | 2305.40 | 2305.40 | 1101.12 | 821.75 |
| Balcony | 2307.69 | 2307.69 | 1101.38 | 822.00 |
| Gallery | 2358.83 | 2358.83 | 1135.32 | 855.95 |
| Street | 2450.34 | 2450.34 | 1174.00 | 892.73 |
| Café | 2461.30 | 2461.30 | 1206.99 | 927.61 |
| Cycle workshop | 2466.00 | 2466.00 | 1225.05 | 945.67 |
| Grafts | 2517.99 | 2517.99 | 1251.18 | 971.80 |
| Archive | 2544.93 | 2544.93 | 1265.65 | 986.27 |
| Train arrival | 2589.30 | 2589.30 | 1307.22 | 1027.85 |
| River train | 2609.61 | 2608.49 | 1313.20 | 1033.83 |
| Cabin | 2610.57 | 2609.45 | 1316.10 | 1036.73 |
| Tunnel | 2625.00 | 2624.28 | 1315.21 | 1035.83 |
| Second platform visit | 2624.68 | 2623.96 | 1313.82 | 1034.45 |
| Q3 first visit | 2767.63 | 2766.91 | 1706.38 | 1426.37 |
| Initial tier, first return | 2621.68 | 2620.96 | 1340.97 | 1061.60 |
| Q3 second visit | 2745.71 | 2744.99 | 1703.22 | 1424.15 |
| Initial tier, second return | 2621.70 | 2620.98 | 1342.10 | 1060.70 |
| Home again | 2625.29 | 2624.57 | 1340.84 | 1061.33 |

The 24 interior maps were each uploaded once. On touch their combined storage and upload cost fell from **372.500 to 93.125 MiB**. Their encoded bodies fell from 4,752,690 to 2,414,128 bytes. Total touch response bodies fell from 55.10 to 52.87 MiB across 262 requests. Desktop remained at 84.83 MiB across 268 requests. The independent filtering and lighting checks are in [compact-light.md](compact-light.md).

Additional geometry and materials remained resident when returning home. In the candidate, the second return to the starting quality differed from the first by +0.02 MiB on desktop and −0.90 MiB on touch. This short test found no substantial increase across repeated quality changes. It does not exercise long-term travel through the whole cylinder.

## Largest allocations

The table gives peak live storage within each non-target texture group during the compact-light candidate run. Paths denote source assets. The sign and planting rows include generated canvases or packed data. Other roles and all raw handles are retained in the JSON. Per-group maxima can occur in different frames.

| Texture group | Desktop MiB | Touch MiB |
|---|---:|---:|
| Interior light | 372.5 | 93.1 |
| Four streamed terrain tiles | 341.3 | 0.0 |
| `/surfaces` | 160.7 | 23.9 |
| `/residents` | 106.7 | 26.7 |
| `/fieldmats` | 95.8 | 13.4 |
| `/botany` | 90.7 | 22.7 |
| Rail and station graphics | 77.0 | 69.1 |
| `/kitchen` | 63.8 | 15.0 |
| Planting and garden graphics | 63.7 | 49.7 |
| `/breakfast` | 59.6 | 13.2 |
| `/cafe` | 54.0 | 38.0 |
| `/grove` | 51.3 | 18.8 |
| `/geography` excluding detail tiles | 48.0 | 48.0 |

At first draw, desktop held 1,758.9 MiB in textures, 89.1 MiB in renderbuffers and 111.9 MiB in other buffers. Touch held 706.6, 6.0 and 108.6 MiB respectively. At the first Q3 stop, desktop reached 2,391.1, 141.1 and 234.6 MiB. Touch reached 1,032.6, 190.0 and 203.9 MiB. Apartment buffers alone peaked at 55.5 MiB, with the market close behind at roughly 52 MiB.

The Q3 district shadow target cost 144 MiB across colour and depth. The sun shadow pair cost 72 MiB and the river shadow pair cost 24 MiB. Four-sample scene colour, depth and their resolves together accounted for 69.5 MiB at 1440 × 844 and 130.6 MiB at 1027 × 2222. This increase on the touch profile is due to its larger drawing buffer at Q3. Quality selection retained the compact source textures chosen at startup.

## Waits and first use

The following timings are from the two candidate captures in the controlled table. The first three rows give milliseconds from navigation to the application mark. Other rows show the first draw's client submission time followed by the median of the remaining draws, in milliseconds. Browser timing can vary significantly when the same GPU is in concurrent use.

| Milestone or place | Desktop | Touch |
|---|---:|---:|
| Initial assets ready | 1967 | 2016 |
| Shader warmup complete | 5759 | 5691 |
| First draw submitted | 9860 | 7478 |
| Balcony | 12.3 / 7.4 | 9.8 / 5.8 |
| Gallery | 47.9 / 15.7 | 44.5 / 10.2 |
| Street | 299.3 / 10.0 | 97.8 / 9.9 |
| Café | 105.6 / 4.5 | 84.0 / 5.3 |
| Cycle workshop | 85.9 / 6.0 | 105.7 / 5.1 |
| Grafts | 104.0 / 5.2 | 46.2 / 5.3 |
| Archive | 77.6 / 4.7 | 46.4 / 4.9 |
| Arrival sweep | 49.0 / 16.4 | 121.0 / 13.0 |
| River train | 50.0 / 10.0 | 19.4 / 7.4 |
| Cabin | 22.5 / 9.5 | 73.5 / 6.7 |
| Tunnel | 57.2 / 6.0 | 22.0 / 5.4 |

Across the four control and candidate captures the following costs warrant attention.

- The first completion-status poll for parallel shader compilation took 925–1072 ms. First-use log queries also paused on already linked materials, reaching 765 ms once in initial streaming. A dedicated trace identified the completion poll as enum `0x91b1`. GPU queue timing prevents assigning these waits to a single shader.
- Desktop startup texture calls above 50 ms included the resident cloth atlas, both sill maps, garden normals, oak colour, floor colour, grove sprigs, terrain colour and cover, and the elevation volume. The resident atlas alone cost 85.3 MiB including mips and its two upload timings were 192 and 311 ms. The slowest sill upload was 754 ms in the control run. Touch repeated the base terrain and cover waits and added the visitor plumage image.
- Entering the street and shops first created additional depth variants. The touch arrival and cabin views also triggered first-use costs. The detailed JSON records individual GL calls as well as complete frame submissions, even when many short calls add up to a long frame.
- Changing quality queried new canal-plant lighting variants for 79–87 ms in these captures. The first Q1 change on touch took 127 ms in the setting callback itself. Its target dimensions changed substantially. Longer waits in repeat runs coincided with other GPU activity.

## Desktop WebP streaming experiment

The original four streamed tiles each allocated 85.33 MiB including all 13 mip levels. Four separate builds isolated how the source reached the renderer. The source images, renderer, 4096 × 4096 tile resolution and final mip chains remained identical. Each timing below is the range across four uploads in a single run.

| Source given to WebGL | Synchronous upload per tile | Behaviour |
|---|---:|---|
| HTML image | 214–236 ms | Four long tasks |
| HTML image after `decode()` | 216–231 ms | The wait remained |
| Bitmap created from the HTML image | 31–41 ms | Bitmap creation itself caused 179–256 ms long tasks |
| Bitmap created from a fetched Blob | 32–40 ms | Decoding took 171–195 ms asynchronously, with no long tasks after the first draw in this repeat |

The single-fetch Blob variant used the same Blob to load a recoverable HTML image via an object URL and to create a temporary bitmap. It set colour-space conversion and premultiplication to `none` for the bitmap, retained the renderer's sRGB texture format and kept the original unflipped orientation. After upload it restored the image, closed the bitmap and released the temporary URL. The four network bodies and all 52 mip digests matched the original. All 52 also matched after re-creating the textures from the retained images. One busy run still waited 406 ms on its first bitmap upload. The decode change alone cannot guarantee a frame budget or reduce resident storage.

## District integration check

A later run against the development server included street fittings, the water intake and its reflection. This run still used WebP terrain. The route added the intake after the archive, bringing the total to 23 snapshots. Both profiles completed with no GL errors, unknown allocation formats, asset failures or lost contexts.

| Live GL storage, MiB | Desktop | Touch |
|---|---:|---:|
| First draw | 2032.68 | 851.78 |
| Terrain ready | 2377.79 | 852.41 |
| Balcony | 2379.17 | 852.67 |
| Street | 2522.76 | 924.87 |
| Archive | 2617.45 | 1016.57 |
| Intake | 2668.70 | 1025.17 |
| Cabin | 2733.22 | 1076.44 |
| Q3 peak | 2871.01 | 1465.19 |
| Home again | 2726.60 | 1098.66 |

The intake added 51.25 MiB on desktop and 8.60 MiB on touch at that point in the route. Its first draw took 141.2 and 40.8 ms respectively. The following five draws had medians of 11.0 and 5.0 ms. Of the additional storage retained on returning home, market buffers accounted for about 50 MiB on each profile. Gallery graphics retained 25.9 MiB and local river shadows retained 24 MiB each. Rail and station streaming accounted for most of the difference between the first and second Q3 visits. The second return to Q2 on desktop changed storage by +0.02 MiB and the second return to Q0 on touch changed it by −0.57 MiB.

## Dynamic desktop terrain

A subsequent isolated integration used the same WebP downloads and encoded the 4K detail tiles to BC7 in a worker on supported desktops. Each BPTC sRGB tile used 22,369,648 bytes across 13 mips. In the initial Q2 pass the four tiles took 15.7–19.9 ms each to upload. The entire streaming window took 2.62 s with no browser long tasks during that window. The Q3 path retained original imagery and matched all 52 WebP mip digests. Compression is lossy and its advantage here is lower GPU storage.

With `CHECK_TILES=1`, the next pass checked the scheduled replacements as well as initial selection. Q2, Q3, Q1, Q0, Q2, Q3 and Q2 retained 85.33, 341.33, 85.33, 0, 85.33, 341.33 and 85.33 MiB respectively. Peak storage during the first upgrade briefly exceeded the settled value by 21.33 MiB as one quadrant was replaced. No old detail stores remained after completion. The two settled Q2 returns differed by 0.02 MiB across the application. Switching to Q0 on a full desktop installation released the four detail maps. A compact boot kept only the base map through all quality changes.

## Static lettering and river shadows

A separate matched pair measured the next two changes on the emulated coarse-pointer profile. Both builds used the same revised cabin lettering, compact lighting and geometry. The camera sequence included the intake.

- Large static prints now use two thirds of the width and height on coarse-pointer devices. Artwork is still laid out at its authored resolution. Small prints, live displays, the seed-name atlas and the harbour chart retain their previous sizes. The district's ceramic address and shop sheets already choose their own dimensions. Use the `fullResolution` option to `paper` or `plaque` when artwork needs to retain authored pixels.
- The first draw fell from 885.60 to 844.67 MiB. At the platform the 91 generated canvases fell from 168.93 to 109.55 MiB. Their number stayed constant. Their reduction of **59.38 MiB** includes the exceptions for very small lettering.
- After a Q3 to Q1 downgrade away from the boats, the local boat shadow allocation fell from 24 MiB to zero. Previously the larger store remained active on returning to Q0. Combined, the two changes accounted for **83.38 MiB** of released storage at that point, before variations in streamed geometry.

Run the application locally and use the following checks. Set `CAPTURE=1` for diagnostic PNGs of the static lettering and actual cabin views.

```sh
node tests/lift-plaques.mjs ../private/memory/signs
node --test tests/lift.test.mjs
node scripts/flotilla/check.mjs
```

The browser check inspects seven rendered cabins, including both Tamarind platforms, two termini, East, Quince Ridge and the home lift. It checks the actual canvas text and line bounds, texture uploads, gallery lighting and exceptions to resolution scaling. Touch checks rotate the viewport, hide and restore controls, release the old GL texture, recreate boat shadows at 576 × 432 and restore the 2048 × 1536 map. The restored high-resolution map matched the original covered-pixel count and depth checksum.

## Shader queue experiment

In a private comparison on the larger district build, inserting an asynchronous fence between an initial `renderer.compile` and Three's regular `compileAsync` removed the synchronous completion wait. In a low-contention pair, measured time in the compilation phase was 1,658 ms in the control and 1,669 ms with the fence. The overlap of browser long tasks with that phase fell from 1,658 to 219 ms. Both submitted 208 programs before the first draw. Two concurrent-load repeats spent 2.78 and 6.87 s in the asynchronous phase. The evidence supports a possible gain in main-thread responsiveness. It does not establish faster time to first frame.

## Sampled channels and interior charts

Linear roughness maps use RG8 where the material reads green. Single red masks use R8. The RGB maps for the six baked interiors retain their authored sizes and WebP files. The three main maps keep their RGB values, and their alpha channels now hold the three coefficients from the fourth map. A GPU pass copies one texel to each destination chart position, with blending disabled. The source textures are released after each set. The three targets use the same linear interpolation and no mipmaps. Every shop retains its lighting even when reached by flight.

| Live texture storage | Desktop Q2 | Coarse pointer Q0 |
|---|---:|---:|
| Savings on sampled masks at opening | 44.49 MiB | 33.02 MiB |
| Six room sets, original | 372.50 MiB | 93.13 MiB |
| Six room sets, packed | 279.38 MiB | 69.84 MiB |
| Combined savings at opening | 137.62 MiB | 56.31 MiB |

Room targets retained 292,945,920 coefficients on desktop and 73,236,480 on touch. Reading the source images through a separate WebGL texture and comparing every channel detected zero changed coefficients. The touch material test compared the retained channels at all 246 levels of 28 textures and six complete framebuffer hashes with an RGBA8 control. It repeated the comparison without clip control, parallel shader completion, timer queries, anisotropic filtering and texture compression. All results agreed in both runs. These profiles are emulated on desktop Chrome, and driver allocation on a phone can differ.

Run these checks in separate sessions from timing tests because the readbacks synchronize the GPU. The material control is optional and must otherwise match the build under test.

```sh
DIST=dist node tests/irradiance-storage.mjs
DIST=dist node tests/channel-layout.mjs
FALLBACK=1 DIST=dist node tests/channel-layout.mjs
REFERENCE_DIST=../control/dist DIST=dist node tests/channel-layout.mjs
```

## Compact architecture and surface storage

The [survey build](../scripts/geography/README.md#rebuild-from-source) retains both displacement PNGs. Two smaller gzip packets encode the same integer decimetres as differences across both axes. The renderer reconstructs each value into its existing Float32 CPU grid and half-float GPU grid before local road and waterfront adjustments. The two bodies fell from 3,418,077 to 1,891,824 bytes. On the integrated Chromium check, seven interleaved trials with local response bodies had median wall times of 73.3 ms for PNG and 43.1 ms for the packets. The comparison uses the original browser PNG decoder. Both the native and JavaScript decompressors matched all 6,560,770 raster values in both representations.

On compact devices the renderer packs static normals in the four public works and four shops into normalized signed 16-bit components. Unit vector error is bounded by √3 / 65,534 before renormalization. Browsers exposing Float16Array also pack the corresponding vertex colours, including values over 1. Other engines retain Float32 colours. Positions, UVs, image-based lighting, the apartment, transmissive material buffers and animation data keep their original precision. This work overlaps shader linking. On the 44-view comparison at 896 × 414, mean absolute displayed RGB difference measured 0.00256 on a 0–255 scale. Maximum difference was two levels. Object and camera coordinates were unchanged.

The [portable asset build](../scripts/portable/README.md) yields twelve image variants, eleven ASTC packets and one planting map totalling 9,787,755 bytes on disk. The loader chooses one path per texture. A desktop boot retains the original assets. An earlier experiment also compressed the angular horizon data. At sunrise on the steep eastern ridge that moved a shadow boundary by up to 53 RGB levels. The adopted profile retains the full horizon map and uses its original level-zero bilinear samples. The final mobile image set kept the maximum difference across eleven 06:15 ridge and ground views to five levels. With the extension off, both east-ridge images were identical to the original.

### Paired route

The table uses one frozen city snapshot for all three columns. Measurements are requested live WebGL storage at each checkpoint in MiB. Only the last row counts transferred response bodies. Each run booted the same touch profile in Chromium on the NVIDIA GB10. Figures omit browser image caches, GPU driver padding, compiled code and JS memory. Actual smartphone allocations and speed can differ.

| Checkpoint | Before all three changes | Packed vertices, survey and compact images | Same with native ASTC |
| --- | ---: | ---: | ---: |
| First frame | 888.51 | 876.24 | 838.05 |
| Street | 983.70 | 970.98 | 913.84 |
| Café | 1016.76 | 1003.42 | 946.29 |
| Platform | 1112.39 | 1094.56 | 1037.43 |
| First explicit Q3 switch | 1555.50 | 1539.04 | 1481.58 |
| Return home | 1129.18 | 1111.04 | 1053.91 |
| Response bodies | 63.61 | 59.72 | 61.37 |

A second paired run used a later integration including the local solar lighting change. Its control already had packed vertices and the lossless survey. All three launches per side had 293 linked programs. The image changes alone lowered first-frame GL storage from 885.44 to 845.92 MiB and response bodies from 62.17 to 61.39 MiB. Start-to-first-frame times were 9.39, 9.50 and 10.63 seconds in the control, and 8.93, 10.03 and 8.40 seconds in the candidate. These instrumented, cold-browser launches used a local server with shared hardware. The ranges overlap substantially.

### Verification

Run the following commands from the application root. Setting `NO_ASTC=1` for the memory test exercises the smaller JPEG and WebP variants. The portable touch check reports the available formats, so native packets can only be verified on hardware exposing their LDR profile.

```sh
node --test tests/pack.test.mjs tests/portable.test.mjs tests/preflight.test.mjs
node tests/elevation.mjs
node tests/portable-pixels.mjs
npm run build
DIST=dist PROFILES=touch ASSERT_WARM=1 CHECK_TILES=1 node tests/memory.mjs ../private/checks/native
DIST=dist PROFILES=touch ASSERT_WARM=1 CHECK_TILES=1 NO_ASTC=1 node tests/memory.mjs ../private/checks/images
DIST=dist node tests/portable.mjs off ../private/checks/off
DIST=dist REFERENCE=../private/checks/off/boot.json node tests/portable.mjs native ../private/checks/native-touch
DIST=dist REFERENCE=../private/checks/off/boot.json node tests/portable.mjs retry ../private/checks/retry
```

The three real-time tests exercise the left touch stick, the balcony slider, a right-side look drag and an orientation change. Each reports at most 16 sampler uniforms per stage under conservative WebGL2 capability limits. The measured 293 pairs of shader source fingerprints agreed across paths. All 97 programs with the local sunlight direction were still active. The angular error between the lighting uniform and the local directional light was zero at the bed, handrail and turned view. The automatic slider opened beyond 99.9% as the camera stopped above z = −6.169 m.

The recovery test substitutes valid gzip streams containing damaged texture headers. All eleven images retried. The isolated texture test matched all 67,452,800 RGBA components of the eleven recovered images over 119 mip levels. The following full-scene test compares fifteen views. The first pair matched all 16,692,480 displayed RGB components. A repeat showed 12 single-step differences in one orchard view. The display comparison allows a one-step variation and the texture test requires exact agreement. Other view sets are `architecture` for the 44 fixed interior and street poses, `details` for 25 close clothing and planting poses and `ridge` for the eleven sunrise controls. Use the same set and camera order on both sides of a comparison.

```sh
DIST=dist node scripts/portable/views.mjs recovery off ../private/checks/recovery-off
DIST=dist node scripts/portable/views.mjs recovery retry ../private/checks/recovery-retry
.portable-venv/bin/python scripts/portable/compare.py ../private/checks/recovery-off ../private/checks/recovery-retry --max 1
```

## Shared room geometry on compact devices

The apartment, gallery, café, workshop, archive and graft room use the same rigid triangles for surface shading and directional shadows. Separate position and index buffers for the light previously duplicated those triangles on the compact profile. The room builder now writes a shared set of buffers for each group of compatible finishes. Each finish keeps its own material, index range and original culling sphere. The light reads the complete position and index buffers for that group. Transparent, displaced and cutout materials keep their separate shadow paths.

Groups have a common shadow side, vertex layout and packing policy. A group can use up to 65,535 vertices with 16-bit indices. The largest index is 65,534 because WebGL2 reserves 65,535 for primitive restart. Larger single finishes retain 32-bit indices. The compact normal and colour conversions run once per shared attribute, with the existing 96-vertex eligibility test applied to each source finish. The groups share a lifetime with their static assembly. Future code replacing one finish must account for the other users of its attributes.

An audit of the six assembled spaces matched 1,453,957 triangles across the material ranges, all 28,588,939 source attribute components after the usual compact conversion, and the original culling spheres. The 648 test rays produced 851 matching hits, including points, normals and UV coordinates. The source exports used for the six lighting solves were byte-identical. The 318 visible meshes use 415 distinct attributes and indices including the shadow pass, down from 2,941. With all six spaces resident the underlying arrays occupy 78,194,374 bytes, a saving of 31,041,852 bytes (29.60 MiB). The tradeoff is 40 potential shadow draws across those spaces in place of 10. The apartment uses 12 extra draws when its shadow group is visible. The renderer still culls each complete shadow group against its original sphere.

Chrome on the NVIDIA GB10 ran the paired production bundles `index-CTjq6SZc.js` and `index-CuJB1Tr2.js`. Touch emulation used a 414 × 896 viewport and device scale factor of 2.75. These are requested WebGL stores in MiB. Actual driver overhead and performance on a phone will differ.

| Touch route | Before | Shared | Reduction |
| --- | ---: | ---: | ---: |
| First draw | 890.20 | 873.97 | 16.24 |
| Gallery | 919.05 | 901.82 | 17.22 |
| Café | 997.30 | 975.28 | 22.02 |
| Archive | 1051.79 | 1022.97 | 28.82 |
| Peak at Q3 | 1518.16 | 1488.78 | 29.38 |
| Return home | 1103.29 | 1073.91 | 29.37 |

Differences use unrounded byte counts. The route uploads the geometry needed by each view. At the end 2,469 fewer GL buffers remained live. Triangle counts, texture and renderbuffer bytes, and linked program counts matched on all 23 stages. The first frame used 324 programs and manual quality changes added five. The largest observed increase was 15 draws on a shadow refresh.

Two quality tiers and 13 poses covered the apartment, gallery, street and shop interiors. All 136,314,880 directional shadow depth samples matched exactly after WebGL2 readback.
The same checks with ASTC and `Float16Array` unavailable matched a second set of 136,314,880 depth samples. In the 44 standard portable architecture views, four of 48,964,608 displayed RGB components differed by one code value. Three were in the seat view and one in the flight view. The remaining 42 views matched exactly.

The desktop profile kept the original room buffers. The paired desktop runs matched on first draw, peak (3117.92 MiB) and return. From the gallery through the intake, the candidate retained 226,464 additional bytes of Aster express guideway buffers. Both runs held the same stores by arrival. All room buffer families matched at every desktop stage. The 13 fixed desktop poses also matched all 54,525,952 directional shadow samples and kept the same draw counts. In these poses only the apartment view had any display difference, with four RGB components differing by one code value.

Touch input testing exercised standing up, walking to the balcony, looking around and rotating the display. The 324 program fingerprints matched, including all 108 programs with a local sunlight uniform. The two builds stayed within the 16-sampler limit per shader stage. No late program appeared during this walk.

The live comparison sampled 80 frames in each of five interiors per run. After the first pair, the builds ran again in reverse order. Both held the 60 Hz presentation limit throughout the sampled views on this workstation. Across the ten view samples per build, mean GPU query time moved from 8.15 to 8.24 ms and mean JavaScript submission time from 6.70 to 6.55 ms. The time differences were small compared with run-to-run variation.

Run the room tests on the new revision. For a paired comparison, run the build and both browser commands from separate copies of the two revisions. Use distinct output directories and compare the two `architecture` folders with `scripts/portable/compare.py`.

```sh
node --test tests/room-buffers.test.mjs tests/pack.test.mjs
npm run build
DIST=dist PROFILES=touch,desktop ASSERT_WARM=1 CHECK_TILES=1 node tests/memory.mjs ../private/checks/room-pages
DIST=dist node scripts/portable/views.mjs architecture native ../private/checks/room-pages/architecture
```

## Directional light and shared finishes

The local sun uses percentage-closer filtering. Three 0.188 samples the comparison depth texture for this path. Its WebGL renderer still creates a colour attachment and accesses its format even though the shadow result comes entirely from depth. The light now requests one red byte per pixel for that attachment during the light fit, before the renderer first binds the new target. The depth texture, comparison direction, resolution, filters, camera and invalidation policy stay under the renderer's control. Non-comparison targets are untouched.

| Quality | Map width | Previous colour MiB | R8 colour MiB | Saving MiB |
| --- | ---: | ---: | ---: | ---: |
| Q0 | 1024 | 4 | 1 | 3 |
| Q1 | 1536 | 9 | 2.25 | 6.75 |
| Q2 | 2048 | 16 | 4 | 12 |
| Q3 | 3072 | 36 | 9 | 27 |

The library and both shops use the same ash glaze and relief. The café and graft room also use the same planished copper, normal and metal response. Each loader now shares the five immutable samplers across these materials. The physical repeats remain 281.6 mm and 541 mm. The full and compact samplers keep their existing anisotropy. Surface colour, roughness and other individual material properties remain separate.

The five sheets occupy 6,007,388 bytes over 47 mip levels. Previously the three copies of each ceramic map and two copies of each copper map occupied 14,810,976 bytes. Once both shops have been visited, removing the repeated uploads saves 8,803,588 bytes (8.40 MiB). With the local shadow attachment the combined saving is 11.40 MiB at Q0, 15.15 MiB at Q1, 20.40 MiB at Q2 and 35.40 MiB at Q3. At first draw the shops have yet to upload these maps, so only the shadow attachment contributes to the saving.

The comparison also uncovered a missed shader during the first walk to the balcony. A rescue station's rigid light proxy uses positions only. Three includes the presence of vertex normals in its program key, even on depth materials. The opening compilation now includes a representative for the non-instanced, single-sided rigid proxy alongside the ordinary meshes with normals. This moves the existing program into startup without drawing or uploading the proxy.

Chrome on the GB10 ran production bundles `index-CqF-VywP.js` and `index-DMuZzdO4.js`. The paired 23-stage routes used touch emulation at Q0 and full desktop at Q2. Both profiles passed the warm-program and terrain checks after the fix. The touch build linked 326 programs before the walk and the desktop build linked 332. These matched the previous counts after the balcony, and only explicit tier switches required additional programs.

| Live WebGL allocation (MiB) | Previous touch | Shared touch | Previous desktop | Shared desktop |
| --- | ---: | ---: | ---: | ---: |
| First draw | 874.11 | 871.11 | 2191.09 | 2179.09 |
| Archive | 1023.11 | 1011.72 | 2539.18 | 2518.05 |
| Route peak | 1487.70 | 1453.26 | 3115.59 | 3081.05 |
| Return home | 1074.85 | 1066.62 | 2664.41 | 2643.29 |

Small differences between the whole-scene deltas and the isolated savings occurred in rail and station buffers, whose streamed contents varied between launches. The totals are requested WebGL allocations. Driver overhead and peak memory on a phone require physical-device profiling.

All 47 mip levels were read back from every loaded copy. Their bytes, UV transforms, sampler settings and material uses matched. The six lighting exports were byte-identical. Source fingerprints for each linked vertex and fragment pair matched the previous set at the balcony, gallery and street. The formerly late depth program was the only additional pair at entry on both profiles.

An independent WebGL2 readback compared the directional depth target for 97 frames. These included standard touch and desktop views, eight times of day at all four quality tiers, and a fallback run with clip control, ASTC and `Float16Array` unavailable. All 463,470,592 depth samples, triangle counts and draw counts matched. Including the 44 portable architecture views, 57 of 183,018,096 displayed RGB components differed by one code value, with no larger differences.

The following checks exercise the actual tableware materials, comparison depth format, caster variants, shader warm-up, terrain selection and touch controls. Use a distinct output folder for each build when repeating the portable architecture comparison above.

```sh
node --test tests/surface-memory.test.mjs tests/shadow-fit.test.mjs tests/preflight.test.mjs
npm run build
DIST=dist PROFILES=touch,desktop ASSERT_WARM=1 CHECK_TILES=1 node tests/memory.mjs ../private/checks/surface-memory
DIST=dist node tests/portable.mjs native ../private/checks/surface-memory/controls
DIST=dist node scripts/portable/views.mjs architecture native ../private/checks/surface-memory/architecture
```

## Leaving and returning to 17D on compact devices

The [residency check](../src/view/return.js) looks for immutable room surfaces that nothing outside the apartment uses. The first attempt dropped the selected textures entirely. A glance up from the pavement then forced a full upload through the distant opening. The current version copies the smaller mip levels on the GPU before releasing the original allocation. The bedding, rugs nearest the eye, glass, shared materials and generated textures keep their original detail. The existing room visibility test still applies.

During the lift ride back to 17D or an approaching flight, the closest finishes return first. Returning directly to bed keeps the first frame available for the camera and shadows. The [loader](../src/base/loader.js) can decode the large prints again from the blobs kept in memory. A close approach can override the background queue. The renderer releases a distant copy after the corresponding full image becomes available.

In a 390 × 844 CSS-pixel touch session, Chrome on the GB10 measured a reduction of 101,471,680 bytes (96.77 MiB) of allocated WebGL storage on each of two trips. For the 23 images, all 201 reduced levels matched the corresponding original levels and all 247 restored levels matched their originals. These are requested GL stores. The measurement excludes CPU memory, GPU driver overhead and any delayed reclamation. It describes the period outside the apartment, with no reduction to the initial peak.

The browser check reads complete textures from the production build on each trip. Run it after `npm run build`.

```sh
node --test tests/room-textures.test.mjs
DIST=dist node tests/room-textures.mjs
```

## Initial room reflection on Lite

At the apartment, the deck covers some street finishes in every direction from the bedroom reflection camera. A bounding box, expanded by 25 cm, projects onto a plane 12 cm inside the floor. [The aperture check](../src/view/aperture.js) keeps both the balcony and hall openings clear, retains the sun layer of every object and restores the original layers immediately after the cube draw. It runs only at tier 0 on the compact profile when asynchronous preparation is available. The independent washroom view stays intact. Looking down, starting a flight or opening the hall door begins up to one deferred finish upload per frame.

An isolated 414 × 896 CSS touch run at DPR 2.75 on Chrome and the GB10 requested 947.16 MiB in WebGL at wake-up before the change and 917.54 MiB after it. This saves 29.62 MiB on the initial frame and 28.69 MiB at the balcony. It overlaps neither the location nor the time of the earlier 96.77 MiB travel saving above. Four preparatory bitmaps can occupy a further 12.5 MiB outside WebGL for up to 18 seconds. The ordinary walking route stayed under 33.33 ms on both paths. An instantaneous camera jump to a steep view over the rail had a higher peak, 32.7 ms against the original 24.3 ms. Automatic flight and new street textures can still cause stalls. The high-quality profile retains the original uploads because its interiors become visible sooner.

The integrated check found 128 hidden finishes at tier 0 and zero at tier 3. It compared six HDR mip levels per refresh at four hours and across a 0 → 3 → 0 round trip. All 2,096,640 components in each comparison matched. With floating-point targets unavailable it compared all 2,097,144 components of nine byte levels instead. The same checks at a high-quality start kept every finish. Run after building.

```sh
node --test tests/aperture.test.mjs tests/loading.test.mjs
DIST=dist node tests/aperture.mjs
FALLBACK=1 DIST=dist node tests/aperture.mjs
Q=3 DIST=dist node tests/aperture.mjs
```

## When a lettering surface can be released

A printed sign can outlive its source canvas. On a coarse pointer, static prints with at least 65,536 design pixels now keep a weak reference to their original canvas once Three.js has transferred it. All texture levels stay on the GPU. If the browser collects the canvas and a caller later needs it, the original drawing instructions reproduce it synchronously. The ferry chart and the orchard labels with shared random state retain their originals. Fine pointers, small labels, live boards and sources without this capability use ordinary canvases.

The memory experiment used Chrome on Linux ARM64 and a GB10 with touch emulation at 414 × 896 CSS pixels, DPR 2.75, Lite. Two requests for garbage collection preceded each measurement. The Chrome renderer canvas allocator and the separate count of reachable backing pixels agreed.

| Stop | Original canvases | Revised | Released |
| --- | ---: | ---: | ---: |
| Opening | 113.59 MiB | 66.12 MiB | 47.47 MiB |
| After travel | 128.55 MiB | 55.29 MiB | 73.26 MiB |

The figures describe the canvas allocator in an isolated comparison. They exclude GPU memory and other process allocations. The browser decides when collection happens. The control, revision and forced fallback retained identical hashes for 602 mip levels across 58 released signs. The [browser check](../tests/sign-memory.mjs) reads back the actual maps and tests reconstruction. Each run needs its own output folder.

```sh
node --test tests/print-source.test.mjs tests/aperture.test.mjs
DIST=dist NATIVE=1 node tests/sign-memory.mjs ../prints
DIST=dist NATIVE=1 FALLBACK=1 node tests/sign-memory.mjs ../prints-fallback
DIST=dist NATIVE=1 RECOVERY=1 node tests/sign-memory.mjs ../prints-recovery
DIST=dist NATIVE=1 NO_ASTC=1 node tests/sign-memory.mjs ../prints-byte
```

Seven paired runs sampled 703 simulation frames per visit at 390 × 844 CSS pixels with touch emulation. The order alternated within pairs. Ordinary stages averaged 58.01 FPS before and 57.98 FPS after this change. In both groups the 95th percentile frame interval was 21.10 ms. All intervals over 33.33 ms occurred during the move to the street or on return. Peak intervals were 66.90 and 72.70 ms, respectively. The advantage was reduced canvas storage.

With the final lettering in place the same allocator check found 39 releasable canvases on entry and 59 after travel. A second run first lost the WebGL context and recovered on Lite. Both runs verified all 612 mip levels of the 59 signs after reconstruction. The journey and apartment reflection needed no repaints.

### WebKit startup and source lifetime

Compared to the Safari compatibility release (cca338f), static artwork now
paints on demand and relinquishes its canvas after upload. Live displays and
one-off paintings retain their canvas. The room batches retain their CPU
arrays until the first reflection has partitioned the mesh. Immutable fields
of at least 64 KiB then use the existing GPU copy. CPU inspection or disposal
restores the original typed data synchronously. A lost context still rebuilds
the whole world.

With TEST_BROWSER pointing to a Playwright WebKit executable, run
`npm run build`, `node tests/safari.mjs` and `node tests/resident.mjs`.
WebKit 27.2 on Linux under the iPad configuration recorded 42.73 MiB
of peak canvas backing area versus 63.50 MiB in the same simulated
128 MiB allocation test. The separate frozen phone test verified all
45,308,490 bytes across 139 released attributes against the original
arrays using GPU readback. These measure storage by component and cannot
be summed to infer peak process memory or physical iOS device limits.
The six frozen phone PNGs from `tests/engines.mjs webkit --touch --walk`
were byte-identical to the preceding release.

### Staggered mobile startup after the iPhone crash report

An iPhone user reported Safari terminating the page even at `?safe=1`.
This indicates an interrupted web process. It does not distinguish a memory
kill from other browser or driver faults. The device model, jetsam logs
and physical iOS measurements are unavailable.

The mobile path now limits concurrent texture requests through the plate
loader to two in Safe Mode or on reported low-memory devices, four on
phones, and six on other streaming profiles. It groups opening shader
work by the same budget and defers unseen shader variants. The opening
reflection renders each full-size face individually, with a fence between
faces. Three faces that cannot see through the window or the closed
entrance use the existing indoor visibility layer. Later reflections
remain dynamic. A recently interrupted load pauses before context creation
if Safari restores its history marker.

The four shops retain their original lighting dimensions. The visitor's
route triggers a queue of one interior at a time. At speed or on a slow
connection, the existing distant shop models may remain visible briefly
while lights arrive. Public-building construction reuses typed vertex and
index pages. Fixed, unused mesh arrays compress in a worker and expand
losslessly on first use. Existing quality tiers and pixel budgets are
unchanged from e2d663b.

In a local 390 × 844 WPE WebKit 27.2 test using the iPhone user agent,
0.5-second samples of WebProcess RSS peaked at 2,832 MiB on the prior
release and 2,408 MiB with the new Safe Mode. These are individual runs
including host-specific allocations. The numbers vary with garbage
collection and do not establish an iOS memory requirement. The frozen
touch route started with 212 shader programs instead of 359.
Across six matched PNGs the largest per-view mean absolute RGB difference
was 0.0633 on a scale of 0–255. Peak individual channel difference was
14 at the evening shop stop. Chromium touch added 12 programs by the
first balcony turn. The portable regression checks the smaller opening
budget and bounds later shader growth instead of requiring all programs
before entry.

Run `npm run verify` then set TEST_BROWSER to a matching Playwright WebKit
binary and run `node tests/phone.mjs`. Use NORMAL=1 for the default URL,
ROOMS=1 for deferred lighting and orientation, and INTERRUPTED=1 to simulate
a restored history entry. The production URL can be passed as WORLD_URL.
For the same six captures use `node tests/engines.mjs webkit --touch --walk`.
For Chromium with limited samplers use `DIST=dist node tests/portable.mjs off`.
