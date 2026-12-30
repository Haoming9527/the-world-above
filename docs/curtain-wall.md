# Reading the cylinder in the glass

From the loggia, look at the tower above the two short bridges on the right. Its upper face catches the collector ring in the opposite pressure wall. The narrow adjoining face looks back along the valley towards the daylight relay. Below that, a darker reflection of the neighbouring stepped terraces cuts across several floors. On the left, the cylindrical building breaks the same view into individual planar strips.

## What determines the reflection

The near and distant drawings share the same surveyed floor plates. The ordinary wall projects 154 mm out from the supporting shell. On office floors a deeper jamb lets an insulating unit turn in plan. On a drum the top of the glass leans inward. Each unit sits at least 128 mm behind its pressure rail. The extra return is 15.3% of the opening span, limited to 312 mm. The outer rail can therefore reach 466 mm. The lower rubber seal extends a little farther. The parcel test includes its toe.

At arm’s length the geometry and its shadow caster share those positions. Farther away the shader intersects a sightline through the outer opening with the sloping plane. It integrates the visible area behind the pressure rail when a pixel covers most of a bay. The sun must pass through the same opening. That last test matters where light nearly skims the wall. A panel tilted into the sun may be completely hidden behind its jamb.

For canted office glass, averaging the rough metal frame and clear pane can spread the direct glint several degrees beyond the solar image. The distant shader bounds that result by a second estimate from the glass front surface. It adds the projected variance of the finite solar disk to a Gaussian reflection with a 0.0117 radian standard deviation. The disk radius follows the same relay position and size as the visible light source. The smaller of the two estimates is retained. This conservative approximation can lose some energy near the shoulder of the highlight.

Office glass has an effective normal reflectance of roughly 27–36% in green. A higher-reflectance coating transmits less of the incident daylight. The colour follows the glass order for the building, with variations for repaired pressure plates. Service risers, blind drops and lit desks follow suites with several adjoining bays. These schedules share the same lease, face, floor and column at both distances. At night the baseline room lighting remains visible through unoccupied offices.

The reflected ray first has a distant candidate. It can reach the terrain, including a height correction, or the pressure wall. Structural hoops and radial stays are filtered by projected width. A narrow highlight from 144 collector terminals is integrated across the footprint of the reflected ray. Humidity comes from the same four moving cloud bands as the sunlight. The model uses a paired sample on each crossing and a separate atmospheric path back to the pane.

Closer buildings can cover this distant view. The fragment carrying the reflection now uses both tangent offsets from its own parcel. The previous axial coordinate subtracted the surveyed origin a second time. On the large right-hand tower this displaced the search by **708 metres**. A second index records occupied volumes of tall buildings, including the open slots between wings and setbacks. With the [open courts and service roofs](skyline.md), it occupies 182,064 bytes in the existing parcel texture, before the diffuse lighting rows. It adds no texture binding or camera pass.

## Reference observations

