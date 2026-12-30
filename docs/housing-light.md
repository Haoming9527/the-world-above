# Light in the cooperative houses

A balcony intercepts light over the middle of the wall. The four corner vertices of a shared box cannot describe that shadow, and the [street probes](peninsula.md) end below most of the dwellings. The housing pass measures incident diffuse light directly on the planes of the walls, the sloped edges of the roofs and the curved surfaces of the fittings. Direct sunlight, its shadow map, the material maps, reflections and glazing remain live.

The approach draws on the sampling and storage discussion in [GPU Gems, Ambient Occlusion](https://developer.nvidia.com/gpugems/gpugems/part-iii-materials/chapter-17-ambient-occlusion) and the directional lightmaps in [Valve’s Source shading course](https://cdn.akamai.steamstatic.com/apps/valve/2006/SIGGRAPH06_Course_ShadingInValvesSourceEngine.pdf#page=5). The housing charts use the project's own cosine-weighted [transport solver](../scripts/transport/README.md) and real world-space geometry. The design, tools and generated plates are original.

## Run a complete build

Run commands from the application root. Start the local development server, prepare the Python environment and compile the solver as described in [the waterfront guide](peninsula.md#rebuild). Use a fresh directory with room for the scene, solver buffers and intermediate files. The scene snapshot can exceed 1 GB. Playwright transfers it from Chromium to the local scratch directory in bounded binary downloads. It never sends the geometry to the development server. The default URL is `http://127.0.0.1:5178/`.

```sh
. ../work/env/bin/activate
D=../work/housing
EXE=../work/bake
bash scripts/peninsula/houses/bake.sh "$D" "$EXE"
```

For the portable C++ backend set `PENINSULA_CPU=1`. For example, a quick GPU preview uses `HOUSING_SPP=80 HOUSING_BOUNCES=4` before the command. The default is 384 paths at each receiver and five bounces. The script creates both device tiers, checks the encoded responses, verifies every byte against the JavaScript decoder and leaves the result in `$D/housing`. To install an already validated set, run the following command. Passing `public/peninsula/houses` as the third argument to the full bake performs the same installation after validation.

```sh
python scripts/peninsula/houses/install.py "$D/housing" public/peninsula/houses
```

When rebuilding the low and high parts of the district together, export the whole neighbourhood once. Use `HOUSING_REUSE=1` only for the same scene snapshot. The display, street and housing solutions must agree on the fixed geometry and emitted light.

```sh
D=../work/district
HOUSES=1 YARD=1 bash scripts/peninsula/bake.sh "$D" "$EXE"
HOUSING_REUSE=1 bash scripts/peninsula/houses/bake.sh "$D" "$EXE"
YARD_REUSE=1 bash scripts/yard/bake.sh "$D" "$EXE"
export PENINSULA_DIR="$D/packed"
export HOUSING_DIR="$D/housing"
export YARD_DIR="$D/yard"
```

For changes to neighbouring fixtures or paving, compare two snapshots with unchanged housing matrices. Keep the earlier solve in `$D`. The following diagnostic samples the same surface sites and directions in both scenes. It separately measures exposure changes beside new lamps, in low street-facing areas and near the tower. The conservative solar bounds use the current apertures and the fixed tower frame above 1.5 m. Actual live shadows depend on occlusion and sun position. `--geometry` skips the two transport runs.

```sh
NEXT=../work/revised
HOUSES=1 node scripts/peninsula/export.mjs "$NEXT"
python scripts/peninsula/houses/check-changes.py "$EXE"
python scripts/peninsula/houses/changes.py "$D" "$NEXT" "$EXE"
# Optional paired test of just the static tower in the candidate snapshot
python scripts/peninsula/houses/changes.py "$D" "$NEXT" "$EXE" --isolate 'The Falling Minute'
```

The first check doubles the power of a square emitter in a black scene and verifies its projected footprint. The comparison writes `housing-changes.json` under `$NEXT`. Response vectors list sky, electric light, dawn, morning, noon and dusk. Night measurements include the same constant sky as the application. The four quantiles are 5%, 50%, 95% and 99%. Where new lighting appreciably changes those measurements, repeat the full bake using the new export.

## Browser checks

Set `HOUSING_DIR` to a private `housing` folder to preview its plates. Omit it to measure the installed data. The capture commands use the actual scene in a WebGL 2 browser. The development server is needed for the isolated material tests and the camera trials.

```sh
node --test tests/housing-light.test.mjs tests/peninsula.test.mjs
node scripts/peninsula/houses/check.mjs "$D/views"
LIMITED=1 node scripts/peninsula/houses/check.mjs "$D/limited"
TOUCH=1 node scripts/peninsula/houses/check.mjs "$D/compact"
MODE=fallback VIEWS=terraces,drain node scripts/peninsula/houses/check.mjs "$D/stale"
node scripts/peninsula/houses/sensors.mjs
TOUCH=1 node scripts/peninsula/houses/sensors.mjs
FRAMES=144 node scripts/peninsula/houses/profile.mjs "$D/timing"
TOUCH=1 FRAMES=112 node scripts/peninsula/houses/profile.mjs "$D/timing-compact"
```

Use `MODE=base` for a control with ordinary street lighting. With a private build, `MODE=sky` compares the two-channel predictor against the default four-channel plate. The optional `VIEWS` list accepts names from [the camera positions](../scripts/peninsula/houses/stage.mjs). The paired profiler alternates real material instances with the street probe controls in eight-frame balanced blocks, with the same app, camera and instance data. Per-frame timing varies under shared GPU load. Set `MODES=sun` for a run with only the new light. Touch here means Chrome mobile emulation on the test workstation.

## Geometry and storage

* `export.mjs` snapshots the original instance transforms before the distance culler can reorder them. All fittings remain in the lighting scene, including pieces outside the current viewing radius.
* The shortest local box axis comes first, followed by the middle and longest. Each of the six faces gets its own rectangle. A single instanced attribute of four unsigned 16-bit integers describes the packed origin, dimensions and axis order. The vertex shader computes addresses while retaining the original material UVs. The fragment clamps interpolation to the centre of each border texel so two charts cannot leak into each other.
* Wall pitch is approximately 24 cm on the full tier and 39 cm on compact. Roofs and very narrow fittings use coarser cells. Surfaces in contact with a lamp use 39 or 55 mm cells. Receivers inside solid diffusers are removed before local filtering. This prevents a luminous interior sample from being spread across a metal mounting plate.
* Drainpipes, shade rollers, planters, support rods and storage tanks use their actual cylindrical segments. The sampler follows the two triangles on each chord using the native vertex UVs, including taper. Separate cap charts and paired seam columns give continuous light as the observer walks around a fitting.
* The full solve covers 2048² texels. Compact uses an independent 1536² solve. Each chart stores sky, electric illumination, reflected midday sun and the signed difference between morning and evening illumination. A non-negative fit reconstructs four solar anchor times. The final codec conserves each channel's area-weighted mean after compression. The scalar response has one characteristic hue per source. Local reflected colour from a specific patch of brick or paint is consequently approximate.
* The packer suppresses buried black samples with a bit mask, quantizes the coefficients in face order and compresses them together with gzip. Bright electric illumination uses a logarithmic code to retain weak light and the high irradiance beside small fixtures. The GPU uses one RGBA8 texture with linear filtering, one texture read and no mipmaps. Storage is 16 MiB full or 9 MiB compact, plus eight bytes per instance.
* The generator keeps a second two-channel study in the scratch directory. The release installs only `sun.json` and `sun.bin` under each of `full` and `compact`. The decoded plate is uploaded once through the shared depot.

## Integration and failure handling

Load `loadHouses(depot)` with the other assets and expose it as `app.houses`. In the residential constructor call `app.houses?.prepare(K)` immediately after `K.commit()`. The draw-distance culler exchanges `houseChart` alongside the matrix, colour and `panelFinish` attribute, even after a large camera jump. The later waterfront installer skips a material carrying `houseTransfer`. Fully independent cabinet interiors and special glass continue to use their own shaders.

The installer checks the count, packed extent, receiver count and geometry signature before changing any material. On browsers without native gzip support, Three.js’s copy of fflate decodes the same housing data. A stale geometry signature, malformed stream or incomplete material set leaves ordinary district shading available. Regenerate the chart data whenever fixed geometry, occupant emission or lamp power changes. Moving trains, people and short-lived weather do not leave fixed silhouettes in this solution.

Fixed retail cases may expose one `userData.displaySpill` per opening with `width`, `height`, a world-space `matrix` with local +Z facing outdoors, and an RGB `radiance` array. The exporter inserts one rectangular aperture with 2 mm dark backing. The detail model uses `peninsulaIgnore` to suppress duplicate sources. `displays.py` checks the outgoing light against a cosine-weighted solid-angle integral and traces actual local reveal geometry, including a rearward leak test.

## What the tests measure

`validate.py` independently checks the world-space locations and orientation of the surface samples, the two shared ends of cylindrical seams, aperture overlaps, numerical transfer error and energy by surface area. `verify-stream.mjs` rebuilds the layout from the captured matrices and compares the bytes selected by the actual browser decoder to the Python result. The browser sensor test compiles the real material hooks and compares six separate responses at 4,096 flat and 4,096 round sites with an independent CPU interpolation.

The final neighbourhood included 99,353 housing boxes, 9,852 round pieces, 3,092 residential panes, 12 display apertures and 60 porch lamp fittings. The display check measured a maximum absolute radiance error of 0.00000446 against the rectangular reference. Transmission through the installed reveals measured at least 99.96% at distances from 12 cm to 1.5 m. No sampled light crossed the rear backing.

The following component measurements used the 23,004,986 nondegenerate triangles in the shared district snapshot, a GB10 and OptiX with 384 paths per receiver and five bounces. The full and compact solves ran sequentially. Other tests shared the GPU.

| Tier | Receivers | Trace including transfers | Encoded bytes excluding metadata | GPU texture |
|---|---:|---:|---:|---:|
| Full | 3,830,778 | 121.19 s | 2,558,212 | 16 MiB |
| Compact | 2,039,032 | 83.13 s | 1,511,272 | 9 MiB |

CPU and JavaScript decoding agreed on all 23,479,240 coefficient bytes at the receiver sites. The 30,240 paired seams decoded identically at both ends. Maximum registration error was 9.2 micrometres. Across independently integrated faces the largest error in total energy by channel was below 0.24%. At bright electric receivers alone the area-weighted difference was +2.37% or smaller. The four-channel version reduced the root mean square solar transfer error at the four anchor times by at least 41%, 57%, 90% and 67% relative to the two-channel predictor.

The installed shaders used 10 vertex attribute slots including the four consumed by the existing instance matrix, and eight samplers. The 109,205 instance records used 873,640 bytes. Across 21 browser views per tier the controller verified each transform against its original chart after 78,906 desktop and 55,745 compact reorderings. The largest response error against independent CPU interpolation was below 0.00208 on desktop and 0.00262 in touch emulation. The paired timing below predates the storefront changes. It isolates this material's cost on the shared desktop GPU. Small negative changes are within run-to-run variation.

| Test | Little Quay | Terraces | Spire | Night room |
|---|---:|---:|---:|---:|
| 144 frames, 1920×1080 | −0.026 ms | +0.077 ms | +0.645 ms | +0.155 ms |
| 112 frames, 414×868 emulated touch | −0.149 ms | +0.004 ms | +0.863 ms | +0.485 ms |
