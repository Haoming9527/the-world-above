# The window seat and skim coat

The [window seat at Pensaer’s Clay House](https://clay-works.com/wp-content/uploads/2025/08/Adys-Rd-portrait-1-768x960.jpg) shows a quiet field of uneven plaster, a long continuous figure in the timber and a dark recess beneath. The [seating at Kinuta Terrace](https://normcph.com/wp-content/uploads/2023/12/NORM_ARCHITECTS_KINUTA_TERRACE_WEB_47-2.jpg) shows short folds running in from the front welt. [Bauwerk’s limewash technique](https://www.bauwerkcolour.com/en-eu/lime-paint-surface-guides-plaster) informed the overlapping brush directions. A [wool bench cushion](https://i.etsystatic.com/6183240/r/il/32ab6a/6617208678/il_794xN.6617208678_6rg1.jpg) informed the muted contrast between the check and the ground. The existing [project materials](surfaces.md) supply the substrate. The new maps were generated locally and contain no reference pixels.

The [finish shader](../src/library/lacquer.js) reads one shared red channel. Its upper half records variations in lime coverage across 9.6 × 3.6 m. It changes colour and roughness together. The drawer strip follows a single veneer cut through three fronts. Repeated use polishes the upper grip, especially on the centre drawer. A separate height field on the loose pillow, pad and boxing tilts the existing wool and linen normals. The windowpane repeats every 133 mm, eight times across each bolster. The shader integrates the yarn bands over the pixel footprint. The stripe placement uses the arc length around the pad to match the cover and the boxing along the front. The silhouette, cushion supports and baked receivers stay in place.

The full and compact maps are 79,934 and 32,244 bytes. Each visit loads one. The drawer fronts use one additional material batch. The library has 75,614 triangles and 14 colour draws. Its baked face positions, receiver layout and average material inputs are unchanged.

## Vertical stripes

A bare wall acquired the stripes during contact shading. The contact buffer has a different resolution from the nearest-filtered depth buffer. A fractional sample ray could be half a texel away from the depth it used. At a grazing angle, the resulting position could sit above the plane and darken it. The [contact shader](../src/view/contact.js) now reconstructs each position through its own depth texel centre. It keeps the original radius, sample count and bilateral reconstruction.

The [plane test](../scripts/lacquer/horizon.mjs) uses two orientations, four quality settings, reversed depth and logarithmic depth. Across 2,931,296 samples the free planes had unit visibility. Adding a 12 cm step brought the minimum to 0.42–0.51 depending on the view. This test uses single-sample depth. Edge coverage in the running application can still mix surfaces, and the screen-space pass cannot see hidden blockers.

At the desktop opening the visibility of 8,344 bare wall samples rose from 0.98718 to 0.999999, with a standard deviation of 0.000056. Looking back from the window, the bare patch reached 1.000 and the shelf region averaged 0.951, up from 0.950. Returning to the original camera after night preserved its position. Close views of the threshold, deck tiles, chair cuff and sparrow retained their small contact shadows.

The median GPU time change in 31 alternating pairs on an NVIDIA GB10 under Chrome was as follows. Both rows use the same hardware. The second row checks the lighter quality setting and touch viewport.

| View | Opening | Seat | Looking back |
| --- | ---: | ---: | ---: |
| Desktop | +0.003 ms | +0.035 ms | +0.092 ms |
| Emulated touch | −0.002 ms | +0.032 ms | +0.024 ms |

## Repeat the checks

Run from the project root with the Vite server on port 5178. Use `WORLD_URL` for another origin. The map generator uses NumPy, SciPy and Pillow with WebP support. Its optional output directory keeps the shipped maps intact.

```sh
export WORLD_URL="${WORLD_URL:-http://127.0.0.1:5178/}"
OUT=$(mktemp -d)
python3 scripts/lacquer/stock.py "$OUT"
cmp "$OUT/rub.webp" public/library/rub.webp
cmp "$OUT/rub-small.webp" public/library/rub-small.webp
node scripts/lacquer/cuts.mjs
node scripts/library/check.mjs
node scripts/joinery/check.mjs
node scripts/lacquer/horizon.mjs
node tests/opening.mjs "$OUT/opening"
git show ec2d198:src/view/contact.js > "$OUT/original.js"
CONTROL="$OUT/original.js" COUNT=31 PICTURES=1 node scripts/lacquer/room.mjs "$OUT/seat"
CONTROL="$OUT/original.js" COUNT=31 PICTURES=1 node scripts/lacquer/room.mjs "$OUT/seat" --touch
```

The paired control uses the earlier contact shader on identical geometry, with the additional finish sample disabled. The measured draws include the contact pass, plaster, three drawer fronts, wool and ticking. They exclude startup, texture uploads and the cost of changing the draw grouping. The close views use a frozen clock. The opening test drives the actual controls at the two simulation rates.
