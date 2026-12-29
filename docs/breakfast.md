# Breakfast at Tamarind Quay

Lian keeps an Earth painting of the Snyder pear beside a field record from the Old Seed Garden. On 22 April 6341 the first bud below the brass tag has opened. The note ends, “Keep the first one for Mum.”

## Photographic study

- The sunlit reading corner at [Kinuta Terrace](https://normcph.com/project/kinuta-terrace/) by Norm Architects and Keiji Ashizawa Design guided the open timber frame, tapered rails, separate bow supports and low seat. The palm rest catches a broad reflection, the piping a narrow one.
- The pressed joints, thin rim and pinhole on [Shoji Umehara’s tenmoku kyusu](https://www.hibiki-an.com/product_info.php/products_id/1260) informed the teapot. The modeled handle and pourer follow the curvature of the shoulder at their roots. Moving the light should move the reflection across the fixed pattern of the glaze.
- [Masanori Yamamoto’s carved plates](https://global.kyoto-nokaze.com/collections/yamamo-masano) informed the transition from the smooth floor to cut flutes. [Whole and halved mandarins](https://commons.wikimedia.org/wiki/File:Mandarins_-_whole_and_halved.jpg) showed the stem depression, pores, pith and finer membrane. In this [tea photograph](https://www.pexels.com/photo/ornamental-porcelain-cup-of-tea-with-lemon-at-home-5946741/) the liquid lightens toward the cup wall.

These photographs served as visual references. The only image from an archive in this assembly is the pear illustration.

## Editing the scene

`createBreakfast({surface,loader,compact})` in `src/breakfast/index.js` returns two Three.js groups and the local `tea` position for steam. Both groups stand on Y = 0. The chair faces +Z and measures 0.735 × 0.732 × 0.824 m in width, depth and height. The oval table measures 1.15 × 0.64 m and its crown is 0.46 m above the floor.

- `furniture.js` defines the timber sections, upholstery, piping and trestles. The crown stays separate for the room lightmap.
- `ceramics.js` and `orchard.js` use profiles in millimetres for the tea service and fruit. The tea has a curved meniscus, small bubbles, a color gradient and a reflective opaque surface. The cup contents and fruit are static.
- `journals.js` shapes the bookcloth, paper blocks, open leaves, marker and brass stylus. For a close inspection, use a camera at (0.335, 0.923, −0.148) looking at (0.285, 0.467, 0.057) in table space with 30° vertical field of view at 4:3.
- `finishes.js` defines the materials. Nine padded tiles share color, normal and roughness atlases. The compact tier retains the same geometry, filters color in linear space and renormalizes the reduced normal map.

## Reproduction and tests

All maps ship locally. To rebuild from the project root, use Python with NumPy, SciPy and Pillow with WebP support. The lettering script reads the OpenType files in `/usr/share/fonts/opentype/urw-base35`. Set `URW_FONTS` for another path. The optional browser test uses Playwright Core and a local Chrome executable selected with `CHROME_BIN`.

```sh
python3 scripts/breakfast/surfaces.py
python3 scripts/breakfast/fieldbook.py
python3 scripts/breakfast/compact.py
node scripts/breakfast/check.mjs
node scripts/breakfast/browser.mjs
node scripts/breakfast/browser.mjs --compact
```

A clean rebuild reproduced all generated files byte for byte with Python 3.11.15, NumPy 2.4.6, SciPy 1.17.1 and Pillow 13.0.0. The geometry check verifies 53 contacts at 0.02 mm tolerance, the feet, rim clearances, lid vent, steam origin, normals, texture encodings, source checksum and matching batches across quality settings.

The assembly has 73,437 triangles and 11 meshes before room batching. Storage estimates assume RGBA8 with full mip chains and exclude the shared architectural maps.

| Tier | Transfer bytes | Texture storage | Median GPU ms | 90th percentile GPU ms |
| --- | ---: | ---: | ---: | ---: |
| Standard | 2,396,324 | 52.50 MiB | 0.402 | 1.105 |
| Compact | 570,584 | 13.19 MiB | 0.326 | 0.424 |

The browser test times an isolated 1200 × 900 scene with the two pieces, a floor, an environment probe and one 4096² shadow map. Chrome 159 on an NVIDIA GB10 supplied 56 WebGL 2 timer queries per tier after eight warm-up frames. These numbers cover GPU work in this test scene only. A fixed-camera lighting check isolated 248,568 glazed teapot pixels. Moving the directional source across the scene shifted the centroid of the brightest 0.5% by 151.5 pixels in the standard render.

## Credits

Deborah Griscom Passmore, [Snyder pear, POM00007065](https://commons.wikimedia.org/wiki/File:Pomological_Watercolor_POM00007065.jpg), 1900. U.S. Department of Agriculture Pomological Watercolor Collection. Rare and Special Collections, National Agricultural Library, Beltsville, MD 20705. The work is public domain in the United States. The [960 × 1450 Wikimedia Commons scan](https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Pomological_Watercolor_POM00007065.jpg/960px-Pomological_Watercolor_POM00007065.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail) is included unchanged as `public/breakfast/snyder.jpg`. The compact copy is resized and WebP encoded.

The geometry, tabletop materials, notes and planting diagram were made for this project. The [architectural finishes](surfaces.md) supply shared CC0 oak, ash and wool. The printed text uses P052, Nimbus Sans and Z003 from [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts) under AGPL-3 with the font exception. Only rasterized lettering ships in the scene.
