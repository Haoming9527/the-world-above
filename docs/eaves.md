# Oil-finished oak over the loggia

The [lining](../src/home/eaves.js) is visible in grazing reflection from the bed. At the sliding door the view turns almost perpendicular to the open face. Both the softer grain in the reflected light and the colour of the sawn wood need to survive that change of angle.

## From photographs to the installed section

The changes in tone along [the covered terrace at Gorssel](https://thermory.com/wp-content/uploads/2025/03/Vivid-Oiled_Dark-oil_Private-house-The-Young-Gorssel-750x500.jpg) and the cut ends and narrow seams in [a pine soffit seen from below](https://thermory.com/wp-content/uploads/2025/08/Thermory-radiata-pine-soffit-installation-750x500.jpg) informed the layout. Thermory's [soffit details](https://thermory.com/blog-and-news/wood-soffits/) and [cladding guide](https://thermory.com/wp-content/uploads/2022/05/Thermory_Installation_Guide_Cladding-boards_A4_1021_ENG_web.pdf#page=6) show ways to conceal fixings and distribute joints. Eric Meier's [flat-sawn](https://www.wood-database.com/wp-content/uploads/quercus-alba-fs2.jpg) and [quarter-sawn](https://www.wood-database.com/wp-content/uploads/quercus-alba-qs2.jpg) white oak photographs show how much the broad rays and growth bands change across cuts. These photographs supplied reference only. The dimensions and finish below are specific to this fictional apartment.

The concrete underside is 2.8545 m above the floor. The bell fitting sets the oak face at 2.8335 m. A 2.5 mm strip and 18.5 mm of oak fill this space. Each of the 51 lengths bears on four to seven of the 21 metal strips at 413 mm centres. The joints in adjacent courses are offset by at least one strip. The outer two courses stop short of the metal windbreak cap. The support strips stand in for the hidden fasteners.

Each piece is a separate solid with a 1.55 mm eased edge. The eleven courses have a pitch of 130 mm. Installed widths range from 126.82 to 128.01 mm and lengths from 1.237 to 2.517 m. End gaps measure 1.57–2.17 mm and side gaps 2.00–3.11 mm. At the bed those gaps can project to fractions of a pixel. The colour pass integrates each groove and both shoulders over the projected pixel footprint. The solid profile takes over between 1 and 2.4 nominal pixels. The shadow camera and the apartment light solve always see the full section.

## Grain and oil

The existing [CC0 surface library](surfaces.md) supplies [Wood Floor](https://polyhaven.com/a/wood_floor) by Dimitrios Savva and [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) by Jenelle van Heerden. Each short piece is cropped inside one photographed strip. The longer stock stretches a continuous run of veneer along the grain to fit. Some source grain recurs across the assembly. Colour, roughness and relief share the cut coordinates. A second, finer sample from the existing oak normal map suggests the open vessels. There is no additional texture download.

The mean tint and the variation across each rip travel with the geometry into the diffuse light solve. The [timber key](timber.md) also sets local oil uptake and a shallow transverse curve. The live normal follows a parabolic cross section with signed cup coefficients from −0.214 to 0.376 mm and a maximum slope of 0.0116. The edge positions and the bell seat remain fixed. Oil coverage changes with the growth bands and sealed ends. The more exposed courses lose some colour and gloss toward the outer lip. These are fixed finish estimates.

## Early light from the canal

The room captures its reflection probe before the water pass. Sunlight reflected from the canal into the underside of the balcony is absent from that probe. The bright strip on the oak is particularly sensitive to this path at grazing angles.

[The calibration script](../scripts/eaves/river.mjs) isolates solar glitter in the water shader in a development browser. It reads the three channels of linear radiance divided by the corresponding direct source flux at four locations 11.5 mm below the face. It integrates over solid angle and measures centroid and spread at eleven times. The [light on water](photometry.md) traverses a long, humid column, then a much shorter one to the soffit. The three bands lose different amounts of energy on that journey.

For calibration, use `PHASES='[5.89167,12.187,26.338,35.47]' MEASURE=../work/channel.json node scripts/eaves/river.mjs`. The table in `src/home/eaves.js` averages the 16 samples at each elevation and rounds the three vanishing coefficients to zero at 09:00. At 06:18 the measured red integral spans 0.01686–0.02150. Projected onto the flat underside, the red irradiance is about 0.00409–0.00514 times the source flux. The mean unprojected fractions are 0.02004 in red, 0.01743 in green and 0.01378 in blue.

At runtime the source direction and three integrated weights follow the morning aperture. The live solar flux and visibility scale those weights. The east reveal clips the low return. The wood evaluates the extra light through the same diffuse and GGX functions as the other lights, with a small increase in angular spread for the finite width of the glitter. This single direction represents an extended reflection. It cannot reproduce individual wave peaks or shadows from boats and clouds crossing the water. The contribution vanishes by 09:00 and remains zero through the afternoon. Recheck the calibration after changes to the banks, water, solar motion or aperture.

## Verification

Run these commands from the application directory. Start Vite for the last four. Set `WORLD_URL` and `BASE` to its origin with a trailing slash. Changes to the geometry and the mean timber pigment require a new [apartment light solve](planter-light.md).

```sh
node scripts/eaves/check.mjs
node scripts/bell/check.mjs
export WORLD_URL=http://127.0.0.1:5178/
export BASE="$WORLD_URL"
node scripts/linen/soffit.mjs --motion
node scripts/eaves/river.mjs
node scripts/eaves/views.mjs ../work/eaves
node tests/opening.mjs ../work/walk
```

The first two checks measure support contact and fit, cut registration, the exported pigment on all 5,508 timber triangles, the return over a full day and the suspended bell. The [track check](../scripts/linen/README.md#overhead-track-and-loggia) tests the seam shadow and a slow pan through one pixel. The two browser walks complement one another. The eight fixed views hold exposure and position for comparisons. The ordinary opening follows the controls and live meter.

The fixed views use desktop Chromium for both a 390 × 844 touch viewport at tier 0 and 1920 × 1080 at tier 2. The timber occupies two draws with ten active samplers and ten vertex attributes apiece. In one local NVIDIA GB10 run the median total time over 24 samples was 0.035 ms at the touch doorway and 0.039 ms from the desktop bed. The close desktop view reached 0.269 ms. These figures cover the two timber draws alone and vary with GPU load. Phone hardware and whole-frame latency are outside this measurement. Use `QUERY=0` to capture images without the timer and floating-point material readback.
