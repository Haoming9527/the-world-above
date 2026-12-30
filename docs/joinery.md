# Wool and timber in the reading corner

## What the light revealed

At 06:18 the chair faces into the apartment. A floating-point readback at the waking eye found that bounced diffuse light accounted for 91% of the chair fabric's radiance, 84% on the pullover and 86% on the window seat wool. Direct diffuse supplied at most 1.1%. The fine normal maps had little effect in these conditions. The reference was the distinction between wool, pale timber ends and a polished arm in the [Kinuta Terrace sitting room](https://normcph.com/project/kinuta-terrace/). The [Q8 Residence bench](library.md) shows the narrow shadow below a pad. The [Carlotta pullover](https://morecaknit.com/products/carlotta-sweater-no) shows how a doubled hem hangs past the chair. The photographs were used for observation only.

## Contact and wear

* Oil penetrates more deeply where a saw cuts across the fibres. The normal of each eased oak and ash edge sets the proportion of exposed end grain. An oblique cut through the thickness continues the grain from the crown. Repeated wiping polishes the top few millimetres of the table roll. The low rubs from shoes follow the splay of the legs at about 60 mm above the floor. This reuses the [existing handling field](timber.md).
* The wool back and seat have distinct cuts. A reader's weight flattens the nap at the two existing low points of the window seat. Folds bunch near the piping. The original herringbone repeat stays in metres. A four-repeat offset separates the chair seat from the lumbar panel without changing its fine weave.
* The [boatneck](chaircast.md) has been washed, stretched at the elbows, mended and folded over the chair. The undyed wrist stripe spans two courses. After smoothing, a horizontal displacement field relaxes the hanging double layer. It leaves gravity and support fixed. Across 19,865 affected links the spring energy fell from 1.029 to 0.909 in solver units. Six alternative loose drapes crossed themselves or the chair and were discarded. The accepted garment keeps 16,558 triangles and the closest clearances are recorded in the garment check.

## Material and transport

`stock.py` cuts eight pieces in the existing metric UVs. A single RGBA atlas carries yarn density on luma, the two slopes of relief below 2 mm on chroma, and local hemisphere visibility on alpha. The slope and visibility come from the same height field. There is no lamp, sun, ambient room image or camera in the atlas. Linear filtering of the encoded channels preserves the slope convention. The full map is 800 × 400 and 101,422 bytes. Compact is 400 × 200 and 22,670 bytes. Nominal RGBA8 storage with mipmaps is 1.63 or 0.41 MiB. The four materials share one texture per loader and profile.

`pile.js` fits a first-order irradiance gradient from the six axial directions of the existing moving-object light grid. The vertex shader retains the component tangent to the surface. Its projection onto the perturbed normal adjusts the local bounced diffuse response and indirect fibre sheen. The correction is bounded in deep shadow. The original room bake still determines visibility and colour there. The direct Charlie sheen follows the same shadow, surface horizon and curtain transmission as the direct specular term. The grid approximates a broad incident direction. It cannot recover the exact incident distribution inside a tight fold.

The room exporter reads the measured linear texture means, material tints and vertex colours. Those include the cut ends, pullover body, wrist, darning, wool and ticking. Mean yarn factors after WebP decoding range from 0.9998 to 1.0024 across the cuts. Fine-scale variation, small hollows and live handling polish stay in the material. Check the actual exported RGB records after any changes. **Rebake the room after a change to drape, dye or cut absorption.** The layout hash samples only a few vertex positions and can remain unchanged.

## Reproduce

Use the [cloth toolchain](chaircast.md) and the installed project dependencies. The two generators take an optional destination for side-by-side comparisons. Omit it to write the public files.

```sh
python3 scripts/joinery/stock.py /tmp/wool
python3 scripts/chaircast/build.py --simulate --destination /tmp/boatneck
python3 scripts/joinery/check.py
node scripts/joinery/check.mjs
node scripts/breakfast/check.mjs
node scripts/library/check.mjs
node scripts/light/timber/check.mjs
python3 scripts/light/timber/check.py
```

Both palm rests continue their grain around the rolled edge. A top projection had collapsed the wood directions on 80 vertical facets. The unfolding now keeps all 3,072 triangles regular. The check rejects a fold in the texture on any exposed facet. A new 58-sample-per-metre export retained the room triangles, lighting receivers and chart descriptors byte for byte.

The WebP check decodes the two source dyes, regenerates the height fields and compares the shipped maps. The Node check compares every affected triangle in the real lighting export for both quality settings. Each profile contained 84,478 such triangles. The furniture checks cover 53 contacts, 63 supported books and all 1,953 book pairs. The cooked pullover has no intersecting faces or chair crossings. Its smallest gap is 0.146 mm.

With the application on Vite, set `WORLD_URL` if the server runs at another origin. The optional `READ=1` uses the development engine module to measure lighting before exposure. It needs float colour targets. The closer inspection poses use the free space around the table and armchair.

```sh
READ=1 node scripts/joinery/views.mjs /tmp/furniture
node scripts/joinery/views.mjs /tmp/furniture-touch --touch
node scripts/joinery/study.mjs /tmp/fibres
node scripts/joinery/study.mjs /tmp/fibres-touch --touch
PAIRS=24 node scripts/joinery/timing.mjs /tmp/timing
TOUCH=1 PAIRS=24 node scripts/joinery/timing.mjs /tmp/timing
```

`check.py` also samples 540,000 points per fabric rectangle in the bow, chair seat and window bolster, in each profile. It decodes sRGB before bilinear interpolation. At native texture resolution the brightest yarn tips could take a channel above unity in 0.040%, 0.034% and 0.003% of the full-resolution samples respectively. Capping diffuse reflectance at one changes any measured panel mean by less than 0.000022. No compact samples exceeded one.

`study.mjs` locks the meter and varies the following contributions on the same geometry. The `pile` frame includes all three. In `plain`, the stock map is neutral. In `sheen`, the angular correction is off. In `slope`, the sheen is off. In `none`, all three are off. The placement, tints, camera, room and daylight remain fixed. To read the native desktop crops, run `python3 scripts/joinery/measure.py /tmp/fibres`. Give it two `views.mjs` directories instead to compare complete versions. The crop statistics report approximate display level, relative high-pass RMS after a 2 px Gaussian subtraction, and absolute RGB changes. They are diagnostic measurements.

The paired timing script alternates two compiled programs on the four existing draws, with and without the upholstery additions. It needs WebGL 2 elapsed timer queries. It measures the desktop wake, a portrait turn toward the furniture from beside the bed, and a close approach. Programs used nine attributes and 10–11 active samplers on both tiers. The checks use desktop Chrome and touch emulation. The numbers apply to the measured draws on that GPU.
