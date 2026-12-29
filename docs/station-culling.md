# Station rendering

Each eye, reflection probe and shadow camera tests the station's original
spheres and then its tighter world-space boxes. The boxes allow 1 m for
the gates' 866 mm stroke. The separate bounds used for detail selection
stay unchanged.

Inside each lift, opaque parts with the same finish and fixed axes share
an indexed draw. Each part keeps its own world and eye translations. A
camera draws the interval from the first visible part to the last, which
can include a few intervening offscreen pieces. Glass, lamps, moving
cables and shadow casters keep independent draws. The lighting exporter
reads the original mesh order and indices through shared vertex buffers.

## Measured effect

These measurements isolate the station changes on a development build
in Chrome WebGL 2 on an NVIDIA GB10 at 1920 × 1080, quality 2. Each view
used 16 alternating pairs of 24 live frames after warm-up, with adaptive
scaling, the frame cap and GPU timer queries disabled. Draw counts cover
the station's main camera pass. Times are mean wall time per whole frame.

| View | Station draws | Before | After |
| --- | --- | --- | --- |
| Balcony | 62 → 8 | 14.40 ms | 13.82 ms |
| Below the lift | 289 → 169 | 14.22 ms | 13.23 ms |
| Doorstep | 204 → 140 | 17.79 ms | 17.44 ms |

The doorway gain was within timing uncertainty and the frame still
exceeded the 16.67 ms budget there. Results depend on camera and hardware.

## Checks

Run `node --test tests/station-culling.test.mjs tests/station-lifts.test.mjs`
for gate travel, camera cropping, transforms, buffer sharing and shader
preparation. Browser comparisons across 13 desktop poses, 13 portrait
poses and four remote stops kept sampled sun depths identical. At most
four display pixels per view changed, by at most 2/255 per channel.
The district tracer input and solar proxy matrices matched byte for byte
before and after loading and moving both Tamarind lifts.
