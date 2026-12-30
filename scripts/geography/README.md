# Geography of The World Above

Terrain, land cover and alignments are adapted from **SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo**. The imaginary settlement uses a rotated and reshaped portion of the Aare valley. The landscape is a continuous cylindrical mesh. Survey imagery supplies its ground colour.

The existing browser assets are sufficient to run the world. Rebuild only when changing the geography or its appearance.

## Rebuild from source

The following commands run from the application root. The generator was tested with CPython 3.11 on Linux ARM64. Install a compatible build of Python and the system C++ runtime used by the scientific Python wheels. The first run requires network access to the [Swiss federal geodata service](https://data.geo.admin.ch/). Allow about 2.23 GB of downloads, 14 GB of free workspace and at least 8 GB of available RAM. Downloads are cached between runs.

```sh
python3 -m venv .geo-venv
.geo-venv/bin/python -m pip install -r scripts/geography/requirements.txt -r scripts/network/requirements.txt
export OWA_GEO="$PWD/../private/geography-build"
.geo-venv/bin/python scripts/geography/generate.py
```

Inspect `output/`, `aligned/overview/`, `transport/` and `checks.json` inside the chosen work directory. First install the validated survey and rebuild the [regional network](../../docs/network.md) against its heights. Then restore the ground beneath the new buildings and streets. This last step replaces the five provisional colour maps with the finished maps.

```sh
.geo-venv/bin/python scripts/geography/generate.py --from-stage validate --install public/geography
.geo-venv/bin/python scripts/network/generate.py --work "$OWA_GEO" --plans "$OWA_GEO/transport" --install public/network
.geo-venv/bin/python scripts/ways/groundcover.py --install public/geography
.geo-venv/bin/python scripts/estate/kilns.py --check
.geo-venv/bin/python scripts/geography/validate.py --folder public/geography --surface "$OWA_GEO/reclaimed/groundcover.npy"
```

After replacing the finished `cover.webp`, rerun the [compact surface build](../portable/README.md#rebuild). It keeps the GPU cover texture and CPU planting mask aligned with the rebuilt survey.

Installing also builds `ground.bin` and `quay.bin` from the existing PNG grids. Both binary files inherit the swisstopo attribution above. Keep the PNGs as the lossless sources for roads, planting, generation and validation. To refresh the packets alone after editing the height channels, run the following commands from the project root.

```sh
.geo-venv/bin/python scripts/geography/elevation.py
.geo-venv/bin/python scripts/geography/elevation.py --check
node tests/elevation.mjs
```

The first command replaces the two binary packets atomically after verifying each decoded value. The second compares the installed files against the PNGs without writing. The Chromium test checks the CPU height and the GPU half-float representation for every grid point with each unpacker. Timing in this test starts after downloading the files.

Other stages include `retrieve`, `vectors`, `project`, `channel`, `wrap`, `terrain`, `transport`, `land` and `objects`. After editing a stage, replay from that stage to rebuild everything it affects. The optional `--quality` flag sets the WebP quality of the four detailed ground tiles. The default is 83. Direct scripts use the `OWA_GEO` environment variable or the project's `.cache/geography` folder.

## Coordinates and construction

All distances are metres. The unrolled ground covers x from −πR to πR and z from −10,240 to 10,240, with R = 2,560. Height h increases toward the spin axis. A point with local angle θ = x/R has radius R − h. In the frame whose origin is the floor directly under the axis, the corresponding position is ((R − h) sin θ, R − (R − h) cos θ, z).

The survey centre is 2,606,840 E and 1,227,900 N in EPSG 2056. The cylinder's negative z axis points 21° north of survey east. Maps begin at minimum x and minimum z in the top left. The first index in each albedo filename denotes x, then z.

- `project.py` assembles the original 2 m rasters, checks their transforms and rotates them onto a common lattice. It also rasterizes the mapped woods, standing and flowing water, rocky ground and roofs.
- `wrap.py` makes a narrow overlap in the far foothills and finds a low-contrast join that avoids roofs and water. It blends topography more broadly to preserve slopes across the wrap. The central valley remains at survey scale.
- `channel.py` widens the Aare into a managed shipping channel. A curved 200 m wide dock replaces the original crossing beside the apartment. The two shores at x = 0 lie at z = −132 and z = −332.
- `terrain.py` removes the old hydroelectric head change, compresses alpine relief, cuts the riverbed at −5.5 m and flattens the authored district. Water is at −2.5 m on a fixed equipotential cylinder. The separate quay mesh samples the immediate area every metre.
- `lighting.py` measures terrain horizons at two oblique low-angle lighting directions and along the axis. It integrates cosine-weighted local terrain visibility over 16 azimuths. These maps describe terrain alone. Buildings and moving objects require the renderer's own shading.
- `land.py` estimates the survey lighting trend from slope and log luminance, partially removes it, compresses deep camera shadows and adds the new shoreline and towpath. It keeps field boundaries, tree belts and the position of surveyed structures.
- `objects.py` fits rectangles to surveyed buildings, accounts for the wrap, screens excessive slopes and removes intersecting rectangles after quantization. The surveyed use and height of each structure are simplified into four suggested types.
- `transport.py` makes road, rail and footpath references. It calculates bridge endpoints on dry land and an optional elevated guideway along a connected rail alignment. These planning tables are saved separately from the browser assets.
- [groundcover.py](../ways/groundcover.py) replaces the old aerial roofs and paved surfaces with local soil and vegetation colours, then adds the actual occupied plots and the distant road network. The [hillside materials](../../docs/hillside.md) also read the packaged entrance list, approach paths and estate boundaries. Broad neighbourhood statistics preserve relative brightness and contrast. The delivered restoration covers every mapped roof and paved core whose survey mask exceeds 188/255 and whose distance to the edited channel exceeds 20 m. Small unclassified details and traces of the original photographic light can remain.
- [plots.py](../ways/plots.py) estimates field interiors after excluding slopes, housing, woods and water. Directional gradients establish the cross-row bearing in 3,055 plots. Another 514 use the long axis of the plot. The fields cover 24.48% of the overview. Both the ground shader and close vegetation use these same bearings.
- The same script marks 30,134 cells of exposed rock, gravel and scree from the **swissTLM3D ©swisstopo** land-cover polygons. It uses the survey classes `Fels`, `Fels locker`, `Lockergestein` and `Lockergestein locker`. These polygons indicate surface cover. The particular stone tint, grain and weathering are artistic interpretations. The edit preserves every decoded RGB byte by updating only the lossless alpha plane.

## Runtime files

Read colour textures as sRGB. Read numerical textures as unmodified byte values, with no colour transform, vertical flip or alpha premultiplication. Vertex maps repeat the x endpoint so a mesh can share its seam positions. Decode packed heights before interpolation.

| File | Layout | Meaning |
| --- | --- | --- |
| `land.webp` | 2,048 × 2,048 RGBA | Full low-resolution sRGB colour and exact plot or mineral code in alpha |
| `land-00.webp`, `land-10.webp`, `land-01.webp`, `land-11.webp` | Four tiles at 4,096 × 4,096 each | Northwest, northeast, southwest and southeast in the unrolled view |
| `ground.png` | 2,049 × 2,049 RGB | h = (256R + G − 128) / 10 m. B / 255 is ambient terrain visibility |
| `quay.png` | 1,537 × 1,537 RGB | Same encoding for x and z from −768 to 768 |
| `ground.bin`, `quay.bin` | 2,049² and 1,537² samples | Identical R and G heights for the runtime. Each gzip stream stores `DEM1`, a little-endian uint32 side length, then the low and high bytes of signed mixed differences in separate planes. Zigzag coding maps 0, −1, 1 and −2 to 0, 1, 2 and 3 |
| `cover.webp` | 2,049 × 2,049 lossless RGB | R district density, G canopy, B canal coverage, all scaled by 255 |
| `horizon.webp` | 1,025 × 1,025 lossless RGB | R and G give the horizon altitude along 9.426° and 189.426° clockwise from −z. B gives the larger of both axial horizons. Multiply any byte by (90° / 255) |
| `river.json` | Arrays [x, z, half-width] | Canal waypoints ordered from the +z cap to the −z cap |
| `homes.bin` | 8 bytes per rectangle, little-endian | Signed int16 x and z in half metres, then four unsigned bytes for length, depth, angle, type |

On the overview, read the fourth channel at mip level zero without interpolation. Code 191 marks loose or exposed mineral surfaces and 255 leaves the soil unclassified. Codes 128–190 identify estimated directions and 192–254 identify observed ones. For either range, the low six bits multiplied by π/63 give the angle across the rows from +x toward +z. This channel has no effect on opacity.

The terrain, plants and transport share one two-layer R16F texture array on the GPU. Layer zero spans the valley, layer one contains the fine harbour inset at its original metre spacing. The 1,537 × 1,537 inset starts at (0, 0) in a 2,049 × 2,049 layer with a duplicated border. Use the returned `half` view and `stride` when reading those codes. The separate float32 `values` array on the CPU remains tightly packed. The inset blends into the valley over the final 96 m.

The stored survey precedes two local earthworks at Tamarind. On load, [survey.js](../../src/land/survey.js) applies the [planted bank profiles](../../src/riparian/grade.js) and then the [courtyard knolls](../../src/quarter/earth.js). Both operations update the CPU elevations and the half-float inset before upload. Reuse that survey when measuring foundations or checking vegetation on these sites. The standalone geography checker reads the stored grids. The [browser checks](../../docs/ways.md) also test the modified surface.

At close range the renderer blends the four neighbouring texels in high precision. This avoids a second rounding of the interpolated result into 0.5 m steps on high terraces. For objects seated directly on the terrain use [makeSurface](../../src/understory/habitat.js), which intersects the two surface triangles of the corresponding fine cell. The nominal survey height is useful for planning and broad collision, with up to 0.4 m of half-float encoding error on the highest terraces.

The four full-size colour maps stream after entry. On compatible desktops the [terrain worker](../../src/land/codec.worker.js) creates native BC7 mode 6 blocks and linear-light mipmaps from the same WebPs. The two middle graphics tiers use 85.33 MiB of detailed GPU textures there. The highest tier and unsupported desktops retain original image quality at 341.33 MiB. Compact starts use the overview throughout. See [the renderer guide](../../docs/ways.md) for regeneration, image tests and fallback details.

In `homes.bin`, multiply the angle by π/256 to obtain the long edge direction from +x toward +z. For a Three.js box whose long edge starts on +x, the rotation around y is the negative of that angle. Type values 0, 1, 2 and 3 suggest ordinary housing, a tower, large works and an outbuilding. Long and short dimensions are whole metres. The early records favor larger buildings and landmarks.

In `transport/`, `express.json` contains [x, z, deck height] triples. Each `bridges.json` candidate has an x/z centre and two [x, z, floor height] abutments. The tables `rails.json`, `roads.json` and `paths.json` contain [width, flag, coordinate pairs]. Flag 1 indicates a bridge and 2 indicates a tunnel or underpass.

## Sources and rights

The source datasets and their derivatives require attribution. Retain **©swisstopo** with published representations and redistributions. The [swisstopo open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices) permit processing, distribution, publication and commercial use with that credit. The geographic data carry these terms independently of the application code.

| Survey | Version and role |
| --- | --- |
| [SWISSIMAGE](https://www.swisstopo.admin.ch/en/orthoimage-swissimage-10) | 378 tiles, 2024 aerial photo survey at 2 m. The selected area excludes the centres of Switzerland's 20 largest lakes. The largest standing water polygon in this crop is about 0.22 km² |
| [swissALTI3D](https://www.swisstopo.admin.ch/en/height-model-swissalti3d) | 378 aligned 2 m bare-earth tiles from the 2025 product |
| [swissTLM3D](https://www.swisstopo.admin.ch/en/landscape-model-swisstlm3d) | [February 2026 SHP source](https://data.geo.admin.ch/ch.swisstopo.swisstlm3d/swisstlm3d_2026-02/swisstlm3d_2026-02_2056_5728.shp.zip). Selected western land cover and building polygons and national rail, road and watercourse layers |

`survey.json` pins the exact raster URLs as paths on `https://data.geo.admin.ch` and stores their SHA-256 digests. The vector download reads selected ZIP members through HTTP range requests and checks their recorded CRCs. The original full datasets are unnecessary for runtime. The Swiss map is a source of measured features. This adaptation is unsuitable for geographic navigation.
