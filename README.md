# The World Above

**Tamarind Quay, Aster VIII · 22 April 6341**

Lian has left you the keys to apartment 17D. The day starts at 06:18. Give the room a moment to wake up. Look for a pear among the breakfast things, then step past the curtains. The small visitor on the balcony has somewhere to be.

To reach the street, turn back through the apartment and take the lift. A trail of dates, names and small brass numbers runs from the apartment to the old orchard. If you catch the first trains, look back at the district from across the river.

[Play on desktop](https://spacecity.world-execute.chatgpt.site/) · [Watch the trailer](https://spacecity.world-execute.chatgpt.site/?trailer) · [Performance](docs/performance.md) · [Review history](docs/review.md) · [4K captures and source recordings](https://github.com/Haoming9527/the-world-above/releases/tag/v1.0.0)

## How Space City was built

I gave Codex one creative brief and used [my Realistic skill](https://github.com/Haoming9527/realistic/tree/783c077a52aa1f14b682fb8d588e2deea53e00af). [Explore the build timeline](https://haoming9527.github.io/the-world-above/) and select **Inputs** to read the brief and all 23 follow-ups through “publish it”. Switch to **All** to follow the code, tests and reviews alongside the conversation.

[Read the GitHub Release](https://github.com/Haoming9527/the-world-above/releases/tag/build-log-2026-12-30) · [Download logs.zip](https://github.com/Haoming9527/the-world-above/releases/download/build-log-2026-12-30/logs.zip)

## Run the world

Phones and tablets start with the lightweight trailer page. Choose **Enter the world** to try the compact renderer and touch controls, or copy the desktop link. The game loads only after you opt in on a handheld. A computer is recommended for the full landscape. The [trailer production guide](tools/trailer/README.md) covers the 4K camera paths and score.

Use Node 24, npm and a desktop browser with hardware-accelerated WebGL 2. In this directory run

```sh
npm ci
npm run dev
```

Open [the local site](http://127.0.0.1:5178/). Reload after editing. Hot replacement is disabled so changes to a shader or simulation cannot leave part of a previous scene in memory. A first visit needs time to load terrain, decompress models, upload textures and compile shaders. Use headphones for the spatial sound. Audio starts after a gesture.

```sh
npm run build
npm run preview
```

Serve the resulting `dist/` at the root of an HTTP or HTTPS origin. The production build is static. It includes the world assets and local fonts. It needs neither a service account nor an external asset host. Opening `index.html` directly as a local file bypasses the required module and asset serving.

## Controls

| Action | Keyboard and mouse | Touchscreen |
|---|---|---|
| Walk, run | W A S D, hold Shift to run | Drag with the left thumb, pull farther to run |
| Look | Drag, or click to capture the pointer and use Esc to release | Drag elsewhere |
| Use or finish | Face the object and press E | Tap the object or its action |
| Call a bicycle | B on clear outdoor ground | Tap the bicycle icon |
| Ride or dismount | Face a parked bicycle and press E. Press E again to stop and get off. | Tap a bicycle or Ride bicycle, then the walking figure to get off |
| Pedal, brake, steer | W, S, A / D. Hold Shift with W to sprint. | Push forward, pull back or steer sideways. Push farther to sprint. |
| Hop, change view, ring the bell | Space, C, R while cycling | Tap the hop, camera or bell control |
| Inspect | Scroll to zoom during a close look | Pinch |
| Teleport | Press M and expand Teleport to choose one of 16 places | Tap Settings, then Teleport and a destination |
| Travel | X changes travel speed, E requests a stop | Use the journey strip |
| Free flight | F to take off or land, Space to rise, Q to descend, Shift for speed, Z for precision | Open options and select Free flight, then use the vertical buttons |
| Sun and clock | T cycles the light, M opens the clock | Tap the time |
| Options | M opens quality, sound, motion and time settings | Tap the settings control |
| Return to 17D | R off the bicycle | Options → Return to 17D |
| Display | V toggles fullscreen where supported, G toggles controls | Tap the fullscreen icon where supported |

On foot you see through the visitor’s eyes. On a bicycle, **C** switches between the handlebars and a following camera. Try the charging racks on Market Avenue, the path through the seed garden or the ascent of Spindle Bridge. [Riding notes](docs/riding.md) cover parking, steering and the controls in detail.

If performance drops, enable adaptive resolution or step down a graphics tier. The full landscape curves around a 2,560 m radius. Ground access is most detailed near Tamarind Quay. Most homes have private interiors. Free flight offers a survey of the full 20.48 km length, including distant regions whose geometry and activity are simulated at a coarser resolution.

## A guide to the source

Use the [field guide](docs/index.md) to look up an individual room, street, object or rendering technique.

- [Engineering](docs/engineering.md) and [photographic references](docs/photography.md) explain the rotating frame, light, weather and visual direction.
- [main.js](src/main.js) assembles the world. [space.js](src/base/space.js) converts rim arc, height and axial distance to Cartesian coordinates. Position and altitude are in metres, time intervals in seconds, angles in radians. The local clock uses decimal hours.
- [The bed](docs/bed.md), [breakfast](docs/breakfast.md), [the field cupboard](docs/arrival.md), [the chair](docs/chaircast.md), [the indoor tree](docs/botany.md), [sliding doors](docs/roller.md) and [the sparrow](docs/visitor.md) describe the first room.
- [Survey](scripts/geography/README.md), [buildings](docs/estate.md), [curtain walls](docs/curtain-wall.md), [the market and gardens](docs/strand.md), [forest](docs/forest.md), [farms](docs/cultivation.md), [bridges and streets](docs/ways.md), [public ways](docs/network.md), [rail](docs/railtime.md) and [river](docs/river.md) describe the landscape.
- [People](docs/residents.md), [street activity](docs/citylife.md), [the seed garden](docs/orchard.md), [the lido](docs/lido.md) and [sound](docs/audio.md) include optional discoveries.
- [Diffuse light baker](scripts/transport/README.md), [indoor light](docs/room-light.md), [outdoor light](docs/peninsula.md), [the landing](docs/harbour.md), [the service decks](scripts/sky/condition.md), [the lens](docs/optics.md), [terrain visibility](docs/terrain.md), [loading and first visits](docs/preflight.md), [compact textures](scripts/portable/README.md), [air](docs/air.md) and [clouds](docs/clouds.md) cover rendering and its approximations.
- [Assets and credits](docs/credits.md) provides rebuild order, cache instructions, source manifests and licenses. The generated assets needed to run are in `public/`. Python, native code and the larger upstream source caches are only needed to regenerate specific assets or run their specialist tests. Do that work in a separate copy.

## Check a build

Run `npm run verify` for the source tests, spatial audio tests, physical checks, asset notices and production build. The independent mechanics check uses Python 3.10 or later. To run just the checks separately, use

```sh
npm test
python3 tests/engineering.py
python3 scripts/credits/build.py --check
```

After building, `npm run test:browser` opens the production build in fresh browser sessions for keyboard and touchscreen computer journeys. It writes to `../scratch/visits` by default. To capture the four 3840 × 2160 photographs from the same build, use `npm run photos -- ../Photographs`. These commands use Playwright Core with Chrome at `/usr/bin/google-chrome`. Export `CHROME` for a different executable.

Run `node tests/phone.mjs chromium` or `node tests/phone.mjs webkit` to check the phone invitation, recovery URLs, copy button, rotation, playback and seeking. Use an engine with H.264 and AAC decoding.

The [performance route](tests/circuit.json) uses real animation frames, the default quality selection and adaptive resolution. Keep the local display active. Run two or more trials in separate folders for a combined profile. To test a hosted build, export `WORLD_URL` with a trailing slash before running the same commands.

```sh
node tests/playback.mjs ../scratch/first "$(cat tests/circuit.json)"
node tests/playback.mjs ../scratch/second "$(cat tests/circuit.json)"
node tests/playback-report.mjs ../scratch/first ../scratch/second
```

To test individual interactions during development, leave the development server running and run the commands below in a second terminal. Touch checks use emulated browser input.

```sh
node tests/interface.mjs
node tests/garden.mjs
node tests/garden.mjs --touch
node tests/reply.mjs
node tests/reply.mjs --touch
```

`node tests/cross-axis.mjs` uses keyboard flight to cross the core and return home. `node tests/release-assets.mjs` checks the deployed bytes of every distribution file on a local production preview. Supply `WORLD_URL` to either command to check a served build.

[Cross-browser checks](docs/browsers.md) cover Firefox, Chrome, WebKit, glass at normal incidence and devices without floating-point colour attachments. The location chapters describe more specific checks. Some scripts write measurements to a sibling directory or launch a separate production preview. Keep these outside the published folder.

Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo. Keep this attribution with exported views. See [Sources and licenses](public/credits.html) for incorporated works and notices.
