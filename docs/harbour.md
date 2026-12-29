# The landing below Tamarind

Stand on the balcony just as the early ferry noses out of its berth. At oblique incidence a standing seam on the shelter flashes silver. The narrower line underneath is a gutter in shadow. On the walk down, the reflected colour of the roof changes to that of the timber soffit. A separate light calculation supplies the reflected light under this canopy. See [the peninsula bake](peninsula.md).

[The rail coverage calculation](rail-footprint.md) follows the same morning light across the garden timber and the gangway steel.

## Observations

The [Brisbane terminal photographs](https://www.coxarchitecture.com.au/project/brisbane-flood-resistant-terminals/) show the weight of the pontoon above the water, the line of the diagonal members and the change in level between the float and its access. The long shadows in [Drehbrückenplatz](https://landezine.com/the-drehbruckenplatz-by-tgp/) help judge the difference between hard paving at a crossing and the open centre of a waterfront. [Gripsure's Heritage boards](https://www.gripsure.co.uk/products/boardwalk-heritage-non-slip-decking/) show a textured aggregate inset, slightly proud of the surrounding wood. The grip here uses a different width for the loaded ramp and for the boarding deck. No photographic pixels from these references are in the world.

## Construction

- The hull curves with the street. A 29.6 m inclined gangway spans between the floating pier at −1.500 m and the embankment at +0.119 m. It spans a chord. Its midpoint sits about 43 mm inward from the corresponding circular arc. Intersect the local gravity line with the inclined plane to place each foot. Use the same plane for a visitor returning from flight.
- The rolling surface has channels of stone aggregate 1.3 mm above the neighbouring boards. Inset heads secure the timber at the edges. The painted inner upstand keeps luggage off the glass. A rounded brass extrusion slips into the saddle of the promenade rail. Bands bridge movement joints. On the more exposed grip, tarnish broadens the highlight. The multipliers in `coatings.js` modify sampled roughness textures, so some exceed one. Three.js limits the final microfacet roughness.
- Across the street, eight approaches interrupt two older lines of fired paving. A strip of limestone runs at the toe of the parapet. The pavement is partitioned all the way from −190 to +110.001 m. The access registry spans those separate pieces, so visitors walk across the joints without a step.
- The waiting roof falls 1 in 16 towards the gutter. Raising the lower end while keeping the river edge fixed increased measured clearance over the passenger ramp from 1.897 to 2.228 m. The two ends of the blue direction board need different rod lengths. Each hanger passes through the slatted soffit to its support.
- The two gate leaves and the ferry's boarding plate share the vehicle's docking state. Approach by the ten steps or from the upstream end of the ramp. The lamp, destination and departure board use the same timetable as the boat.

## Checks

From the project root run the following commands. Browser tests use a running development server. `WORLD_URL` overrides the origin.

```sh
node --test tests/gangway*.test.mjs tests/berth*.test.mjs
node tests/solar-precision.mjs
Q=0 FRAMES=62 node tests/quay-projection.mjs
Q=2 FRAMES=62 node tests/quay-projection.mjs
node tests/landing.mjs
node tests/ferry.mjs
Q=0 node tests/berth.mjs
Q=2 node tests/berth.mjs
Q=0 FRAMES=38 node tests/harbour-cost.mjs
Q=2 FRAMES=38 node tests/harbour-cost.mjs
```

The CPU test expands the actual instanced support meshes. Of 26,425 rays launched along local up from the pedestrian lane, 1,903 met a roof member. A separate check casts 10,240 rays onto the gangway. Of these 9,985 hit within 1.5 mm of the nominal surface. The deepest open seam exposed a member 39.57 mm below the surface. All four hanger ends reached a roof member.

## Direct sunlight

A solar camera follows the same light source and uses the same moving casters as the city light maps. It fits the projected width of the curved landing. The shallow aspect ratio keeps the lateral and vertical sample pitches closer together at dawn. A three-by-three comparison accounts for both the local receiving plane and the change in radial distance between successive rays. Beyond the covered stretch it blends back to the city map. The projection costs an additional 4 MiB on Lite, 9 MiB on High. It is disabled when the viewer is more than 441 m from the quay.

`tests/berth.mjs` compares the shader against intersections with the actual static pier geometry. A sample averages nine directions across the solar disc. Each time uses 61,440 positions for a total of 552,960 rays. Entries below give mean absolute visibility error in percentage points. The test isolates the architecture. Meshes elsewhere and passing vehicles are excluded.

| Hour | Lite city | Lite with pier | High city | High with pier |
|---|---:|---:|---:|---:|
| 6.301185 | 14.78 | 3.25 | 9.34 | 2.19 |
| 8.77 | 3.37 | 1.24 | 2.32 | 0.80 |
| 12 | 0.014 | 0.012 | 0.015 | 0.007 |

At 6.301185 the number of locations classified on the wrong side of the 50% threshold fell from 5,449 to 236 on Lite and from 2,108 to 118 on High. At midday only about 0.02% of the test strip is shaded. There the Lite comparison misses six edge positions versus four using the wider map. The screen-space test for aliasing on distant metalwork is in [optics](optics.md).


### Depth along the solar ray

At noon the aperture is 2.56 km overhead. With a near clip of 12 cm a reversed, fixed-point depth attachment can give two structures metres apart the same depth. The three solar projections now pair reversed Z with floating point. The logarithmic fallback retains fixed-point depth.

The executable check uses two facing plates. It alternates draw order, compares the result with the near plate alone, then repeats at five spacings from 25 mm to 2.4 m and ten aperture positions. The original reversed D24 control returned the wrong distance in 1,950 of 7,500 samples. With reversed D32F all 7,500 returned the same encoded distance as the near plate alone. The logarithmic path agreed in another 7,500 samples. These readings are from Chrome on a GB10.

### Submission and timing

The shallow aspect ratio puts many instances in a single intersecting batch even though few can cast onto the receiver. Cull 32-instance groups before testing the transformed bounds of individual instances. Include 25 cm for wind in the moving canopy. Keep the original draw order for depth ties. Only upload a new stream when selected matrices change. The existing city surfaces and both other solar cameras use their original transforms.

At six sun positions viewed from four stops, the unfiltered and filtered pier projections agreed on all 50,331,648 bytes on Lite and 113,246,208 on High. The independent world-space test exercises 370,392 displaced corners, including 134,441 visible ones. No visible corner was lost.

On the GB10, 62 paired calls per viewpoint at sunrise gave the following median GPU times. These are times per shadow update. A separate 300-frame simulation at 60 Hz and a fixed eye triggered seven updates. Movement or an accelerated sun can make them more frequent.

| Tier and observer | Triangles before | Triangles after | Draws before | Draws after | Before (ms) | After (ms) |
|---|---:|---:|---:|---:|---:|---:|
| Lite, balcony | 1,778,982 | 874,238 | 248 | 144 | 0.598 | 0.367 |
| Lite, boat | 1,770,814 | 1,031,434 | 250 | 154 | 0.592 | 0.402 |
| Lite, walk | 1,817,768 | 1,060,734 | 252 | 156 | 0.603 | 0.420 |
| High, balcony | 2,942,482 | 1,441,028 | 257 | 153 | 0.940 | 0.598 |
| High, boat | 2,852,824 | 1,853,968 | 256 | 158 | 0.946 | 0.706 |
| High, walk | 2,908,862 | 1,882,528 | 257 | 159 | 0.984 | 0.740 |

The CPU median stayed between 0.3 and 0.5 ms in steady conditions. Rebuilding changed groups after a move or object swap can take longer. A separate 38-pair check at 1920 × 1080 observed median costs for reading the additional receiver map of +0.037 ms at the balcony, +0.211 ms at the platform and −0.003 ms at the street. These small differences include scheduling variation. The compact run used a 499 × 1080 buffer and emulated touch on this same GPU.

