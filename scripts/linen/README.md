# Flax sheers for Tamarind 17D

Two cuts of washed linen hang from the room-side track. Each curtain retracts toward its adjacent wall. Eleven bays on the west and ten on the east share a pattern with folded ends. The 23 tabs pierce double-pinched pockets. The material drops 2.938 m from tabs 2.908 m above the boards. The extra 30 mm breaks into shallow folds at the floor.

## Reference and credits

* [Kinuta Terrace by Norm Architects and Keiji Ashizawa Design](https://normcph.com/project/kinuta-terrace/), especially [the recessed track and pooling hem at the garden window](https://normcph.com/wp-content/uploads/2023/12/NORM_ARCHITECTS_KINUTA_TERRACE_WEB_27-1.jpg). Look at the uneven sizes of illuminated and shadowed regions, warm light returned from the wood, and the changing angles of the lower folds.
* [Connie Cao's home in daylight](https://www.connieandluna.com/blog/2020/9/sheer-white-linen-curtains-before-amp-afters-of-our-home) shows a view through one layer, darker turns at the lower seam and broken shadows from outdoor structure.
* [Ink & Spindle's heading samples, page 6](https://inkandspindle.com.au/downloads/Curtain_Brochure.pdf#page=6) show the small vertical pockets above each broad fold and the gathering under a pinched header.
* [Arteo Home's linen in low sun](https://arteohome.com/products/cortina-a-medida-de-lino-opacidad-muy-baja) and a [By Mölle cloth study](https://bymolle.com/cdn/shop/files/DSC08892.jpg?crop=center&height=4000&v=1763981148&width=4000) informed the uneven pooling of the foot, narrow warp streaks and warmer doubled edges.

The simulations, patterns, slub field and shaders are original. The photographs supplied visual references only. The shared weave comes from the room's [architectural material library](../../docs/surfaces.md) based on [Rough Linen by colormass and Rico Cilliers](https://polyhaven.com/a/rough_linen) under CC0. The custom bundle adds 566,888 bytes for geometry and 199,214 bytes for the greyscale slub field.

## Rebuild

Run at the application root with the project's npm dependencies, Python 3.11, NumPy, SciPy, Pillow with WebP support and a C++17 compiler. The tested toolchain used GCC 13.3, NumPy 2.4.6, SciPy 1.17.1 and Pillow 13.0.0.

```sh
python scripts/linen/weave.py
node scripts/linen/validate.mjs
node scripts/linen/cassette.mjs
node scripts/linen/soffit.mjs
```

The default destination is `public/linen/`. Set `--path DIR` to experiment elsewhere. Use `--workers 1` to process one panel at a time. Repeating the full build on the production machine reproduced both assets byte for byte. Different CPU or math-library implementations can select slightly different equilibria. Validate any rebuild before replacing the release.

## Pattern and solver

1. `pattern.py` lays out equally spaced segments along the tape and sewn pockets. Each gap has the same yardage. Runner intervals vary, so the return fold behind each gap has its own depth. Residual bends guide the hem into contact with the floor.
2. `membrane.cpp` evaluates the elastic energy and its gradient. Edge tension, both triangles' yarn angles, bending, gravity, heading restraints, residual set, contact and projected orientation all contribute. The model assumes 123 g/m² of fabric and an 18 g/m weighting cord at the lower turn. The elastic values are design estimates. Below the header, an oblique projection allows folds to overlap in the front view while preserving triangle orientation in the test plane. The fitted geometry represents static equilibria.
3. `sweep.py` starts from separate relaxed, half-drawn and gathered solves. It optimizes all three together, also evaluating the energy at the quarter and three-quarter points. This keeps yarn lengths close to the cut pattern throughout the quadratic motion. Both panels retain the same connectivity and material coordinates through the draw.
4. `weave.py` measures the angular limits of neighbouring folds in each horizontal section on both sides. Positions and visibility angles travel as 8-byte samples compressed with meshoptimizer. `yarn.py` generates a separate 640 × 640 seamless map for uneven bundle thickness at larger scales than the source threads.
5. `src/home/fabric*.js` decodes the positions, rebuilds normals, moves the tabs and deforms the cloth with a bounded breeze. Its ground and tape restraints reduce motion near the floor and bring it to zero at the top. A small projected occlusion term follows the weight on the boards. The visibility and colour passes evaluate the same wind. The colour pass also transforms the normals by the deformation gradient.

## Light paths

The fibre model separates a clear line of sight through gaps in the weave from light scattered through the flax and reflected toward the source. Table 1 of the [University of Waterloo study of drapery optics](https://dspacemainprd01.lib.uwaterloo.ca/server/api/core/bitstreams/4992e8c7-aa85-43a1-b7ed-610b37025eaa/content#page=10) gives a nominal 15% direct transmission for a light semi-open weave. It informed the single-ply target. The [EnergyPlus engineering reference on window shades](https://energyplus.net/assets/nrel_custom/pdfs/pdfs_v25.1.0/EngineeringReference.pdf#page=440) motivates the loss of direct visibility at oblique angles. These are guides to the response of a plausible weave. The rendered fabric uses an approximate scattering lobe and has no laboratory calibration.

The balcony rail projects onto the lower quarter of the curtains at dawn. The telescope lies closer to the glass and its shadow follows the local bends of the eastern panel. The material spreads the existing solar penumbra slightly while leaving fully lit and fully shaded regions unchanged. The dark seam above the floor is a second turn in the fabric.

The cassette's millimetre-scale trim needs an additional visibility test. The gap between an inlay and the extrusion behind it can be smaller than the directional shadow bias. `src/home/glazing.js` tests the incident ray and the view ray against the adjacent support in the moving cassette's local section. The view test handles very narrow silhouettes where a multisample centroid can lie behind the gasket. The conservative box follows the 45° vertices of the rounded section. The exterior oak and exposed metal cap have rougher finishes than the protected indoor trim.

This is a compact real-time approximation. The breeze perturbs the equilibrium in the vertex shader. The optical model resolves the nearest cloth surface, estimating further layers from angular visibility, orientation and density. The seam, foot and top pocket have additional optical thickness. Live sun shadows include the balcony rail and objects outside. The camera's side of the glazing controls transparent draw order.

## Static lighting

The entire cloth assembly is a child of a `mobile()` group. Its geometry and contact term are excluded from the lightmap hash. Regenerating the cloth alone requires no room rebake. The apartment's separate `slideMask` in `src/light/lobes.js` and existing transport weights still control transmitted direct light and diffuse fill on the floor. A change to the aperture, track, leading-edge travel or bulk transmission should be checked against those controls. Edits to the static architecture still require the normal transport rebuild.

## Verification

`validate.mjs` reads the compressed release. For each panel it checks 49 gather positions, four sliding-door positions and 11 wind phases. It measures projected orientation for every triangle under a height-dependent shear, yarn and bias strain, the fit to the tabs and clearances from the floor, ceiling rail, fascia, beam, handle and jamb. The botanical bound includes the vertex displacement allowance of the nearest plant at the window. These checks sample the motion. They do not prove every continuous state.

On the release all 4,312 sampled panel states passed. The smallest gap to the boards was 1.20 mm, to the jamb 16.4 mm and to the handle envelope 23.2 mm. The 99th percentile absolute warp and weft errors were at most 1.5%. Local principal strain peaked at 14.1% in the more tightly curved mesh. A separate one-minute wind check at 60 Hz recorded 50.9 mm maximum displacement, 8.2 mm at the foot, no movement at the tab line and a maximum step of 1.74 mm per 30 Hz frame.

The projected-edge check follows 58,590 profiles across the two panels, four sun positions, seven gather values, three slider positions and six wind phases. It compares the silhouette of every row with the cubic approximation in the room shader. The 90th percentile error was 11.3 mm west and 11.8 mm east. The worst sampled discrepancy was 39.5 mm near the bunched foot. This approximation omits individual yarns and local crease shadows on the boards.

`cassette.mjs` compares the extra shadow against the actual rounded meshes. It tested 123,264 sun rays and 15,757 sight lines, with no false occlusions. It caught all 13,584 blocked rays admitted below the canopy. The inset box leaves some grazing contact at the end fillets to the regular shadow map.

The assembly has 82,128 cloth triangles. Two passes plus the tabs and contact submit seven calls and 168,160 triangles at the waking camera. In a local 1920 × 1080 tier 3 Chromium run on an NVIDIA GB10, WebGL timer queries around those calls totalled a median 0.82 ms over 19 frames. The 15 visible cassette member calls totalled 0.056 ms. These are local component timings, which exclude other scene work and the shadow pass.

Start the Vite development server and run the browser checks below. Set `BASE` to the development origin if it differs from `http://127.0.0.1:5178/`. The optional `CAPTURES` environment variable names a directory for unretouched browser frames.

```sh
node scripts/linen/observe.mjs
node scripts/linen/observe.mjs --touch
node scripts/linen/soffit.mjs --motion
```

The checks use the live picker and moving action sockets at 30 and 60 updates per second. A separate 37 × 18.4 cm sample of the actual material is measured against black and white backgrounds in linear half-float targets. The desktop test measured 16.3% direct background visibility head-on, 7.95% at 45° and 0.24% at 80°. The weighted hem passed 3.89% and the pinched band 2.27% head-on. The script also sweeps incoming sun angle, compares a deep fold and tests the lamp switch at night. Changing time under the frozen clock triggers an explicit reflection refresh before capture. The mobile profile tests a 390 × 844 touch viewport in desktop Chromium. It measured 16.35% head-on visibility.


## Overhead track and loggia

At the bed the 5 mm spaces between the three upper tracks occupy a fraction of a pixel. The colour pass progressively closes the visible mouth of each joint and integrates the groove and its rounded edges over a projected pixel. At a projected width of 2.3 pixels the original track profiles are fully resolved. The bronze and satin drip returns at the outer lip integrate reflected radiance from the two faces by projected area.

The [oak soffit](../../docs/eaves.md) has 51 boards laid in eleven courses. Its side and end joints are narrower than the track grooves and filtered separately, with the solid profiles visible from 2.4 nominal pixels. The light atlas and shadow camera always see the full profiles. Oblique approaches can still produce some aliasing.

The exposed lips of the internal grooves are in shade even when the shadow map cannot resolve the adjacent board. The geometric test in `soffit.mjs` sampled 30,360 rays at nine solar positions across both track and timber. All hit an adjacent profile, backing or wall within 0.8 m.

The optional `--motion` check needs Chromium with half-float colour attachments and `Float16Array`. It pans the waking camera up by one central HDR pixel in sixteen steps. It samples the linear red channel before exposure, mapping a sloping 124 × 20 grid on the oak from viewport coordinates into the current render target. In one 390 × 844 tier 0 run on the GB10, the target was 749 × 1620. The RMS change was 0.00271, or 2.65% of mean radiance. Of 39,680 measured changes, 81 were greater than 0.02.