- The [Guardian SunGuard product summary](https://www.guardianglass.com/content/dam/guardianindustriesholdings/collateral/usca/SunGuard-Product-Summary_2023Jul11.pdf#page=3) gives plausible exterior reflectance and visible transmission ranges for selective insulating glass. The scene uses approximate RGB coefficients.
- [Five Manhattan West](https://be-exchange.org/wp-content/uploads/2021/06/beex_spotlightex_casestudies_5MW.pdf#page=1) and the [Shenzhen Energy Mansion](https://continuingeducation.bnpmedia.com/architect/courses/multi-sponsor/tall-buildings-1/) show two ways of setting the glazed plane back from its edges.
- [Hudson Yards seen across the river](https://meintripnachnewyork.com/blogs/news/besucher-guide-zu-den-hudson-yards-in-new-york) provided a check on the scale of a reflected skyline across storeys. The [Hopewell Centre](https://hopewellcentre.com/eng/pdf/HC_Brochure.pdf#page=2) shows how bright fins and occupied floors interrupt a curved wall.
- The direction, colour and strength of the collector reflection were checked against views rendered from individual windows inside the habitat. No reference photograph or rendered copy of the view is mapped onto the glass.

## Checks

Run the first three commands in the site directory. For the browser checks, leave the development server running on port 5178 and use a second terminal. Set `WORLD_URL` to choose a different origin and `OUT` to select a report directory.

```sh
node scripts/estate/curtain-check.mjs
node scripts/estate/physical.mjs
node scripts/estate/tectonics.mjs
npm run dev
```

```sh
node scripts/estate/curtain.mjs
node scripts/estate/photometry.mjs
```

The CPU check reads the packed index back against the building drawings. With the open courts it found 38 towers, 668 occupied volumes, 66 directed neighbour entries and 57,030 fitted openings. The browser and cost measurements below are from the original curtain wall study. [Towers beyond the river](skyline.md) describes the later skyline and the corresponding checks.

The browser check walks to the loggia at 60 steps per second. It reads two 32-bit floating-point regions of the live housing pass after frame 307. It reconstructs the oblique plate normal from the room dimensions and compares the reflected ray with that drawing. The isolated test and the production bundle each measured 18,719 usable rays at 1920 × 1080. Position errors remained below 0.841 mm and angular differences below 0.559° including fitted shims. The housing material used at most 12 active samplers.

With only the tower revision enabled, the sky, relay and water glitter changed by at most one level per 8-bit display channel in three control regions. For the same loggia walk, use rectangles starting at (463, 50), (972, 490) and (1008, 918) with sizes 767 × 316, 168 × 84 and 111 × 77 pixels respectively. Coordinates start at the top left.

Three independent cameras were set at representative panes to check incoming light. Each ray was reprojected to the pressure wall in the camera image. For the broad face, 3,235 samples gave a green-channel correlation of 0.879 and a mean absolute difference of 0.095 in linear scene units. The adjacent face was weaker at 0.482 and 0.062 over 2,397 samples. Its most uncertain area is the bright weather seen nearly along a cloud layer. The drum gave 0.788 and 0.033 over 283 samples. These are estimates of low-frequency radiance before the glass, exposure and display transfer.

For a separate low-sun test, a sightline from tower 1527 was reflected back to the viewer. Two camera sweeps at 405 and 730 m covered eight offsets from −1° to +10° at 17.8 hours. The central 194 × 220 pixel crop at 405 m had 4,386 pixels above a display luma of 220 at alignment and 108 at 5°. Without the bound it had 8,628 and 3,279 respectively. The bright spot remains visible on axis. A perfectly aligned pane can still clip to white. The test used the normal 36° vertical field of view for this sightline at 1336 × 772. Its luma calculation uses Rec. 709 weights on the display bytes.

## Rendering cost

The isolated test alternated two warm Chromium contexts on an NVIDIA GB10 using ANGLE OpenGL. The WebGL timer covers the housing draw with shadow refresh disabled. It excludes loading, controller updates and the rest of the frame. Nine stations each contributed 28 samples after ten warm-up draws. The averages below are means of the nine station medians.

| Setting | Original | Revised | Change | Balcony change |
| --- | ---: | ---: | ---: | ---: |
| 1920 × 1080, tier 2 | 2.348 ms | 2.785 ms | +0.437 ms | +0.439 ms |
| 832 × 482, tier 0 | 0.788 ms | 0.891 ms | +0.103 ms | +0.091 ms |

The draw count stayed the same. Touch emulation checked the compact geometry and shader path on the desktop GPU. Each housing program used at most 12 samplers. In the shared compact build the close glazing used 11 and the separate solid lining used all 16.

A second run used the assembled production bundle at 1920 × 1080, tier 2. It covered full frames with slight camera motion and normal shadow refresh at dawn and at night. Each fixed position had 18 warm-up frames and 80 recorded frames.

| View | Median GPU | 95th percentile GPU | Mean frame rate |
| --- | ---: | ---: | ---: |
| Loggia | 14.01 ms | 14.85 ms | 60.0 FPS |
| Above the tower | 14.84 ms | 22.18 ms | 60.0 FPS |
| Loggia at night | 14.40 ms | 21.97 ms | 60.0 FPS |

The frame rate records browser callbacks. The upper and night views both exceeded the 16.67 ms GPU budget at the 95th percentile. These timings describe one desktop session. Actual devices and touch browsers may differ.

## Limits to inspect

- The neighbourhood test keeps up to four tall neighbours within 270 m, traces to 240 m and fades the result over the final 31 m. An additional self-reflection test fades from 141 to 180 m from the eye. The detailed neighbouring towers fade out from 1,580 to 2,130 m.
- Reflected drums use elliptical envelopes around the built chords. Tight rounded corners use rectangular bounds. Opaque ribs, narrow planting, pedestrians and moving vehicles do not receive their own reflected silhouettes. Secondary windows approximate a single bounce. The distant terrain sample cannot resolve individual houses.
- The distant folded plane describes the glass inside its jamb. Its world origin remains at the shell, so there is a small parallax difference when real millwork streams in. The curved corner fillets retain a continuous shell even nearby.
- At very shallow sun angles the shadow atlas can soften a thin ledge into neighbouring panes. This is most apparent on the smaller wings of 995 and 207. The weather model samples integrated opacity, so clouds and the collector highlight can broaden or brighten when viewed through a curved or dirty pane. Fine blind slats and room lights can merge in compact views.
- Automatic exposure is live. In matched evening checks the two loggia directions shifted by 0.013 and 0.025 EV. A close view along the jamb shifted by 0.207 EV.

The source survey and derived positions carry **©swisstopo** under the [Swiss open geodata terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices).
