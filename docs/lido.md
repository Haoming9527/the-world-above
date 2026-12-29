# East Lido

Walk east from the Long Garden to the brass letters above the twin arches. The first warm water reached the baths in 6118. A copper plate exchanger still carries waste heat from the tram works. Nine of its original plates remain in service after a refit in 6317. The basin is kept at 29 °C.

## A visit

* Read the two enamel notices at the west entrance. The shaded walk behind them has a black and white pebble floor. A few replacement green tiles stand out on the lower courses of the piers.
* Wade in from any side. The slope meets a flat floor 184 mm below the surface. Pull the lever on the west face of the fountain and follow the eight jets around the centre. When the last appears to die away, stay a moment.
* Four canvas deckchairs on the north terrace face the opposite side of the cylinder. Two seats in the covered gallery face the pool. The lantern above the central arch lights the arcade after dusk.
* Six changing cabins open with sliding shutters. In the third cabin, look for an ash board that carries the pencil marks of three children, generations apart. Sao's first line dates to 6173. Meli's latest is from this year.

The sixteen actions use the town's normal look-and-interact controls. They include the six seats, both notices, six sliders, one height board and the spring lever. The sliders travel 946 mm in 1.047 seconds. A moving door reverses if its closing path is occupied. The [sound field](audio.md) follows the moving handle, the cabin opening, wading depth and the eight actual impact positions.

## Photographic references and credits

