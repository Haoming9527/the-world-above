# Daylight under the breakfast table

The table sits on four 29 mm felt buttons. The reading chair has four 26 mm feet. Each button meets the top yarn at room height 9.5 mm. At sunrise, a 2.6 mm normal offset in the room shadow camera corresponds to about 14 mm along the floor. A 3.4 texel filter can span more than one whole foot on the compact map. Softening away the start of that shadow made a foot in the direct beam appear lifted.

## Live projection

`src/light/rug.js` reads the first five horizontal sections of each foot after the oak and ash pieces have been assembled, immediately before the static room batch. Each section records the centre and average projected half-width of its actual polygon over 32 axial directions. A fourth harmonic of the support function at the upper edge captures the width change from axis to diagonal on the gently squared oak. The rug is identified by testing every support against the bounds and nominal elevation of a horizontal light chart. Only its material receives the projection. Changed mount heights, tilted furniture and unrecognised geometry fall back to the room shadow map.

The shader clips each section at the actual yarn height, then projects the exposed portion along the live solar ray. This matters particularly at sunrise, where a 2.3 mm change in yarn height can move the edge of the sole shadow by more than 10 mm. A constant-width felt sole joins a tapered edge and shaft. The angular half-width of the source is 0.265°. The blur includes the local pixel footprint, the height of the blocker, the solar elevation and the orientation of the shadow edge. A broad test against the projected axis rejects most pixels before testing the four swept sections. The shaft blends into the main room shadow as the projected distance increases. This is a short-range correction to direct diffuse and specular visibility. The measured sky, reflected sunlight, lamp and reflection records retain their existing values.

The felt sole uses a circular section of the same mean width as its polygon. The oak and ash sections use the measured angular term from the fourth ring. The calculation cannot recover the exact contour of every bevel, or restore light beyond an overly broad shadow from another object.

## Draped light receivers

The two textile tops retain their original metric UVs. A single horizontal light plane would have placed many samples inside the deformed yarn. The acquisition tool records the exact triangle range of each top in its chart. The solver projects each light texel vertically through the real surface and uses area-weighted vertex normals interpolated at that intersection. A 70 μm vertical offset keeps the initial ray clear of its own triangle. The sample coordinates match the same projection used by the WebGL UVs, including both endpoints. Separate side, hem and underside triangles remain blockers.

Interior points are located through 18 mm search cells. For a UV outside an irregular selvage the receiver moves to the nearest true boundary segment. A folded top, a vertical face or an edge projection beyond 15 mm fails the build. The top must be a single height field. A doubled layer or overhanging hem needs separate geometry.

## Reproduce the checks

Use the prerequisites in [the apartment rebuild guide](planter-light.md), including NumPy, OpenCV, Pillow and Chrome. Run commands from the application root.

```sh
D=../work/rug
python scripts/light/rug/test_drape.py
for y in 0 .0023 .004; do
    RUG_RISE="$y" node scripts/light/rug/silhouette.mjs "$D/rise$y"
    python scripts/light/rug/compare.py "$D/rise$y"
done
```

This compiles the actual projection function in WebGL 2. For each of eight isolated supports it measures a 241 × 241 array with 0.75 mm spacing at twelve solar positions. An independent raster test projects the original indexed triangles before batching, with 32 positions on the solar disc and 6 × 6 subpixels. The comparison includes 5,575,776 receiver positions at each height. The triangle reference is independently clipped to the test height before projection. Each ring below is measured radially from the centre of a pad. Coverage error is the mean absolute difference over the ring in percentage points. Overlap is the sum of the smaller coverages divided by the sum of the larger ones.

| Receiver rise | Ring | Coverage error | Mean overlap |
|---|---|---:|---:|
| 0 mm | 15–42 mm | 0.227 | 98.913% |
| 2.3 mm | 15–42 mm | 0.291 | 98.676% |
| 4 mm | 15–42 mm | 0.333 | 98.563% |
| 2.3 mm | 42–75 mm | 0.132 | 98.628% |
| 2.3 mm | 75–90 mm | 0.358 | 94.690% |

