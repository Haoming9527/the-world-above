# Lian’s bench

In April 6341 a few buds from tree 38 have opened early. The botanical plate is dated 6004. The clipped cards, labeled cutting and two pages of notes all refer to the same pear. Look for the torn petal, the marked errand and the cutting Lian intends to give their sister.

## Visual sources and decisions

* In the [Karimoku N-DT01 study](https://e-karimoku.com/i/S32520ME), the [desk seen from the front](https://e-karimoku.com/img/item/karimoku-case/N-DT01/S32520ME_01.jpg) gives a thin highlight at the edge. The [closer photograph](https://e-karimoku.com/img/item/karimoku-case/N-DT01/N-DT01%28desk%29_02.jpg) reveals its deeper section and the setback to the frame. The workbench supports the added drawer bank with two tapered oak fins, a stretcher and a pair of hangers. The front edge stays thin in the seated view.
* [ARCHI by Torafu Architects](https://torafu.com/works/archi), photographed by Masaki Ogawa, shows the reveal of dark metal between wooden parts. Look underneath the shelf and at the gap above the specimen drawers for the supports.
* [UNH Extension, Grafting Fruit Trees in the Home Orchard](https://extension.unh.edu/resource/growing-fruit-grafting-fruit-trees-home-orchard-fact-sheet) has a [close photograph of dormant scion wood](https://extension.unh.edu/sites/default/files/migrated_unmanaged_files/Fig2Scionwood.jpg). The russet stems have pale lenticels and raised, directional buds. The two on Lian’s cutting mat differ in length and diameter.
* [Van den Berk, Pyrus communis ‘Peradel’](https://www.vdberk.com/en_US/pdf/tree/2802/pyrus-communis-peradel.pdf) shows clusters of green stalks with buds and white petals. A spray of wood in a ceramic pin holder carries the young leaves and the five-petaled blossoms.
* The [USDA Pomological Watercolor Collection](https://agris.fao.org/search/en/records/65de04484c5aef494fd8c0d0), studied through [J. Wilber’s open archive](https://github.com/jwilber/USDA_Pomological_Watercolors), informed the use of cream paper, stipple and registration marks. Amberfall is an invented cultivar.

These sources were visual references. The modeled objects, handwritten glyphs, pear illustration, cards, seal, diary and labels are original. The texture atlas contains rendered type from local system fonts, including [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts). There are no embedded font files or copied photographs. The remaining finishes use the [shared surface library](surfaces.md).

## Editing and integration

Run the app’s Vite development server. Use the commands below from the source root. Set `BASE_URL` if the server uses a port other than 5178 and `CHROME` for a different local browser executable. The shipped print requires no network requests beyond the site.

```sh
node scripts/atelier/build.mjs
node scripts/atelier/check.mjs
node scripts/atelier/verify.mjs
```

The first command runs the editable print process in Chromium and writes `public/atelier/print.webp`. An optional destination directory produces a separate proof. The same seed on Chrome 159.0.8154.112 for Linux ARM64 reproduced the 501,282-byte file exactly. Font substitution or an encoder update can change the file on another machine. To alter the drawings or lettering, edit `scripts/atelier/print.js`. All fifteen print trims live in `src/atelier/plates.js`.

The scene uses `await createAtelier(assets, m)` from `src/atelier/index.js`. Place its origin at the wall with +Z toward the room, at `(-4.20, 0, -1.09)` and yaw π/2 in apartment coordinates. The work surface is 0.898 m high. The envelope is 1.890 m wide and extends 0.590 m into the room. The rear attachment plane allows 1 mm for the wall finish. The journal and scroll positions are available in `group.userData.diary` and `group.userData.plate` before batching. The station is a fixed assembly. The light ring uses the same practical lighting state as the ceiling spots. The folding tool is closed. The drawers, notebook and inspection lamp arm are static.

The light solve uses a denser rectangular chart on the worktop and samples at the actual vertices of the curved paper. The printed plate is let into its textile mounting. Regenerate the room’s light data after changing geometry, finishes or position.

## Checks

The geometry test measures 522 pieces against a contact graph, using triangle distances within 0.19 mm for the thinnest printed layers and bindings. All pieces connect to the floor or the wall fixing plane. Four rubber pads meet the floor. The nine tabletop assemblies deviate from the planar oak surface by at most 1.6 micrometres. External assemblies have no unexpected contact. Internal overlaps are intentional at mortises, pin joints and other fixed connections. The test also checks printed UV bounds, both ruled scales, face winding, finiteness, the skirting clearance and retention of 39,890 triangles in 25 batches. Thirteen materials are new. All other batches can merge with matching finishes elsewhere in the apartment.

Chrome on the GB10 rendered the opening, desk frontage, side return, standing approach and close details in the apartment with a local transport solve. Tests included the practical lighting at night. This was a component check. The release captures, performance measurements and independent review apply to the assembled world.

The isolated browser fixture checks the 2048 × 2048 print texture, sightlines to the image and open journal, and matching pixels on returning to the first frame. It passed at 1360 × 900 and in Chrome touch emulation at 414 × 896 using compact surface maps. Both use the desktop GPU. Pass an output directory to `verify.mjs` to keep its neutral-light diagnostic views separately from release captures.
