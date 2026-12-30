# The sliding door sill

Three stainless treads sit in champagne anodised profiles on a black weather seal. From the bed their 52 mm spacing projects to about a pixel on the compact display. Each 9 mm rail has just 5 mm of flat bearing surface between its eased edges. At the opening angle the flats project to about 0.09 pixel each. Sampling once at the centre can miss a reflection of direct sunlight or assign it to an entire pixel. This produces bright broken lines that move along the sill as the visitor stands.

## Construction references

In [the installation at Camelback Ridge](https://www.redfin.com/AZ/Scottsdale/5050-N-Camelback-Ridge-Dr-85251/unit-2306/home/196206831), bright parallel surfaces cross a broad shadow. [Vila Slatina](https://www.ajm.si/reference/les-alu-stavbno-pohi%C5%A1tvo-za-prenovljeno-vilo) shows how a narrow bright edge falls into a darker groove. The [APL low sill](https://www.eboss.co.nz/ebossnow/flush-sill-threshold-for-apl-architectural-series-sliders) and [AWS 704R drawing](https://www.specifyaws.com.au/cdn/WxNnqI9dfHwy/704r-productsheet.pdf) informed the interpretation of the recessed track. No external image is shipped with this effect. The shader uses the room’s [existing metal finish](surfaces.md).

## Geometry and light

[The prefilter](../src/home/roller.js) integrates the exposed parts of the existing cross-section in order from the viewer. It projects each tangent endpoint onto one plane with a perspective correction. Camera rotation spreads a square pixel across this section with trapezoidal density. Near the sampling limit a small minimum width on the second axis softens abrupt changes with motion. The filter fades out between 2.1 and 5 pixels per pitch. A visitor close to the sill sees the original rounded profiles and material maps.

Each tread and shoulder uses a metallic GGX lobe, the measured average tint and roughness of the material, and the room’s current reflection probe. Samples on two equal-area rings measure solar visibility in the directional shadow map. Opposing pairs limit bias around half-shadowed edges. When a panel covers a tread, a ray to the sun must also pass beneath its lower edge. This test follows the three tangent points of the 2 mm round on the moving cassette.

The unresolved brush and rounded edges use average lobes. The narrow shoulders use one representative lighting position per visible lane. Further occluders rely on the shadow map. At extreme grazing angles and along the boundary with the terrace, individual highlights and the outer silhouette remain sensitive to sample position. The correction also darkens the contact under nearly closed panels where the original shadow map admitted direct light. The supersampled original retains this light leak.

## Physical checks

* The geometric integral was compared with 72 × 72 rays for each of 679 projected footprints across the actual central sections of seven rounded extrusions. The maximum discrepancy in material area was 0.061 percentage point, measured before adding the optical width near the sampling limit.
* Five panel positions and ten sun angles exercised the moving wheel seats. All 24,300 mid-tread rays beneath panels encountered a solid. The undercut horizon agreed with the local cassette on 46,200 shoulder rays away from the ends. Of those, 1,417 rays clear of the local cassette also encountered another panel.
* The sill-only comparison at 58 samples per metre retained identical triangle data, sample data and metadata, with light signature `c8be01ea` on both sides. The later [textile rebuild](room-light.md) has its own signature.

## Image checks

The comparison uses the real camera and scene. An off-centre frustum samples a narrow crop in linear light with one sample per pixel. A separate high-resolution render of the original meshes supplies 16 × 16 samples per compact pixel and 12 × 12 per desktop pixel. All comparisons keep the exposure, film pipeline and time of day fixed. The error is root mean square linear luminance difference across the middle 1.9 m of the opening, inset by half a pixel from its front and rear projected boundaries. Native PNG captures also exercise the usual antialiasing.

| Opening view | Original error | Filtered error | Mean filtered luminance | Reference mean |
| --- | ---: | ---: | ---: | ---: |
| 499 × 1080 touch | 1.102 | 0.098 | 0.238 | 0.250 |
| 1920 × 1080 desktop | 1.235 | 0.168 | 0.270 | 0.274 |
| 499 × 1080 recovery | 1.101 | 0.097 | 0.238 | 0.250 |

A vertical sweep in sixteenths of a pixel measures the second difference of log₂(0.03 + luminance) on rays that stay within the profiles. Its RMS fell from 2.028 to 0.019 on compact and from 1.586 to 0.052 on desktop. The reference for this motion test is the same unfiltered single-sample scene. The down-angled inspection of the bearing surface matched the original.

## GPU measurements

Chrome on an NVIDIA GB10 with ANGLE and OpenGL 4.5 ran 32 alternating pairs per view. Timer queries bracket the three affected material draws, including their other rigid parts. The paired change is the median of per-pair differences. The compact view used touch emulation on the same GPU. These short intervals depend on driver scheduling and material order. Negative changes do not imply a general speedup.

| Profile | Pose | Control ms | Filtered ms | Paired change ms |
| --- | --- | ---: | ---: | ---: |
| 499 × 1080 | Bed | 0.024 | 0.012 | −0.013 |
| 499 × 1080 | Standing | 0.007 | 0.016 | +0.008 |
| 499 × 1080 | Close | 0.029 | 0.020 | −0.010 |
| 1920 × 1080 | Bed | 0.034 | 0.047 | +0.014 |
| 1920 × 1080 | Standing | 0.029 | 0.070 | +0.043 |
| 1920 × 1080 | Close | 0.124 | 0.143 | +0.020 |

The effect adds two static shader variants. It introduces no extra textures, draw calls, geometry or shadow passes.

## Reproduce

From the application directory, start Vite with `npm run dev -- --port 5178`. In another shell run the following commands. The browser harness uses the installed Chrome executable and accepts `CHROME` and `WORLD_URL` overrides. The timing checks require timer-query support. Recovery emulates absent clip control and stream decompression with no multisampling.

```sh
node scripts/linen/threshold.mjs
node scripts/linen/threshold-views.mjs
TOUCH=1 node scripts/linen/threshold-views.mjs
RECOVERY=1 node scripts/linen/threshold-views.mjs
node scripts/linen/threshold-time.mjs
TOUCH=1 node scripts/linen/threshold-time.mjs
WORLD_URL=http://127.0.0.1:5178/ node tests/opening.mjs ../work/threshold/walk
```

Set `Q` to 0 through 3 to inspect a particular tier in the view test. The view and timing scripts accept an output folder as their first argument. The default tree is `../work/threshold/`. The view test writes matched native captures and a machine-readable report. The timing script saves the individual GPU intervals and medians.