The pale mineral piers, trellis shadows, pebble diamonds and flowering canopy follow photographs of [Kallithea Springs on Rhodes](https://www.rhodesprivatetours.com/kalithea_spa_thermal.htm). The white disturbance at each impact and the changing visibility of blue tiles in glare draw on [Tinside Lido](https://land-and-water.co.uk/blogs/journal/shades-of-summer-blue). The rhythm of the changing rooms and width of the circulation space draw on [Jubilee Pool in Penzance](https://poyntonbradbury.co.uk/projects/jubilee-pool).

[Zia Tile](https://ziatile.com/products/racing-green-zellige-tile) and [Ceramic Connection](https://ceramicconnection.com/en/tile/corner-morocco-blue.html) informed the glaze, warped arrises and wrapped corners. [Terraklinker pool edges](https://gresterraklinker.com/en/pools) informed the porous nosing and narrow drainage slot. The small white flowers against the papery bracts follow [Okinawa's Ocean Expo Park plant book](https://oki-park.jp/kaiyohaku/plantsbook/detail/6774).

These photographs were used for study. All Lido models, layouts, signs, brass letterforms, foliage cards and computed maps are original to the project. The glaze uses mineral grain from the shared CC0 plaster scan. Shared scan authors and terms are listed in [dwelling materials](surfaces.md) and [landscape materials](fieldmats.md). Other planting uses the [town grove](grove.md). Canvas lettering uses [Manrope](https://github.com/googlefonts/manrope) and [Newsreader](https://github.com/productiontype/Newsreader) under the SIL Open Font License 1.1. No reference photographs are shipped.

## Geometry and motion

The local origin is `(s,h,z) = (143,0.292,4)` in [rim coordinates](engineering.md). The fixed fabric spans `s = 115…169`, `z = −26…34` and reaches 9.381 m above grade. Construction follows the 2,560 m radius of the rim. The east and north approaches meet Bathers Walk at 12 mm. The west and south approaches start at 80 mm. Later side openings through the ramp cheeks allow a level crossing at each point of the sloping edge.

For local coordinates `x = s − 143` and `b = z − 4`, define `r = hypot(x/10.8,b/14.4)`. The floor is at `0.075 + 0.217 × clamp((r − 0.674)/0.326,0,1)` metres. The mesh and walking map share this profile. The maximum grade is 6.164%. The free surface at 0.259 m spans 20.529 × 27.372 m. Normal walking, dressed as for the street, reaches every part of the shallow bowl outside the machinery.

The fountain's 14-second sequence drives eight needle valves. A permanent bypass holds each valve at 24%. The flow at the waterline lags the cam by the actual flight time. The code in `hydraulics.js` gives each parcel its nozzle velocity plus the inertial rim velocity, traces a straight path, then rotates back into the frame of the basin. The stream necks down as it accelerates to conserve volume flux. The jets land between 1.140 and 2.296 m from the centre. Spray, foam and the tram heat loop are illustrative.

## Rendering

`src/lido/index.js` exports `lido(app)`. Create it after the intake and before committing vegetation. Its nine visitor placements include three seats. The return value supplies the scene group, quality selector, frame update, spring, flow, impact array, cabin state and camera stops. There are 27 static batches with 285,862 triangles nearby and 13 with 27,752 at distance. Moving water, droplets, the handle, grove and residents are separate. At tier 2 the renderer switches to the coarse geometry beyond 106 m. Static draws end at 690 m.

The mosaic uses 54 mm tesserae. The wall courses use 108 mm tiles. The measured mean linear reflectance of the untinted tile map is 0.7143. Median roughness is 0.318 on the glaze and 0.894 on pointing. Mineral film follows splash height, the waterline and the eight runoff paths on the bronze.

An off-axis camera below the tangent plane captures local geometry and residents. Depth reprojection maintains parallax between captures. The approximation differs from the curved water datum by at most 22.78 mm. A filtered district probe supplies the distant scene. The local reflection fades between 31 and 42 m, with a detailed water pass to 92 m. A refracted ray intersects the sloping mosaic using two Newton updates. Three rotated copies of a 164-mode capillary-gravity packet drive the surface slopes and the focusing of light on the bed. The wave derivatives occupy lossless WebP channels to avoid smoothing between unrelated components. Footfalls launch rings at the visitor's position.

The [transport tracer](../scripts/transport/README.md) evaluated 279,641 triangles including 4,022 emissive triangles and porous foliage proxies. At 3,072 paths per receiver the production bake used 845,248,512 paths with up to five diffuse bounces. Eight planes retain sky, lamp, four bounced solar terms and two chromatic channels. The 937,848-byte table has an RMS encoding error of 1.96 code values. Direct lighting and moving shadows remain live. The ten additional browser files total 1,607,162 bytes.

## Reproduction and verification

Run from the application root with Python 3, NumPy, SciPy, Pillow and OpenCV. The browser only needs the packaged assets. Re-export and bake after changes to fixed geometry, emission or planting. The hardware solve used OptiX on an NVIDIA GB10. The portable CPU build below uses the same equations and can take considerably longer.

```sh
mkdir -p ../private/lido
python3 scripts/lido/ceramic.py
python3 scripts/lido/pebbles.py
python3 scripts/lido/vine.py
python3 scripts/lido/wave.py
bash scripts/transport/rebuild.sh cpu ../private/lido/bake
node scripts/lido/export.mjs
python3 scripts/lido/solve.py ../private/lido/light ../private/lido/bake --spp 3072 --bounces 5 --quality 90
python3 scripts/lido/material.py
node scripts/lido/check.mjs
node scripts/lido/verges.mjs
```

The Playwright checks use the running development server at `http://127.0.0.1:5178/`. Set `URL` for a different local host and `CHROME` to choose a Chromium executable.

```sh
node scripts/lido/approaches.mjs
node scripts/lido/optics.mjs
node scripts/lido/exercise.mjs ../private/lido/desktop
TOUCH=1 Q=0 node scripts/lido/exercise.mjs ../private/lido/mobile
WIDTH=1536 node scripts/lido/capture.mjs ../private/lido/views face@7.3 arbor@8.72 inlet@7 water@7.48 jet@21
FRAMES=44 node scripts/lido/measure.mjs ../private/lido/bench-q2.json water stationary west club arbor jet
TOUCH=1 Q=0 WIDTH=412 HEIGHT=866 FRAMES=40 node scripts/lido/measure.mjs ../private/lido/bench-q0.json water stationary west club arbor jet
```

### Results

* The static survey traced 3,900 pairs of rays along eleven walks. Minimum headroom was 3.466 m. The maximum difference between the foot datum and finished surface was 7.24 mm, including the raised pebble walk. A separate sweep caught a light leak in the lantern soffit. After aligning the folds and correcting the exposed face, 6,640 front-face rays found no openings.
* The integrated approach test walked 26 routes across all four landings, both side entrances, two outside bench pads and both paths. All 2,256 survey rays hit paving. Maximum surface error at those joints was 0.646 mm. All 217 planted positions matched render instances. At the shallowest root, the base mesh extended 14.1 mm into the soil. Both motion weights were zero at every sampled root.
* The wet-floor survey covered 8,398 samples. Across 112,008 jet samples the largest vertical miss at impact was 0.053 mm. The derivative maps agreed with their source fields within 0.94% relative RMS per channel. A double-precision test compared 125,000 refracted rays with an independent bracketed intersection to within one micrometre.
* Across all four quality levels the reflected eye and near plane matched their analytic positions to the measured precision. Maximum projected error was 0.000056 of image width or height. The desktop and touch runs each exercised 22 aimed actions, all six cabin passages, one full spring sequence and a foot wake. The static test also blocked and reversed all six shutters.

### Frame timings

Chrome on NVIDIA GB10 with ANGLE OpenGL. Values are median and 90th-percentile milliseconds for the entire view, including a one-pixel readback to drain the GPU queue. Measurements used 44 frames per condition at tier 2 and 40 at tier 0. The narrow viewport uses Chrome touch emulation on the same machine. Physical phone performance remains unmeasured.

| View | 1280 × 720, tier 2 | 412 × 866, tier 0 |
| --- | ---: | ---: |
| Moving in water | 15.2 / 17.8 | 11.7 / 16.5 |
| Standing in water | 14.3 / 16.8 | 10.8 / 14.4 |
| West entrance | 13.5 / 16.0 | 10.6 / 12.3 |
| Sun terrace | 18.3 / 19.4 | 14.9 / 17.6 |
| Under the trellis | 16.1 / 19.6 | 12.6 / 15.9 |
| Beside the fountain | 16.2 / 17.5 | 9.5 / 11.5 |

The full moving-water median fell by 0.6 ms at tier 2 and 1.3 ms at tier 0 when the reflection pass was suspended. The current pass reuses the distant index buffers, retaining lamps, doors and residents. It omits high-detail vegetation. Hiding the whole Lido changed the full-view median by −0.5 to +1.5 ms at tier 2. The grove and residents stay loaded in that comparison, and different amounts of the district behind them become visible. Timing variance and occlusion limit how precisely this isolates the cost of the building. The sun terrace exceeded a 16.7 ms budget on the shared GPU.
