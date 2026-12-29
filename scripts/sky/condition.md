# Service metalwork

The enclosure can be seen close up only in free flight. These surfaces have spent years outdoors. A local exposure calculation distinguishes the footprints of the guards, rain shelter under a vent and grit collecting at the heel of the supporting steel. All changes are to surface response. The existing construction, inspection closures, terrain, service walks and optical machinery retain their dimensions.

## Reference observations and credits

- In the [Danish turbine survey photographs, appendix 2](https://ens.dk/media/2521/download#page=12), narrow ochre runs start at the flange, directly below the anchor heads. The white faces above them are still largely intact. The bearing shoulders in the habitat receive stains at the measured radius and spacing of their washers.
- The [LifeWind field inspection, DTU, section 3.1.6](https://backend.orbit.dtu.dk/ws/portalfiles/portal/204904301/Final_Report_LifeWind_DTU.pdf#page=17) shows isolated fasteners considerably darker than the surrounding light coating. A small interruption of the coating can concentrate oxidation while most of a plate remains sound.
- The [Winel HPU deck hatch](https://www.winel.nl/content/uploads/2022/05/PS.H.HYDR-DECK-HATCH-HPU.pdf#page=4) shows the shadow beneath the folded rim of an equipment cover. The painted lid, corner ribs, hinge ears and separate landing have different exposures.
- The [Port Orchard utility inspection](https://storage.googleapis.com/proudcity/portorchardwa/uploads/2023/07/Addendum-2_FINAL-7-11-2023-v2.pdf#page=21) shows paint loss around the hatch and on exposed fasteners. The cabin receives routine maintenance, so this reference informs the location of failures. The extent is deliberately smaller.

These are photographic studies. The distributed assets contain no reference image pixels. The shaders reuse the project's [CC0 architectural scans](../../docs/surfaces.md) including Charlotte Baglioni's [Concrete Wall 009](https://polyhaven.com/a/concrete_wall_009) and [CC0 field materials](../../docs/fieldmats.md) including Rob Tuytel's [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) and [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01) by Dimitrios Savva and Rico Cilliers. The exposure maps come from the project's own geometry.

## Measurements and response

The two roof layouts share a casting, a gallery and an enclosure. The longer receiver at the six terminals rotates the paired covers through a quarter turn. The first pass exports thirteen patches in their local frames from the actual joint code. Two variants have independent roof charts. The two halves of a lifting cover each have their own hinge and latch shadows, mirrored for the opposite leaf.

At each exposed point the offline C++ program casts 512 cosine-weighted hemisphere rays and 128 additional rays within a rain cone. The red coefficient measures an open hemisphere, weighting first hits through twelve metres by their distance. The green coefficient gives priority to hits within a hand's breadth of the surface. The blue coefficient measures precipitation access with a bias towards wind-blown rain on vertical walls. All three are linear data. Both variants have 8-pixel gutters at the original 1536² resolution. The smaller transfer is filtered to 768². The dynamic aperture lights these surfaces separately.

The collector socket uses the axis, length and radius of the original installed stay. Its two retaining sleeves contribute separate contact fields. Door reveals on the crosswalk and the footplate follow the actual inclinations of the four frames. The rail footprints follow each run's own terminal, pitch and count. The walking plate meets the sheared circular section of both masts at its true elevation. Dirt and wear follow the paths between doors, the tread ridges, hems, panel locks and active outlet edges. A covered edge retains a little reflected light. The film over a steel sheet remains dielectric up to exposed metal. Small details below the mesh scale use filtered material relief.

The long-range program and the inspection program are separate. Once the camera passes 2,130 m along the habitat axis the optional module requests the transfer and precompiles against the forward target. The existing rendering continues during that work. On return the original material is restored. The inspection program fades from full strength at 87 m to the distant response at 159 m. The original opening geometry, uniforms, sky detail thresholds, caster batches and telescope materials remain in place.

The exposure model approximates short-range diffuse return. The map uses a representative rainfall distribution and the detailed fittings from a reference bay. It does not evolve with individual showers. A first-hit visibility solve omits exchange between successive reflections. The largest nearby occluders and the collector receiver also use explicit direct light tests. The diameter of a 28-facet connector is treated as circular in that local shadow calculation.

## Run the checks

The following commands use the project root. The generation step needs a C++17 compiler with OpenMP, Python 3 and Pillow. The other checks use the normal project environment. The camera comparison runs against the development server. The optional approach test also works against a built preview. Supply WORLD_URL for a server outside the default development port.

```sh
OMP_NUM_THREADS=8 sh scripts/sky/exposure.sh
python3 scripts/sky/check-exposure.py
node scripts/sky/register.mjs
node scripts/sky/splices.mjs
node scripts/sky/condition.mjs captures/service
Q=0 node scripts/sky/condition.mjs captures/service-compact
N=24 SAVE=0 VIEWS=cover,gallery,path,service node scripts/sky/condition.mjs captures/timing
node scripts/sky/approach.mjs captures/approach
DIRECT=1 node scripts/sky/approach.mjs captures/direct
```

The registration check hashes the long-range shaders, source geometry attributes, submitted transforms, colors, finish attributes and caster selections for 1,441 camera positions. Pass a prior source tree's sky directory as an optional argument to get its comparison signature. The browser harness swaps the original and current material on exactly the same meshes, with the shadow atlas, sun position and camera held fixed. The same automatic exposure meter can adjust to a change in scene brightness. Timings alternate the order in successive pairs. A tier-zero run exercises touch emulation in Chromium on the available GPU. The approach test checks that the shader loads ahead of the maintenance area. A direct test jumps straight to the roof before the finish has loaded.