The overlap falls in the last ring as the correction yields to the main map. The reference isolates the local sections from the rest of the room. In the live view the existing shadow camera still handles all taller members, the table top, walls and window frames.

With Vite running at `http://127.0.0.1:5178/` or another local `WORLD_URL`, compare matched controls. Camera position, time, exposure, illumination and shader program remain fixed. In the controls the correction is moved clear of the receiver. At night the solar input must be exactly zero. Repeating an unchanged view on the GB10 exposed single-code rounding changes in three green components across eight captures. The test records exact byte agreement when available and rejects any change above one code level, or more than two differing components per million with a four-component allowance on small images.

```sh
node scripts/light/rug/views.mjs "$D/desktop"
TOUCH=1 node scripts/light/rug/views.mjs "$D/mobile"
export VIEWS=sun,low,stand,close,closeNight
TIME=1 COUNT=18 node scripts/light/rug/views.mjs "$D/desktop"
TIME=1 COUNT=18 TOUCH=1 node scripts/light/rug/views.mjs "$D/mobile"
```

The timing run alternates the real and compiled-out material, timing the actual rug draw with `EXT_disjoint_timer_query_webgl2`. On the NVIDIA GB10 in Chrome, across five views, median paired differences ranged from +0.022 to +0.072 ms at 1920 × 1080, quality 3. At 896 × 448 with touch emulation and quality 0 they ranged from +0.003 to +0.041 ms. These small deltas include normal scheduling variation. This is a desktop GPU measurement for both paths. The rug used eight samplers, nine vertex attributes and at most 113 uniform vectors across both shader stages. The profile contains 40 vec4 uniforms and eight vec2 coefficients. There are no new texture requests, atlas pages or draw calls.

## Baked diffuse contact

For a matching room scratch directory and [transport executable](../scripts/transport/README.md), run

```sh
python scripts/light/rug/test_drape.py ../work/apartment
python scripts/light/rug/draped_shadows.py ../work/apartment
python scripts/light/rug/support.py ../work/apartment ../work/transport
```

The first check verifies a known inclined plane, edge and corner projection, rejects inverted faces and checks both real top charts against independent vertical intersections. The second check evaluates the actual WebGL projection at the measured rug height at each site. An independent C++17 reference uses the shared triangle BVH. Set `CXX` to choose a compiler and `NO_OPENMP=1` to omit OpenMP. Rays start in the local tangent plane with eight by eight samples across each 0.75 mm footprint. Each subpixel has a separate direction across the apparent solar disc. The reference traces 356,849,664 visibility rays through the eight isolated lower legs at twelve times of day. The far corner of the test square at one rear chair leg extends past the irregular selvage. A 10 mm edge exclusion gives 5,425,920 valid WebGL sites. Every 15–42 mm annulus is fully covered. The measured mean coverage error in this band is 0.242 percentage points with 98.847% overlap.

The third check traces 12,288 positions around the table feet using 8,192 paths per position and five bounces. The default compares the full and compact plates under the scratch directory's `finished` folder. Use `--plates public/light` to check an installed set with the same geometry hash.

At density 58 the breakfast rug uses a 290 × 281 chart with approximately 9.55 mm pitch. The other rug uses 119 × 165 samples. Direct checks covered all 101,125 projected UVs and 1,038 independent vertical rays. The maximum height residual was 0.039 μm. Edge movement was at most 8.405 mm on the larger rug and 8.092 mm on the smaller one.

Each entry below is a percentage of mean sky response at a reference radius of 52–80 mm around the same felt button.

| Radius from button centre | Dense ray reference | Full plate | Compact plate |
|---|---:|---:|---:|
| 15–16 mm | 45.6% | 26.1% | 39.8% |
| 17–25 mm | 58.6% | 60.1% | 59.3% |
| 27–40 mm | 89.7% | 88.4% | 85.1% |
| 52–80 mm | 100.0% | 101.1% | 100.3% |

Within 1.5 mm of a button the interpolation includes samples covered by the opaque sole. Its very narrow dark band on the full plate is the largest observed discrepancy. The wider band at 17–25 mm recovers to within 1.5 percentage points of the dense estimate at either resolution. Changes to the rug weave, legs or bearings require a fresh apartment bake.
