# The two bright lines below the balcony

The sun catches the timber that runs along the Old Seed Garden and a folded steel channel on the [ferry gangway](harbour.md). On the morning walk to the balcony the top face of each can subtend just a fifth of a pixel. A hardware sample can miss the face, then land squarely on it as the visitor takes another step. This is why a straight rail can look like a row of bright beads.

## Measuring the light

[The wall](../src/seedgarden/wall.js) and [the gangway](../src/harbour/ramp.js) register the centres of selected members in their actual construction frames. [The shared projection code](../src/quay/footprint.js) finds them in the finished instance buffers. It uses the two visible sides of each rectangular section. Each keeps its own normal, surface finish, texture coordinates, shading and shadows.

Project one edge of the member onto the sensor. Take a unit normal to that projected edge. The distance along this normal of a point chosen uniformly inside a square pixel has a trapezoidal density. Along a row or column the density is uniform. The difference of two values of its cumulative distribution gives the area between the two parallel edges of a face inside the pixel.

The shader expands the raster footprint across the member so even a sample between faces can receive their contributions. It keeps the ends at their original positions. The visible area of the later face is reserved when calculating opacity for the earlier face, so the two contributions add in linear light. The surface still behaves like solid metal or timber. A final colourless draw writes the original box intersections to depth for the glass, river and [camera](optics.md). The extra meshes neither cast shadows nor enter the indirect lighting bake.

The integral is exact for a long parallel strip. The implementation evaluates the widths at midspan and lets ordinary rasterization handle the ends. Across the 29.644 m gangway the projected width of the channel at either end differs from its centre value by less than 0.007 pixel in the measured balcony view. At shallow angles, within six metres of camera depth, or when a section resolves across enough samples, the renderer returns to ordinary geometry. The transition blends the estimated area with the raster coverage. Intersections between several members in a pixel remain an approximation.

## Construction details

- The garden's 35 × 65 mm timber sits 6.5 mm into a painted 44 × 52 mm bearer. The timber overhang hides part of the paint. Its contribution is reserved before the steel is blended. At the next detail level the exposed steel can stand alone. The three stone blocks in each bay keep their individual joints.
- On each side of the gangway a 51 × 87 mm steel channel seats the safety glass. The 55 mm folded plate ends at the channel centre. Its top is buried by 25.5 mm, with 16 mm beneath each projecting edge. The exposed vertical plate uses conventional shading and depth. Suppressing the buried lid prevents it shining through the optically narrow seat.
- The two upper flanges face in opposite directions. A ray through a flange centre drops 1.116 m to the deck. It can cross 2.780 m before it clears the opposite timber edge. The calculation uses these distances in the local inclined frame and keeps ordinary coverage on the silhouette over open water. The diagonal braces, round brass grips, glass and boarding plate retain their original sampling.

## Measured checks

The controlled comparison used a 390 × 844 CSS viewport at device pixel ratio 2 and an active 499 × 1080 scene. The visitor walked for 128 frames at 30 Hz. An independent 8 × 8 grid of subpixel rays under the same camera and light supplied an approximate optical reference. The comparison applies one common exposure and display response with grain disabled. The extra rays were used only for measurement.

With two hardware samples the visible timber top measured 0.206 pixel and a training wire top measured 0.026 pixel. The garden wall's 140 × 15 pixel region fell from 14.68 to 11.16 levels of root mean square luma error. The clear timber section fell from 25.79 to 7.94. Very narrow wire highlights remain difficult to measure even on the finer reference grid.

On the gangway the seats' sunlit faces measured 0.202 and 0.211 pixel. The table covers the same 101 × 38 pixel area in every comparison. Values are in display levels from 0 to 255. The contour measurement takes the second difference of the error along the strongest fifth of reference edges.

| Hardware coverage | Luma RMS before | Luma RMS after | Contour RMS before | Contour RMS after |
| --- | ---: | ---: | ---: | ---: |
| One sample | 17.35 | 13.61 | 29.30 | 24.32 |
| Two samples | 11.29 | 9.81 | 23.11 | 18.43 |
| Four samples | 9.61 | 9.28 | 21.03 | 18.34 |

The comparison preserved every measured depth across 18 moving frames in each mode, with 2,448,468 readings per mode. Two walking approaches, a quay view, a view just outside the structure, a shallow view across the water and an evening view from the deck all returned identical scene colours with the gangway calculation enabled or disabled. The two elevated views changed the sampled rail surfaces. In the measured touch frame the gangway adds two draws and 144 triangles, sharing the garden's compiled programs. These counts describe work submitted to the renderer. Device speed depends on the GPU.

Following 364 points at 10 cm intervals along the rails gave a separate motion test. The balcony partly hid the metal in frames 111 to 116. In the fully visible stretch from 117 to 128, the RMS change in luma along those tracks fell from 34.64 to 19.48 for one sample, from 17.30 to 10.14 for two and from 9.74 to 5.95 for four. These numbers include any real change in illumination and perspective between frames.

Run the following checks from the project root. They compare the fitted members with the original instance buffers, exercise the level changes, verify the plate overlaps and deck intersections, and check walking and flight landings.

```sh
node --test tests/footprint.test.mjs tests/gangway*.test.mjs
```
