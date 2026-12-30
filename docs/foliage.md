# Light through the money tree and arrowhead vine

From the bed, look left of the highest fan of the money tree. A younger shoot hangs beside it, with its five narrow leaflets still unfolding. The smaller vine below has a paler network of veins that shows most clearly when seen from the glass. The [apartment garden](botany.md) covers the scans, vessels, light transfer, build and performance tests.

## Shape at the window

The [Pachira generator](../scripts/botany/pachira.py) follows 18 measured petioles in the scan. It adds a nineteenth at the upper branch, passing through a gap in the older foliage. Five short leaflets hang from its swollen end. Their midribs have different starting angles and arc lengths. Each one twists around its own axis as the two halves of the blade unfold.

On the broad, exposed blades, the midrib arches before the unsupported tip turns down. A separate cross section describes each wing. Integrating its changing angle from the rib to the margin preserves the length of the curved surface before tessellation. Some margins curl underneath while others roll up into the light. The scan supplies part of the asymmetry between sides. Light smoothing along the edge eases short kinks while keeping the rib and the two ends fixed.

The mesh uses three rails along narrow portions, five around the broadest sections and one point at the tip. It allocates up to 40 stations to a long folded blade against the light. The completed crown has 95 leaflets, 5,784 vertices and 8,676 triangles. The [geometry test](../scripts/botany/pachira-check.mjs) measures the fold through the middle of the blade. A flat sheet reads 0°. The emerging fold angles span 73° to 92°, compared with 43° to 75° in the upper fan. The test also checks for a wing turning back through its own surface, intersections between shoots, joined stalks, and normals consistent with the packed triangles at rest. Wind is sampled at 32 additional instants. Separate tests cover the full displacement bound against the gallery trim.

There is also a continuous check for separation **between different shoots**. Nearby vertices feel similar gusts. For each pair of nearby triangles on different shoots, the test projects the nine vertex differences onto a separating axis. It bounds the change along this axis using the phase differences of the wind functions. All nine projected gaps stay positive, so every pair of points on the moving triangles stays apart. The smallest lower bound is 0.154 mm in the tree’s local coordinates.

A second continuous check covers the 19 joints at the trunk and 95 at the leaflets. For each joint it finds an edge that passes through a triangle on the adjoining surface. The ends of the edge must stay on opposite sides of the triangle’s plane. The crossing must also stay inside each of the three sides. Five signed volumes describe these conditions. At each joint, at least one crossing keeps all five signs and at least 69.5% of each initial volume in magnitude.

Both bounds use the decoded mesh, the mathematical motion equations and a uniform scale no larger than 1.076. They omit shader rounding. The sampled sweep still checks the extent of contact within each swelling and whether a blade folds back through itself.

## Pigment and relief

The [leaf material](../src/botany/leaf.js) carries coordinates along and across each real blade. The central bundle shows a narrow dark band when seen against the window and catches the light on the reverse side. The slope of each flank changes again at the lip. Patches of thinner pigment, occasional dry flecks and a few brown tips interrupt the surface. Their positions follow the blade through the air. Very small markings fade when the area represented by one pixel grows too large.

For the arrowhead, pale tissue follows the branching pattern in the colour scan. The darker tissue uses an effective optical thickness of 0.180 mm, decreasing to 0.084 mm in pale areas. Extinction coefficients vary from (22, 13.15, 31) to (16, 12.75, 26) per mm in RGB. These values are visual approximations that include differences in pigment. No optical measurements were available for this particular specimen.

Both plants receive light scattered from the west curtain. The lower corner fills a large solid angle above the arrowhead. A four-point Gauss rule on each angular axis places more samples in this part of the cloth. The weights include the change from angle to position. The shader interpolates the horizontal sample locations and weights as the curtain gathers. It evaluates the two sides separately at moving vertices, using the current direction and power of the sun. The precomputed local visibility approximates occlusion by nearby leaves. It cannot track the shadow of every small fold. The extra light uses the existing plant draw and texture maps.

## Check the two sides

