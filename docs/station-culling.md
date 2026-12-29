# Station rendering

Each camera, probe and shadow pass tests the station's original spheres
and then tighter world-space boxes. The boxes allow 1 m for the gates'
866 mm stroke. Detail selection uses its original bounds.

Lift parts with the same opaque finish and fixed axes share a draw.
Each retains its own world and eye translations. Drawing from the first
visible part to the last can include intervening offscreen pieces.
Glass, lamps, moving cables and shadow casters keep independent draws.
The lighting exporter uses shared vertex buffers in original mesh order.

## Measured effect

The station changes were tested in Chrome WebGL 2 on an NVIDIA GB10 at
1920 × 1080, quality 2. Each view used 16 alternating pairs of 24 live
frames after warm-up, with adaptive scaling, frame caps and GPU timer
queries disabled. Draw counts cover the station's main camera pass.
Times are mean wall time per whole frame.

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
Station inputs to the district tracer and solar proxy matrices matched
the original bytes in four configurations, including both raised lifts.
