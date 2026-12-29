# The World Above · engineering field notes

## The rotating city

[O’Neill’s 1974 Table 1, model 4](https://nss.org/the-colonization-of-space-gerard-k-o-neill-physics-today-1974/) describes a 3,200 m radius, 32 km long example, with daylight from mirrors, alternating windows and inhabited strips, and separate farms. This project imagines a later adaptation with continuous ground, some farms among the settlements, and steerable endcap and axial reflectors. The project dimensions are design choices. The equations below assume steady rotation, SI units and a pressure shell beneath the local riverbed.

| Physical quantity | Design result | Visible consequence |
| --- | ---: | --- |
| Pavement radius, length | 2,560 m, 20,480 m | Axial endcaps at ±10,240 m and 329.42 km² of unrelieved inner wall |
| Rim speed, period | 158.45 m/s, 101.52 s | Spin is separate from the 24 h lighting schedule |
| Gravity at deck, apartment, axis | 1, 0.979, 0 g | Camera up follows the local radius. A floor does not spin under resting feet |
| Rise after 30 / 100 / 500 / 2,000 m across the rim | 0.176 / 1.953 / 48.67 / 742.31 m | Buildings can sit on short flat foundation pads. Street and canal strips need subdivisions |
| Rim, apartment, axis pressure | 101.33 / 100.70 / 87.37 kPa | Air and haze remain significant through the core, even in zero apparent gravity |

Take `s` as rim arc length, `h` as inward height, `z` as axial position. The camera looks toward −Z at dawn. With `a = s/R` and `r = R − h`, the world point is `(r sin a, R − r cos a, z)`, the up direction is `(−sin a, cos a, 0)` and the increasing-s tangent is `(cos a, sin a, 0)`. The local basis is a Z rotation through `a`. Full-circle free flight should blend or transport the camera frame near the axis, where local up loses its unique direction. The local arc metric scales by `r/R`. To move at physical speed `v` along a level, advance `s` at `v R/r`.

For positive spin about +Z, `ω = sqrt(9.80665 / R)`. A grounded object with signed local tangential speed `v` experiences `(ω r + v)²/r`. Put fast trains along the axis. Across the rim at ±10 m/s the weight becomes 1.130 or 0.878 g. A rising lift at 3 m/s subjects its guide rails to sideways acceleration 0.371 m/s² and the descending case reverses the sign. For a subtle teaching object, a steel ball dropped from rest 1.6 m above the pavement lands about 38 mm behind the release point in the direction opposite the spin after 0.57 s, ignoring drag. [NASA SP-413, chapter 3](https://settlement.nss.org/75SummerStudy/Chapt3.html) discusses human-scale Coriolis effects and the value of flexible, resident-altered housing.

## Where the light comes from

From the nominal eye at `(0,55.6,0)`, a working example of a louver centered at `(1700,1940,−10240)` appears 9.43° right and 10.29° above eye level. Its unit direction is `(0.16114,0.17862,−0.97063)`. Six metres back through a window, a ray drops 1.104 m and shifts 0.996 m to the left. Check this against a known mullion and its shadow. The approximate [angular diameter of the Sun](https://science.nasa.gov/learn/basics-of-space-flight/chapter1-1/) is 0.53° at 1 AU. Its image spans around 98 m on that endcap, or a 56 mm full penumbra at a receiver perpendicular to rays six metres past an edge.

Keep the visible bright patch and shadow direction linked as the active aperture migrates from the forward endcap toward the axial relay and later to the opposite endcap. A local directional lamp is a good approximation inside one apartment. For distant sectors the incident direction should point toward their own active relay, with local normals rotating toward the axis. Ribs need a visible path to an attachment. Large segmented mirrors, selective shutters, separate shielding and a radiator fed by pipes are inspired by the Stanford torus in [NASA SP-413, chapter 5](https://settlement.nss.org/75SummerStudy/Chapt5.html). This extrapolation does not establish collector area, heat balance, shielding adequacy, engineering viability or a load-rated structure.

The [light relay](sunline.md) follows the daily image from one end of the cylinder to the other. Its [support structure](../scripts/sky/README.md) includes the foundations and inspection routes at the rim.

## Air, water and the morning

* Use `p(h) = p(0) exp(−g₀(h−h²/(2R))/(287.05 T))` as the isothermal pressure estimate at 295.15 K. For atmospheric perspective, blend in **linear light** with `T = exp(−σ d)`, using the Euclidean path length. The [WMO meteorological optical range convention](https://www.weather.gov/media/epz/mesonet/CWOP-WMO8.pdf#page=211) gives `σ = −ln(0.05)/range`. At an assumed 17 km morning range, `σ ≈ 0.0001762/m`. The unscattered fraction is 99% at 50 m, 84% at 1 km, 41% at the opposite wall and 16% at 10.24 km. A directional warm forward scatter near the solar image and cooler ambient airlight away from it distinguish the far city from the near edge. Reduce airlight with illumination after sunset.
* Use inward height above the rim for the cloud layer. Applying the [FAA cloud-base heuristic](https://www.weather.gov/media/zhu/ZHU_Training_Page/Met_Tutorials/Weather_Theory.pdf#page=14) to the integrated effective gravity gives a rough 727–1,116 m range for a 5–7 K dewpoint depression. This assumes co-rotating air parcels. Moisture, entrainment, shear, rotation and forced ventilation would complicate actual weather. Keep substantial gaps between cloud banks.
* [NASA Earth Observatory, November 8, 2026](https://science.nasa.gov/earth/earth-observatory/autumn-mornings-bring-valley-fog/) shows branching, interrupted fog following the wettest valley floors with sunny dry ridges between them. Lauren Dauphin’s Terra MODIS image served as a visual study only. In a sealed cylinder, local heat exchangers or cool water can supply overnight cooling. Check that wisps gather above water, vary by branch, and thin after sunrise.
* Calm water follows constant radius `R+2.5`, even across the rim. A 20 m straight chord misses the curve by nearly 2 cm at the centre. Sample a local tangent for planar reflections close to the observer and blend into wide-area reflected radiance farther out. A level loop needs pumps or a graded return to maintain flow. Show a screened intake, differential tide marks beside a gate, and a return channel or stepped treatment pond.
* Use the [NASA ECLSS](https://www.nasa.gov/reference/environmental-control-and-life-support-systems-eclss/) distinction between humidity condensate, treated potable water and air revitalization. A maintained intake, filter hatch, labeled return main and drip tray can tie the street to the apartment. The 1977 torus study describes a 49 m² dwelling with ceramic objects and balconies growing cherry tomatoes and lettuce. A preserved wooden piece could be valuable family history.

## Verification

The [independent checker](../scripts/engineering/check.py) uses the Python 3.10+ standard library. It verifies the cylinder, local surface normal and movement metric, wrap seam, hydrostatic derivative, rim weight, drop trajectory in two frames, dawn light ray and optical range. Run from the project root to regenerate the [design results](../scripts/engineering/design.json).

```sh
python3 scripts/engineering/check.py > scripts/engineering/design.json
```

The optional arguments `--sun X Y Z`, `--eye H`, `--depth D` and `--mor M` adjust the forward dawn source, observer height, depth past the window and meteorological optical range. The default report is an analytical calculation independent of the browser.

For a direct comparison, install the project dependencies with `npm ci`. The [sampler](../scripts/engineering/sample.mjs) imports the same [coordinate functions](../src/base/space.js) and [light rig](../src/base/day.js) used by the renderer. It exports 3,225 points from `toXYZ` and `upAt` plus the same 3,225 vertices and normals after `bend` operates on Three.js float32 geometry. It also records the current aperture and the light direction relative to the apartment.

```sh
for hour in 6.3 12 17.7 22.1; do
  node scripts/engineering/sample.mjs "$hour" > ../habitat-samples.json
  python3 scripts/engineering/check.py --samples ../habitat-samples.json
done
```

All 6,450 points passed at each of the four lighting presets. Maximum position error was 0.382 mm. The check includes the water datum and local orientation at both ends and the seam. At night it compares the nominal direction of the unlit aperture. The sample does not measure rendered pixel values.

The checker also accepts custom samples using the layout below. `omega`, `sun`, `up` and `water` are optional. Use `water: true` only for unperturbed datum points. The 3 mm comparison tolerance permits float32 positions over the habitat length. The 0.01° angular tolerance is smaller than one pixel of a 60° vertical view at 4K.

```json
{
  "omega": 0.06189283202641482,
  "points": [
    {"shz": [0,54,0], "xyz": [0,54,0], "up": [0,1,0]},
    {"shz": [4021.238596594935,0,-5], "xyz": [2560,2560,-5], "up": [-1,0,0]},
    {"shz": [8042.47719318987,-2.5,123], "xyz": [0,5122.5,123], "water": true}
  ],
  "sun": {"receiver": [0,55.6,0], "source": [1700,1940,-10240], "toSource": [1700,1884.4,-10240]}
}
```

A synthetic quarter-turn fixture passed. Injected errors of 10 cm in position, a 90° normal error, a changed spin and a light offset of 0.0107° were independently rejected. No runtime comparison is recorded by the default report.

## Crossing the axis

The radius vector vanishes on the axis. An observer moving across it encounters a reversal of the gravitational vertical even though their own forward velocity remains continuous. A test pilot who held the climb control through that point originally rolled at up to 577°/s, turned back and orbited the core. Combining forward and climb while looking nearly straight up also allowed speeds over 400 m/s at the fast setting.

Free flight is a controlled inspection vehicle. The guidance now holds the course of an uninterrupted input inside a radius of 380 m and through the exit on the far side. Steering, changing the command or releasing it ends the hold. The horizon stays inertial within 40 m of the axis, then gradually follows the local floor. Its automatic turn rate is limited to 0.49 rad/s, or 0.30 rad/s with reduced motion. Independent movement along two axes shares a single speed limit. A fresh press of climb after a crossing heads toward the axis from the other side.

The test suite exercises three starting bearings, five simulation rates and both motion settings. It verifies the straight track through the axis, the half-turn on the far side, the speed limit, landing, steering, and rejection of a landing in deep water. Run `node --test tests/flight.test.mjs`. To repeat the 270-frame keyboard crossing in the running production browser, first build the site and run `node tests/cross-axis.mjs`. It records an image every simulated second, the full trajectory and the return to the bed.