Run the [garden build and verification](botany.md#build-and-test) first. With the development server running, use the server URL in place of the one below if it differs.

```sh
WORLD_URL=http://127.0.0.1:5178/ node tests/leaf-room.mjs
WORLD_URL=http://127.0.0.1:5178/ node scripts/botany/leaf-wake.mjs
```

The [room test](../tests/leaf-room.mjs) uses a flat patch near the arrowhead and isolates the contribution of the linen by subtracting two linear half-float readbacks. A separate calculation integrates 96 × 96 equal areas, including the interpolation across the two triangles of the patch. In Chrome on an NVIDIA GB10 the measured green radiance agreed within 1.6% at all three positions.

| Curtain gathered | Measured | Reference |
|---|---:|---:|
| 0% | 0.008289 | 0.008419 |
| 50% | 0.004555 | 0.004585 |
| 100% | 0.000752 | 0.000758 |

With the curtain covering the opening, looking back from the glass gave 0.015833 green from the lit surface. Halving local visibility gave 0.004145 through the leaf. The scattered contribution vanished for an opaque patch, a high sun or zero sunlight. These checks apply only to the scattered solar term. Drawing back the linen also allows direct sunlight into the room.

The [optics test](../scripts/botany/optics.mjs) uses the same two-sided material in front of a known source. In both resolutions, green radiance through the dark and pale arrowhead swatches was 0.15454 and 0.56494 respectively. An opaque obstacle, zero tissue or zero sunlight yielded zero. These linear values precede exposure, bloom and display conversion.

The [opening view check](../scripts/botany/leaf-wake.mjs) runs the complete room at 1,920 × 1,080. On frame 24 it reads the filtered masks from the actual money tree material. Of 20,998 pixels fully covered by the leaf blades, 2,111 had a primary rib weight above 0.10, 1,354 had a secondary vein weight above 0.10 and 93 had a pale fleck weight above 0.10. These counts describe contributions to shading. Whether the eye can separate each mark also depends on contrast, motion and the display.

## Photographs

All reference photographs are for observation. The two existing CC0 colour scans remain the pigment sources.

* In [Akiyoshi's April 2024 watering photograph](https://akiyoshi-u.hatenadiary.jp/entry/2024/04/28/075832), daylight comes through the window behind a younger plant. A young cluster bows in a narrow arc soon after the swollen end of its petiole. Each leaflet approaches a different angle below it. The upper shoots in the scene use the same distinction between recently unfolding and fully expanded fans. The water droplets are specific to the reference.
* [Hunker's window photograph](https://www.hunker.com/13427658/how-to-repot-a-money-tree/) shows one half of a blade transmitting more light than the other. In the lower-right group, several dark folds fall between the bright areas on the side nearest the window. The geometry changes how much of each flank catches this light. In the photograph the plant sits between window and curtain. In the room the curtain is on the sunward side, so it softens this light.
* [Hornbach's window study](https://www.hornbach.ro/proiecte/pachira-aquatica-arborele-banilor-ghid-complet/) shows a fresh pendant cluster and wider blades lower down. Several tips turn away sharply before the last few centimetres. The strongest highlights run across the shallow corrugations between the veins. The model follows the hanging points and rolled margins. Highlights follow the room light as the viewer moves.
* [Rick Kimpel's backlit photograph on the New York Botanical Garden site](https://www.nybg.org/planttalk/the-key-to-good-fortune-with-your-money-tree/) shows a dark contact strip on both sides of the pale primary bundle, the short inturned ends of the secondary veins and a distinct cut in transmitted light at an overlap. In a [second close view](https://k.sina.cn/article_6643331990_18bf9339600100rhed.html), tiny patches of lighter tissue interrupt the green. Only a few such spots remain large enough to see from the bed.
* [Laiveitsai's Syngonium photograph](https://www.laiveitsai.com/products/syngonium-batik) and [Steve's Leaves](https://stevesleaves.com/products/syngonium-batik) show the pale tissue following a branching pattern above dark green. The highlight crosses that colour boundary. This cultivar guides the response of the smaller vine. Its markings differ from the existing scan.
