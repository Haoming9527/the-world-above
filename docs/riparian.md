# The soft banks at Tamarind

Crossing the bridge, look down at the narrow shore below the rail viaduct. Old reedmace heads are still breaking apart among the green shoots. The larger stones gather on short, heavily repaired bends. Behind them, sedges grow in shallow hollows and the shade of a few mature willows shelters younger trees.

## References and rights

The section follows the inset channel in [Bishan–Ang Mo Kio Park](https://www.dreiseitlconsulting.com/bishan-ang-mo-kio-park). [Photographs of the Kallang restoration](https://www.gooood.cn/River-Restoration-Singapore.htm) show how the wet edge, rough stone toe and brighter upper grass read at very different scales. The broken stretches of stone and young trees draw on [streambank work in the Big Hole Valley](https://bhwc.org/project/upper-bighole-streambank/) and [the Lemhi River](https://www.intermountainaquatics.com/lemhifayle). [Parkverein Karwe’s photographs](https://www.parkverein-karwe.de/fauna-flora/pflanze-des-monats/rohrkolben/) and the [broadleaf cattail gallery](https://satinflower.ca/products/typha-latifolia) guided the contrast between this season's leaves and last year's stems. These photographs served as visual references only.

Eight stone specimens use Kless Gyzen’s [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) and [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02) from Poly Haven under [CC0](https://polyhaven.com/license). [The source manifest](../scripts/riparian/sources.json) lists each download and its SHA-256 digest. The build selects eight closed meshes, normalizes their bounds, repacks the texture islands and filters the mineral and colour maps. It reduces the warm surface cast and folds a fraction of the scanned sky occlusion into the pigment. The installed MIT-licensed meshoptimizer library by Arseny Kapoulkine reduces each scan to three levels of 1,300, 168 and 36 triangles.

The emergent plants and their animation are original code in [reeds.js](../src/riparian/reeds.js) and [light.js](../src/riparian/light.js). Trees and shrubs share the [district grove](grove.md). Smaller grasses use the existing [meadow system](understory.md).

## Earthworks

Ground coordinates are circumferential arc `s` and axial distance `z`, in metres. The two reaches span `s` from −495 to −190.28 and 110.5 to 240. Their respective `z` limits are −260 to −84 and −165 to 237.

`applyBanks({quay})` runs once in the survey loader, before any placement or navigation query. Along each reach it follows the contour of the −2.50 m water level on diagonal transects. Applying a common positive multiplier to the four height offsets from water in a bilinear cell preserves that cell's zero contour. The multiplier varies slowly along the shore to meet the original grade at the ends, viaduct and bridge. The surrounding bank eases into the original grass over roughly six to twelve metres. Below water a gravel shoulder continues into the mapped channel.

The loader writes each changed metre value and its corresponding green channel in the RG16F elevation texture to the shared arrays. This keeps the visible soil, water depth, foot placement and vegetation on the same survey. `bankTint` in the terrain pass models dark organic sediment and damp channels with no extra texture. The wet mineral reflection also follows the water level in the stone shader.

The current inset changes 10,057 of the original survey samples. Across 32,877 contour probes the largest waterline displacement was under 1.70 cm. In the small corner where the water crosses the civic reservation the earthwork extends no more than 5.50 m from the water. The reservation stays free of new plantings. Changed nodes stay at least 9.72 m from the rail alignment and 7.96 m from the bridge centreline.

## Integration

```js
import {riverside} from './riparian/index.js'

const banks = app.riverside = await riverside(app)
screen.engines.push(banks)
// After the remaining planting calls
woods.commit()
const herbs = await createUnderstory(app, {quality, exclude: [...plots, ...banks.exclude]})

// In the frame loop before the grove updates
banks.update(camera, dt)
```

`riverside` attaches its group to the scene and submits the woody plants before `woods.commit()`. `banks.setQuality(0…3)` controls the distance bands. Three levels of every stone and plant use complementary coverage through the changeover. Large stones receive physical blockers. The lowest terrain sample beneath each reed fan sets its base. Trees also check the terrain under the spreading root flare.

The runtime folder totals 1,500,024 bytes. Desktop loads 1,242,158 bytes. Compact loads the same geometry with smaller maps for a total of 443,522 bytes.

## Rebuild and verify

Run these commands at the application root with Node dependencies installed and Chrome available. Rebuilding the supplied assets uses curl and Python 3.11. The runtime loads only local files.

```sh
python3.11 -m venv /tmp/river-tools
/tmp/river-tools/bin/python -m pip install -r scripts/riparian/requirements.txt
/tmp/river-tools/bin/python scripts/riparian/build.py --cache /tmp/river-scans --out /tmp/river-assets
diff -qr public/riparian /tmp/river-assets
PYTHON=/tmp/river-tools/bin/python node scripts/riparian/verify.mjs

# With the development server running on port 5178
TEST=1 PERF=1 RASTER=1 node scripts/riparian/profile.mjs /tmp/river-desktop
COMPACT=1 TEST=1 PERF=1 RASTER=1 node scripts/riparian/profile.mjs /tmp/river-compact
```

Set `LOCAL_URL` to the development server URL including its trailing slash. Set `CHROME` to override the default Chrome executable. A clean rebuild from the pinned downloads reproduced every file byte for byte.

The integrated scene contained 4,032 stones, 9,310 reed and sedge fans, 66 trees and 554 shrubs when measured. As the built district changes, nearby obstacles can alter these counts. All 24 stone meshes passed the closed-edge check. A contact test sampled 3,853,006 mesh positions and 39,680 woody root limits. No unsupported specimens or exposed leaf bases were detected. The movement test checked 59,215 increments of 7.5 cm downhill and the same number uphill along 474 approaches to the water. It then ran 37 approaches with the player controller and tested flight and landing. The shared atlas matched all 6,560,770 survey codes. The daylight, wind, surface normal and day-to-night checks read pixels from the running scene.

### Render timings

These are Chrome WebGL 2 GPU timings on an NVIDIA GB10. Each pair gives the median and 95th percentile in milliseconds over 81 moving frames. The 480 × 854 touch test uses desktop emulation. Times cover the riverbank draw calls and their local shadows. The shared terrain, district grove, water renderer and rest of the scene have separate costs.

| View | 1920 × 1080 tier 2 | 480 × 854 tier 0 |
|---|---:|---:|
| Waterline | 0.259 / 0.402 | 0.047 / 0.747 |
| Willow bend | 0.137 / 0.200 | 0.049 / 1.330 |
| East bank | 0.035 / 0.092 | 0.009 / 2.490 |
| Above the bridge | 0.010 / 0.059 | 0.007 / 0.029 |

The desktop CPU update measured 0.1 ms median and 0.2 ms at the 95th percentile over 47 camera positions in each view. The profiling loop advances the camera and time with normal progressive reflection updates. The screenshot path requests complete reflections before reading the frame. Compact timings showed wider variation between runs, especially on the east bank. These component timings do not establish a frame rate on a physical phone.

## Reed beds on the north towpath

At the apartment window the visible face of the straight quay spans just 8.2 to 8.8 pixels vertically in a 1920 × 1080 frame. Mortar joints disappear at this distance. The older planting sat mostly above the coping and by the water. Many of the smaller stems disappeared at the last distance threshold. The exposed wall then read as a nearly continuous pale line.

[Thames21’s Lee Navigation study (pp. 42–44)](https://www.thames21.org.uk/wp-content/uploads/2013/06/Thames21-Lee-Nav-Reedbed-Report-web1.pdf#page=43) and [Bridgewater Basin in Manchester](https://www.biomatrixwater.com/wp-content/uploads/2019/03/267-Bridgewater-Basin-Case-Study.pdf#page=2) illustrate irregular reed beds against hard canal walls. The [River Restoration Centre manual](https://www.therrc.co.uk/assets/pdfs/mot/Low-res/1999_Edition_1.pdf#page=34) informed the log and stake construction. [Cork’s River Lee survey plates](https://www.floodinfo.ie/frs/media/filer_public/53/1d/531d9db1-2fdb-4575-8d0a-22db7985bcde/appendix-10a_plates_sheet_2_of_4.pdf#page=18) and [Transport for London’s Silvertown survey](https://content.tfl.gov.uk/peir-appendix-16d-river-wall-survey.pdf#page=35) provided examples of water staining, fenders and ladder hardware. These were visual references only. The new geometry uses the existing oak, steel, gravel and vegetation libraries.

[Thirteen shallow beds](../src/riparian/berms.js) occupy about 924 m² along the old stone edge. The [Wargrave Road case study](https://www.ecrr.org/Portals/27/Wargrave%20Road%2C%20Henley-on-Thames%20Bank%20Protection.pdf#page=2) informed the use of gravel and silt backfill. The two courses here use a total of 252 fitted log sections held by 113 driven stakes. Twelve fenders and two fixed service ladders occupy the gaps. A seeded [planting schedule](../src/riparian/gardens.js) places willowy scrub on higher deposits, reedmace by the water and ivy descending from the coping. The outer reed geometry remains visible across the channel. The structures and planting enter local shadows and screen-space reflections. Reflection detail depends on visibility to the camera.

Staining follows the maintained −2.50 m water level, wake splash and trapped moisture behind the timbers. Water level and erosion are static. The near-horizontal grass above the coping uses the local vertical for texture projection where a wider slope estimate would cross the wall. Survey heights, walking routes, navigation and the water surface are unchanged. The low beds and ladders are scenery.

### Verification

These commands check vessel clearance and capture six views from the development server. Add `COMPACT=1` to repeat the browser checks on tier 0.

```sh
node --test tests/riverpark.test.mjs tests/riparian-channel.test.mjs tests/riparian-timber.test.mjs
TEST=1 RASTER=1 VIEWS=boat,sill,stake,landing,fenders,towpath node scripts/riparian/profile.mjs /tmp/north-bank
```

The smallest conservative clearance estimate was 5.66 m on the west service run. Both tiers passed [triangle and placement tests](../scripts/riparian/shelf.js) covering 5,427 bed nodes, 125 fixtures, all 36 fender packing blocks and 1,352,105 root and stone probes. A separate opaque surface pass at the apartment pose measured 5,993 fully exposed wall pixels before planting and 2,138 after. The longest run of columns exposing at least four wall pixels fell from 226 to 25.

Welding identical positions in the log meshes left open ends only in the stone wall. The shallowest return entered the wall by 115 mm. The shanks and 74 iron collars use 44 sides. The largest circle-to-chord deviation is 0.296 px at 1 m depth with a 58° vertical lens at 1080p. The cut faces have an approximately 5 mm chamfer.

### Contact below the waterline

The [contact pass](../src/view/contact.js) measures the opaque scene. Without a depth correction it prints a dark line where the vertical fill meets the river bottom, even through three metres of water. Separating transmitted and reflected light, direct shadow and contact shading isolated the line to contact shading. Disabling the logs alone left it in place.

The [optical pass](../src/optics/screen.js) reconstructs the endpoint of each ray relative to the cylinder axis. Contact contrast at an opaque point remains at full strength through the first 14 mm below the maintained water level. Below that it falls with the approximate two-way transmission of the water column and reaches zero at 2.2 m. This uses mean water height and the camera depth buffer. Wave displacement and the refracted path to each point can differ. The approximation assumes visible surfaces below −2.50 m are submerged. A dry space below the canal would need its own mask.

The following checks compare the correction with the original contact pass. The browser test temporarily marks the pixels composited by the river shader. Across 17 poses on both tiers, changes beyond the lens filter’s one-pixel neighbourhood remained within one 8-bit step. In the lower half of each control image the Lido pool, garden and street were pixel-identical. The intake basin differed by at most one 8-bit step on desktop and matched on the compact view. All four controls show distant river water through openings.

```sh
node scripts/riparian/occlusion.mjs /tmp/water-contact
COMPACT=1 node scripts/riparian/occlusion.mjs /tmp/water-contact-touch
node scripts/optics/check.mjs
```

### Timing the planted shore

The following are whole-frame GPU times in milliseconds from the same Chrome and GB10 workstation at initial integration, before the final pile, contact and multisampling adjustments. Each value averages two 24-frame medians in reversed comparison order with a small camera shift between frames.

| View | Tier 2 before / after, 1920 × 1080 | Tier 0 before / after, 499 × 1080 |
|---|---:|---:|
| Balcony | 12.00 / 12.07 | 6.72 / 5.72 |
| Boat | 14.48 / 14.79 | 2.58 / 2.52 |
| Among the reed beds | 12.74 / 14.47 | 2.30 / 2.66 |
| Low sun through the beds | 15.01 / 17.32 | — |

The balcony added ten desktop draws and about 1.72 MiB of named geometry and instance buffers, with no new textures. The low-sun close-up exceeds a 60 Hz frame budget. The touch figures use desktop emulation and include queue variation. A forced 16-unit limit passed on both tiers with four desktop samples and two compact samples.

Run the following on the development server to **measure the current version**. These checks replay the balcony sightline and four water views. They count exposed masonry samples before post-processing, and use GPU timer queries where available. The component measurements cover all visible terrain, riverbank and grove shrub, grass and ivy batches. The `full` field uses separate whole-frame queries. For comparisons use the same browser and display hardware and keep other GPU work idle.

```sh
node scripts/riparian/terraces.mjs /tmp/north-profile
COMPACT=1 node scripts/riparian/terraces.mjs /tmp/north-profile-touch
```


### Shading the river bottom

Gravel on the river bottom completely covers the meadow texture. The [soil shader](../src/land/soil.js) now skips the grass and its coarse colour correction where that weight reaches one. It also skips detail normals beyond their last contribution at 129 m. Where no crop rows are present, soil weathering begins at 14 m. The [field pass](../src/land/crops.js) can return early inside that distance. Each change relies on the weight in the physical model. Distance below the water alone was a poor criterion. A trial that simplified deep soil changed the light at some pier edges by up to 130 levels on an 8-bit channel. The ground is sampled in reflections and through partially covered pixels.

In a paired 54-frame test on a GB10 using 1920 × 1080, tier 2 and four samples, median terrain draw times fell from 7.18 to 5.41 ms beside a boat, 7.32 to 6.40 ms at the low-sun reeds and 3.69 to 3.20 ms on the balcony. These numbers cover **only the terrain** in the main camera. Each query pair alternates draw order between the original shading and the reduced sampler count.

For a separate image test, 12 poses and two instants produced 49,766,400 pairs of display pixels. Eight pixels differed by one level in the 8-bit output. A repeated draw with the same shader varied by one level at seven pixels. The compact check at 499 × 1080 produced equal output at all 12,934,080 pairs. These observations are specific to the tested GPU, shader compiler and poses. The test also records pre-exposure differences and repeats the unmodified drawing as a control.

```sh
node --test tests/riverbed.test.mjs
node tests/riverbed.mjs /tmp/soil '{"against":{"old":"full"},"all":true,"phases":[17,22.4],"coverage":true,"maxRMS":0.003,"maxPeak":1}'
node tests/riverbed.mjs /tmp/soil-touch '{"against":{"old":"full"},"all":true,"q":0,"phases":[17,23.1],"coverage":true,"maxRMS":0.003,"maxPeak":1}'
node tests/terrain-cost.mjs '{"against":{"old":"full"},"all":true,"kinds":["base","old"],"frames":54}' /tmp/soil-time.json
```


## West arm of the Tamarind

Look left from the rail in 17D, beyond the tip of the peninsula. A narrow gravel walk winds along the grass shelf between the housing plots and the river, with shorter footpaths down to the shingle. The path passes under the bridge. The steeper sections are informal tracks. All five paths together measure 698.87 m.

[Toni Klemm’s aerial photograph of the Elbe at Dresden](https://upload.wikimedia.org/wikipedia/commons/e/e9/Waldschl%C3%B6sschenbr%C3%BCcke_Dresden_2024_Luftbild_Toni_Klemm_2500px.jpg) shows wide openings in the canopy and an intermittent fringe of grass. [The towpath at Mickten](https://so-lebt-dresden.de/wp-content/uploads/2024/07/Elpe-Pfad-Treidelpfad-1024x768.jpeg) informed the width of the gravel. [The exposed Elbe bed](https://www.meidresden.de/images/Beitragsbilder2026/260119-Elbe-Winter/Elbe-Winter.jpg) informed the changing mix of shingle and soil. The photographs served only as references.

The waterline follows the terrain height. A mask selects the reach where the wet stones meet the grass. At High the mesh retains the native survey interval near this bank. In the opening view, comparison to the height grid reduced the 95th percentile horizontal difference at the waterline from 2.50 to 0.32 m. This interpolation check excludes storage quantization and curvature within a triangle.

The [layout script](../scripts/estate/bank/layout.mjs) fits 51 new willows and planes into empty forest cells. The check traces all 99,429 earlier street segments at their midpoints, tests the joins and samples clearance 36,310 times. It also checks that the existing forest transforms and lamp orientations remain fixed. The added path records take 8 KiB in the street atlas.

```sh
node scripts/estate/bank/layout.mjs --check
node scripts/estate/bank/check.mjs
```

Omit `--check` to regenerate the paths and tree positions.
