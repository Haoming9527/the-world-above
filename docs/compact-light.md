# Interior light on compact devices

The apartment, gallery, café, archive, grafting room and cycle workshop share their world coordinates, surface charts, local probe grids and vertex data across quality tiers. The compact asset profile loads five smaller irradiance textures for 17D and four for each other interior. Changing graphics quality while exploring leaves the selected texture set resident.

## Rebuild

Build the [base apartment](planter-light.md), including the anchored pottery records, then use the [linen pass](linen-light.md#rebuild) to produce and install both profiles together. [Gallery 17](gallery-light.md) also needs an additional pass for its planter pairs. For the four shops the standard pack step writes both sizes directly. Supply the corresponding raw light response, settings and chart metadata. The example builds both archive sizes.

```sh
python3 scripts/light/pack.py "$ARCHIVE_BAKE" public/light/archive
```

For an already packed gallery or shop, append `--compact-only` to regenerate only its four files in `compact/`. This mode checks the existing chart hash, density, dimensions and vertex count. Retain the original `index.json` and `details.bin` at the room root. Use the same denoising and WebP options as the main bake. The other room paths end in `gallery`, `cafe`, `grafts` and `workshop`. The separate public-square field has its own packer.

## Filtering

Four samples averaged over a 2 × 2 footprint in scene-linear space give one compact texel. For the [twelve curtain coefficients](linen-light.md), five refinement steps then correct residuals after the actual bilinear lookup. The two extra three-channel pages occupy a single double-width texture. Filtering follows the full-resolution atlas axes after chart rotation and denoising. Rounding the outer padding out to even pixel boundaries keeps the original normalized UV mapping. For each valid UV, the full footprint of both neighbouring bilinear taps lies in the source chart or its replicated three-pixel border. Where two padding strips share an outer texel, neither chart addresses it. The filter runs before square-root encoding and WebP compression. Precomputed per-vertex lighting, moving probes, reflections, primary shadows and exposure use the same inputs as the full-resolution path.

## Verification

Run the first command against the production plates. The browser comparison additionally requires the Vite development server on port 5178 or `WORLD_URL`.

```sh
python3 scripts/light/validate_plates.py
node tests/compact-plates.mjs ../private/peninsula/plates
python3 scripts/light/validate_plates.py --shots ../private/peninsula/plates
```

The numerical tests check odd and even origins, one-pixel charts, competing neighbouring colours and linear averaging. The browser pair uses the same touch profile and render settings with a temporary route override to load the full-resolution control. It verifies the 25 fetches, uploaded widths, retained upload callback and WebGL errors. Both bitmap paths remain available for context recovery through the original source image.

The following matched pair used the curtain response, gallery plant stands and refined upholstery.

| Measured on Chrome, Linux ARM64, NVIDIA GB10 | Control | Compact |
|---|---:|---:|
| Downloads for 25 plates | 5,951,416 bytes | 3,039,490 bytes |
| RGBA8 source plates before the channel merge | 407.875 MiB | 101.96875 MiB |
| Sum of synchronous texture initialization calls | 351.7 ms | 54.5 ms |
| Longest individual initialization call | 52.4 ms | 10.8 ms |

Timings describe one matched pair of desktop touch-emulation runs at 948 × 496. They measure time spent inside initialization calls on the browser thread. Other asset loads, asynchronous decoding, graphics driver copies and the remainder of application startup are outside those times. The byte count concerns only the 25 incident-light textures. Real mobile hardware performance remains unmeasured.

In twelve fixed-camera comparisons, mean absolute display-channel differences ranged from 0.13 levels out of 255 in the apartment close view to 1.46 in the café at night. The seated sunrise view differed by 0.14. Very narrow grout shadows soften on the compact grid. At this render resolution, floorboard gaps can break into dotted lines in both modes.
