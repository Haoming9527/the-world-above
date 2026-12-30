# Diffuse transport baker

This offline command computes pointwise diffuse lighting for the apartment, vehicles, shops and public spaces. Each sample can be a lightmap texel, a vertex or a directional face of an irradiance probe. The browser consumes the resulting light data through the main project’s packing and material code. Visitors need only a WebGL browser.

## Standalone build and test

The entire CPU implementation and its physical tests are in this folder. Copy the folder on its own to a POSIX system with Bash, a C++17 compiler and Python 3. The build reads no scene assets and requires no external libraries, precomputed kernels or network connection. The tests use the Python standard library. From within the copied folder, run

```sh
OMP_NUM_THREADS=4 bash rebuild.sh cpu ./tracer
./tracer --help
```

With GCC this enables OpenMP. For a single-threaded build on a system with Clang and no OpenMP runtime, run `CXX=clang++ OPENMP= bash rebuild.sh cpu ./tracer`. Set `PYTHON` to select another Python interpreter. The result is a self-contained command-line executable for the host system. The tests generate temporary scenes and check the measured light against analytical integrals.

From the application root, run one of the following commands for the desired backend. The first also works on a machine without an NVIDIA GPU. The second requires a local CUDA toolkit, CUDA driver and compatible GPU. The third additionally requires OptiX headers as described below.

```sh
bash scripts/transport/rebuild.sh cpu ../work/bake
bash scripts/transport/rebuild.sh cuda ../work/bake-cuda
OPTIX_INCLUDE=/path/to/optix-dev/include bash scripts/transport/rebuild.sh optix ../work/bake-rt
```

Each command compiles the source, runs the energy and geometry checks, and then validates the spatial emitter sampler. The GPU variants also compare a fixed test against CPU transport. See the [district lighting guide](../../docs/peninsula.md) for a complete scene export, solve, validation and packaging example.

## Build

From the root of the source tree, point the build at any scratch directory outside the website.

```sh
mkdir -p ../work
bash scripts/transport/build.sh ../work/bake
../work/bake --help
```

The default is CUDA when `nvcc` is available and C++17 otherwise. The CUDA build can run with `--cpu` or `--gpu`. Without either switch, it uses a CUDA device if detected. Use `CUDA_ARCH=sm_86` or another appropriate target to override native compilation. The tested system uses Linux ARM64, GCC 13.3, CUDA 13.0 and an NVIDIA GB10.

For a portable CPU build, use `CPU_ONLY=1 bash scripts/transport/build.sh ../work/bake-cpu`. Set `OPENMP=` to use a single thread with a compiler that lacks OpenMP. Set `OMP_NUM_THREADS` for shared workstations.

### Optional hardware traversal

