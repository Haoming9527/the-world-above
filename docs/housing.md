# Housing along the Express

The [housing schedule](../src/land/estate/housing.js) assigns finishes and
sections to 42 existing leases. This chapter records that first stage,
which kept the storey counts from the [estate survey](estate.md). The
[wharf conversions](wharf.md) now change the upper floors of selected
buildings and add secondary entrances. The original ground footprints,
street entrances and approach levels remain in place.

## What the photographs show

- [The Zürichsee shore](https://www.zuerisee-hauswartungen.ch/Angebote/Unser-Einzugsgebiet)
  shows distinct groups of pale gables, ochre masonry and deep apartment
  fronts across the water. [Risihof by gatto.weber.architekten](https://divisare.com/projects/330325-offizin-a-sarah-gatto-cooperative-housing-risihof-gatto-weber-architekten)
  shows the sharp boundary between white plaster and dark roof planes.
- On [Sonnevilledings’ south view of Immeuble Clarté](https://commons.wikimedia.org/wiki/File:Immeuble_Clart%C3%A9_facade_Sud.jpg)
  the rails continue past several rooms and amber shades stop at different
  heights. In [Joël Tettamanti’s photographs of Riedgraben](https://divisare.com/projects/413443-blattler-dafflon-architekten-joel-tettamanti-wohnsiedlung-riedgraben)
  pale partitions divide the deep openings into smaller groups.
- [New Age Glass at Kentish Town Road](https://newageglass.co.uk/project/clear-alpha-glass-block-walling-project-kenisston-london/)
  shows pressed glass panels held between steel mullions and landing
  channels. The broad highlights shift over individual blocks.
- [EHRET in Rheinfelden](https://www.ehret.com/en/reference/salmenpark-development/)
  shows the guide below a shutter and [Saint-Maur](https://www.ehret.com/en/reference/saint-maur-retirement-home/)
  shows neighbouring shutters in different positions.
  [Leifheit’s dimensions](https://www.leifheit.ch/de-ch/wandtrockner/20207/haengetrockner-classic-25/83046)
  and [the bracket photograph](https://www.mr-bricolage.be/sechoir/38451-sechoir-suspendu-classic-25-leifheit-4006501830463.html)
  informed the small drying racks.

All of the new geometry uses the town’s own profiles and finishes. The
photographs served as visual references and remain with their publishers.

## Building sections

Four buildings gained pitched attics. Eight early lime houses carry 297
pairs of sliding shutters. Each household key positions the same leaves
on the distant wall, at close range and in the local shadow map. At the
market and behind the Express, the upper floors of twelve blocks recede
1.54 or 2.025 metres.
The slabs carry partitions, guards and 109 lowered blinds. Seven stacks
have winter rooms built out
to the outer face. Between sill and rail the minimum clear depth is
1.307 m. On three blocks pressed glass faces the shared landings. The
material model gives porous mortar more wear than ceramic and darkens
the splash course under runoff. This material change also applies to the
other lime, ceramic and brick façades in the town.

A vertical point a distance *y* below a long slab of depth *d* sees the
fraction *y* / √(*y*² + *d*²) of its cosine-weighted upper sky. The shader
averages this over the visible pixel and combines it with the existing
neighbourhood horizon. Each soffit receives reflected light through the
opening above the rail, estimated by integrating the projected solid angle
of that rectangle. Glass rays toward the rail or slab receive a local
return. These are local estimates. Side-wall spill, the top-storey slab
thickness and changes in material reflectance are approximate.

## Reproduction

Run `npm run dev -- --port 5178`. The sensor takes the standard
visitor walk before adding diagnostic passes. The second set of poses
examines details from the street and in flight.

```sh
export WORLD_URL=http://127.0.0.1:5178/
export OUT=../private/estate/housing
node scripts/estate/housing-light.mjs
node scripts/estate/housing-audit.mjs
node scripts/estate/housing-light.mjs --touch --picture
node scripts/estate/housing-shadow.mjs
node scripts/estate/housing-shadow.mjs --touch
node scripts/estate/world.mjs --base "$WORLD_URL" --output "$OUT/district" --views "$(node scripts/estate/housing-poses.mjs)"
node scripts/estate/world.mjs --base "$WORLD_URL" --output "$OUT/detail" --views "$(node scripts/estate/housing-poses.mjs --detail)"
node scripts/estate/world.mjs --base "$WORLD_URL" --output "$OUT/portrait" --views "$(node scripts/estate/housing-poses.mjs --detail)" --touch --width 390 --height 844 --q 0
node scripts/estate/housing-fit.mjs
node scripts/estate/housing-batches.mjs
node scripts/estate/physical.mjs
node scripts/estate/tectonics.mjs
node scripts/estate/roof-checks.mjs
node scripts/estate/bay-budget.mjs
node scripts/estate/fitting-budget.mjs
node scripts/estate/screen-checks.mjs
node scripts/estate/curtain-check.mjs
node scripts/estate/horizon.mjs
node scripts/estate/mirror-check.mjs
```

The fit check compares every doorway with its original dimensions. It follows
contact from the coping to each of the 50 drying rods and 40 cloth
falls. The modeled guard height is at least 1.164 m and clear headroom
at least 2.87 m. The slab and soffit view factors agreed with numerical
integration within 0.000005 for the sampled cases.

The sensor takes a single depth sample per pixel so that every sample
belongs to a single wall. It uses the full scene and the film’s depth
format, including 32-bit float for reversed depth. It measures visible
vertical wall samples from low-rise leases nearer than 1,350 m in
columns 1280–1919, rows 550–880 of the 1920 × 1080 walk. It compares the same samples with
the two window distance blends disabled, with the wall’s sky obstruction
removed and with its ambient multiplier set to one. Values are linear
Rec. 709 luminance before aerial perspective and film. RGBA8 captures use
a channel ceiling of 0.25 and the audit reports the fraction that clip.

The comparison used revision `147d5d8` and the same build with the new
housing, in Chrome on an NVIDIA GB10. For the initial column point
`WORLD_URL` at the earlier build and repeat the first two commands
with a separate `OUT` directory. Both passes saw 151 low-rise leases,
including 11 that gained galleries. A recess can hide part of its own
wall, so the two sets of visible samples differ. Each diagnostic uses exactly the same samples as its own full
render. The last three rows give mean absolute changes in linear Y.

| Frame 307 | Initial buildings | Revised buildings |
| --- | ---: | ---: |
| Visible wall samples | 49,032 | 44,331 |
| Samples at the capture ceiling in any pass | 0.63% | 0.26% |
| Median wall luminance | 0.03250 | 0.02914 |
| 95th percentile wall luminance | 0.06705 | 0.07619 |
| Mean sky obstruction on the 11 gallery blocks | 0.04454 | 0.17680 |
| Disable both distance blends | 0.00044 | 0.00057 |
| Remove the sky obstruction | 0.00211 | 0.00247 |
| Remove the ambient multiplier | 0.00602 | 0.00578 |

At this hour the direct sun multiplier on the walls had a median of
zero and a 95th percentile of 0.00784 in each version. Both distance
blends had median zero. The new recesses deepen the shadows under
diffuse light without changing those blends. Exposure moved by 0.00172 EV. The camera saw
570 draws, up from 568, and submitted 3,696,353 triangles, up 0.47%.

The two extra draws let solid fittings use a smaller shader. The
reflection survey runs before this split. A fitting shares the same
bounds and depth program as the wall carrying it. The packet check
recovered each of 7,619 solids on 441 leases around the Express with
every float unchanged. Compared with the same design in a single
rectangular shader, the desktop walk and all twelve close-up views at
both resolutions matched within one byte value per colour channel.

For a timed comparison, set `OLD_ESTATE` to the `src/land/estate`
directory from revision `147d5d8`. Both browser contexts
use the same terrain, lights and assets. The district test fixture now
passes the land and bridge survey to the sky, roads and river as in the
ordinary build.

```sh
node scripts/estate/culling.mjs --base "$WORLD_URL" --q 2 --report "$OUT/culling2.json"
node scripts/estate/culling.mjs --base "$WORLD_URL" --q 0 --report "$OUT/culling0.json"
node scripts/estate/shadow.mjs --base "$WORLD_URL" --q 2 --count 0 --report "$OUT/shadow2.json"
node scripts/estate/shadow.mjs --base "$WORLD_URL" --q 0 --count 0 --report "$OUT/shadow0.json"
node scripts/estate/stream.mjs --base "$WORLD_URL" --report "$OUT/stream.json"
node scripts/estate/paired.mjs --base "$WORLD_URL" --tiers 2,0 --cut --views "$(node scripts/estate/housing-poses.mjs --bench)" --count 24 --control "$OLD_ESTATE" --output "$OUT/pair"
```

The gallery test compares two adjacent bays on lease 1617 using the
production shadow sampler and the solid castings. At three low sun
angles 15,566 samples passed direct light through the open bay. The
neighbour’s lowered screen blocked the corresponding 15,566 samples.
The rail blocked another 2,064 rays and the slab 4,386. Both tiers
agreed with all predictions outside the filter transition. The test
treats the fritted guards as opaque in the shadow map.

The seven streaming tracks covered 12,096 updates and six changes in
quality without overflow. The 55-view culling check matched every depth
and colour sample on both tiers, 16,758,720 pixels per tier. The roof
hatch check classified all 32,984 sunlit and 7,565 shaded samples as
expected on each tier across seven sun angles.
The touch captures emulate a phone viewport on the same desktop GPU.

The paired run used Chrome with ANGLE OpenGL on the GB10. At each of
nine stations it alternated which context went first, discarded ten
frames and timed 24. The table gives the mean of the nine GPU medians
for the city draw alone. Terrain, trees, shadows and film run outside
the query. Both tiers use the desktop GPU.

| Tier and viewport | Initial | Revised | Revised triangles per view |
| --- | ---: | ---: | ---: |
| 2 at 1920 × 1080 | 2.800 ms | 2.704 ms | 733,148 |
| 0 at 832 × 482 | 0.874 ms | 0.911 ms | 496,627 |

At the opening balcony the times changed from 2.709 to 2.464 ms at
tier 2 and from 0.942 to 0.955 ms at tier 0. The close view of the
winter rooms cost an additional 0.420 and 0.118 ms respectively.
These measurements vary with the workload and driver.
