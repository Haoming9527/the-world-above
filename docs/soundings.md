# Pipit 07 · River Soundings

From the loggia, look through the Egret 84. A small helium survey ship holds its nose into the valley wind above the old river district. The painted pear flower identifies a team taking humidity soundings over the terraces. Look below the skids for a pale set of louvres and a red vane. The instrument takes about three minutes to lower and recover through a short vertical profile. You can also approach from either side in free flight.

## A working instrument

The [photographs of Gauss survey airships](https://lynceans.org/wp-content/uploads/2023/06/China-Gauss-Inflatable-blimps-aerostats.pdf#page=7) informed the scale, paired ducts and light landing gear. A [Jülich atmospheric research platform](https://www.fz-juelich.de/en/ice/ice-3/scientific-infrastructure/measurement-platforms/zeppelin-nt) and [boundary-layer tethersondes](https://efmlab.nd.edu/research-infrastructure/vaisala-digicora-tethersonde-system-tt12/) suggested a way of sampling clear of the machinery. The pale conical plates shield the sensor from direct radiation and admit air through the sides. Their shape follows a [photograph of a radiation shield](https://www.vaisala.com/sites/default/files/images/PROD-Radiation%20shield%20DTR250%20for%20support%20bars-1280x960.jpg).

The finish draws on the soft upper highlights of the [white Navy MZ-3A](https://www.dvidshub.net/image/1096891/us-navy-mz-3a-airship), the amber light in [Christof Rezbach’s airship photograph](https://rezbach.de/4images/details.php?image_id=12590) and the nose details in a [cutaway](https://flightlog.seven-alpha.com/2004/10/gy.html). The [Zeppelin NT operator](https://zeppelinflug.de/en/zeppelin-nt/technik) describes its envelope and pressure management. All photography was for visual study. The geometry, lettering layout, blossom, coating grain, animation and lighting buffers are original to this project. The operator number uses the app's bundled Manrope under the SIL Open Font License.

## Design assumptions

Pipit is an imagined uncrewed vessel on a one-day station watch. Its anchor at `s 222.59, h 230.884, z −601.683` is a control setpoint 655 m from the objective. The body rotates into the wind, the propellers turn in opposite directions, and a free swivel lets the probe respond to the wind while the envelope rolls. The pressure-cell battens and nose socket are for transfer back to a charging berth after service. The simulated visit covers watch-keeping only.

| Quantity | Modeled value |
| --- | ---: |
| Envelope length and greatest diameter | 21.60 m and 5.72 m |
| Displacement by numerical integration | 324.954 m³ |
| Displacement of the fine triangle mesh | 324.806 m³ |
| Envelope area and assumed laminate mass | 286.30 m² and 54.11 kg |
| Local acceleration and pressure from the [rotating atmosphere](engineering.md) | 8.922 m/s² and 98.77 kPa |
| Gauge pressure and characteristic membrane line tension | 400 Pa and 1,144 N/m |
| Non-gas mass estimate including a battery and instrument | 289.61 kg |
| Helium fill for neutral lift and air-ballonet capacity in use | 88.82% and 11.18% by volume |
| Local airspeed over 24 simulated hours | 3.52–5.33 m/s |
| Estimated electrical demand over one day | 7.88 kWh |
| Assumed usable battery energy before photovoltaic input | 16.90 kWh |

A design budget of 189 g/m² allows for a coated membrane, with welds and load straps counted separately. Published [fabric trade studies](https://ntrs.nasa.gov/api/citations/20070017849/downloads/20070017849.pdf?attachment=true#page=71) provided a point of comparison. The calculations assume 295.15 K gases, effective drag area 2.47 m², 67% conversion efficiency after induced losses, a 90 W instrument and hotel load and an 88 kg pack rated at 240 Wh/kg with 80% usable capacity. The density, projected area, propulsion coefficients, balance and control motions are plausibility estimates. The model prescribes small corrections in heading and altitude, with no closed-loop flight dynamics, full aeroelastic analysis or simulated fuel service.

## Reproduction

Run these commands after installing the project dependencies. The last command regenerates the two small optional lighting files.

```sh
node scripts/soundings/check.mjs
node scripts/soundings/contact.mjs
node scripts/soundings/sun.mjs
node scripts/soundings/bounce.mjs
```

The [displacement and visibility check](../scripts/soundings/check.mjs) exercises the actual airframe and motion functions. It compares the analytic profile with signed tetrahedra, samples one day of motion at one-second intervals, and projects the detailed assembly through the Egret every second for twelve minutes. The hull covers 44.0–45.2% of the 4.27° field. The entire instrument remains within the portrait field at the starting magnification. At maximum zoom, pan to inspect individual assemblies.

The [contact test](../scripts/soundings/contact.mjs) builds a graph of component contacts at 0.01 mm tolerance, including the suspension cable at payout. It finds one connected assembly with 44, 238 or 674 component surfaces depending on detail. Both powered rotors were checked at 91 angles over their symmetric half-turn against stationary components outside the hub. The smallest sampled clearance is 9.29 mm. The test checks visible attachment and interference at those poses. It cannot establish structural strength or manufacturing tolerances.

## Lighting and cost

The three levels use 892, 17,386 and 83,398 triangles respectively. One draw combines fabric, metal, pressure plates and the moving parts. The atmospheric pass uses the same world coordinates, cloud shadow, transmission through local air and forward scatter as the landscape. The local light pass stores the depth and first fabric crossing from the direction of the working aperture. A broadening cone of samples across the helium cell approximates transmission through the opposite wall. Opaque patches and collectors attenuate the light. The printed number on the closer wall stays sharp.

The [joint bake](../scripts/soundings/bounce.mjs) casts 96 deterministic cosine-distributed rays from each distinct sampled position and normal, giving 5,777,472 directional tests over two levels. A scalar transfer combines sky access with a first diffuse return estimated from the material at the first intersection. Fast-moving blades are excluded as occluders. The transfer is a static approximation with the probe at a representative height. The two files are 4,139 and 16,420 bytes. They stream separately only when the next level of detail is needed. The ordinary balcony view uses the analytical term alone.

The [sun check](../scripts/soundings/sun.mjs) samples the local lighting schedule at the instrument, through a day of moving cloud columns. At dawn the directions from the skin to the observer and the aperture have a dot product of −0.980. At dusk this is +0.894. The calculated RGB transmittance to the telescope is 0.936, 0.927 and 0.913 at dawn before additive airlight. Of 749 lit one-minute samples, 237 passed through nonzero cloud cover. The habitat’s common flux schedule supplies the incident light. Individual steelwork fragments at the collector do not modulate this value.

A local Chromium run on the NVIDIA GB10 at 1920 × 1080 and four samples used WebGL timer queries on the generated mesh and its solar pass. Forty measurements per condition followed ten warm-ups. Subtracting the median empty-target cost and adding a forced light refresh gave approximately 0.16 ms at the starting Egret magnification, 0.40 ms at maximum zoom, 0.38 ms in a broadside fly-by and 0.56 ms beside the propeller. The small balcony silhouette was near the measurement floor. These figures describe the incremental GPU draw cost on a shared host. They exclude scene traversal, application frame time, startup, network transfer and physical-phone testing.

Browser checks covered the telescope action, both zoom limits, local fly-by, sun and shadow changes, and the real opening walk. A compact portrait viewport used touch events. Landscape testing also forced logarithmic depth. Flight is a free camera and permits passing through objects.

To check the packaged source and generated files from the project root, run `sha256sum -c scripts/soundings/manifest.sha256` before making local edits. The shared entry point is excluded so integrations can remain independent.