The accelerated version uses the same transport equations with a different triangle-query implementation. It uses [NVIDIA OptiX](https://github.com/NVIDIA/optix-dev) 9.0 headers, a matching NVIDIA driver, CUDA and an RTX-capable device. The SDK and compiled binaries stay external to this source package. If the headers are available locally, pass their location to the build.

```sh
OPTIX_INCLUDE=/path/to/optix-dev/include bash scripts/transport/build.sh ../work/bake-rt
```

The normal CUDA and CPU builds have no OptiX dependency. Each backend is deterministic at fixed inputs and settings on the tested device. Small numerical differences in ray intersections and reductions between devices can affect paths near silhouettes.

## Data contract

Use three distinct files. Every record is packed little-endian IEEE 754 float32, without a header or alignment padding. Coordinates are right handed with Y up. Use a common local frame in metres for both files. Keep the origin close to the room.

| File | Record | Notes |
| --- | --- | --- |
| Triangles | 15 floats | `a.xyz b.xyz c.xyz reflectance.rgb emission.rgb` |
| Receivers | 6 floats | `position.xyz normal.xyz` |
| Response | 9, 12, 15 or 18 floats | `sky.rgb sun0.rgb lamps.rgb [sun1.rgb] [sun2.rgb] [sun3.rgb]` |

- **Triangles** are opaque, two-sided sheets with linear diffuse reflectance in [0,1] and nonnegative emitted radiance. Use a diffuse approximation of the local albedo. For a pure metal set diffuse reflectance to zero. The integrator skips degenerate triangles. Positive emission turns either side of a face into an area light.
- **Receivers** are sampled on the side selected by the supplied normal. Normals are normalized on input. Samples can be points in space. The primary surface’s own albedo and emission are excluded from its response.
- **Responses** are unexposed scene-linear white Lambertian radiance, or irradiance divided by π. Each record corresponds to the same input point index. Every additional `--sun` appends an RGB triplet after the initial nine floats.
- **Geometry preparation** matters. Include fixed blockers, walls, window reveals and the exterior balcony slab. Omit clear panes, moving leaves and real-time shadow casters where their baked silhouettes would become stale. An alpha-tested leaf card exported as an opaque triangle will close the entire card. Avoid overlapping coplanar emitters. Match adjacent vertices, particularly around thin walls.

## Example

These coordinates use a world-space floor elevation of 54 m. Translate both Y limits of the portal if exporting in room-relative coordinates. A sun vector always points from receiver toward light.

```sh
../work/bake triangles.bin samples.bin result.bin \
    --spp 512 --bounces 3 --batch 8388608 \
    --portal -3.85 54.055 3.85 56.692 -3.786 \
    --sun 1700 1884 -10240 --sun 0 1 -3 --sun 0 1 -1 --sun -1 1 2
```

The first sun is a sunrise example and the others illustrate the file layout. For an actual bake pass the directions from the scene’s day cycle.

- `--spp` defaults to 128. Powers of two are recommended for the scrambled angular sampling sequence.
- `--bounces` counts diffuse reflections beyond the receiver. At zero, visible sky and directly visible luminaires contribute, and every sun response is zero.
- `--sky nadir horizon zenith` sets the scalar radiance of the environment. The defaults 0.6, 0.8 and 1 interpolate linearly in the Y direction cosine. A value of `1 1 1` gives unit white radiance over the full sphere.
- `--sun x y z` adds one directional light response for an independent sky state, with up to four directions evaluated along the same paths. The default single direction is `1700 1884 -10240`. The source has unit direct irradiance at normal incidence. `--radius` sets its angular radius in degrees, default 0.265. A value of zero gives a point direction.
- `--portal xmin ymin xmax ymax z` improves sampling of a principal window in an XY plane viewed toward −Z. Every path still traces all blockers, including objects beyond the rectangle. An aperture works even when the frame occupies some of its area. `--portal-depth 1` samples the aperture at the primary point and first reflection.
- `--indirect-lamps` omits first-hit luminaire contributions for lamps represented by a direct light at runtime. The default includes the direct and reflected terms.
- `--epsilon` sets the minimum normal offset in metres, default 0.00005. A scale-dependent term also protects floating-point precision. Reduce coordinate magnitudes or repair inconsistent joins before increasing the offset.
- `--batch` controls approximate paths per GPU launch. A smaller value can improve responsiveness while editing.
- `--seed` controls scatter scrambles. `--quiet` suppresses timing output.

### Optional curtain modes for apartment 17D

Both switches use the apartment frame in metres and the [calibrated fabric response](../../docs/linen-light.md). Omit both for the other interiors, standard room pass and landscape.

- `--flax g` accepts a gathering between zero and one. The output retains its usual order. Solar paths test absorption and re-emission at the fabric. First-hit direct beam shadows are evaluated separately in the running browser. The sky and lamp entries remain the ordinary controls.
- `--folds` expects two `--sun` directions in order, dawn then midmorning. It reuses the six RGB output slots for the two sun responses at gatherings 0, 0.5 and 1, with the early sun first within each pair. These records contain only solar response. Use [crossing.py](../light/linen/crossing.py) to collect them.

The standalone build runs `validate_drape.py` against six synthetic receiver positions, a white reflector and two opaque stops. It checks that the shared traversal matches three independent traces, including at depth three. Run it with the path to the executable and either `--cpu` or `--gpu` to repeat the test.

## Using the result

For a physically based Three.js material, reconstruct diffuse irradiance in linear space before the renderer applies its Lambertian factor.

```glsl
// Componentwise products. Unit-sun responses can be interpolated for the day cycle.
vec3 E = PI * (skyResponse * skyRadiance
             + mix(sunA, sunB, phase) * directSunIrradiance
             + lampResponse * lampGain);
```

If the shader adds diffuse outgoing light directly, use `E * baseDiffuseColor / PI`. Keep primary direct sun, moving shadows, specular probes and reflections in the live renderer. Remove overlapping diffuse environment contributions on baked surfaces. A static response cannot change when a door, curtain, lamp or colored donor moves. Rebake after changing static geometry, source locations or diffuse materials. The estimator approximates diffuse scattering to the chosen bounce depth. It does not model refractive paths or caustics.

## Reproduce the checks

These Python 3 scripts use the standard library and temporary binary fixtures. The CPU and GPU selectors behave like the baker’s. Use `--cross-check` only on a GPU build with a working device.

```sh
python3 scripts/transport/validate.py ../work/bake --cpu
python3 scripts/transport/validate.py ../work/bake --gpu --cross-check
python3 scripts/transport/bench.py ../work/bake --gpu --side 256 --spp 512 \
    --batch 8388608 --portal -4 0 4 3 -4
```

The checks measure the cosine integral of a gradient sky, reversed-winding walls of a 0.4 mm cavity, a colored plane under four solar angles, a finite rectangular emitter at three distances, and the geometric energy series in an emissive enclosure through four bounces. A Cornell-style room changes one hidden donor from red to blue while preserving an exterior control. Removing bounces must remove this color transfer.

An additional test uses the apartment aperture dimensions in a black chamber. On the tested GB10, the standard deviation of 512 estimates at 64 samples each fell from 0.02040 to 0.00215 when sampling the window. The mean agreed with the analytic projected solid angle to within 0.000045. A black screen beyond the window gave zero. The control lamp and indirect sun responses were unchanged.

The synthetic benchmark above uses 72,066 triangles, 65,536 points, three diffuse bounces and four sun directions. With a warm driver cache the measured trace times including transfers were 1.182 s for CUDA and 0.985 s for OptiX. These figures describe offline work only. Scene composition and GPU occupancy change the per-path cost.

## Methods

The software path builds a surface-area heuristic binary BVH. Its projected edge tests draw on [Woop, Benthin and Wald’s ray–triangle method](https://jcgt.org/published/0002/01/05/paper.pdf). Cosine-weighted continuation, explicit luminaire sampling and optional aperture connections use the balance heuristic described by [Veach and Guibas](https://graphics.stanford.edu/papers/combine/). All project source here is authored for this application. SDK files and compiled binaries are not part of the website.

### Districts with many separate lamps

The optional `--lamp-tree` argument enables spatial importance sampling for direct and reflected luminaire transport. Build the same executable described above. The original power CDF remains the default, including its triangle order and file format. An OptiX run using the new mode relies on hardware for intersections and builds only the extra hierarchy for light selection.

The tree splits a set of two-sided emitting triangles by the median of the widest axis of their centres. Weights use total emitting power, the distance to the bounding box and an estimate of how much of the box lies above the receiving tangent plane. Traversal remaps the sampled scalar into each chosen branch and multiplies conditional probabilities. The final probability divided by the face area gives a density in inverse square metres. A cosine ray that reaches a source walks the same parent chain in reverse to evaluate that density for multiple importance sampling. Each branch retains a small positive probability. Geometry, visibility and the Lambertian response use the original triangles and normals.

Run the original suite, then test the new sampler independently.

```sh
python3 scripts/transport/validate.py ./bake --cross-check
python3 scripts/transport/validate_tree.py ./bake --gpu
python3 scripts/transport/validate_tree.py ./bake --cpu
```

The second fixture integrates 875 disjoint coloured rectangles plus a bright emitter behind the observer. Each visible patch has an analytic cosine-weighted solid angle. On the NVIDIA GB10 with OptiX, 1,024 repeated estimates at 64 paths per point gave a largest channel standard deviation of 0.031487 with the power CDF and 0.006102 with the spatial tree. The largest absolute mean error with the tree was 0.0000933. CPU tests on the same host gave a 3.69× reduction. Separate checks cover a single emitting triangle, a blocking screen, a dark scene, reflected-only mode, unchanged sky irradiance and five bounces inside a uniform emissive cavity.

The extra traversal costs time per sample. In one 81,282-receiver, four-sun district pilot at 128 samples and four bounces, tracing alone took 0.58 seconds with the tree and 0.46 seconds with the original path. The benefit is greatest for widely dispersed lighting. A small room with few lamps generally needs only the default sampler.
