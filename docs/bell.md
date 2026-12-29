# Shinseiki

A cast iron wind bell hangs under the loggia on the left of the sliding doors. The paper carries a sprig of Asian pear blossom, a vermilion sun and a small carved sprout mark. A visitor can touch the bell with E or tap it on a touchscreen. An ordinary gust can sound it too.

## Placement and movement

[The assembly](../src/bell/index.js) is in metres. Place the root at `[-2.21, 2.8335, -5.215]` in the home group, with positive Y up. The eye plate sits flush under one board. The clapper rests 480 mm below the plate. The casting is 56.5 mm across, with a machined 48 mm opening. The paper measures 44 × 223 mm. The thread passes through the punched header and a rolled brass eyelet.

`createBell(assets, m)` returns `room`, the live local vector `clapper`, `strike()`, `update(t, dt, wind = 1)` and the individual `parts` used in the geometry tests. Use seconds for both clock arguments. A touch gives the brass a sideways impulse. An audible collision returns a strength from 0 to 1, with zero in other frames. The audio source follows the centre of the clapper. A zero time step holds all geometry still. The wind multiplier is limited to 0–1.5. Integration caps an interrupted frame at 150 ms.

The [motion model](../src/bell/motion.js) couples the upper line, the clapper and the paper through three angular coordinates. It uses the local gravity at deck 17, wind drag relative to the moving paper, the mass and inertia of the casting and a collision impulse at either wall of the bore. Substeps are at most 1/360 second. The body and striker swing in one vertical plane. The lower line can twist. The [paper](../src/bell/paper.js) bends by integrating a changing tangent along its centreline while holding the reinforced header in place. The sheet is a two-sided scattering surface with a flexible lower part. The wind is a deterministic local gust model. The calculation assumes taut lines and approximates flutter visually.

The [iron shader](../src/bell/iron.js) varies polish on the exposed edges and two patches touched by the clapper. The relief comes from a periodic height field. Each inner ring receives a visibility factor from 384 samples of the hemisphere facing into the bell. The direct light calculation tests the moving lip against the incident ray for the inner wall and brass. In the first dawn render the general shadow map let daylight through the thin wall. A 15 × 15 pixel sample in the inner left wall fell from 114.9 to 11.3 in display luma after the fix. The lit outer lower rim held at 100.1 to 100.5 on the same 0–255 scale. The comparison used the `bronze` view below, centred at pixels (468, 760) and (954, 691).

## Photographic references and credits

* [Iwachu](https://iwachu.co.jp/en/products/27022) shows a turned lip with a narrow highlight, an oxidized finish, a top knot and a brass eyelet. These informed the rolled edge, restrained green cast and the cord through the paper.
* [TENZO](https://shoptenzo.com/products/cast-iron-wind-bell) shows how a rounded tongue projects just below the lip, with a short tail on the lower knot. The brass can catch the sun below the darker interior.
* [EarthenArchive’s Fuurin Kai](https://www.earthenarchive.com/products/japanese-nambu-cast-iron-wind-chimes-fuurin-kai) shows the fine grain that emerges under grazing light and the difference in thickness between the upper and lower lines.
* The [bronze casting study](https://mdigman.com/portfolio/fuurin.html) documents the parts of the instrument and the load path from paper to tongue.
* [Red Butte Garden’s Shinseiki pear photographs](https://redbuttegarden.org/plants/species/343/) informed the clustered white flowers, dark red stamens and new leaves.

These sources were used for observation. All geometry, the print and the cast surface detail are original to this project and are delivered under the project’s terms. No photographic pixels, borrowed models or fonts are included in these assets. The shared [audio credits](audio.md) and [architectural surface credits](surfaces.md) cover the room.

## Rebuild and check

Run from the application directory with the existing Node dependencies. The two WebP files in `public/bell` total 119,018 bytes. The [drawing code](../scripts/bell/ink.js) uses a deterministic seed. A separate rebuild reproduced both files byte for byte on the tested machine. The build accepts an optional output directory. Set `CHROME` if the browser is outside `/usr/bin/google-chrome`.

```sh
node scripts/bell/build.mjs
node scripts/bell/check.mjs
```

The plate is static. Moving it or changing its shape requires a fresh room light bake. The seven moving meshes are excluded from the bake and use the room’s light probes. The checks cover 3,440 static triangles and 14,468 moving triangles. The geometry test uses the actual loggia and bell.

| Check | Measured result |
|---|---|
| Upward rays from top plate to board | 114 contacts within 1 µm |
| Cast mass at an assumed 7,150 kg/m³ | 210.4 g |
| Rest clearance from bead to iron | 14.00 mm |
| Thread clearance from paper around the opening | 0.442 mm |
| 4,320 animated frames at wind 1.5 with repeated taps | Lowest paper edge 2.025 m above the deck, clapper penetration below 1 µm |
| Maximum centreline length change | Under 0.01 µm |
| 200 seconds at standard wind, 15–120 Hz | 18 audible impacts at each tested rate, first at 6.19 s |
| Same duration starting in still air | No impacts |
| 60,000 manual tap trials across five wind settings | All contacted within 83.4 ms at 60 Hz |

For the browser test, use the application with its matching lightmaps on port 5178 or set `WORLD_URL`. Keep diagnostic captures outside the site. The test requires the running build’s `window.app` diagnostics.

```sh
node scripts/bell/optics.mjs ../work/bell
node scripts/bell/optics.mjs ../work/bell-touch --compact
```

Hardware WebGL 2 in Chrome on an NVIDIA GB10 exercised the native application at 1360 × 1080 and 720 × 1280. The latter used desktop touch emulation and the compact quality setting. Keyboard E and a touchscreen tap both triggered the audio mixer 33.3 ms after the input at the actual clapper position. Median wall time per animation update was 0.072 ms and 0.064 ms respectively over eleven batches of 600 updates. These timings cover the CPU motion and deforming mesh work alone. They exclude rendering and audio, and the compact result is from emulation.
