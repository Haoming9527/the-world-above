# Through the air of Aster VIII

From the apartment the nearest reach of river has a dark, legible bank. Five kilometres away a field overhead remains surprisingly green. The end of the valley, almost twice as far away, lies in the glare of the morning collectors. A single exponential fog with a fixed colour gave the three distances too similar a treatment.

## Height along a sightline

The [rotating atmosphere](engineering.md) is the starting point. Let `R = 2560 m` and take `r` as distance from the rotation axis. The centrifugal potential divided by rim gravity is `(R² − r²) / (2 R)`. An isothermal gas at 295.15 K therefore has about 86% of its surface density even at the axis.

The [shared shader](../src/land/haze.js) integrates this potential along a straight ray. Write its transverse position relative to the axis as `m + u b` with `−1 ≤ u ≤ 1`. Its mean squared radius is exactly `dot(m,m) + dot(b,b)/3`. Taking the exponential after averaging introduces a small bias. Suspended moisture has a much shorter scale height of about 225 m. A six-point Gauss–Legendre rule samples its actual exponential density. The moisture column almost disappears near the axis and returns at the opposite shore. Near banks remain humid, with a lower concentration as the morning warms.

The optical depth for each distance is the sum of the dry and wet columns times their extinction. A constant reference optical range in [the original calculations](engineering.md) is useful for sizing the valley. In the running world the columns vary. For an axial ray 9,972 m long and 3 m above the rim at 06:18, about 20% of the starting green radiance survives. For a 5,120 m ray across the diameter it is 71%. The latter ray spends relatively little time near the wet ground.

## Sunlight in a confined atmosphere

The [light rig](../src/base/day.js) follows the active aperture. A viewer, a patch of suspended moisture and a mountain see different angles to it. The transfer uses two [Henyey–Greenstein lobes](https://www.pbr-book.org/4ed/Volume_Scattering/Phase_Functions) with asymmetry 0.861 and 0.951. Three Gauss–Legendre stations follow the change of angle up to the nearer of the receiver and the aperture's distance. Extinction weights the front station most heavily. Each station also samples [the incoming beam](photometry.md) from the active collector, allowing a different length and height profile for every leg. A second, much wider sky contribution represents light returned by the lining. [Hillaire's atmosphere study](https://sebh.github.io/publications/egsr2020.pdf) informed the separation of extinction and in-scattered radiance.

The dry spectral ratios, aerosol strengths and amber coatings on the first and last collector vanes are artistic choices, guided by the [river study](photography.md#sunlight-above-water). The units of the lighting model are relative. It uses the middle spectral band for the integration weights. It does not solve multiple scattering between every visible sector of the habitat. The cloud volumes and the [river](river.md) have additional local transport passes.

## Checking the shader

Run `node tests/air.mjs` with the development server running. The browser compiles the same GLSL as the city. Double precision midpoint integrals provide the reference. A black and a white input traverse the same column. Subtraction cancels the in-scattered light, leaving the predicted direct transmission.

In Chromium on GB10, 20,000 chords checked against 512 stations each gave these dimensionless residuals. The two angular checks each use 100,000 paths across five optical depths, with 192 reference samples on every path.

| Quantity | 99th percentile | Maximum |
| --- | ---: | ---: |
| Dry mean density, absolute | 0.000896 | 0.000901 |
| Water mean density, absolute | 0.000663 | 0.000698 |
| RGB transmission vs. integrated columns, absolute | 0.000556 | 0.000777 |
| RGB transmission vs. shader columns, absolute | 1.08 × 10⁻⁷ | 4.89 × 10⁻⁷ |
| Broader lobe, relative | 0.591% | 2.724% |
| Narrower lobe, relative | 0.598% | 3.025% |

Reversing the endpoints returned identical column means for every tested chord. The angular model compounds small floating-point errors in a narrow cone next to the light source. In a matched test at optical depth 1.4 times path fraction, raising the quadrature order from two to three reduced the 99th percentile error of the narrow lobe from 3.18% to 0.44%. These tests measure integration of the chosen model. The coefficients have no empirical calibration to an actual orbital settlement.
