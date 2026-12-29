# The World Above · Public ways

The two railways, nine bridges and connecting streets use the same measured ground as the rest of Tamarind. The express follows the valley along the spin axis. The local train climbs through the terraces, crosses the ceiling of the habitat and returns through the western districts. The greenways reuse selected freight alignments. Retain **©swisstopo** with the survey derivatives. The [geography guide](../scripts/geography/README.md) lists the SWISSIMAGE, swissTLM3D and swissALTI3D sources and [open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices).

## Coordinates

Network points use **[s, z, h]** in metres. Convert to world coordinates with `toXYZ(s, h, z)`. Positive s follows the circumference toward the right when facing the dawn endcap. Positive h points toward the axle. Increasing z runs toward the opposite endcap. A displacement ds at height h covers a physical distance of ds × (1 − h/2560). Account for this contraction when advancing a vehicle, especially on the opposite ridge.

The 740,615 bytes in `public/network/` have four independent readers.

| File | Contents |
| --- | --- |
| `express.json` | Open rail centreline running from z −10240 to +10240, six boarding sites and reserved building IDs |
| `rim.json` | Closed rail centreline, nine boarding sites, two bores and reserved building IDs |
| `bridges.json` | Nine crossing surfaces including the East transfer court and exit ramp |
| `streets.bin` | 20,319 strips, 78,042 control points, 2,749.94 km of plan length |

## Railways

Both rail files contain `points`, `stations` and `exclude`. Height is rail top. The station point is exactly `points[index]`. Each station carries an `id`, `point`, `index`, `length` and `tangent`. Tangents are unit [ds, dz] vectors in the unrolled plan, in increasing travel order. The station extends 57.5 m either way on a straight and level alignment. The walking surface is 1.10 m above the rail. At the highest stop the 115 m plan length gives 109.715 m of actual platform, enough for five 18 m cars.

The express samples z at intervals of 8 m or less. The local railway samples actual travel at intervals of 7 m or less. For uninterrupted interpolation, its s increases from 4 to 4 + 2π × 2560. The last point repeats the first in space. Drop one duplicate for a cyclic spline, and advance s by one full period after each circuit. For buildings, entrances and survey lookups, reduce s into [−π × 2560, +π × 2560). The table uses these reduced positions.

The last column marks the ground connection for a lift. Ordinary connections are 16.07 m from the centre along the normal [−dz, ds], rounded to the street grid. The elevations include the 8 cm paving allowance. Both East platforms share the transfer court. Tamarind has its own authored entrance.

| Line | ID | Index | Rail centre [s, z, h] | Ground connection [s, z, h] |
| --- | --- | ---: | --- | --- |
| Express | north | 93 | [569.399, −9510, 17.5] | [553.67, −9506.67, 1.71] |
| Express | mills | 753 | [−77.554, −4250, 16.5] | [−93.33, −4247.33, 1.22] |
| Express | east | 1285 | [513, −15.48046, 21.5] | [497.20123, −12.57494, 3.75] |
| Express | orchard | 1623 | [96.76, 2670, 17.5] | [80.67, 2669, 0.51] |
| Express | terrace | 2141 | [335.094, 6800, 18] | [319, 6801.67, 5.07] |
| Express | south | 2415 | [687.392, 8975, 17.5] | [673.67, 8983.33, 1.17] |
| Local | tamarind | 0 | [4, −48, 9] | Authored street entrance |
| Local | east | 66 | [449, −36.247, 9] | East transfer court |
| Local | orchards | 364 | [1780, −1431.2, 34.5] | [1784.33, −1415.67, 20.89] |
| Local | market | 595 | [3240, −984, 32] | [3235, −968.67, 21.38] |
| Local | silk | 830 | [4790, −1400.5, 31.5] | [4789.33, −1384.33, 20.98] |
| Local | fields | 1088 | [6190, −379.9, 38] | [6189.33, −364, 27.38] |
| Local | quarry | 1997 | [−3600, 1234.2, 120] | [−3597.67, 1250, 109.08] |
| Local | groves | 2157 | [−2500, 919.8, 79.5] | [−2494.67, 935, 68.50] |
| Local | harbor | 2414 | [−910, 126.4, 20] | [−909, 142.33, 2.51] |

Each `exclude` array gives zero-based indices into `geography/homes.bin`. Omit those indices from both geometry and collisions while keeping all other indices stable. The model reserves 7.5 m on either side of the track and 16.5 m either side of station approaches over 123 m. The express reserves 11 surveyed footprints and the local line reserves 120.

### Tunnels

The local line spends its first 515 m above ground. Each entry in `tunnels` gives inclusive point indices `start`, `end` and `inside`. The two indices in `inside` bound the fully covered part. Clip or excavate the ground from `start` to the first covered index and from the last covered index to `end`. Extend the lining over both cuts. The envelope spans 14 m across and 9.5 m vertically, from 2 m below the rail to 7.5 m above. All stations are in daylight.

| Bore | Start to end | Covered core | Length including approaches | Minimum earth above covered crown |
| --- | --- | --- | ---: | ---: |
| orchard | 77–285 | 84–252 | 1,455.47 m | 0.82 m |
| ridge | 1263–1973 | 1282–1962 | 4,969.63 m | 1.19 m |

## Tamarind and East

Each bridge entry contains `id`, `width`, `points`, `depth`, `span` and `exclude`. Width is full deck width. The points give the finished walking surface. The two `span` indices delimit a level opening with no supports, 70 to 107 m wide. The deck is at h 5.4 m. With 1.65 m of structure, ferries have 6.25 m clear above the h −2.5 m water surface. At the banks the embankment may cover the edges of the final approach as it merges with the road.

