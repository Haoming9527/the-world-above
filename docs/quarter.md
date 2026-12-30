# Walking Tamarind Terrace

The old passengers’ arcade leads out between the station piers. Cross the open market to follow the ferry crowd or take the mews up to Pine Prospect. The covered threshold changes from timber to clay, then stone. At a crossing the pavers continue but the drain breaks for the dropped kerb. Five enamel maps by the arcade, ferry landing, Swift, the gardens and the baths share a survey. A pin set into each one marks that board's physical position.

## Survey

`src/quarter/address.js` holds 36 plots. Streets, stoops, access ramps and the camera collision surface use intrinsic distance around the rim and longitudinal station. A house has a tangent floor, so even at the same nominal height its step needs a short fitted transition back to curved paving. The joining test samples both edges. It also checks the three sculpture approaches and the four bath ramps.

The side streets have a small crossfall. A pair of 14 mm open slots follows each of 54 streets. The combined length is 5,125.44 m. The section includes the invert and separate kerb and paving faces. The gradient and invert tests run on the same sampled profile used by the street builder. The woodland walks have irregular gravel margins and eleven surveyed soil mounds. The compact height texture receives the same elevations as the CPU surface. The test verifies that the mounds leave the paving shoulders clear.

The lighting survey sets out 73 additional lanterns at heights of 3.302, 3.857 and 4.422 metres. The script tests both sides of the walk at successive offsets of 319 mm, checking crossing strips, fixtures and 374 tree locations. After placement, it projects the point of suspension back onto the sloping pavement. The pole foot and overhanging light must both have support. The plates for warm artificial light are described in [outdoor illumination](peninsula.md).

## Pear Court

Near the east end of the pear row, a short brick walk leads from The Long Garden to the courtyard shared by South Steps and Chestnut. Take the shaded turn to a seat under the tree. The small roof across the lane shelters a cycle rack and a drinking tap. From here a stone path rises to the angled stoop of Another Spring. The enamel maps draw these walks from the same survey as the pavement.

The setting out takes cues from [Mikkel Eye’s aerial photograph of the Courtyard of the Future, page 12](https://www.landskabsarkitekter.dk/wp-content/uploads/2022/03/Circular-economy-in-landscape-architecture.pdf#page=12). Its short service bays face the footpath, and the planted edges step back at crossings. The fired clay, dark timber and grouped perennial planting draw on [1:1 Landskab’s Carlsberg City District 16](https://www.1til1landskab.dk/en/project/carlsberg-city-district-16). These are study references. The scene uses the project’s own paving, timber, steel and plant assets.

## Rebuild and verification

Run from the application root. The Python utilities require Shapely, NumPy and Pillow. `lighting.py` reads `scripts/quarter/fixtures.json.gz`, the geometry-only survey of 2,504 fixed obstacles in the working height band and the trees, taken before fitting these lanterns. Running it emits the 73 installed rows of `src/quarter/lanterns.js` exactly. For a changed plan, collect a new survey before placing the lamps and pass its JSON path as the first argument.

```sh
D=../scratch/streets
mkdir -p "$D"
node --test tests/quarter.test.mjs tests/pear-court.test.mjs
python3 scripts/quarter/clear.py "$D"
python3 scripts/quarter/collisions.py
python3 scripts/quarter/lighting.py > "$D/lanterns.txt"
node scripts/quarter/site.mjs "$D"
node tests/wayfinder.mjs "$D/maps"
node tests/wayfinder.mjs "$D/phone" --touch
node tests/pear-court.mjs
node tests/pear-court.mjs --touch
```

The last five commands use the running server. The Pear Court test compares the drawn pavement with the collision floor by radial intersection, then walks the route in both walking and running modes and tries the seat and tap on desktop and mobile. The geometric plan utilities report overlaps of bounding shapes for inspection. The seat parts at the four raised benches share their own footprint. The gallery sits on a floor registered by the adjoining survey. Verify the actual floor with the browser. [People on the way to work](citylife.md) explains the moving clearance tests and seat reservations.

