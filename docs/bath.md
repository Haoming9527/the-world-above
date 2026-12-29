# Washroom in apartment 17D

Four days before this morning, Lian refilled two bottles at the Tamarind Quay garden cooperative. The paper bands carry the date, return instructions and the orchard’s pear blossom scent. A pearwood brush leans against the rim of a green cup. The soap sits on two ribs so it can dry between uses.

## Materials and construction

The [Sandbjerg Residence washstand](https://normcph.com/wp-content/uploads/2024/02/Norm-Architects_SANDBJERG-RESIDENCE_2019_JPB_21.jpg) informed the basin profile, thin wall spout and the way the oak slats meet the stone. The ceiling slot and the drape over the rail draw on the [Repulse Bay bath](https://normcph.com/wp-content/uploads/2024/06/20240403-Norm-310-kopier-2.jpg). The [Holmen Abode mirror](https://normcph.com/wp-content/uploads/2024/09/Norm-Architects_Holmen-Abode_highres_JBP_33-1.jpg) guided the proportions of the narrow metal frame. These photographs from Norm Architects were used for study only. All geometry and label art were built for this project.

The finished room measures 2.970 × 1.313 m with 2.626 m of dry floor clearance to the timber ceiling. A 12 mm stone floor meets the boards at a sloped bronze sill. Inside the shower the tray falls 15 mm over 977 mm to the channel drain. The slatted ceiling conceals the return grille and a recessed opal light. Both the face light and the ceiling stay on when the lights in the main room are switched off.

[createBath](../src/bath/index.js) returns the room and its 710 × 1,020 mm mirror in apartment coordinates. Static surfaces participate in the apartment’s diffuse bake. A separate backing plate lets the [live mirror](../src/light/silver.js) use its own off-axis camera. The [sliding doors](../src/home/doors.js) operate on two tracks. Plumbing, linen and cabinet hardware are static. The shower has 39 individual jet outlets and a suspended hose. Water flow is outside this simulation.

The [shower shader](../src/bath/finish.js) uses a box-projected, prefiltered reflection probe. The two parallel glass faces use a refractive index of 1.515 and normal optical depth of 0.0148. The shader sums internal reflections separately for the two polarizations before averaging the powers. See [Fresnel reflection](https://pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission) and [thin dielectric sheets](https://pbr-book.org/4ed/Reflection_Models/Dielectric_BSDF) in *Physically Based Rendering*. A single transparent plane omits the small lateral shift of a ray through the sheet. The probe approximates nearby reflections, especially at the ends of the enclosure.

## Assets and credits

| Files under `public/bath` | Source and treatment |
| --- | --- |
| `hone-c.webp`, `hone-n.webp`, `hone-r.webp` | [Marble 012](https://ambientcg.com/a/Marble012) by ambientCG, [CC0 1.0](https://docs.ambientcg.com/license/). Recolored, honed and filtered from the 2K PNG set. The selected repeat is 1 m. Color is 1,024² in sRGB, tangent normals 512² lossless and roughness 384² in linear data. |
| `refill.webp` | Original labels, 960 × 710. The generator uses [DejaVu Sans and Serif](https://dejavu-fonts.github.io/License.html). Only rendered text is included in the atlas. |
| `residue.webp` | Original roughness mask, 408 × 1,152. A fixed seed places dried rings and drips below the shower head. |

The wood, wall finish, cloth and metal share the [architectural surface library](surfaces.md). The five additional maps total 366,438 bytes. The mean decoded stone reflectance in linear RGB is (0.679766, 0.600824, 0.520463). A clean rebuild on the production machine matched every map byte for byte.

## Reproduction

Run from the project directory with Node dependencies installed. To rebuild the textures, supply the directory containing `DejaVuSans.ttf` and `DejaVuSerif.ttf` via `--fonts` if they are outside `/usr/share/fonts/truetype/dejavu`. The generator verifies the SHA-256 of the upstream archive and can reuse a local cache.

```sh
python3 -m venv ../bath-tools
source ../bath-tools/bin/activate
python3 -m pip install -r scripts/surfaces/requirements.txt
python3 -B scripts/bath/finish.py --cache ../bath-cache --out ../bath-maps
diff -qr public/bath ../bath-maps
node scripts/bath/check.mjs
```

The optional isolated Chrome test requires a local [transport baker](../scripts/transport/README.md) and OpenCV for lightmap packing. Start Vite in another terminal with `npm run dev -- --port 5178`. Set `CHROME` if the browser is outside `/usr/bin/google-chrome`.

```sh
python3 -m pip install opencv-python-headless==5.1.0.95
D=../bath-check
node scripts/bath/model.mjs "$D" 84
bash scripts/transport/build.sh "$D/bake"
python3 scripts/light/solve.py "$D" "$D/bake" 1024 5
python3 scripts/light/pack.py "$D" "$D/cache"
node scripts/bath/preview.mjs "$D"
node scripts/bath/preview.mjs "$D" --compact
```

The fixture intercepts its own lightmap requests so the website keeps its full bake. Each run writes 21 PNGs and a `checks.json` file. Pass view names such as `refill20` or `night` after the directory to restrict capture. The empty doorway shows the renderer clear color in isolation. The apartment appears there in the full experience.

## Measured checks

- **Geometry.** 401 parts, 38,782 triangles and 13 materials before batching. Triangle distance queries connected all supports within 0.35 mm. The selected rigid contacts passed a tighter 0.045 mm threshold. Downward ray tests reached the waste cap and measured the tray pitch in three lanes.
- **Passage.** A 7.053 m walk from the hall to the shower and back ran for 614 ticks at 60 Hz. Testing the player against the actual clipped triangles gave a minimum 24.1 mm margin beyond the 235 mm body radius on that route. At 401 door positions, the last blocked gap was 467.24 mm and the first traversable gap was 469.50 mm including the 0.3 mm edge strips on each leaf. The fully open leaves leave 904 mm between them.
- **Lighting.** The isolated bake used 770,982 receivers at 1,024 samples each and five diffuse bounces. In a fixed sunrise frame, toggling the external switch changed zero pixels. Reflection rays at the mirror corners agreed with the reflected camera within 0.000001 radians from both viewpoints. Turning away skipped the mirror draw.
- **Glass.** Linear 8-bit WebGL readbacks at incidence cosines of 1, 0.75, 0.5, 0.25 and 0.1 agreed with an independent path sum to within 0.168 percentage points for both reflection and transmission. At normal incidence the measured transmission was 90.59%. The test also switches the real probe off and back on against black.
- **Coverage.** Chrome ran at 1,280 × 760 and 450 × 920, including five close views at roughly 20 cm and a night view. The portrait run used touch emulation on the same desktop GPU. Fine grout lines and small bevels show more aliasing at this quality. Full-apartment checks covered the open doorway, basin, reverse view from the shower and nighttime mirror.
