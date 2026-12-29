# Rooms beyond the glass

At Tamarind Court a ladder rests against the bindery shelves, the tea counter keeps a copper-coloured kettle at the window and a row of labelled seed drawers faces the afternoon light. Upstairs the rooms range from a vacant flat to a long dining room, a screened sleeping space and a drawing studio.

These are **exterior views into closed units**. The shader traces inwards from a real opening on a building. Side walls, the ceiling, furniture and planting occlude one another and exhibit different parallax as the observer moves. The inhabited apartment, lift and open gallery have their own walkable geometry. The projected neighbouring rooms have no walkable volume behind the masonry.

## Construction

- Twelve residential plans range from 3.13 to 6.741 m deep before fitting. Four taller arcade plans sit back to back, leaving clearance for a spine wall. The balcony opening is 4.21 × 2.848 m with a 27 mm threshold. The arcade opening is 3.058 × 3.31 m with a 933 mm sill.
- The packed geometry has 428 independently mapped surfaces and 436 smaller analytic parts. These include tapered chair legs, bending kettle handles, small vases and the ladder. Pots, rosettes, flowering heads, paper lanterns, angular shades and strip lights use separate intersection tests. Book spines, wall prints, cupboard details and material finishes live on their own supporting surfaces.
- A second intersection behind the glazing places the linen, roller or slats. A Venetian blind integrates the projected opaque width over a pixel. The same treatment attenuates the direct sun projected onto the floor and rear surfaces.
- The [diffuse transport solver](../scripts/transport/README.md) sampled 2,760,928 texels with 2,048 paths each and three diffuse bounces. It traces the physical aperture, fixed contents and actual area-emitting surfaces. The lamp, sky and average indirect return from two solar directions are packed separately. The shader computes the direct solar footprint and its visibility at the current angle.
- Small features fade into the surface behind them as the pixel footprint grows. Below roughly four pixels across an opening the shader uses the measured appearance of each room plus the projected area of its light. At subpixel scale it converges to population averages. This limits distant shimmer.
- Window light is an approximation. The bake uses the mean diffuse reflectance of each bouncing surface. The small objects receive analytic local light. The shader scales the mean indirect response of two solar angles by current flux and incidence. The plan library is finite. Opposite wings can share layouts.

## Using the shader

Import `loadWindows` and the GLSL string `windowGLSL` from [src/windows/index.js](../src/windows/index.js). Add the three uniforms returned by `await loadWindows(depot)` once to the relevant façade material. The [tenancy hook](../src/quay/tenancy.js) shows the complete integration.

```glsl
vec3 interior = behindWindow(uv01, openingMetres, eyeLocalMetres,
                             sky, sunPower, sunLocalUnit, night,
                             seed, pixelMetres, vec2(sillMetres, unitType));
```

Use a right-handed frame seen from outside with X right, Y up and Z pointing out of the building. The eye vector starts at the pane and ends at the camera. Keep its length in metres. Supply the direction towards the light, sky radiance and externally shadowed solar irradiance, all before exposure. The scalar cosine overload has no azimuth and therefore omits the directional patch. The caller supplies front reflection, glass absorption, edge deposits, air and display response.

Compute `pixelMetres` from the derivatives of aperture coordinates before branching on coverage. Use one stable seed per opening across all its mullions. Omitting the footprint enables a distance estimate. The last pair is optional with the vector and footprint overload. Its second component selects a use.

| Value | Use |
| --- | --- |
| 0 | Residential plan |
| 1 | Automatic arcade assignment |
| 2 | Tea counter |
| 3 | Seed exchange |
| 4 | Bindery |
| 5 | Ceramic gallery |

## Rebuild and verify

Run from the project root with Python 3.10 or newer, NumPy, Pillow and OpenCV. The source finishes are bundled in `public/surfaces`. The default build uses the project's CPU solver and a C++17 compiler with OpenMP. The optional CUDA or OptiX build is documented in the [solver guide](../scripts/transport/README.md).

```sh
python3 scripts/windows/bake.py --spp 2048
python3 scripts/windows/check.py
PYTHON=python3 CHROME=/usr/bin/google-chrome WINDOW_PROFILE=1 node scripts/windows/check-browser.mjs
```

