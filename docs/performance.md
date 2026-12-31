# Playback and loading

The published release tested below offered phones and tablets the [trailer](https://spacecity.world-execute.chatgpt.site/?trailer). The [cycling build](riding.md) also offers an optional compact 3D session. The portrait measurements below were collected on a desktop GPU.

The measurements below use the shipping WebGL 2 renderer on Linux ARM64 and an NVIDIA GB10. The desktop target is 60 frames per second. Portrait tests use touch emulation and the same physical GPU. They verify input, layout and this GPU’s cost at the smaller resolution. They cannot establish the 30 FPS phone target, memory pressure or thermal limits on a handset.

Desktop Chrome used a 1920 × 1080 viewport at DPR 1. Portrait used 390 × 844 CSS pixels at DPR 2. Adaptive resolution was enabled. The drawing buffers column shows the actual sizes used.

The [route](../tests/circuit.json) begins with a 2.4 second pause at the bed. A held W key or touch gesture opens the panels and takes the visitor to the rail. The balcony view lasts 4.4 seconds. Six fixed poses then test different terrain, distances and sun angles. Each change includes 1.4 seconds for arrival and 5.2 seconds at the new view. The opening walk uses live movement. Later poses jump to their destinations.

[The recorder](../tests/playback.mjs) takes adjacent browser animation timestamps, including slow frames. FPS is frame count divided by elapsed time across all trials. The 50th and 95th percentiles describe frame intervals. The opening includes bed, walk and balcony. The whole visit includes the first frame after each viewpoint change. Loading appears separately. These rates measure delivery to the browser’s animation loop at a 60 Hz display cadence. They do not measure scanout or input latency.

## Production files served locally

### Desktop · ANGLE (NVIDIA Corporation, NVIDIA GB10/PCIe, OpenGL 4.5.0)

1 trial on High with 4 coverage samples and adaptive resolution on.
Seconds from navigation to application ready were 12.62.

| Segment | Frames | FPS | p50 ms | p95 ms | Max ms | Over 50 ms | Drawing buffers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Bed | 140 | 56.38 | 16.7 | 33.3 | 50.1 | 1 | 1920x1080 |
| Walk | 321 | 56.32 | 16.7 | 16.8 | 66.7 | 2 | 1920x1080, 1801x1013 |
| Balcony | 265 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 1801x1013 |
| Amberfall | 312 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 1801x1013 |
| Market | 309 | 59.05 | 16.7 | 16.8 | 50.0 | 0 | 1801x1013, 1920x1080 |
| Veranda | 312 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 1920x1080 |
| Doorstep | 313 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 1920x1080 |
| Morning on the quay | 313 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 1920x1080 |
| Wheat field | 312 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 1920x1080 |
| Opening route | 726 | 57.62 | 16.7 | 16.8 | 66.7 | 3 | 1920x1080, 1801x1013 |
| Settled views | 1871 | 59.84 | 16.7 | 16.8 | 50.0 | 0 | 1801x1013, 1920x1080 |
| View changes | 469 | 55.72 | 16.7 | 16.8 | 200.0 | 5 | 1801x1013, 1920x1080 |
| Whole visit | 3066 | 58.64 | 16.7 | 16.8 | 200.0 | 8 | 1920x1080, 1801x1013 |

### Touch emulation · ANGLE (NVIDIA Corporation, NVIDIA GB10/PCIe, OpenGL 4.5.0)

1 trial on Lite with 4 coverage samples and adaptive resolution on.
Seconds from navigation to application ready were 10.25.

| Segment | Frames | FPS | p50 ms | p95 ms | Max ms | Over 50 ms | Drawing buffers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Bed | 144 | 59.18 | 16.7 | 16.8 | 33.3 | 0 | 499x1080 |
| Walk | 345 | 59.83 | 16.7 | 16.8 | 33.3 | 0 | 499x1080 |
| Balcony | 264 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| Amberfall | 312 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 499x1080 |
| Market | 313 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 499x1080 |
| Veranda | 312 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| Doorstep | 313 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| Morning on the quay | 312 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 499x1080 |
| Wheat field | 313 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 499x1080 |
| Opening route | 753 | 59.76 | 16.7 | 16.8 | 33.3 | 0 | 499x1080 |
| Settled views | 1875 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| View changes | 492 | 58.46 | 16.7 | 16.8 | 133.4 | 1 | 499x1080 |
| Whole visit | 3120 | 59.70 | 16.7 | 16.8 | 133.4 | 1 | 499x1080 |

## [Public site](https://spacecity.world-execute.chatgpt.site/)

### Desktop · ANGLE (NVIDIA Corporation, NVIDIA GB10/PCIe, OpenGL 4.5.0)

1 trial on High with 4 coverage samples and adaptive resolution on.
Seconds from navigation to application ready were 12.94.

| Segment | Frames | FPS | p50 ms | p95 ms | Max ms | Over 50 ms | Drawing buffers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Bed | 143 | 57.20 | 16.7 | 16.8 | 50.0 | 0 | 1920x1080 |
| Walk | 317 | 55.78 | 16.7 | 33.3 | 66.7 | 2 | 1920x1080, 1801x1013 |
| Balcony | 265 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 1801x1013 |
| Amberfall | 314 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 1801x1013 |
| Market | 307 | 59.04 | 16.7 | 16.8 | 50.0 | 0 | 1801x1013, 1920x1080 |
| Veranda | 312 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 1920x1080 |
| Doorstep | 311 | 59.81 | 16.7 | 16.8 | 33.3 | 0 | 1920x1080 |
| Morning on the quay | 311 | 59.81 | 16.7 | 16.7 | 33.4 | 0 | 1920x1080 |
| Wheat field | 312 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 1920x1080 |
| Opening route | 725 | 57.54 | 16.7 | 16.8 | 66.7 | 2 | 1920x1080, 1801x1013 |
| Settled views | 1867 | 59.78 | 16.7 | 16.8 | 50.0 | 0 | 1801x1013, 1920x1080 |
| View changes | 485 | 57.40 | 16.7 | 16.8 | 116.7 | 2 | 1801x1013, 1920x1080 |
| Whole visit | 3077 | 58.85 | 16.7 | 16.8 | 116.7 | 4 | 1920x1080, 1801x1013 |

### Touch emulation · ANGLE (NVIDIA Corporation, NVIDIA GB10/PCIe, OpenGL 4.5.0)

1 trial on Lite with 4 coverage samples and adaptive resolution on.
Seconds from navigation to application ready were 10.95.

| Segment | Frames | FPS | p50 ms | p95 ms | Max ms | Over 50 ms | Drawing buffers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Bed | 144 | 59.18 | 16.7 | 16.7 | 33.4 | 0 | 499x1080 |
| Walk | 344 | 59.65 | 16.7 | 16.7 | 33.4 | 0 | 499x1080 |
| Balcony | 264 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| Amberfall | 312 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| Market | 312 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| Veranda | 312 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 499x1080 |
| Doorstep | 313 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| Morning on the quay | 312 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| Wheat field | 312 | 60.00 | 16.7 | 16.8 | 16.8 | 0 | 499x1080 |
| Opening route | 752 | 59.68 | 16.7 | 16.7 | 33.4 | 0 | 499x1080 |
| Settled views | 1873 | 60.00 | 16.7 | 16.7 | 16.8 | 0 | 499x1080 |
| View changes | 494 | 58.46 | 16.7 | 16.8 | 116.7 | 1 | 499x1080 |
| Whole visit | 3119 | 59.68 | 16.7 | 16.7 | 116.7 | 1 | 499x1080 |

Chrome reported a network change during the first hosted touch attempt. The touch figures above use a fresh successful run.

## First visit on a controlled connection

These two fresh Chrome processes requested the built files over local HTTP/2 with a 96 Mbit/s limit and 80 ms of added latency. The browser fetched a compressed script and the assets required for the opening. The count includes requests started before first frame submission that transferred a nonempty payload. This single trial per profile separates a controlled connection from the public network. Visitor times will vary with bandwidth, device, shader compilation and cache state.

| Profile | Requests with payload | Encoded MiB | First frame, seconds | Duplicate transfers |
| --- | ---: | ---: | ---: | ---: |
| High | 316 | 96.70 | 17.07 | 0 |
| Lite | 315 | 69.24 | 12.51 | 0 |

## Coverage

The local production build completed 6 browser cases. The [engine tests](browsers.md) covered Chrome 159.0.8154.112, Playwright Firefox 162.0.1 and Playwright WebKit 27.2 across six sessions. All 36 poses completed with successful draws and no WebGL errors. The public build completed 4 browser cases. [Anonymous asset checks](../tests/release-assets.mjs) matched all 532 non-HTML assets byte for byte. The host redirects the credits page to /credits and inserts a Cloudflare check into both HTML documents. Both matched the original bytes after accounting for this script. The SHA-256 of the sorted distribution checksum list is `31b058c578398e5913999c14fc46117c8eddcb492b3d2d4725bff958805141fd`.

## Reproduce the measurements

Follow the [browser setup](../README.md#check-a-build). Repeat the playback command for each trial and pass all the resulting folders to [the report script](../tests/playback-report.mjs). To measure the controlled connection, use [the first visit test](../tests/first-visit.mjs) with `MBPS=96 RTT=80` and set `TOUCH=1` for the second profile.

See the measured tradeoffs for [startup](preflight.md), [views through the windows](apertures.md), [memory](memory.md), [rail stations](station-culling.md) and [reflections on water](photometry.md).
