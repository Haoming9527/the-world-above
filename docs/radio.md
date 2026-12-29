# Orchard at Night

Lian keeps a record from the East Bank field archive by the bed. Its sleeve shows an orchard, a river and the fields rising beyond it. The date on the sleeve is 6327. On the receiver, the repair seal dates from 6322. These little printed objects, the books and the Aster Field 3 are fictional designs for this home.

## Editing the set

[The module](../src/radio/index.js) builds the cabinet, three bound volumes, receiver, reading lamp, sleeve and open spectacles in metres. The oak top is 642 × 496 mm, 534 mm above the floor. Positive Y is up. Positive Z faces the reader. The root rests against the headboard wall at its rear, with 5 mm of space behind the top. The total depth including the pull is 505 mm. The finial reaches 946.5 mm.

`createNightstand(assets, m)` returns a group called `room`, two local targets `radio` and `light`, an `assemblies` object for inspection and an `update(hour, playing, illumination, seconds)` function. Convert the local targets through the group's world transform after placing it. The parent scene supplies audio and interaction. The three clock hands use the decimal scenario hour so changing or stopping simulation time also changes or stops the display. Each hand has a real pivot height. The crystal and reading lenses use two-interface Fresnel reflectance and the local room probe. Transmission uses thin glass and does not simulate prescription magnification.

The shader in [contact.js](../src/radio/contact.js) resolves thin wire shadows and the clock's hand and bezel shadows on their immediate receivers. It reconstructs the direction of the moving sun from the surface tangents. Elliptical and capsule approximations provide finer silhouettes for the rims and temples. The bridge uses the general shadow system. The contact map resolves nearby ambient visibility. It comes from 30,247,296 ray tests of the geometry within 38 mm of the tabletop. The room's larger lightmaps and probes handle longer paths. Changing the tabletop arrangement calls for a fresh contact map and room light bake. A change to the eyewear silhouette calls for adjusting both [readers.js](../src/radio/readers.js) and the shape parameters in [contact.js](../src/radio/contact.js).

The lamp is an opal diffuser with a brass collar, turned stem, brushed surfaces, a weighted enamel base and a felt foot. The scene acquires the maximum lamp output before running the dynamic update. Its copied material retains the name `Reading globe`, allowing the room's lighting controller to scale it with the other lamps. The amber pilot on the receiver responds separately to playback.

## Production references and licenses

* The [Gamo solid oak bedside table](https://z-furnishing.com.au/products/gamo-solid-oak-bedside-table) photo shows a bright, thin worktop edge, vertical post grain and the recessed shadow between a drawer and its opening. The model uses a 24 mm rounded slab, continuous tapered posts, separate rails, a recessed drawer and a warm two-socket pull. The [Kinuta Terrace photographs](https://normcph.com/project/kinuta-terrace/) guided the quiet contrast between the oak, off-white linen and brass details.
* The [Tivoli Audio Model Three BT](https://tivoliaudio.com/collections/wireless/products/model-three-bluetooth-usb-am-fm-clock-radio) front photograph shows a small clearance under the housing, bright control edges, an inset clock and a visible difference between the crystal and the metal lip. This informed the raised and tilted housing, real clearances, turned bezel, dial and brushed knobs. The radio's woven front and layout are original.
* The [Oriana B opal glass table lamp](https://www.orianab.com/collections/lighting/products/opal-glass-table-lamp) photograph shows a softly reflecting shade over a slender stem with a visible collar. The study led to a broad, continuous glass curve, a brass finial and a small collar where the load transfers to the stem.
* [Mel Baylon's photograph of glasses on a table](https://unsplash.com/photos/mlQ_4Ff6YSM) shows front contact on both upside-down rims, with the temple tips curling up behind a second pair of contact points. The model seats its two bends and rims against the wooden top. The first dawn render lost their fine shadows, which led to adding the local visibility and projected wire calculations.

These photographs were for study only. None of their pixels are in the scene or the assets. The original artwork is generated from [drawing instructions](../scripts/radio/art.js) and the contact texture from [the model](../scripts/radio/contact.mjs). The architectural texture sources are credited under [surfaces](surfaces.md). Typesetting uses [Liberation Sans, Serif and Mono](https://github.com/liberationfonts/liberation-fonts) under the [SIL Open Font License 1.1](https://openfontlicense.org/). Digitized data copyright 2010 Google Corporation and 2012 Red Hat, Inc. Only the rasterized print is distributed, with no font files.

## Rebuild

The four WebP assets in `public/radio` total 224,090 bytes. Use Node with the project's installed dependencies and a local Chrome. The tested host had Liberation Fonts 2. A different browser or font rasterizer can change the exact print texture. Set `CHROME` to override the default path of `/usr/bin/google-chrome`. Run the commands from the application directory.

```sh
node scripts/radio/build.mjs
node scripts/radio/check.mjs
```

An optional folder argument on the build command writes a separate copy for comparison. Regenerating to a clean directory on the tested host reproduced all four assets byte-for-byte.

For the standalone optical study, start the project's Vite server on port 5178. Set `WORLD_URL` if using another origin. The basic run works without the room light solver. For a lit study, build the [transport executable](../scripts/transport/README.md) and provide Python with NumPy, OpenCV and Pillow. Set `PYTHON` to choose that interpreter. Keep measurements and diagnostic images outside the published tree.

```sh
node scripts/radio/optics.mjs ../work/radio-direct
TRANSPORT=../work/bake SPP=128 node scripts/radio/optics.mjs ../work/radio
TRANSPORT=../work/bake SPP=128 node scripts/radio/optics.mjs ../work/radio-compact --compact
```

## Component verification

The cabinet uses 27,740 triangles across 133 component meshes before static batching. It adds 11 materials beyond the room's shared finishes. The geometry test checked 17 seats and load contacts, six inter-object clearances, all mesh attributes, the overall bounds and 7,884 separate angular checks. A connectivity test found hidden gaps at the lower rail and the drawer face in an earlier version. The corrected leg profile adds a shoulder loop above the taper. The drawer rests on the lower runner and reaches its face. All components now form one connected assembly to within 0.02 mm. The closest separation among the four independent objects on top measured 32.7 mm.

Chrome used a hardware WebGL 2 context on an NVIDIA GB10. The scale study used 128 rays per receiver, four diffuse bounces, a room reflection probe, fixed exposure within each comparison, 1600 × 1000 desktop renders and a portrait check at 720 × 1440. The table reports changes in display luma on a 0–255 scale. A raycast verifies that the wall sample is unobstructed. In the unbaked control, the same lamp change produced zero spill at that sample.

| Measured change | Standard | Compact |
|---|---:|---:|
| Pilot switched on | +83.6 | +83.6 |
| Opal diffuser switched on | +83.1 | +83.1 |
| Lamp spill on the wall | +23.3 | +23.7 |
| Crystal highlight at the reflected solar angle versus an offset view | +12.6 | +12.6 |
| Crystal present versus removed at the highlight | +4.7 | +4.7 |
| Brightness difference across the predicted thin shadow at 06:18 | 28.2 | 31.1 |

The predicted rim shadow moved 32.4 pixels between decimal hours 6.30 and 6.68. A darker sample remained present on that trajectory in both quality modes. These are component measurements in a controlled room under Chrome. The compact check used desktop touch emulation. The study neither benchmarks a physical phone nor verifies the final integrated lightmaps.
