# North Strand from Spindle Bridge to the Express

## Street plan

The bridge spreads into a stone landing between the cycle shelter and the jetty. One arm follows the river. The other crosses the green and turns up the avenue. The inn, grocer, sail loft and bookshop each have a wider apron where the route turns. The inn keeps brick around its outdoor tables. Brick and flagstones meet the lighter main walk at different angles as the frontage turns with the bank.

The second route leads to the mews, the lower stair and the switchback below the Express. A separate upper path joins the head of the stairs. The paths pick up 13 residential doorways in their own house frames. The 22 new named runs sum to 559.4 m including shared stretches. They preserve the existing walls, steps, gate openings and traffic lanes.

The three benches in the rail cutting have 21 stretches of pitched stone. They follow the steeper exposed faces between levels, leaving gaps at trees, service entrances and gardens. The lower courses contain 194 individual limestone keys bedded into the slope. Nine iron catchpits line up with the existing downpipes. Three pipe boots needed extensions on the downhill side. These fit within the existing 159 mm collision radius.

## Photographic references

- [ASPECT Studios, Caulfield to Dandenong Railway and Linear Park](https://www.aspect-studios.com/projects/caulfield-to-dandenong-railway-linear-park) informed the contrast between large stone drainage beds, planted strips and smooth public paths beneath the spans.
- [TGP, Drehbrückenplatz](https://landezine.com/the-drehbruckenplatz-by-tgp/) shows the paving widening into a gathering place beside a bridge. [AJ Landskap, Henriksdalshamnen](https://landezine.com/henriksdalsamnen/) and [Kjellander Sjöberg, Fredriksdal](https://kjellandersjoberg.se/en/projects/project/fredriksdal-2/) informed the changing depth of the courts, tree wells and margins along the quay.
- [Granite paving at Central Wharf](https://www.landscapeperformance.org/sites/default/files/styles/lightbox/public/Central%20Wharf-Granite%20Pavers.jpg?itok=U3oU8x2o) and the [Kapana slot drain](https://www.aco.pl/fileadmin/standard/aco-pl/images/Slotdrain/csm_Kapana_SlotDrain3_6cbc0e50bbref.png?fileVersion=1501071621) show the width and recess of a drainage line between paving courses.

These images served as visual references only. The site ships original geometry and uses the existing terrain scans and their project credits.

## Construction

The source is in `src/land/estate/yards/strand/`. See [the original district](strand.md) and [landing stages](strand-terraces.md) for the earlier surveys and measurements.

- `terraces.js` and `scarp.js` work in intrinsic metres along the cylinder. The latter uses the same diagonal survey as the maintenance walk. The plans supply walkable surface registrations and understory exclusions. The rock faces follow the actual grade. Their floor remains the terrain.
- `page.js` packs signed margins, stone type, wear, local sky exposure and well positions into the existing parcel texture. Each occupied 8 m cell has 23 × 23 samples. Adjacent cells share identical edge values. The two 24-bit words reserve one bit for pitched ground and six for shade. Gravel stops at newly laid slabs and bricks.
- `field.js` and `mineral.js` shade the existing ground triangles. Slabs, basalt flags and brick have different course dimensions. Differential filtering reduces fine joints and rough stone relief as the projected footprint grows. Pitched faces use the cliff scan, displaced cell boundaries and recessed joints. The surface uses the local sun, sky, shadows, traffic wear and wetness, with a GGX direct reflection term and a fitted sky response. Only the keyed courses, drain bodies and fittings add geometry.
- `drainage.js` fits each casting to the local gradients on the shell. The contact plane is the radial intercept with that instance. The 38 slot sections follow the actual width changes in the bridge joint. Each catchpit has a buried box, four edges and open bars. The buried system is implied. No fluid flow is simulated.

In the isolated Strand build, the register grew from 510 to 882 occupied cells and from 2,629,484 to 3,824,684 bytes including alignment. It holds 874 plan records and 1,621 shadow references. The fittings raise the inventory from 4,409 to 4,885 parts and from 32 to 34 instance groups. They follow the existing close detail policy. There is no extra ground draw, texture sampler or shadow map.

## Reproduction

The support table comes from the running line's surveyed station frames and collision register. Regenerate after an alignment change with `node scripts/estate/strand/supports.mjs --write`. The check without that switch tests exact reproduction.

Run the following from the project directory with a development server at `WORLD_URL`. The inventory uses development modules to record planted stems. Set `OUT` to an empty scratch directory.

```sh
export WORLD_URL=http://127.0.0.1:5178/
unset OUT
export VIEWS=loggia,spindle,foot,throat,market,bay,studio,easternGate,express,inlet,inlet2,coating,backStreet,workyard,glow
for check in supports layout atlas project mooring
do
  node scripts/estate/strand/$check.mjs
done
for check in survey nursery clearance
do
  node scripts/estate/strand/$check.mjs --check
done
export OUT=../private/strand-cut
node scripts/estate/strand/watch.mjs --inventory --links --tables --areas
SITES="$OUT/input.json" node scripts/estate/strand/corridor.mjs --check
SITES="$OUT/input.json" node scripts/estate/strand/drainage.mjs
OUT="$OUT/compact" node scripts/estate/strand/watch.mjs --touch --inventory --links --tables --areas
```

The isolated checks found zero mismatches in 35,075 shared chart sample pairs. Across 13,175 exposed margin probes the 95th percentile reconstruction error was 22.5 mm and the largest was 172 mm. The route check covered 72 itineraries and 139,506 probes, including continuous walks of 247 m to a villa and 314 m to the lower stairs. All 30 table approaches remained accessible. The separate static obstacle sweep covered 1,035,125 probes.

A 13 × 13 grid on each of 241 castings checks the contact plane against the terrain and verifies burial. Maximum rises above ground were 20.2 mm for the slots, 44.4 mm for the catchpits and 64.1 mm for keys on sloping faces. The test also inspects emitted post extents, checks sleeve overlaps and cross-checks plant centres against the surface plan.