Use `--baker /path/to/bake` for a prebuilt solver. For a quick preview, use `--spp 64 --out /path/to/preview` and pass that directory as the first argument to the browser check. The browser check also requires the project development dependencies and WebGL 2 float readback. It intercepts only local files in Playwright. To repeat the checks in Chrome’s software renderer, set `WINDOW_ANGLE=swiftshader` and omit `WINDOW_PROFILE`. The optional profile requires GPU timer queries.

The two WebP plates in `public/windows/court` carry square-root encoded diffuse reflectance and compressed linear light gains. They use explicit mip levels and gutter protection. The 298 × 16 RGBA float table in `rooms.bin` stores room dimensions, visible face charts, illuminant parameters, leaf axes, fittings and distant lighting estimates. Both tiers share the same table.

| Tier | Plate size | Download including table | Estimated texture allocation with mipmaps |
| --- | ---: | ---: | ---: |
| Full | 2048² | 552,860 bytes | 42.7 MiB |
| Compact | 960² | 263,970 bytes | 9.4 MiB |

The physical checks verify chart separation, mip coverage, support and projection. For each tier the browser agreed with 37,993 independently computed planar ray hits to within 0.0074 mm, including the selected face and normal. The test also checks the sign of the solar direction and compares filtered lighting against a 256-window reference sweep.

A 1.2 m lateral traverse in 25 steps tracks the lit pendant in the Reader flat through the glass. Its centre lies 2.026 m beyond the pane. Perspective places the apparent centre of the projected spheroid at 2.0155 m. The fitted depth from browser pixels agreed within 0.6 mm on both tiers in Chrome with NVIDIA hardware and SwiftShader. A separate perspective camera test through the display transform gave 2.0158 m.

## Isolated performance

Headless Chrome, WebGL 2 via ANGLE on NVIDIA GB10. The table shows median and 95th-percentile GPU milliseconds for 120 fullscreen test draws per case after warm-up. The portrait test uses compact assets on the same desktop GPU. These component costs exclude the rest of the scene and do not establish a phone frame rate.

| View | 1920 × 1080 median / p95 | 412 × 892 median / p95 |
| --- | ---: | ---: |
| Balcony row, day | 0.292 / 0.328 | 0.050 / 0.067 |
| Balcony row, night | 0.255 / 0.310 | 0.043 / 0.057 |
| Full-frame room with desk | 0.521 / 0.549 | 0.089 / 0.092 |
| Ceramic display | 0.502 / 0.524 | 0.123 / 0.136 |
| Wall at 120 m | 0.310 / 0.321 | 0.053 / 0.073 |
| Wall at 850 m | 0.238 / 0.251 | 0.038 / 0.039 |

In a separate 1080p comparison at 120 m, resolving only the underlying surface when a small silhouette fades reduced the median GPU time from 0.722 to 0.342 ms. Six closer captures with the project's actual instancing and glazing hooks were identical before and after that change.

## References and credits

The [SkyVille at Dawson project by WOHA](https://woha.net/project/skyville-at-dawson/) and [Selis Manor by Magnusson Architecture](https://www.maparchitects.com/selis-manor) informed the dark reveals and the variation in pale blinds. [Street photographs on Pexels](https://www.pexels.com/photo/night-view-of-tall-apartments-with-illuminated-windows-31474538/) and [Unsplash](https://unsplash.com/photos/apartment-building-windows-glowing-at-night-MIjzfNM6qzI) informed the separation of unlit glass, warm ceilings and darker foreground silhouettes.

The rooms draw on [Kinuta Terrace](https://normcph.com/project/kinuta-terrace/) by Norm Architects and Keiji Ashizawa Design. Photographs by Tomooki Kengaku of [The Conran Shop Daikanyama](https://keijidesign.com/en/works/the-conran-shop-daikanyama/) informed the timber fronts, ceramic displays and tea counter. Naoto Date's photographs of [Nihonbashi florists](https://kontext.jp/en/flower-plant/) informed the lit paper globe and flowers at varied heights.

The photographs served as visual references only. All plans, fitted objects, small prints and lightmaps are original to this project. The shared source textures use [CC0 materials from Poly Haven](surfaces.md), with artist and asset credits in that register. Stable occupancy selection uses a vectorised PCG permutation of the kind discussed by [Jarzynski and Olano](https://jcgt.org/published/0009/03/02/).
