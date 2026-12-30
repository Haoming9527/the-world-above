# Shrubs below the Express and along North Strand

A 1.8 m shrub spans about four pixels from 400 m at 1080p and a 58° vertical field of view. At that distance the eye can still follow the line of the bed, the shadow below the pear trees and the openings for access to the cutting.

The [Komagome rail cutting in 白土晴一’s walking account](https://slowinternet.jp/article/tokyowalk02/) shows planted shelves separated by exposed masonry. The [dwarf Japanese pittosporum photographed by Forest and Kim Starr](https://jardin-secrets.com/pittospore-du-japon-nain.html) shows the dark skirt and lighter, uneven tips of a clipped border. Both were visual references only. All colour, shape and directional samples come from the project's existing [grove meshes and materials](grove.md#scan-credits).

## Where it runs

[Service planting](../src/land/estate/yards/planting.js) and [North Strand](../src/land/estate/yards/bend.js) mark their green shrubs with `reach: 'border'`. This selects their last level of detail in [the grove](../src/grove/index.js). The current survey contains 521 and 556 of these shrubs respectively. The same scheduled stem, orientation, size, variant, age and shade feed every level. The ordinary vegetation, copper shrubs and tree lines retain their existing ranges. The planting and barrier tests still run before the distance treatment.

Each shrub retains its 8,784, 828 and 72 triangle levels. The last of those crosses into a closed 42 triangle crown over a ±13% interval centred on about 63 m for full size at quality 2 and 58°. The two surfaces use complementary sample masks. The last fade is centred on approximately 1,025 m times the square root of plant scale at this setting. This keeps small neighbours in a bed long enough to read as a group. The widest lenses and low quality tiers have a floor on the final range. A 31% plant at the floor reaches its fade centre at about 359 m. Sphere and cell culling remain active.

The ordinary leaf caster serves the two beds out to 82, 98, 122 or 138 m by quality. As with neighbouring plants, the caster list refreshes after 32 m of camera travel or an explicit invalidation. The distance crown receives the live street and cloud shadow maps. Its own shade comes from directional measurements and a small offset along the light ray limits double shadowing. The direct cast onto the ground ends with the caster range.

## How the crown is built

[The offline fit](../scripts/grove/border.py) decodes the shipped high detail geometry and rasterises each shrub from 50 directions. It uses the existing opacity cutouts, sRGB to linear conversion, vertex sky access and the grove rasteriser's five self-shadowed sun directions. The fit integrates the occupied area in each angular wedge and fits a 23 vertex mesh to the projected outlines. Area-weighted least squares assign linear pigment and five direct responses to the vertices.

Each variant also has a 32 × 32 octahedral map of radial reach, local pigment contrast and residual side and overhead light. [The shader](../src/grove/border.js) compares each local ray with the measured reach and keeps the profile attached to the moving plant. It interpolates the sun projections in plant coordinates, approximates view dependence and passes the result through the same weather and air as the branches. The small-scale contrast and view gains are empirical approximations. At a few pixels individual gaps merge and the smallest leaf tips can still shimmer.

A single instanced draw covers both variants per camera without a coverage prepass. The new data occupies 2,460 bytes of geometry, 8,192 bytes of texture before mipmaps and 76 bytes per allocated instance. The [generated table](../src/grove/border-stock.js) ships with the module and adds no asset request.

## Reproduction

Run the following from the project root with the locked Node dependencies installed. The optional offline rebuild uses the [grove Python environment](grove.md#rebuilding-and-checking). Dropping `--check` rewrites the table from local runtime assets.

```sh
node --test tests/grove-border.test.mjs
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python3 -B scripts/grove/border.py --check
```

Run the browser checks against a Vite development server. Set `WORLD_URL` to its origin including the final slash. The timer option requires the WebGL 2 disjoint timer extension. Use `VIEWS=loggia,approach,express,noon` for a smaller sample of the site captures.

```sh
node scripts/grove/terrace-light.mjs /tmp/terrace-light.json
node scripts/grove/terrace-site.mjs /tmp/terrace-desktop --check --gpu
node scripts/grove/terrace-site.mjs /tmp/terrace-touch --touch --check
```

The light test holds perspective and angular size constant across levels. A black and a white clear recover sample coverage independently of radiance. It compares the two close meshes, an extended ordinary 72 triangle control and the closed distance crowns in half-float linear colour. It also follows the transition with moving wind and camera azimuth.

On the reference GB10 run, two variants, six bearings and five solar times gave the following ratios at five pixels against the 60 pixel close reference. Coverage is normalised for projected size. RGB values are means per covered sample. Individual bearings vary more than the mean.

| Profile | Distance surface | Area | Linear R | Linear G | Linear B |
|---|---|---:|---:|---:|---:|
| Quality 2, 4 samples | Extended control | 1.064 | 1.898 | 1.672 | 1.874 |
| Quality 2, 4 samples | Border | 1.004 | 1.019 | 1.002 | .972 |
| Quality 0, single sample | Extended control | 1.126 | 2.026 | 1.767 | 2.008 |
| Quality 0, single sample | Border | 1.049 | .952 | .960 | .917 |

The site test locks time and exposure and removes only one bed's colour instances at a time. It records the difference in display pixels, leaves the casters in place and restores the original buffers for a control. A separate pass removes only the two beds’ live solar casters to measure the effect of their shadows on all visible surfaces. The `strong` count uses a change of more than ten levels in at least one 8-bit channel. The `--check` pass replays all scheduled roots up close and at range. Use `--inventory` alone with the same script against an earlier build to compare the close matrices and plant attributes in `roots.json`.

The optional GPU test records 24 frames per view after eight warm-up frames. It forces a street map update every frame and includes all shrub draws, including unrelated woodland and extra camera passes. The `border` entry isolates the new main camera draw. The `street` entry counts each submitted caster in each refreshed map. These are draw measurements, so they do not predict whole-frame time.
