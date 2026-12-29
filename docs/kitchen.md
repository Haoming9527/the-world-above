# Orchard kitchen

The kitchen has an orchard worker's rhythm. Late pears wait to be weighed, the washing-up is still drying and a paper recipe has survived three generations. The milk-white ceramic and oiled oak take their wear at the drain, drawer lips and food preparation area. A water-loop indicator, recycling hood and miniature induction range suggest how a small kitchen can work in a closed atmosphere.

## Observations that guided the design

- [Norm Architects and Keiji Ashizawa, Kinuta Terrace](https://normcph.com/project/kinuta-terrace/) supplied the warm, sunlit timber and cool wall relationship. The curtain and timber chair sit in distinctly different light, visible at the chair leg contacts.
- [Reform, Frederik Werner's Copenhagen apartment](https://www.reformcph.com/us/discover/a-kitchen-that-blends-in-and-stands-out) has paired wood drawer grain, a worktop with a narrow highlight along its arris and recessed handles that go dark behind it. Check these from drawer height and standing height.
- [Reform, PROFILE by Norm Architects](https://www.reformcph.com/en/kitchens/collections/profile-norm-architects) shows the curved metal channel recessed below an oak lip. The grip should catch a thin moving highlight inside the shadow.
- [Reform, Norm Architects Studio](https://www.reformcph.com/us/discover/norm-architects-studio-surface) shows an offset sink, daylight separating the face and top of the worktop, and enough empty space for preparation between the daily utensils.
- [BLANCO, CUVEE](https://www.blanco.com/us/sinks/cuvee) shows a return of the worktop into the undermount sink opening, bright bands around the bent steel and the waste strainer reflected in the bowl. Check the worktop from above and in silhouette, and move across it to distinguish material texture from reflections.
- [Reform, an open family kitchen](https://www.reformcph.com/en/discover/a-small-dark-kitchen-becomes-a-bright-open-space) shows the staggered stacks of dishes and books on open shelves.
- [Shokunin, Noda Horo kettle](https://www.shokunin.com/en/noda/kettle.html) helped set the proportions of the enamel body, black rolled edge, wire bail and turned grip.
- The [countertop loaf](https://www.pexels.com/photo/fresh-sourdough-bread-on-wooden-counter-31428934/) and [sourdough on linen](https://www.pexels.com/photo/artisan-sourdough-bread-on-linen-cloth-30888600/) photographs guided the uneven score, variations in crust color and range of air pocket sizes across a cut face.

These are observations of photographs for design study. No reference photograph is included in the scene.

## Construction and operation

The wall is at local Z = 0. The assembled kitchen is 3.300 m wide, 2.4765 m high and 0.650 m deep, with a 0.910 m work surface. Opening the cutlery drawer adds 0.335 m of travel. Its handle and the moving parts are separate from the fixed cabinet installation. The drawer slides and the faucet lever merge their moving geometry by material. The remaining pieces preserve their local coordinates so the room can bake indirect light and batch them.

The scene entry point is `createKitchen({surface, loadGLB, loader, compact=false})` in `src/kitchen/index.js`. It returns the kitchen group, local `tap` and `drawer` positions, and `update(seconds, waterOn, drawerOpen)`. The room owns the switches, collision response and audio. The other appliance controls and filter readout are set dressing.

The tap releases water at 0.87 m/s from a 9.7 mm aerator. Each parcel follows an inertial trajectory transformed into the rotating kitchen frame. In this apartment the 0.420 m fall takes about 219 ms and carries the stream 4.30 mm toward the visitor. The stream narrows with speed and finishes falling after shutoff. The crown and drops use a short rebound animation. The jet uses transparent shading and the basin drains continuously. There is no fluid or plumbing simulation behind the wall.

## Build and validation

The bundled files need no external requests. To regenerate the assets from the project root, use Python with NumPy, OpenCV and Pillow with WebP support. The artwork script expects the Debian `fonts-dejavu-core` and `fonts-urw-base35` paths. The three scans and maps download from Poly Haven for the build only. Alternatively, pass a directory of the original downloaded files to `pears.py`.

```sh
python3 scripts/kitchen/materials.py
python3 scripts/kitchen/print.py
python3 scripts/kitchen/pears.py
python3 scripts/kitchen/compact.py --room kitchen
node scripts/kitchen/check.mjs
node scripts/kitchen/check.mjs --compact
```

The check loads the production geometry, sweeps the drawer and mixer through 181 poses, checks plate, bowl and pear contacts, and sends a ray from below the tap through the worktop to the strainer. It compares the stream trajectory with a separate numerical integration in rotating coordinates. It also checks dimensions, asset availability, normals, UVs, color spaces and the triangle budget.

The authored kitchen has 79,640 triangles and 22 material instances, including the moving parts. The kitchen loads 20 files in either profile, totalling 1,923,804 bytes for standard or 764,064 bytes for compact. The generators reproduced both sets byte for byte in clean output directories. The [compact generator](../scripts/kitchen/compact.py) reads the standard files in `public/kitchen`. It reuses [linear-light Lanczos filtering and normal renormalization](../scripts/grafts/compact.py), averages squared roughness, checks the colours and keeps the original pear mesh data in its repacked GLB. The shallow pits in the honed stone allow a further reduction of the normal map to 256 × 256. The marks and lettering retain a 1024 × 768 sheet.

With Vite running at port 5178, run the isolated kitchen comparison below. Set `WORLD_URL` for another port. The [archive instructions](archive.md) also cover the combined test.

```sh
ROOM=kitchen node scripts/kitchen/compare.mjs ../work/phone
python3 scripts/kitchen/legibility.py ../work/phone --room kitchen
```

The [comparison](../scripts/kitchen/compare.mjs) used touch-enabled Chrome on a desktop GPU with a 390 × 844 CSS viewport and 499 × 1080 portrait render buffer. Six portrait views and three landscape controls per profile covered the recipe, oven, sink, open drawer with water running, food preparation and overall appearance. The note to save the seeds and the steam setting remain legible close up. Across the two profiles, [edge correlations](../scripts/kitchen/legibility.py) measured 0.991 on the recipe and 0.996 on the oven readout. The small utility readout at the back of the worktop is difficult to read from standing distance in either profile. The main room supplies the final lighting and reflections.

The [WebGL 2 test](../scripts/kitchen/allocations.js) counted 22 distinct textures, including the embedded pear maps and each shared handle once. The measured RGBA footprint including mip levels was 69.48 MiB for standard and 16.37 MiB for compact. This excludes allocator overhead, shared architectural textures, geometry, lightmaps and environment maps.

## Assets and credits

- [Pears Asian 01 by Amal Kumar](https://polyhaven.com/a/food_pears_asian_01) supplies three fruit meshes, diffuse, normal and packed material maps under [Poly Haven's CC0 license](https://polyhaven.com/license). The build script scales down the maps and packs them with the meshes into one GLB. The room repositions the fruit inside a handmade ceramic bowl.
- The worktop, ash-glazed tiles, kiln finish, basil, sourdough crust and crumb maps are original generated materials. The casework, fixtures, draped cloth and food geometry apart from the scans are modeled in Three.js. Shared oak, ash, linen and steel maps come from the project's surface library.
- The fair print, recipe, labels, books and appliance markings are original raster artwork. The text uses system [DejaVu](https://dejavu-fonts.github.io/License.html) and [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts) fonts. The bundle contains rendered lettering only.
