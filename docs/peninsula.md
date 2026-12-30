# Light on the waterfront

The ferry roof, bench feet and stairs break up soft sky illumination and reflect the same lamps that are visible from the quay. The low sun moves continuously. Direct light and its shadows stay live. Separate transported sky, reflected sunlight and electric light let the surfaces respond to changing conditions even under a deep canopy. The promenade at [Stranden](https://www.gooood.cn/stranden-waterfront-walkway-by-link-landskap.htm) and [Barangaroo Ferry Wharf](https://thelocalproject.com.au/galleries/barangaroo-ferry-wharf-cox-architecture-sydney-nsw-australia/) informed the visual comparison of reflected light on stairs, pale cladding, water and shaded seats. Neither reference contributes pixels or models.

## Rebuild

Use the application root. The scripts expect Node 22 or newer, a WebGL 2 browser, Python 3.11 or newer and a locally running development server. Set `CHROME` for a different Chromium executable or `WORLD_URL` for a different loopback port. Use a fresh scratch directory outside `public`.

```sh
npm ci
python3 -m venv ../work/env
. ../work/env/bin/activate
python -m pip install numpy scipy pillow opencv-python-headless
npm run dev -- --port 5178
```

In a second terminal, activate the same environment and build the offline solver. The portable build needs a C++17 compiler. See [transport](../scripts/transport/README.md) for OpenMP options and the optional GPU backends. Rebuild runs independent physical checks before exporting any scene data.

```sh
. ../work/env/bin/activate
mkdir -p ../work/peninsula
D=../work/peninsula
EXE=../work/bake
bash scripts/transport/rebuild.sh cpu "$EXE"
PENINSULA_CPU=1 bash scripts/peninsula/bake.sh "$D" "$EXE"
```

The full production solve launches over a billion primary paths. With CUDA installed, replace the last two commands with the following pair for faster iteration. Use `cuda` in place of `optix` and omit `OPTIX_INCLUDE` if the SDK is unavailable.

```sh
OPTIX_INCLUDE=/path/to/OptiX-SDK/include bash scripts/transport/rebuild.sh optix "$EXE"
bash scripts/peninsula/bake.sh "$D" "$EXE"
```

The default is 512 paths per receiver and five diffuse bounces. `PENINSULA_SPP` and `PENINSULA_BOUNCES` change the solve. The browser exporter captures the live layout, writes matrices in metres, and validates the byte counts. The solver writes scene and sample hashes, settings, light statistics and timings. A second, local solve removes duplicate self-occlusion of civic furniture. The packer produces `packed/field.json`, `packed/field.webp` and `packed/compact/field.webp`. The validator reads the actual compressed data and checks numerical error, bounds and physical comparisons under the canopy, at the drinking basin, in lamp shadows and in the open.

With a third argument such as `public/peninsula`, the bake script also installs the three verified files. To preview existing output without touching public assets, run these commands with the same local server.

```sh
export PENINSULA_DIR="$D/packed"
node --test tests/peninsula.test.mjs
node scripts/peninsula/sensors.mjs
node scripts/peninsula/check.mjs "$D/captures"
LIMITED=1 node scripts/peninsula/check.mjs "$D/limited"
TOUCH=1 node scripts/peninsula/check.mjs "$D/touch"
node scripts/peninsula/meter.mjs "$D/meter"
TOUCH=1 node scripts/peninsula/meter.mjs "$D/meter-touch"
PULSE=1 FRAMES=144 VIEWS=dock,plots,station,moonNight,apartment node scripts/peninsula/profile.mjs "$D/timing"
```

## Dense square and shared scene

The pavement and air under the station have their own high-density charts. The release build uses one immutable scene export for these charts, the surrounding neighbourhood and the [cooperative houses](housing-light.md). This keeps the light from windows and the street lamps continuous across the four-metre transition at the edge of the square. Regenerate all three after changing massing, permanent lamps, foliage or occupancy.

```sh
D=../work/district
HOUSES=1 YARD=1 bash scripts/peninsula/bake.sh "$D" "$EXE"
HOUSING_REUSE=1 bash scripts/peninsula/houses/bake.sh "$D" "$EXE"
YARD_REUSE=1 bash scripts/yard/bake.sh "$D" "$EXE"
node scripts/peninsula/windows.mjs
python scripts/peninsula/release.py "$D"
export PENINSULA_DIR="$D/packed"
export HOUSING_DIR="$D/housing"
export YARD_DIR="$D/yard"
ONLY=1 PROBES=1 node scripts/peninsula/check.mjs "$D/desktop"
ONLY=1 PROBES=1 LIMITED=1 node scripts/peninsula/check.mjs "$D/limited"
ONLY=1 PROBES=1 TOUCH=1 LIMITED=1 node scripts/peninsula/check.mjs "$D/touch"
unset PENINSULA_DIR HOUSING_DIR YARD_DIR
```

The release check matches all three solves to one geometry digest and records byte counts and SHA-256 hashes for all 17 files in `$D/release.json`. Use `python scripts/peninsula/release.py "$D" --install public` to repeat the checks and install the whole set. The script replaces binary data before its metadata and verifies the installed bytes. Repeat the browser commands with the three override variables unset to test the installed files.

To rebuild the square alone, run `bash scripts/yard/bake.sh "$D" "$EXE"` without `YARD_REUSE`. It requests a fresh district export with `YARD=1`. The old isolated `scripts/yard/export.mjs` remains useful to study just the original square. That smaller scene omits the extended streets. The optional third argument `public/light/square` installs all ten verified files. To install an existing validated result, run `python scripts/yard/install.py "$D" public/light/square`. Run all scripts in the same Python environment as the outdoor solve. The default square solve uses 384 paths per site, five bounces and a spatial lamp tree. `YARD_SPP` and `YARD_BOUNCES` override those settings. `PENINSULA_CPU=1` selects the portable backend.

The square uses 561,501 radial paving probes at 10 cm spacing. Upward-facing surfaces near the surveyed walk height define the actual site and normal. The original dense volume adds 1,574,316 directional probes. Close to street furniture, its sparse second pass follows the square's direction-first texture order. This preserves the paving contact shadow and avoids applying the same solid occluder again inside a cabinet's own vertex-light cache.

The square validator decodes all eight independent greyscale quadrants for each chart and measures error against the original solve. It locates the downward-facing caps of every street lantern in the square, calculates the exact projected solid angle of each polygon and checks the solver against each isolated lens. The installed light pool includes the opal sleeve, adjacent windows, bounced light and physical occlusion, so its intensity can differ from the isolated reference. The validation report includes both measurements, clipping, transfer and hashes of the release files.

The window pass samples the running tenant shader with all exterior radiance switched off and the night schedule fully on. It integrates 32,768 scrambled angular and spatial samples per room and emits only the measured power. Backing surfaces block the rear. The window test doubles sampling to check convergence and repeats the primary solve to test determinism. In the completed neighbourhood, 1,670 of 3,475 rooms emitted light. Doubling the sampling changed total power by 0.027%. A separate physical check compares an unobstructed glowing rectangle with its analytic result, then measures the actual loss to fins and frames.

## What is measured

Coordinates use circumferential distance, height above the floor and axial position in metres. Sampling accounts for the actual curved shell. The area extends from −226 to 176 m around the shell and −148 to 154 m along the axis. Eight overlapping surface charts include a 5 cm grid on the pontoon and fine cells up the ramp and actual stair treads. Six volumes use irregular vertical spacing and six signed normal directions at each knot. The signed lobes interpolate with the squared local normal. Each fine zone blends into its predecessor at its boundary. The ordinary volume fades above the street floors.

The exported geometry includes real walls, stations, tracks, furniture and the district canopy. Alpha-cut foliage uses an area proxy estimated from its opacity map. Actors and moving vehicles stay out of the cache. No fixed shadow of a train is left behind. Furniture has a separate vertex solve around its own fittings. A sparse environmental probe placed inside a solid would incorrectly black out the surrounding air. The supplementary solve therefore removes those pieces in the immediate air stencil, feathers into the complete scene over half a cell, and retains every piece in contact and paving samples.

The scalar response to sky and four indirect sun directions at 06:18, 07:56, 11:48 and 17:42 is square-root encoded. Electric light uses a bounded curve and local fixture chromaticity. The remaining two channels describe tint of the reflected field. Direction, surface pigment, direct sun, specular response and exposure are applied live. This approximation loses some fine directional detail and colour separation where lamps of different hues overlap.

The full field uses 2,027,916 of 2,097,152 sample locations. Two sets of four channels share a single 2048² RGBA8 texture with no mipmaps. Compact devices use the linear average of each 2×2 group, 506,979 locations. The browser expands one grayscale WebP in strips and schedules upload with the other light plates. GPU storage is 16 MiB or 4 MiB. Street surfaces use two filtered reads. Arbitrary normals can need twelve. District materials add one sampler. Regional roads lie outside the local envelope. The square and interior lightmaps retain their original domains.

## Integration and checks

Load `loadPeninsula(depot)` alongside the other maps. Call `install(app)` after the static district materials have their local lighting hooks and before compiling. Call `update(rig,camera)` after the yard settings update. The nine-point sky meter measures roughly 1.6 m around the viewer. `exposure(worldPosition,solar)` returns a daylight correction in EV with a 1.86 EV ceiling in deep shade. It fades outside the field, on the apartment balcony and at night. The camera applies temporal adaptation separately. `uPenWeight.value=0` bypasses the field and meter for comparison.

All three installed solves used the same 23,004,986 nondegenerate triangles. The scene supplied 50,995 emissive facets and the tracer included two additional emitter triangles. The export includes Pear Court and the raised shelter and its hangers, the rim station, the sloping gangway, the market stalls and working entrances on both banks, the plane trees at Pier 2, 76 nearby willows, the terrace retaining walls and rain gardens within the survey. The remote forest remains outside the lighting field. A second, independent export matched the scene, receivers, housing, paving and metadata byte for byte. On a shared NVIDIA GB10, OptiX traced the neighbourhood field in 45.26 seconds including transfers, after building the acceleration structure. Its furniture correction retraced 19,386 directions in 4.51 seconds including preparation. Across the three solves and their corrections the tracer launched 4.12 billion primary paths. The sizes below include the metadata needed for each tier.

| Lighting data | Full bytes | Compact bytes |
|---|---:|---:|
| Neighbourhood and waterfront | 1,442,437 | 517,849 |
| Cooperative houses | 2,559,308 | 1,512,366 |
| Station square | 579,247 | 215,079 |
| Total for one device | 4,580,992 | 2,245,294 |

The packer decodes the compressed bytes and checks the light returned by the material. WebP block choices can make a higher quality setting less accurate on a particular atlas. Both grids passed at quality 90 and method 6. Comparing the decoded values against the original linear data gave RMS sky errors of 0.00770 and 0.00921, and RMS lamp errors of 0.00255 and 0.00332. Under a bench the full sky response was 0.160, rising to 0.269 in the aisle and 0.902 in the open. At the roof it changed from 0.0432 underneath to 0.981 above. The corrected basin probe measured 0.147. In the station square the worst absolute error against the exact projected solid angle of 13 isolated polygonal lamp lenses was 0.00000342.

The installed WebGL interpolation test compared six responses at 18,400 sample records per tier against independent CPU lookups across all three systems. The maximum absolute discrepancy was 0.00239 or less at full quality and 0.00262 or less at compact quality. The capture pass used 83 outdoor programs per profile. The largest texture counts were 19 of 32 on desktop, 16 of 16 with a simulated limit and 16 of 16 in compact mode. Ten continuous walking and threshold paths tested the meter with high contrast, overcast sky, shops, trees, the basin and the apartment. Across 832 readings per tier the largest observed change of actual metered exposure over 50 ms was 0.0756 EV on desktop and 0.0825 EV in touch emulation. The installed files returned identical sensor records and exposure paths to the staged trial. Of 87 paired frames, 84 were byte-identical. Two frames after dusk and one at the balcony transition differed by a single display level in a total of 22 pixels.

The earlier 144-frame 1920×1080 ABBA comparison on the shared GB10 in Chrome 159 measured 60 fps on the dock, in the plots, at the station and in the Moon Room at night, and 46.9 fps in the apartment. Median GPU changes against bypass were −0.17, +0.49, +0.35, −0.07 and +0.17 ms in those views. The small negative values fall within scheduling variation. Touch emulation checks input, layout and shader budgets on a desktop GPU. It does not measure a phone's thermal or bandwidth limits. These are component regression measurements at a particular scene revision.

Upper stories, recessed balconies and their round fittings use the separate [residential surface charts](housing-light.md). The housing guide includes the command to export both systems from a single snapshot.
