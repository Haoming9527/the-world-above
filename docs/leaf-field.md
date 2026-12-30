# Light on both sides of a leaf

At sunrise the brightest strip behind the two window pots is the open door. A leaf tilted toward that strip receives more sky than one tilted toward the side wall. Keeping separate samples for up, down, left, right, forward and back misses part of this difference. In particular, a sum of squared direction cosines cannot represent the three cross terms of a quadratic.

## A solve in free air

The [apartment](planter-light.md) and [gallery](gallery-light.md) solves retain the opaque pots, trunks and soil for contact with the room. For the moving blades the tracer uses the room shell without those objects. The plant mesh already carries visibility measured against the plant. The two estimates meet in the shader. This separates the room response from local self-shadowing and keeps a displaced tip from looking up light inside the ceramic.

The six apartment volumes have 6 × 6 × 6 knots each. The window tree and the arrowhead below it share one volume. The two balcony troughs stand well above the tile, so the tomato uses its own volume on the lower side of the shelf. The three gallery volumes each have 6 × 8 × 7 knots. The [placement check](../scripts/light/vessels/check.mjs) uses the decoded meshes and expands both independent wind displacements over their full ranges. All 57,233 moving or transmitting vertices in the room and 39,794 in the gallery stay inside their fields. The smallest respective margins are 6.27 and 9.75 mm.

At every knot the [tracer](../scripts/transport/README.md) integrates 4,096 cosine-weighted paths per direction, up to five diffuse bounces. Each path contributes to RGB transfer for sky, lamps and four solar positions. Fourteen directions give 132,120,576 paths across both rooms. The six axis directions have weight 1/15 each. The eight cube corners normalized to unit length have weight 3/40 each. The [test](../scripts/light/vessels/canopy.py) integrates all monomials of degree five or less against analytic sphere moments.

[Ramamoorthi and Hanrahan](https://graphics.stanford.edu/papers/envmap/) show how nine low-order spherical harmonic coefficients reduce diffuse irradiance to a quadratic on the sphere. Here the [fit](../scripts/light/vessels/field.py) uses the equivalent Cartesian basis at each knot. For a unit normal with components x, y and z, the constant term is available as x² + y² + z². The terms x², y², z², xy, yz and zx are shared by the front and back. Only x, y and z change sign. The vertex shader therefore evaluates both sides from nine filtered texture reads. A negative transfer is clamped after summation.

Every chamber and illuminant has its own common scale for RGB. Signed square-root encoding stores 18 components per term as bytes. The shader’s inputs are signed half-float 3D textures updated with the clock, weather and local lights. The static anchor records and the original general-purpose moving grid remain independent. The [tests](../tests/canopy.test.mjs) check the six inputs separately all the way from compressed byte order to the layer and colour of each texel.

## Reproduce the comparison

Complete the two room builds first. Let `D` point to either scratch directory and `EXE` to the same tracer. The comparison requires the shell, uncompressed raw integration records and finished room stream.

```sh
node scripts/light/vessels/check.mjs "$D"
node scripts/light/vessels/canopy.mjs "$D" "$EXE"
python scripts/light/vessels/canopy.py "$D"
```

With the installed rooms and a development server running, check the sampled vertex shader output on the GPU.

```sh
node --test tests/canopy.test.mjs
node scripts/light/vessels/readback.mjs
TOUCH=1 node scripts/light/vessels/readback.mjs
```

The [readback](../scripts/light/vessels/readback.mjs) binds all nine actual textures from the renderer. It evaluates both faces of a unit normal at every knot and 1,024 additional positions per volume. Transform feedback captures the vertex results before interpolation by the rasterizer. The reference decodes each half-float and interpolates the eight surrounding estimates on the CPU.

## Reference leaves

For each room, 192 real mesh normals from each of six transmitting plants are measured on both sides. This gives 1,152 pairs per room. Each of the 2,304 directional estimates uses a separate seed and 8,192 paths through the shell. Direct light and local leaf occlusion are separate effects. For a controlled comparison, use the same spatial interpolation in both fits. The six-axis control retains the full precision of the original RGB samples. The nine-term estimate includes the error of the stored signed bytes.

The table gives relative RMS error in the linear luminance of the incoming field, expressed as a percentage of the RMS reference.

| Room and method | Sky | Dawn | Lamps | Morning | Noon | Evening |
|---|---:|---:|---:|---:|---:|---:|
| 17D, six axes | 19.23 | 16.60 | 26.42 | 14.71 | 18.48 | 44.76 |
| 17D, quadratic | 2.08 | 2.95 | 14.68 | 2.26 | 6.00 | 28.85 |
| Gallery, six axes | 20.62 | 29.55 | 18.95 | 26.40 | 29.58 | 21.16 |
| Gallery, quadratic | 2.69 | 12.94 | 3.89 | 13.65 | 12.87 | 3.08 |

The room faces away from the evening sun. Its evening transfer has RMS 0.0000015, compared with 0.2085 for the sky. A small absolute error therefore makes a large relative one. Likewise, the gallery sees little early sun. This experiment checks the directional reconstruction at a fixed set of sites. It does not measure errors in pigment, material scattering or every position of the moving foliage.

At the time of this comparison the new field cost 180,474 extra compressed bytes in 17D and 92,966 in the gallery relative to the previous transfer streams. The gallery’s four maps and records total 966,737 bytes in full or 683,561 bytes in compact. The apartment rebuild uses this stream as the base for a separate [curtain pass](linen-light.md), which leaves the plant volumes unchanged. A single room can be rebuilt independently. The two 3D texture sets occupy a total of 165,888 bytes, with an additional 1,492,992 bytes of unpacked CPU coefficients.

In the two Chrome fixtures, each of the nine volumes stayed below 0.035% relative RMS disagreement with the CPU calculation. This covered 11,520 locations per fixture. The staging and installed versions agreed to within one display code in all 14 apartment and 21 gallery views per fixture. These checks use one desktop graphics card with two browser profiles.

## Cost in the browser

The measurements below used Chrome 159 on one NVIDIA GB10. Four fresh sessions per version and profile alternated in the orders ABBA and BAAB. A used six axis samples and B used the quadratic field. Each session sampled 60 wind frames per pose using the WebGL disjoint timer. The plant column sums the median forward draws of the two plants when present. The frame column comes from separate whole-frame queries that include shadow refreshes but exclude browser presentation. Each cell is the median of four session results in milliseconds.

| Camera | Plant A | Plant B | Frame A | Frame B |
|---|---:|---:|---:|---:|
| Desktop at the bed | 0.135 | 0.129 | 15.50 | 12.84 |
| Desktop at the pots | 0.468 | 0.464 | 13.13 | 10.51 |
| Desktop near a blade | 0.279 | 0.278 | 10.58 | 10.81 |
| Desktop close detail | 0.497 | 0.496 | 10.38 | 11.15 |
| Touch at the bed | 0.035 | 0.032 | 9.73 | 10.85 |
| Touch at the pots | 0.264 | 0.250 | 8.70 | 8.86 |
| Touch near a blade | 0.380 | 0.369 | 6.37 | 6.14 |

The largest change in isolated plant time was 0.014 ms. Whole frames varied substantially even in the same build. The desktop control at the bed ranged from 12.2 to 18.8 ms across four sessions. The calculation improved directional accuracy with similar drawing cost. These timings precede the separate survey of the curtains. Repeat with a local development server using the commands below.

```sh
SAMPLES=60 node scripts/botany/timing.mjs --sway --pots --frames --macro --aperture
SAMPLES=60 node scripts/botany/timing.mjs --sway --pots --frames --touch
```
