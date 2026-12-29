# Second Bloom

The pear tree at the Old Seed Garden has flowered again. At the counter, a spray of this year’s blossom stands beside jars from last year’s harvest. It’s 22 April 6341 on Tamarind Quay. Second Bloom has served breakfast here since 6217.

The family at the round table ordered three soft eggs, warm rolls, curds and three teas. One roll is already split and spread with pear butter. Under the sign at the other end of the shop, residents leave rinsed jars for the next pressing. The morning boat will bring them home on 26 April. The dial on the copper tea urn and the Quay Works heat recovery panel both read 92 °C.

## Photographic references

[Hiroki Kawata’s photographs of Fikafabriken by small scale projects](https://www.archdaily.com/914226/fikafabriken-shopping-street-small-scale-projects) informed the height of the pastry trays and their view from the queue. [Raitt Liu’s photographs of White Bird by dongqi Design](https://www.archdaily.com/930560/white-bird-cafe-and-diner-dongqi-architects) guided the dark interior behind slim glazing bars and a bright timber rail.

The return at the corner of the striped valance follows [Mu’s view of Bistro Canaille](https://commons.wikimedia.org/wiki/File:Bistro_Canaille,_rue_Lamartine,_Paris_9.jpg). [La Coulée Verte by bslax28](https://commons.wikimedia.org/wiki/File:La_Coul%C3%A9e_Verte,_42_rue_Traversi%C3%A8re,_75012_Paris,_September_2017.jpg) suggested the streaks below the awning roller and the contrast between the shaded shop and sunlit fruit. [Thomas Oboe Lee’s Bosc pears](https://commons.wikimedia.org/wiki/File:Bosc_pears_in_Rome%27s_farmers_market.jpg) informed the curved neck and speckled skin. [Tetiana Stepanets’s Annecy market](https://commons.wikimedia.org/wiki/File:Fruit_stand_with_peaches_and_lemons_in_Annecy_-_August_2023.jpg) suggested inclined crates and small tilted price cards.

## Placement

Call `await createCafe(assets, finishes(assets.surface))` from [src/cafe/index.js](../src/cafe/index.js). The local storefront faces +Z. Mount at (−13.6, 0.119, −22) with yaw +π/2. The host supplies the floor at local y = 0, outer walls and roof at 3.85 m. The counter is 940 mm high with its serving edge at z = 0.60 m.

* `room` contains the near assembly. Its transparent child `glazing` skips the diffuse bake. One draw approximates reflections from both interfaces of a thin sheet, with no refraction.
* `distant` is a separate five-draw model for distances beyond 52 m. Give it the same transform. It preserves the canopy, sign, tiles and silhouette. Small objects disappear at the switch.
* `blocks` lists the collision boxes as [x, z, width, depth, optional yaw]. The approach down the middle and the walkway running along the counter stay clear.
* `seats`, `staff` and `guest` provide [x, y, z, yaw] poses in metres and radians with +Z forward. All five stool centres are 450 mm high. Tabletops sit at 738 mm. The host supplies people. The meals, displays and service hatch are static.

## Rebuild and physical checks

Install the project npm dependencies and Python 3 with NumPy, SciPy and Pillow with WebP support. Install Debian’s `fonts-urw-base35` or set `URW_FONTS` to the directory of OpenType files. Run from the project directory.

```sh
python3 scripts/cafe/print.py
python3 scripts/cafe/materials.py
node scripts/cafe/stack.mjs
node scripts/cafe/check.mjs
```

The first three commands accept an optional output directory. Comparison builds reproduced the 12 WebP files, print coordinates and fruit placements byte for byte. Both tiers together occupy 1,080,208 bytes of café textures. The [library glaze](library.md) and shared architectural finishes load separately.

The [fruit solver](../scripts/cafe/stack.mjs) settles the upper mandarins against the actual peel meshes. Each bridges three lower fruit with measured gaps of 7–15 µm. The [validation script](../scripts/cafe/check.mjs) checked 755 object pairs by bounds and triangle intersections where needed, plus 103 support contacts. It verified knee clearance, staff headroom, the gauge reading and 546 positions along three walking routes using the visitor collision solver. Both tiers produced the same isolated lighting layout at 41 samples per metre.

## Browser checks and measurements

Start Vite with `npm run dev -- --port 5178` in a second terminal or set `WORLD_URL`. The [browser study](../scripts/cafe/inspect.mjs) can run with direct light alone. For the remaining commands install the [transport baker dependencies](../scripts/transport/README.md).

```sh
node scripts/cafe/inspect.mjs ../work/direct
bash scripts/transport/build.sh ../work/bake
TRANSPORT=../work/bake DENSITY=50 SPP=256 node scripts/cafe/inspect.mjs ../work/cafe --time
mkdir -p ../work/cafe-compact
cp -R ../work/cafe/light ../work/cafe-compact/
TRANSPORT=../work/bake node scripts/cafe/inspect.mjs ../work/cafe-compact --time --cached --compact
```

The fixture captured 19 views per tier, including a 720 × 1440 portrait frame, the staff side, the terrace, both distance models, close details and four times of day. The near model has 118,840 triangles across 1,290 parts. Batching combines them into 23 colour draws and one shadow draw. The far model has 2,848 triangles.

| Tier | Café texture bytes | 8.15 m median | 8.15 m p90 | Empty shell median | 52 m full median | 52 m distant median |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | 930,368 | 0.919 ms | 1.216 ms | 0.454 ms | 0.332 ms | 0.207 ms |
| Compact | 609,798 | 0.836 ms | 1.141 ms | 0.399 ms | 0.325 ms | 0.208 ms |

Chrome 159 on NVIDIA GB10 rendered the isolated shell at 1600 × 1000 with antialiasing, a 3072² shadow map refreshed each frame and a fixed 256² prefiltered reflection probe. The bake used four diffuse bounces, 50 samples per metre and 256 paths per sample. Each timing is the median of three runs of 48 WebGL 2 GPU queries after eight warm-up frames per run. The camera travels 1.2 m per run. The measurements exclude CPU work, probe refresh and the rest of the world. Both tiers ran on desktop hardware.

## Rights and credits

The shop, food, labels, logos and material maps were created for this project. Reference photographs stay outside the published assets. The [architectural](surfaces.md) and [street](fieldmats.md) material catalogues credit the shared CC0 scans. The print atlas uses P052, Nimbus Sans, Nimbus Mono PS, URW Bookman and Z003 from [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts), licensed under AGPL-3 with the font exception. Only rasterized text ships in the website.
