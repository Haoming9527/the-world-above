# Sources and licenses

Open **About Aster VIII → Sources and licenses** in the settings menu, or visit [credits.html](../public/credits.html). The page identifies the source works, creators and applicable terms. Its art, type and notices are local. Visitors can read the page and expand both catalogs without running JavaScript. Only a deliberate visit to an external source leaves the site.

The [transfer measurements](linen-light.md) for the curtains were generated locally from the apartment model and material shader. The calibration, room responses and directional shadow map contain no reference photography.

## What to retain

Keep this attribution with public views of the landscape, including exported screenshots, adapted geography and redistributions.

> Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo.

The [Swiss Federal Office of Topography](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices) permits adaptation and publication with a source credit. The survey underlies the terrain colors and relief, watercourses, building and planting positions, road and rail plans, and their derived files. This version of the Aare valley has been reshaped for a fictional habitat.

Keep `public/credits.html`, `public/credits/` and [the cloud notice](../public/clouds/NOTICE.txt) with the application. The third-party permissions below apply to the identified inputs. They do not assign a license to the project as a whole.

| Material in the release | Provenance |
| --- | --- |
| Two framed prints in `home/` | Utagawa Hiroshige, 1857. The Met’s [JP2510](https://www.metmuseum.org/art/collection/search/53681) is CC0. The [Kameido print](https://commons.wikimedia.org/wiki/File:Ando_Hiroshige_-_Plum_Garden,_Kameido_-_Google_Art_Project.jpg) is a faithful reproduction of a public domain work from the Cantor Center at Stanford via Google Art Project. |
| Botanical plate in `breakfast/`, reused in the Grafting Room | Deborah Griscom Passmore, [Snyder pear, 1900](https://commons.wikimedia.org/wiki/File:Pomological_Watercolor_POM00007065.jpg). The U.S. Department of Agriculture work is public domain in the US. The [breakfast notes](breakfast.md) identify the exact scan. |
| Materials, plants, fruit and shoreline stones | 54 [Poly Haven](https://polyhaven.com/license) works, two [ambientCG](https://docs.ambientcg.com/license/) materials and three [cgbookcase](https://www.cgbookcase.com/textures/maple-leaf-01) textures. Source assets are CC0. Derived meshes, recolored finishes and packed texture maps also appear in building, vehicle and prop libraries. |
| Fitted residents and clothing | [MPFB 2.0.18 data](https://github.com/makehumancommunity/mpfb2/blob/v2.0.18/LICENSE.ASSETS.md) and CC0 [MakeHuman assets](https://static.makehumancommunity.org/about/license.html). The [resident notes](residents.md#sources-and-credits) identify the twelve community contributions individually. The MakeHuman application and add-on are outside the release. |
| Field recordings | Thirty [BigSoundBank](https://bigsoundbank.com/licenses.html) recordings by Joseph Sardin and one [Freesound](https://freesound.org/people/TheKingOfGeeks360/sounds/861888/) recording by TheKingOfGeeks360, all [CC0](https://creativecommons.org/publicdomain/zero/1.0/). See [sound design and synthesis](audio.md#recording-credits). |
| Web fonts | [Newsreader](../public/credits/newsreader-OFL.txt) and [Manrope](../public/credits/manrope-OFL.txt), unmodified Fontsource Latin WOFF2 files under SIL OFL 1.1. The static page and main site use the same font revisions. |
| Rendered text | Some art and labels include rasterized [URW Base 35](https://github.com/ArtifexSoftware/urw-base35-fonts) lettering, [DejaVu](https://dejavu-fonts.github.io/License.html), [Liberation](https://github.com/liberationfonts/liberation-fonts) and [Aileron](https://dotcolon.net/fonts/aileron/). These font programs remain on the build host. |
| Runtime and build code | [Full notices](../public/credits/software.txt) cover Three.js r188 and addons, meshoptimizer, fflate, Earcut, three-mesh-bvh and Vite core. The Three.js tree contains [Earcut 3.0.2](https://github.com/mapbox/earcut/blob/v3.0.2/LICENSE) and [fflate 0.8.4](https://www.npmjs.com/package/fflate/v/0.8.4). Their original notices accompany the refresh script. Build and test dependencies install through [package-lock.json](../package-lock.json). |

The cylinder, architecture, district layouts, original signs, narratives, simulations and lighting were developed for this project. The [camera book](photography.md), [engineering notes](engineering.md) and individual location chapters document studies. Reference photographs of buildings, streets, people, clouds and products stay out of the release. The incorporated art, survey data and scan sources are accounted for separately above.

## Offline sound sources

The optional `The-World-Above-CC0-recordings.zip` contains exactly the 31 inputs selected by the [recording manifest](../scripts/audio/sources.json), plus their index, checksums and credits. The ten browser-ready MP3 banks already ship in `public/audio/`. To reconstruct them, place the archive next to the project folder, install the dependencies in [Rebuild and check](audio.md#rebuild-and-check), and run from the project root.

```sh
python3 -m zipfile -e ../The-World-Above-CC0-recordings.zip ..
(cd ../audio-sources && sha256sum -c SHA256SUMS)
python3 scripts/audio/render.py --cache ../audio-sources
```

The archive expands to 266.1 MiB of recordings outside the website. A clean rebuild from that archive reproduced the ten MP3s and `src/audio/cues.js` byte for byte in the documented environment. To package an existing verified cache again, use the [archive script](../scripts/credits/audio_pack.py).

```sh
python3 scripts/credits/audio_pack.py --cache ../audio-sources --out ../The-World-Above-CC0-recordings.zip
```

## Reconstructing the other caches

The site ships the generated assets. First runs of the external-source generators require network access, and some overwrite their installed outputs. Use a working copy for regeneration. From the project root, set `C="$PWD/../world-sources"` and run `mkdir -p "$C"`. Each linked chapter lists its environment, build order and output switches. Use persistent directories in place of its temporary examples.

| Inputs | How to populate and reuse the cache |
| --- | --- |
| Aerial photographs, terrain and features | Follow the [survey build](../scripts/geography/README.md#rebuild-from-source) with `OWA_GEO="$C/survey"` exported. The [survey manifest](../scripts/geography/survey.json) pins the raster paths and hashes. Keep the aligned rasters and transport products for the [network](network.md) and [forest](forest.md#reproducing-the-assets) stages. |
| Room and landscape finishes | Run the [surface](surfaces.md#reproduction-and-tests) and [field](fieldmats.md#rebuilding-and-verification) generators with `--cache "$C/surfaces"` and `--cache "$C/fieldmats"`. Use separate caches for [stone](bath.md#reproduction) and [leather](cycles.md#reproduction-and-checks). |
| Greenery and stones | Use `--cache` with a separate directory for each [houseplant](botany.md#build-and-test), [grove](grove.md#rebuilding-and-checking), [orchard](pear.md#rebuild-and-test), [meadow](understory.md#rebuild-and-verify), [riverbank](riparian.md#rebuild-and-verify) and [forest litter](forest.md#reproducing-the-assets) build. Each folder under `scripts/` holds the download list beside the generator. |
| Spruce litter | Run `python3 scripts/plummet/litter.py "$C/plummet"` in the field materials environment. Its [source manifest](../scripts/plummet/source.json) pins three Poly Haven maps. |
| Clothing and people | Pass `--cache "$C/residents"` to the [resident build](residents.md#rebuilding). The [library loader](../scripts/residents/library.py) pins the upstream archives, checks their digests and reads the asset metadata. Keep full upstream ZIPs outside the site. |
| Art | Run `bash scripts/home/prints.sh "$C/prints"` to cache the two JPEGs by digest and resize them. The original Snyder scan is already at `public/breakfast/snyder.jpg`. |
| Express cutting | Run `python3 scripts/estate/strand/quarry.py --cache "$C/pitching"` for the two [Stone Wall](https://polyhaven.com/a/stone_wall) surfaces. Charlotte Baglioni photographed the stones and Dario Barresi processed the scan. The [filter beds](waterworks.md) use original geometry, enamel, control logic, lighting and plant placement. |
| Kitchen pears | The [pear importer](../scripts/kitchen/pears.py) normally reads from Poly Haven without storing its inputs. For an offline build, place the five files from [Pears Asian 01](https://polyhaven.com/a/food_pears_asian_01) listed in [pear-sources.sha256](../scripts/credits/pear-sources.sha256) in `$C/fruit`. Use the 1K glTF, its shared binary and the 1K JPEG maps. Pass that directory to `python3 scripts/kitchen/pears.py "$C/fruit"`. |

Both prints and the kitchen pear GLB reproduced byte for byte from their local sources. To verify the five pear downloads before running the importer, use `list="$PWD/scripts/credits/pear-sources.sha256"` followed by `(cd "$C/fruit" && sha256sum -c "$list")`.

## Maintaining the page

Edit the static HTML directly outside the two generated lists. The [refresh script](../scripts/credits/build.py) reads the scan and audio manifests, copies exact font files and licenses, and assembles the software notices. After installing Node dependencies, refresh and verify locally with Python 3.10+.

```sh
npm ci
python3 scripts/credits/build.py
python3 scripts/credits/build.py --check
npm run dev
```

In a second terminal, run `node scripts/credits/check.mjs`. Set `CHROME` to override the local Chrome executable, `WORLD_URL` to change the origin or `CREDITS_SHOTS` to save browser captures outside the project. The check exercises local resources, named anchors, keyboard and emulated touch controls, both catalogs and 200% text. It avoids requesting third-party pages.

The tested Vite build preserved the page and notices byte for byte. On desktop and emulated touch, the in-app link opened a separate tab and kept the original scene intact. The production page exposed all 84 catalog links with JavaScript disabled. Its print view expanded both lists. Chrome passed the page checks at widths of 1,440, 768, 390 and 320 CSS pixels, including 200% text at 390 pixels. The two smallest widths used desktop touch emulation. Of 125 distinct external links, 123 returned HTTP 200 to a header check. The Met limited automated requests to its two pages, both confirmed separately through the research browser.
