# Browser checks

The desktop game starts loading immediately. Phones and tablets open the [trailer page](https://spacecity.world-execute.chatgpt.site/?trailer) and can choose **Enter the world** in the cycling build. The portrait renderer measurements below use a desktop GPU.

The apartment, river and street share a WebGL 2 renderer. Mobile controls and the compact graphics tier are separate settings. A desktop visitor can select Lite. A touchscreen visitor can select High.

## Loading and recovery

Device guidance stays hidden during normal startup. After a full minute without progress in the foreground, visitors can wait, start in Lite or watch the trailer. Progress hides the prompt. If a load fails or the graphics context is lost, recovery waits for a choice. A recent interrupted load can also be detected if the browser restores the same history entry. A browser that terminates the tab may lose that information.

Lite recovery limits simultaneous requests, loads compact assets and enables adaptive resolution for this visit. It leaves saved settings intact. Both profiles require WebGL 2. We recommend 8 GB RAM on desktop. Actual memory use varies with the browser and hardware.

After building, run `node tests/entrance.mjs chromium` to check the loading and error states. Repeat with `firefox` and `webkit` as the last argument. Use `node tests/visit.mjs ../scratch/entries interface recovery` to enter the game and test graphics interruptions with the browser’s context-loss extension.

## Run from a fresh build

Build with `npm ci` and `npm run build`. Use a machine with working hardware WebGL 2 and the Linux browser libraries Playwright needs. Chrome defaults to `/usr/bin/google-chrome`. Set `CHROME` to change it. Playwright Core supplies the launcher. Install its matching Firefox and WebKit browsers separately. A custom launcher can be passed through `TEST_BROWSER` for a single command.

```sh
node node_modules/playwright-core/cli.js install firefox webkit
node tests/terrain-inset.mjs
node tests/teleport.mjs
node tests/engines.mjs chromium --walk
node tests/engines.mjs firefox --walk
node tests/engines.mjs webkit --walk
node tests/engines.mjs chromium --touch --walk
Q=0 node tests/engines.mjs firefox --walk
node tests/engines.mjs webkit --touch --walk
```

[The engine test](../tests/engines.mjs) serves the local distribution unless given a `WORLD_URL` ending in a slash. It checks loading, shader startup, the room light cache, GL error state, frame data, a physical walk and the open sliding panels. It runs six seconds of keyboard input at a fixed 30 Hz, including on the portrait profiles. The square, pier and evening views use fixed camera poses. Each run leaves six lossless images and the camera and renderer measurements in `../scratch/engines`. Use a new `OUT` directory to keep successive runs. The separate [visitor tests](../tests/visit.mjs) exercise gestures.

### Development results

These checks used a Linux ARM64 workstation with an NVIDIA GB10. All six runs reached the balcony stop at axial distance −6.169 m with the panels fully open. The light cache matched c8be01ea. All 36 views drew with clean GL state and no failed requests or page errors.

| Engine | High | Lite |
| --- | --- | --- |
| Chrome 159.0.8154.112 | 1024 × 576 | 390 × 844, touch |
| Playwright Firefox 162.0.1 | 1024 × 576 | 1024 × 576 |
| Playwright WebKit 27.2 | 1024 × 576 | 390 × 844, touch |

The viewports above are CSS pixels. The portrait configuration uses DPR 2 and a frozen canvas at CSS resolution. These tests measure correctness at a known simulation cadence. The engines share one physical GPU. Playwright WebKit on Linux differs from Safari on a phone.

## When a valid program skips a draw

In Firefox a check after the first image returned `INVALID_OPERATION`. Checking each individual submission found 94 rejected draws in the first group. Solar depth and two families of architectural glass were affected. Program validation alone reported success. Moving the elevation sampler away from unit zero restored the terrain draws. Moving only the rail sampler did nothing. A separate change to the shadow sampler restored a pane. This implicated sampler allocation. The tests do not establish which compiler or driver step caused the failure.

The [solar depth variant](../src/light/blocks.js) now leaves out the [estate light coordinates](../src/land/estate/diffuse.js) and lot texture used only for shading. The [pane material](../src/light/civic.js) evaluates its own outgoing light. It skips the yard and [district](../src/peninsula/index.js) volume samplers whose results it discarded. The resulting trace had zero rejected draws. Across four fixed Chrome views the biggest display difference was a single 8-bit step.

## A ray normal to the sliding glass

The [glazing test](../tests/argon.mjs) holds a particularly sensitive point in the approach. It uses touch input, a 499 × 1080 drawing buffer and a fixed optical offset of (0.25625, 0.05125) pixels. At frame 59 it reads a 9 × 9 patch around (124, 518) before the water and display passes.

A ray there reached the second panel on the left. The two normalized vectors produced a cosine of 1 + 2⁻²³ in float32. That left a negative base for the Schlick fifth power. [GLSL ES 3.00, §8.2](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf#page=94) leaves that result undefined. All three colour components became NaNs. Bounding incidence to [0, 1] preserves normal reflectance of 0.063 and absorption of 0.016 on both faces. The three invalid values became finite. In the isolated draw the other 2,155,677 half-floats stayed unchanged.

## Reduced capabilities

Run these checks with `npm run dev` active or supply a served build through `WORLD_URL`.

```sh
node tests/argon.mjs
node tests/compat.mjs
node tests/compat.mjs --desktop
node tests/compat.mjs --rgba8
node tests/compat.mjs --rgba8 --desktop
```

[Compatibility checks](../tests/compat.mjs) disable clip control and browser stream decompression. They verify logarithmic depth and the bundled decompressor. The optional byte path also withholds both floating-point colour extensions. Three r188’s prefiltered reflection generator requires a floating-point cube attachment. An earlier build tried to use it on this profile and produced incomplete framebuffers. With byte attachments the [room probes](../src/light/reflection.js) capture the same six directions at each room’s position and regenerate the mip chain after the sixth face. These filtered levels approximate the rough reflections. They clip strong highlights, and the byte pipeline loses precision in the shadows. The usual floating-point path retains the GGX convolution.

On Chrome both 390 × 844 and 1366 × 768 completed four views with no GL errors in the byte test. It read six levels of six faces for each of the day room, washroom and night room. Mean RGB channel values over the 36 equally weighted face levels fell from 14.20 to 3.20 after dark in portrait and from 14.29 to 3.20 on desktop. The two washroom means were 15.85 and 15.88. These checks exercise an emulated feature set. Device memory, driver and thermal limits still apply on physical handsets.

## Interrupted asset transfers

After building, run both checks from the project root.

```sh
node --test tests/transfer.test.mjs
node tests/asset-recovery.mjs
```

The [socket tests](../tests/transfer.test.mjs) drop local connections before the headers and partway through a body. They also cover cancellation, invalid data and loading progress. The [Chrome test](../tests/asset-recovery.mjs) serves the release on loopback and interrupts individual requests during entry, walking, audio startup and flight. It checks both graphics profiles, counts each attempt and verifies the existing recovery button on terminal errors. Chrome will report the injected network failures.

The [asset reader](../src/base/transfer.js) allows two more attempts for a same-origin HTTP(S) GET, after 200 and 800 ms. A rejected network read or HTTP 408, 502, 503 or 504 can trigger the next attempt. A visible `Retry-After` header, a redirected response or an abort ends the sequence. Each managed asset stays pending through the delay. Parsing and decompression errors do not trigger a new download. Existing alternatives such as the WebP fallback for an invalid compressed texture packet are separate assets.

[Native images](../src/base/images.js) keep browser preloading and sharing. An image error alone cannot distinguish a lost connection from a missing or corrupt file. A retry requires a matching resource timing entry with status zero or one of the transient statuses above. Engines without `PerformanceResourceTiming.responseStatus` retain native image handling. The reader still covers their fetched images, geometry, audio and other data. Document, script and worker startup remain browser-managed.

## Full aerial detail at the WebGL 2 minimum

High quality on a 16-slot desktop needed 16 fragment textures and three vertex textures, with two in common. The program linked and rendered. Three counted all 17 against the fragment limit and emitted a warning on every terrain draw. Standard compact settings already use 16 shared units.

The [narrow desktop layout](../src/land/solar-plate.js) retains the four 4096 × 4096 aerial tiles. It stores three measured horizon angles in the unused alpha plane of the 2049 × 2049 crop map. The two outward-looking end rows are both empty. The cross-valley angle closes on its first column, so the shader interpolates explicitly over that join. The shader samples the angles at the original resolution. The crop channels retain their original mip chain. Layouts on 17- and 18-unit systems share a texture array for soil normals and keep the original angle map.

The 16-slot test on Chrome with a GB10 reported 16 distinct terrain bindings, 15 fragment samplers and three vertex samplers. The road surface used 15 bindings, 13 fragment samplers and three vertex samplers. No crop bytes changed. A comparison to the native texture found no half-code differences at the 1,050,625 texel centres. Five grids including subpixel offsets and edge samples gave an RMS difference of 0.00048 and a maximum of 0.164 on a 0–255 channel scale. This test constrains reported capabilities on a larger GPU.

Run these with the development server active.

```sh
node --test tests/solar-plate.test.mjs
node scripts/estate/ground-light/horizon.mjs
node scripts/estate/ground-light/verify.mjs --q 2 --limited --views front,foot,quarter --output ../scratch/horizon
```
