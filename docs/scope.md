# Egret 84 • River Optical Works

Lian’s birding scope bears a workshop date of 6287, fifty-four years before the morning on Tamarind Quay. The magnification band sits at 20×, the cap rests on the tray and the ash leg extensions carry millimetre rules. A slotted screw in each wheel lets the owner remove it for cleaning.

## Photographic references and credits

* [Tele Vue’s restoration photographs](https://televue.com/televueopticstalk/2018/12/27/tele-vue-scope-renaissance-part-i/) show the difference between the long highlight on a [polished barrel](https://televue.com/televueopticstalk/wp-content/uploads/BrassScopeProfile_w700px.jpg), the interrupted highlight on a [knurled wheel](https://televue.com/televueopticstalk/wp-content/uploads/KnurledKnobClean-680x800.jpg) and the duller surface of the [sliding drawtube](https://televue.com/televueopticstalk/wp-content/uploads/FocuserBeforeAfter-601x800.jpg). The focus and zoom grips have individual flutes in their geometry. Parallel brushing and small patches of residual film vary metal roughness.
* The [Takahashi FC-76DS](https://takahashi-europe.com/catalog/refractors/doublets/fc-76/fc-76ds-refractor) and its [objective assembly](https://takahashi-europe.com/assets/uploads/PRODUIT/FULL/TFK07600_FC-76DS_1.jpg) informed the step from enamel to a larger-diameter dew shield, the inset black aperture and the contrast of finer green fittings with warm white paint. The enamel has a separate, finely pebbled surface.
* The [Berlebach UNI 18](https://www.berlebach.de/en/?bereich=details&id=139) shows the spread of the legs, the [interlocking stiles and tray](https://www.berlebach.de/getImage.php?image_id=3031&image_size_type=medium) and the pivot head. Each fork holds a moving member between paired stiles. The tray fixes the spread at three brackets. The foot pads are level under the splayed timber.

These photographs were studied as references. All geometry, markings, egret artwork and instrument surface maps are original. The etched lettering uses rasterized [DejaVu Sans, Sans Mono and Serif](https://dejavu-fonts.github.io/) from the workstation. The DejaVu family includes changes in the public domain and lettering from Bitstream Vera, © 2003 Bitstream, Inc. See the [font license](https://dejavu-fonts.github.io/License.html). No font files or reference photographs ship with the instrument. The oak, ash and some hardware finishes come from the [shared surface library](surfaces.md).

## Rebuilding and placing the telescope

Run these commands from the project root. The supplied textures can be used directly. To regenerate them, use Python with NumPy, SciPy, Pillow with WebP support, and the DejaVu TrueType fonts. The build script uses the Linux font path near its top. To compare a build elsewhere, pass a destination directory as the first argument. The eight WebP files total 426,512 bytes. A second build reproduced all eight byte for byte with NumPy 2.4.6, SciPy 1.17.1 and Pillow 13.0.0.

```sh
python3 scripts/scope/build.py
node scripts/scope/check.mjs
node scripts/scope/verify.mjs
```

The browser check uses the Vite development server on port 5178. Set `BASE_URL` and `CHROME` when using a different address or executable. An optional directory argument to `verify.mjs` saves neutral-light inspection frames.

The factory is `await createScope(assets, m, rig.uniforms)` in `src/scope/index.js`. Place `room` at `(2.33, −0.0095, −5.37)` with yaw −0.32 rad in the apartment frame. Each `sockets` entry holds local X, Z and radius in metres. Three disks cover the feet. A fourth protects the head while keeping the rear approach open. Transform `ocular` and `objective` with the room’s world matrix. They mark the eye guard and the front lip respectively. Use their normalized difference as the starting sightline and place the viewing camera beyond the front lip. The barrel is 624 mm long, its rear rim sits 1.385 m above the tile and it points 0.29 rad above the horizon.

The geometry is static. Camera controls handle the magnified view. The zoom ring and focus wheels stay at their modeled positions. The two exposed glass faces reflect the scene probe and direct light. The internal baffles give the idle telescope a real bore. Image formation through the complete relay is approximated by the viewing camera. Opaque parts use the apartment’s indirect lighting. The stiles have extra cross sections in their exposed spans so a sample in a dark metal sleeve cannot shade an entire leg. Regenerate room light data after moving or editing this asset.

## Reproducible checks

* Triangle-distance checks with a 0.19 mm tolerance connect all 306 parts to the three pads. The only contacts between the refractor and stand are at the two altitude bearings. This allows intentional overlaps at sockets, bearings and fasteners. The test verifies finiteness, UV crops, the graduation length, triangle winding and retention through batching. The module has 44,942 triangles, 14 opaque batches before combining with the rest of the apartment and nine new materials including the lens.
* For a stability estimate, the script assigns masses to ten assemblies and varies each independently by ±20%. It tests the 1,024 combinations under a 5 N horizontal hand force at the eye in 24 directions. At the apartment’s local effective gravity, the lowest foot reaction is 13.31 N and the smallest margin to a support edge is 128.8 mm. The mass estimates use the bounding centre of each assembly and omit compliance and sliding.
* A central ray reaches both spherical caps. At the outer edge of the 84 mm pupil, 320 ray segments test clearance to the front of the hood and back to the 480 mm paraxial focus over a 5° field. An early pass caught the front retaining bevel cutting into 40 of those paths. After opening the bevel by 0.51 mm all segments clear. The lower field edge clears the handrail by over 0.61 m. A minute-by-minute solar projection check also covers all eight corners of the apartment and balcony volume.
* The glass uses a 98 nm dielectric film of index 1.38 over index 1.5168 glass. The model follows the quarter-wave coating treatment in D. A. Steck’s [Classical and Modern Optics](https://atomoptics.uoregon.edu/~dsteck/teaching/optics/optics-notes.pdf#page=181). It averages the two polarization responses at 617, 546 and 466 nm. A floating-point GPU test compares the reflected radiance from a white cube against a separate characteristic-admittance calculation at six angles from 0° through 85°. The maximum absolute error was below 0.000001. The check also tests a black probe and an aligned light.
* Chrome on NVIDIA GB10 passed the texture, visibility, camera-return and shader checks at 1440 × 900 and in 414 × 896 touch emulation. Both ran on the desktop GPU. In the working apartment, separate checks covered the base at midday, the eyepiece, the nameplate, both flanks, the front glass and the reflected evening lights. These component checks are separate from the full-world review.
