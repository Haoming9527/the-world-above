# Ripening wheat

A seed gives the positions and maturity of three flowering shoots growing from one crown. One ear is usually much more bowed than the other two. It draws the eye below the highest whiskers to the shoulders of the grain. The lowest leaves roll over and dry first. Some green survives near the collar and the base of the upper leaf.

## References and authorship

The bowed head and staggered ridges follow the [Jupateco 73 accession in SeedStor](https://www.seedstor.ac.uk/search-infoaccession.php?idPlant=20450). Two useful field observations were the bright narrow edges of the heads in [praxisnah](https://www.praxisnah.de/index.cfm/article/10552.html?longversion) and the irregular gaps between overlapping stems in [Hodmedod’s photograph of Flanders wheat](https://hodmedods.co.uk/blogs/news/ah-flanders-welcome-back).

The leaf and spike dimensions follow the size ranges for [bread wheat in VicFlora](https://vicflora.rbg.vic.gov.au/flora/taxon/3ac0e795-4de7-4aaf-82bd-bcd2c5ebf301). The [AHDB guide to measuring the wheat stem](https://ahdb.org.uk/knowledge-library/measurement-of-stem-extension-and-stem-reserves-in-wheat) gives a 69 cm collar benchmark. Its [account of grain filling and ripening](https://ahdb.org.uk/knowledge-library/ear-formation-grain-development-and-crop-ripening-in-wheat) informed the variations in colour across the clump.

These publications and photographs served as references only. The geometry, colours and both wheat atlases were created for this project. The generator uses no external photographs, meshes or plant scans.

## Near geometry

`ears(compact, seed, detailed)` in [ears.js](../src/understory/ears.js) returns one indexed Three.js instancing template. Use a double-sided material. Position is in metres with Y up, the soil at zero, and a local origin at the crown. The `pigment` attribute holds linear RGB with darker recesses where adjacent grains overlap. A shared bend by elevation moves each ear with its stem.

| Compact | Detailed | Triangles per crown | Construction |
| --- | --- | ---: | --- |
| Yes | No | 108 | Tapered ear and five awns per shoot |
| Yes | Yes | 165 | Ten folded spikelets and four awns |
| No | No | 480 | Fifteen keeled spikelets, fourteen awns and three leaves |
| No | Yes | 1,032 | Paired florets and awns at each of fifteen nodes, swollen joints and folded leaves |

Before placement, collars stand 0.67–0.75 m above the soil. Each ear follows a 74–83 mm arc with the tangent turning progressively down as the grain fills. Spikelets form two alternating rows and overlap the next pair. The highest detail adds a crease between the two visible florets. Each fine awn shares a vertex with its floret. Lower levels keep the same three collars for a given seed. At centimetre range, the thin two-sided husks and triangular stem sections can be visible.

## Middle distance

The CPU generator builds 80 crowns with 240 stems in eight groups of three drill rows. It measures the fraction of sky occluded at each vertex in 24 directions. Only this local shade enters the colour, leaving the direction of sunlight to the renderer. It rasterizes each group at 1,232 × 1,792 samples and downsamples in linear space with coverage weighting. Transparent texels inherit colour from the nearest covered sample before WebP encoding.

Each panel represents 0.64 × 0.94 m. The atlas uses four columns and two rows with 1/16 of each panel reserved on each side. Sample as sRGB with straight alpha, `flipY=false` and the base at `v=0`.

```glsl
vec2 uv = (vec2(col,row) + .0625 + .875 * vec2(u, 1.0-v)) / vec2(4.,2.);
```

| File under `public/understory` | Size | Bytes |
| --- | ---: | ---: |
| `ears.webp` | 1,408 × 1,024 | 215,336 |
| `compact/ears.webp` | 704 × 512 | 104,326 |

## Reproduction and checks

Use the project’s Node packages and [understory requirements](../scripts/understory/requirements.txt). Run from the project root. The Python entry point launches the Node projection pass and accepts `--out` for a separate output directory.

```sh
node --test tests/ears.test.mjs
python3 scripts/understory/ears.py
```

The geometry test covers 128 seeds at all four resolutions. The 228,480 faces had positive area and agreed with their vertex normals. The unscaled crowns stood 0.795–0.870 m high and reached up to 0.178 m from their origin. Applying a horizontal displacement of ±0.18 times the square of height in metres left the roots fixed and all collars joined. Maximum separation between a spikelet base or coarse awn and the bent axis was 0.096 mm. This is an attachment test using a prescribed bend.

Each decoded panel covers 15.9–24.1% of its active rectangle. The generator checks exact alpha preservation, edge clearance, root contact, hidden pixel colours and corresponding area between the two atlas sizes. A clean rebuild reproduced both files byte for byte on the development machine.