For the East crossing, measure distance t along [0.983506149, −0.1808746941] from [300.5, 23.6]. The pedestrian deck is 8.6 m wide. The axis of the local rail runs parallel, 32 m to its north. The local and express tracks meet in plan at [507.212, −46.953] with 12.5 m of vertical separation. Allowing 2 m below the upper rail for structure and 7.5 m above the lower rail for the train leaves 3 m for services. A 2 m lower deck leaves 3.25 m above the exit ramp.

| Location | Clear interval and connection |
| --- | --- |
| West landing | t −160 to −156, h 0.08. The first point is [143.13902, 52.53995, 0.08] |
| Waterway | Leave t −35 to +35 free of piers. Under the nearby local rail, leave s 266 to 336 open, including points 39–48. This track crosses the canal at [298.468, −14.364] |
| East court | t 184 to 200 at h 3.75. Put the transfer lift on the west side of the express. Platform elevations are 10.10 and 22.60 |
| North exit | Break the north parapet at t 191.5 to 194.5. Follow `east.ramp`, a 3 m wide step-free exit from [489.59319, −15.24284, 3.75] to [485.2522, −38.84699, 3.16856]. Its maximum grade is 4.154% |
| West sidewalk | Width 4 m. Keep s −252 to −224 and z −50 to −46 clear at grade. Its centre meets the quarter at [−224, −48, 0]. Avoid rail posts in the approach from s −284 to −221 |
| South sidewalk | Width 4 m. Keep s 2 to 6 and z 152 to 180 clear at grade. Its centre meets the quarter at [4, 152, 0] |
| North sidewalk | Width 4 m. Keep s 80.667 to 84.667 and z −365 to −350 clear. At s 82.667, z −350 the ground is at h 0.067 and the bridge threshold is at h 0.147 |

## Streets

Read consecutive little-endian records until the end of `streets.bin`. Each starts with a two-byte unsigned point count, one byte of full width in decimetres and a one-byte type. Types 0, 1, 2 and 3 denote a footpath, street, converted greenway and connector. Every point consists of three signed 16-bit values. Divide s and z by 3, and h by 10. The anchor heights are sampled ground, useful for spatial indexing.

The [street renderer](ways.md) follows the actual terrain between anchors, including the slopes of both shoulders. Each road decal reuses the terrain vertices and matches their depth exactly. Walking follows `survey.height(s,z)`. The 8 cm allowance at the ends of bridge decks belongs to the structure. The three Tamarind sidewalks have no raised kerbs.

The graph has 57,723 segments. Its two bank networks become one connected walking graph through the eight regional bridges. The remaining East crossing connects through Tamarind's authored streets. All leaf nodes coincide with authored gates. After coordinate rounding, the closest ribbon edge remains 0.31 m from a surveyed footprint and 9.18 m from a portal centreline. Maximum measured local grade is 17.23% for paved roads and greenways, and 36.24% on steep trails. These are simulation measurements. The design does not establish transport safety, structural capacity or universal accessibility.

## Regeneration and tests

The [network generator](../scripts/network/generate.py) runs offline once its Python dependencies are installed. It reads the shipped geography and a 632,093-byte compressed source snapshot in `scripts/network/alignments.json.gz`. That snapshot holds the five planning tables generated by [transport.py](../scripts/geography/transport.py). The solver fits cubic curves to survey and alignment controls with explicit bounds on horizontal curvature, vertical curvature and gradient. It fixes station tangents before fitting transitions.

Run these commands from the application root with Python 3.11 or a compatible interpreter.

```sh
python3 -m venv .network-venv
.network-venv/bin/python -m pip install -r scripts/network/requirements.txt
.network-venv/bin/python scripts/network/check.py
.network-venv/bin/python scripts/network/test_faults.py -v
.network-venv/bin/python scripts/network/generate.py --work ../private/network-rebuild
```

The last command writes the four runtime files to `network/output/` within the chosen folder, plus `network/checks.json`, `network/gates.json` and two vegetation masks. Add `--install public/network` to replace the four browser assets after validation. After changing the geography, use `--plans PATH/TO/transport` with the same generator. Add `--snapshot` to replace the compressed source tables. The masks `clearance.npy` and `clearance-structures.npy` are 8192² unsigned-byte rasters on the cell-centred albedo grid. Occupied cells are 255. Both masks include a 2 m margin for furniture and shoulders.

[The checker](../scripts/network/check.py) measures the decoded assets. It checks the cylinder seam, station straightness and levels, footprint reservations, terrain clearances, crown cover, deck grades, navigation openings, binary geometry, shore margins, tunnel cuts and graph connectivity. A separate set of six tests confirms that the checker rejects a raised rail, a bent station track, an omitted building reservation, a mismatched cylinder seam, an exposed tunnel roof and a deck blocking the ferry channel.

| Quantity | Express | Local |
| --- | ---: | ---: |
| Travel | 21,244.44 m | 17,733.16 m |
| Maximum grade | 3.196% | 4.565% |
| Minimum horizontal radius | 317.37 m | 182.80 m |
| Minimum vertical radius | 1,453.70 m | 1,030.39 m |
| Minimum open rail clearance over the surveyed section | 12.38 m | 4.14 m |

The measurements use the exported polylines and a half-metre sampling interval across the detailed survey. Terrain clearance uses 29 lateral probes over a 10 m section on the express and 14 m on the local line. The narrowest local clearance occurs near a tunnel transition. The placement tests concern these alignments. Rendering, individual supports and train motion are handled separately.
