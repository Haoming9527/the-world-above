# Code history · Space City

The latest preceding message and first following message give context for each commit. All times are UTC in December 2026. Select an event ID for the surrounding actions.

## [C01](index.html#C01) · Build the inhabited cylinder, apartment, transit and waterfront in Three.js

29 Dec 05:23:20 · [293c1d4904](https://github.com/Haoming9527/the-world-above/commit/293c1d490496c2de9ce88b2f8ecdf06046d26f67) · [2131 files](code/C01-293c1d4904.tsv) · [Full diff](code/C01-293c1d4904.diff) · +215,745 −0

- Before · [U16](index.html#U16) · 29 Dec 05:22:58 · yes private github repo
- After · [A284](index.html#A284) · 29 Dec 05:23:41 · Your private GitHub repo is live at [Haoming9527/the-world-above](https://github.com/Haoming9527/the-world-above). I verified that GitHub has the first commit, `293c1d4`, with 2,131 files. I’m testing a clean clone now and will keep pushing the…

## [C02](index.html#C02) · Run physics, spatial audio and release checks from the package scripts

29 Dec 05:33:02 · [b59097467a](https://github.com/Haoming9527/the-world-above/commit/b59097467a9d0f14b52e65476498799d8b27315d) · [3 files](code/C02-b59097467a.tsv) · [Full diff](code/C02-b59097467a.diff) · +32 −11

- Before · [A287](index.html#A287) · 29 Dec 05:30:06 · The tree rendering change cut the median frame time at the shop entrance from 16.11 to 14.24 milliseconds. Across 12 desktop views, 17 pixels changed by one color level each. The settled mobile views matched exactly. I’m also measuring how much…
- After · [A288](index.html#A288) · 29 Dec 05:33:13 · I added a single `npm run verify` command to the repo. It passed all 239 tests, including 67 audio checks for things like hearing sounds through a doorway and locating a source overhead. I also verified the checksums for all 31 original recordings.

## [C03](index.html#C03) · Shade visible leaves once and cull station roofs in each camera

29 Dec 05:34:09 · [84608b8193](https://github.com/Haoming9527/the-world-above/commit/84608b8193aba44ec9b03f9ef764af0a1cae79ee) · [11 files](code/C03-84608b8193.tsv) · [Full diff](code/C03-84608b8193.diff) · +645 −5

- Before · [A288](index.html#A288) · 29 Dec 05:33:13 · I added a single `npm run verify` command to the repo. It passed all 239 tests, including 67 audio checks for things like hearing sounds through a doorway and locating a source overhead. I also verified the checksums for all 31 original recordings.
- After · [A289](index.html#A289) · 29 Dec 05:36:31 · In a live 1080p Chrome run, the walk averaged 59 FPS and the balcony held 60. The heaviest hillside view averaged about 55 while adaptive resolution was active. I also found a brief hitch on first arrival at the shops. I’m testing whether…

## [C04](index.html#C04) · Trim terrain beyond the view and prepare street textures between frames

29 Dec 05:47:43 · [82bf69275a](https://github.com/Haoming9527/the-world-above/commit/82bf69275adc53f5bc5055f2d0e7e8a2a0d86d6e) · [18 files](code/C04-82bf69275a.tsv) · [Full diff](code/C04-82bf69275a.diff) · +745 −45

- Before · [A293](index.html#A293) · 29 Dec 05:45:50 · The combined build passed 254 automated tests, including over 612,000 terrain checks. I found a separate issue with the loading screen. It sat at 83% while the town, transit and lighting were still being built. I’m connecting the progress bar…
- After · [A294](index.html#A294) · 29 Dec 05:49:22 · The latest checkpoint is on the private GitHub branch. I also checked the local production server against the build, and all 521 files matched byte for byte. I’ll repeat that check on the public URL so it covers assets you only encounter after…

## [C05](index.html#C05) · Keep flight steady across the axis, weather the steel and stage the first visit

29 Dec 05:56:47 · [8d912b81ce](https://github.com/Haoming9527/the-world-above/commit/8d912b81ce16f45b3a81969d70a2934b1436a4ef) · [32 files](code/C05-8d912b81ce.tsv) · [Full diff](code/C05-8d912b81ce.diff) · +2,038 −247

- Before · [A297](index.html#A297) · 29 Dec 05:55:28 · The keyboard flight test passed in Chrome, including the return to the bed. The third blind review is underway. I used the same camera positions, lens settings and moments in the walk as last time, so the reviewer sees the changes to the world…
- After · [A298](index.html#A298) · 29 Dec 05:57:33 · The third reviewer still judged all three views as CGI. The biggest concern was how little the bridge affected the water beneath it. They also flagged repeated tree shapes, jagged highlights and the large plant beside the curtains. I’ll test…

## [C06](index.html#C06) · Share the room colour and shadow position streams on compact devices

29 Dec 06:06:17 · [3a3c409c37](https://github.com/Haoming9527/the-world-above/commit/3a3c409c37187c9c6061974606cb54068342bed1) · [8 files](code/C06-3a3c409c37.tsv) · [Full diff](code/C06-3a3c409c37.diff) · +310 −13

- Before · [A302](index.html#A302) · 29 Dec 06:05:35 · The mesh test confirmed the problem. Of 3,214 sampled rays that hit the deck, the existing reflection code found only 126 with high confidence. I’ll use the bridge’s actual construction profiles to recover the missing reflections and leave the…
- After · [A303](index.html#A303) · 29 Dec 06:07:11 · I pushed the compact-device memory improvement to GitHub. It saved 16 MiB on the first frame and 29 MiB at peak in touch emulation. The shadow checks matched across all 327 million samples. Physical phone performance is still unverified.

## [C07](index.html#C07) · Reuse ash and copper finishes and reduce shadow storage across quality settings

29 Dec 06:36:06 · [d2829eecca](https://github.com/Haoming9527/the-world-above/commit/d2829eeccaf6a877cc67ebedbcb12b911bdd4c13) · [9 files](code/C07-d2829eecca.tsv) · [Full diff](code/C07-d2829eecca.diff) · +183 −24

- Before · [A316](index.html#A316) · 29 Dec 06:35:10 · The north bank now has 226 trees with more varied shapes and ages, including 44 willows whose branches stay visible as you approach. That added 0.15 milliseconds to the measured desktop balcony frame. Close views still take about 18…
- After · [A317](index.html#A317) · 29 Dec 06:36:20 · I pushed another verified update to the private repo. It saves 11–35 MiB of graphics memory after both shops load, depending on quality, and prepares a shader that previously compiled during the first walk to the balcony. Every tested shadow…

## [C08](index.html#C08) · Reflect decks and bowed girders in the moving canal and account for blocked skylight

29 Dec 06:36:44 · [fabc21aae2](https://github.com/Haoming9527/the-world-above/commit/fabc21aae210cdc2ec6e1158e7cb975122dd894e) · [10 files](code/C08-fabc21aae2.tsv) · [Full diff](code/C08-fabc21aae2.diff) · +814 −5

- Before · [A317](index.html#A317) · 29 Dec 06:36:20 · I pushed another verified update to the private repo. It saves 11–35 MiB of graphics memory after both shops load, depending on quality, and prepares a shader that previously compiled during the first walk to the balcony. Every tested shadow…
- After · [A318](index.html#A318) · 29 Dec 06:38:22 · The bridge update is on GitHub, and all 271 automated tests passed. I’ve also merged the trees on both banks locally. While the lighting is being prepared, I’m adding Firefox and WebKit checks to catch browser differences that Chromium’s phone…

## [C09](index.html#C09) · Checkpoint the waterfront, optics, browser repairs and remaining work at pause

29 Dec 06:55:49 · [aa28f1848c](https://github.com/Haoming9527/the-world-above/commit/aa28f1848cea9be12e224ed569b729811e0038d3) · [96 files](code/C09-aa28f1848c.tsv) · [Full diff](code/C09-aa28f1848c.diff) · +4,118 −152

- Before · [A327](index.html#A327) · 29 Dec 06:54:38 · I’m stopping the active work and saving a checkpoint with the current build, test results and remaining tasks. I’ll wait for you to say “continue” before resuming.
- After · [A328](index.html#A328) · 29 Dec 06:55:54 · The development server and background work are stopped. I’ve saved the current source and task list on a separate checkpoint branch so `main` stays unchanged. I’m confirming the private GitHub copy matches.

## [C10](index.html#C10) · Resume production from the preserved waterfront checkpoint

29 Dec 17:00:03 · [b14c6e8159](https://github.com/Haoming9527/the-world-above/commit/b14c6e815941e15a8975cbb8a7a9d36c23ffef10) · [1 files](code/C10-b14c6e8159.tsv) · [Full diff](code/C10-b14c6e8159.diff) · +0 −23

- Before · [A330](index.html#A330) · 29 Dec 16:58:58 · I’m resuming from the private checkpoint. I’ll check the saved build and unfinished revisions, then use Realistic for the next blind review and ChatGPT Sites for publication once the build passes.
- After · [A331](index.html#A331) · 29 Dec 17:00:11 · I verified that the local checkpoint matches the private GitHub copy and started a separate branch for the remaining work. The plant, bird and ferry landing checks are running in parallel. I’m preparing the outdoor lighting rebuild and checking…

## [C11](index.html#C11) · Keep live interior reflections on byte-only WebGL and document cross-browser tests

29 Dec 17:07:01 · [deac5c942f](https://github.com/Haoming9527/the-world-above/commit/deac5c942fe96ca909c9250442b315c23db9bbd9) · [9 files](code/C11-deac5c942f.tsv) · [Full diff](code/C11-deac5c942f.diff) · +142 −14

- Before · [A334](index.html#A334) · 29 Dec 17:06:03 · The fallback passed at the bed, balcony, square and pier in both desktop and portrait layouts. I checked all six faces of the apartment and washroom reflections through six levels of blur, including the change from day to night. These are…
- After · [A335](index.html#A335) · 29 Dec 17:07:16 · I saved the browser fixes and reproduction steps to the private GitHub branch. The 4K comparison also shows more light passing through the plant’s thin leaf edges, with no visible change to the curtains behind it.

## [C12](index.html#C12) · Curl the 90 leaflets in the west window and integrate their measured light field

29 Dec 17:09:49 · [1e15dd0eb8](https://github.com/Haoming9527/the-world-above/commit/1e15dd0eb8514c9e60633ebbf8bf873ab040207b) · [7 files](code/C12-1e15dd0eb8.tsv) · [Full diff](code/C12-1e15dd0eb8.diff) · +529 −62

- Before · [A336](index.html#A336) · 29 Dec 17:08:48 · The revised plant is slightly faster from the bed. At 25 cm, the extra leaf detail costs about 0.27 ms more per draw on the test GPU. The bird also passed the full 4K walk without invalid color values. I’m keeping both changes for the combined test.
- After · [A337](index.html#A337) · 29 Dec 17:10:49 · The plant and sparrow are now in the main working copy. The production build passed the source, physics and credit checks, and all 525 files served by the local preview matched the build. The ferry landing is the last piece I’m checking before…

## [C13](index.html#C13) · Sample plumage and claws at covered positions in the direct walking view

29 Dec 17:10:17 · [8d46af48e1](https://github.com/Haoming9527/the-world-above/commit/8d46af48e1a658b06b562fa3ac13a95f107c0f01) · [4 files](code/C13-8d46af48e1.tsv) · [Full diff](code/C13-8d46af48e1.diff) · +130 −2

- Before · [A336](index.html#A336) · 29 Dec 17:08:48 · The revised plant is slightly faster from the bed. At 25 cm, the extra leaf detail costs about 0.27 ms more per draw on the test GPU. The bird also passed the full 4K walk without invalid color values. I’m keeping both changes for the combined test.
- After · [A337](index.html#A337) · 29 Dec 17:10:49 · The plant and sparrow are now in the main working copy. The production build passed the source, physics and credit checks, and all 525 files served by the local preview matched the build. The ferry landing is the last piece I’m checking before…

## [C14](index.html#C14) · Integrate narrow metal and timber faces over the projected pixel at Pier 2

29 Dec 17:14:10 · [3acc022c73](https://github.com/Haoming9527/the-world-above/commit/3acc022c738e327c29a024de60e6b04d8be58a6e) · [13 files](code/C14-3acc022c73.tsv) · [Full diff](code/C14-3acc022c73.diff) · +528 −272

- Before · [A338](index.html#A338) · 29 Dec 17:13:20 · The gangway now flickers less as the camera moves. The repair passed all 13 landing and geometry checks, including support underfoot and rail collisions. I’ve started recalculating the indirect light for the waterfront, housing and station…
- After · [A339](index.html#A339) · 29 Dec 17:14:36 · The first lighting pass traced just over a billion paths through 22.9 million triangles. It finished in 34 seconds on the GB10. I’ll check the resulting light under benches, roofs and trees, then test how exposure changes when walking into the open.

## [C15](index.html#C15) · Report live frame intervals and resolution changes across repeatable keyboard and touch visits

29 Dec 17:16:13 · [774995c839](https://github.com/Haoming9527/the-world-above/commit/774995c8395ab50125f8392afe5ed629acc3f685) · [4 files](code/C15-774995c839.tsv) · [Full diff](code/C15-774995c839.diff) · +155 −0

- Before · [A340](index.html#A340) · 29 Dec 17:15:49 · The light checks now show the expected progression from shade to daylight. The bench receives about 16% of open-sky light, the aisle 27%, and the promenade 91%. I’ve also added a repeatable performance route that counts the slow frames during…
- After · [A341](index.html#A341) · 29 Dec 17:17:32 · The residential lighting maps are complete for both graphics profiles. Across 109,205 pieces of housing geometry, all 30,240 pairs of chart seams matched. The station square is finishing now. Next I’ll compare the browser’s lighting against the…

## [C16](index.html#C16) · Recompute five-bounce lighting on both banks, the station and cooperative housing

29 Dec 17:22:08 · [8c13e0d49b](https://github.com/Haoming9527/the-world-above/commit/8c13e0d49b4798feaf880b152948fc3bf7c499ea) · [19 files](code/C16-8c13e0d49b.tsv) · [Full diff](code/C16-8c13e0d49b.diff) · +15 −15

- Before · [A344](index.html#A344) · 29 Dec 17:21:33 · All 277 automated tests passed on the combined build. I’m comparing the installed lighting against the trial captures now. Once that matches, I’ll freeze this version and capture the same three views used in the previous blind reviews.
- After · [A345](index.html#A345) · 29 Dec 17:22:55 · The cameras, timing and movement match the earlier review exactly. The bridge now breaks up the reflected light all the way across the water, and the sun glitter, wake and tripod shadow are still visible. I’ll send the three anonymous captures…

## [C17](index.html#C17) · Resolve the compact walking image from a finer HDR field on capable WebGL devices

29 Dec 17:47:37 · [7699ac0b28](https://github.com/Haoming9527/the-world-above/commit/7699ac0b28cc13eb46d58352fa72e8e4afff71f9) · [17 files](code/C17-7699ac0b28.tsv) · [Full diff](code/C17-7699ac0b28.diff) · +421 −105

- Before · [A359](index.html#A359) · 29 Dec 17:46:56 · The sharper mobile view added about 61 MiB of graphics memory in the test browser. Switching to Ultra and back twice showed no accumulating memory use. The desktop opening stayed visually unchanged, and the mobile camera followed the same path…
- After · [A360](index.html#A360) · 29 Dec 17:48:04 · I saved the camera changes to the private GitHub branch. I also tested losing the graphics context during startup and during play. Both runs recovered in Lite mode, and the visitor could walk again. I’m profiling the street and balcony now to…

## [C18](index.html#C18) · Recover interrupted texture, geometry and audio transfers and bound same-origin retries

30 Dec 02:30:20 · [9f9f514265](https://github.com/Haoming9527/the-world-above/commit/9f9f51426521cf9b120335f4175062fc91b5e90f) · [48 files](code/C18-9f9f514265.tsv) · [Full diff](code/C18-9f9f514265.diff) · +679 −165

- Before · [A364](index.html#A364) · 30 Dec 02:29:37 · I reproduced an interrupted download during entry and tested the fix on desktop and touch. Both loaded the world, let the visitor walk and fly, and finished with no missing assets. Permanent failures stopped after the expected number of…
- After · [A365](index.html#A365) · 30 Dec 02:31:44 · The recovery fix is now in the private repo. All 286 automated tests passed. I also measured how much riverbed the renderer shades before drawing the water. It’s about 280,000 pixels in the balcony view, so I’m testing a cheaper calculation for…

## [C19](index.html#C19) · Bring the early ferry shift, companions and articulated commuters into the waterfront view

30 Dec 02:41:16 · [83d4a6e3b5](https://github.com/Haoming9527/the-world-above/commit/83d4a6e3b5798597ae886290887e2e73110f2fec) · [23 files](code/C19-83d4a6e3b5.tsv) · [Full diff](code/C19-83d4a6e3b5.diff) · +780 −79

- Before · [A368](index.html#A368) · 30 Dec 02:40:43 · The morning ferry crowd is in the working build. From the balcony, you can now see people crossing the bridge and waiting under the shelter, with shadows following the deck slope. I’ve also checked the new blanket close up. Its stripe follows…
- After · [A369](index.html#A369) · 30 Dec 02:44:26 · I’ve started recomputing the apartment’s indirect light using the revised blanket, pullover, chair and timber finishes. On the hillside, I added road approaches, courtyards and 6,800 trees. The new building shadows agreed with an independent…

## [C20](index.html#C20) · Carry surveyed roads, gardens, planted rows and sunlit roof profiles up the cylinder

30 Dec 02:43:09 · [c5b791883c](https://github.com/Haoming9527/the-world-above/commit/c5b791883c71282b8e24b99429b4f1a907289233) · [28 files](code/C20-c5b791883c.tsv) · [Full diff](code/C20-c5b791883c.diff) · +829 −29

- Before · [A368](index.html#A368) · 30 Dec 02:40:43 · The morning ferry crowd is in the working build. From the balcony, you can now see people crossing the bridge and waiting under the shelter, with shadows following the deck slope. I’ve also checked the new blanket close up. Its stripe follows…
- After · [A369](index.html#A369) · 30 Dec 02:44:26 · I’ve started recomputing the apartment’s indirect light using the revised blanket, pullover, chair and timber finishes. On the hillside, I added road approaches, courtyards and 6,800 trees. The new building shadows agreed with an independent…

## [C21](index.html#C21) · Light woven seats and knitwear with the apartment probes and preserve timber end grain

30 Dec 02:43:57 · [01e91e0a87](https://github.com/Haoming9527/the-world-above/commit/01e91e0a879d88c15e88ca81e0814dd1eead1997) · [16 files](code/C21-01e91e0a87.tsv) · [Full diff](code/C21-01e91e0a87.diff) · +565 −17

- Before · [A368](index.html#A368) · 30 Dec 02:40:43 · The morning ferry crowd is in the working build. From the balcony, you can now see people crossing the bridge and waiting under the shelter, with shadows following the deck slope. I’ve also checked the new blanket close up. Its stripe follows…
- After · [A369](index.html#A369) · 30 Dec 02:44:26 · I’ve started recomputing the apartment’s indirect light using the revised blanket, pullover, chair and timber finishes. On the hillside, I added road approaches, courtyards and 6,800 trees. The new building shadows agreed with an independent…

## [C22](index.html#C22) · Reweave the throw, seat its hem on the duvet and trace the updated room and garments

30 Dec 02:55:18 · [ebd99a4988](https://github.com/Haoming9527/the-world-above/commit/ebd99a4988a2d14f4c78b0609e2c4fff8cd433b8) · [34 files](code/C22-ebd99a4988.tsv) · [Full diff](code/C22-ebd99a4988.diff) · +1,562 −257

- Before · [A374](index.html#A374) · 30 Dec 02:54:12 · The new riverside paths are walkable on both graphics profiles. I checked 139,506 positions per profile and reached all 30 outdoor seats. The bridge’s thin suspension wires also matched a 64-ray reference within 0.7% of the projected area.
- After · [A375](index.html#A375) · 30 Dec 02:55:26 · I found a material issue on the chair. A few of the brightest yarn tips reflected more light than they received. I capped that response and checked both fabric resolutions. The change leaves the panel’s average colour effectively unchanged. The…

## [C23](index.html#C23) · Carry terraces to the viaduct, fit drains at the abutments and recheck the expanded paths

30 Dec 02:55:18 · [7352f0320d](https://github.com/Haoming9527/the-world-above/commit/7352f0320d7e172ffe45bb911b2a4de90c713880) · [17 files](code/C23-7352f0320d.tsv) · [Full diff](code/C23-7352f0320d.diff) · +778 −100

- Before · [A374](index.html#A374) · 30 Dec 02:54:12 · The new riverside paths are walkable on both graphics profiles. I checked 139,506 positions per profile and reached all 30 outdoor seats. The bridge’s thin suspension wires also matched a 64-ray reference within 0.7% of the projected area.
- After · [A375](index.html#A375) · 30 Dec 02:55:26 · I found a material issue on the chair. A few of the brightest yarn tips reflected more light than they received. I capped that response and checked both fabric resolutions. The change leaves the panel’s average colour effectively unchanged. The…

## [C24](index.html#C24) · Grow four riverside crown structures with individual hanging shoots and gaps below the pollards

30 Dec 02:55:18 · [f7da6291a0](https://github.com/Haoming9527/the-world-above/commit/f7da6291a004485b026b7d5845e18509d3be91d8) · [22 files](code/C24-f7da6291a0.tsv) · [Full diff](code/C24-f7da6291a0.diff) · +684 −158

- Before · [A374](index.html#A374) · 30 Dec 02:54:12 · The new riverside paths are walkable on both graphics profiles. I checked 139,506 positions per profile and reached all 30 outdoor seats. The bridge’s thin suspension wires also matched a 64-ray reference within 0.7% of the projected area.
- After · [A375](index.html#A375) · 30 Dec 02:55:26 · I found a material issue on the chair. A few of the brightest yarn tips reflected more light than they received. I capped that response and checked both fabric resolutions. The change leaves the panel’s average colour effectively unchanged. The…

## [C25](index.html#C25) · Resolve bridge wires against water and integrate their projected shadows on the oak deck

30 Dec 02:55:18 · [4ab4a6c276](https://github.com/Haoming9527/the-world-above/commit/4ab4a6c2760834fd6dd93ea1ddce2ce037c82e75) · [15 files](code/C25-4ab4a6c276.tsv) · [Full diff](code/C25-4ab4a6c276.diff) · +584 −152

- Before · [A374](index.html#A374) · 30 Dec 02:54:12 · The new riverside paths are walkable on both graphics profiles. I checked 139,506 positions per profile and reached all 30 outdoor seats. The bridge’s thin suspension wires also matched a 64-ray reference within 0.7% of the projected area.
- After · [A375](index.html#A375) · 30 Dec 02:55:26 · I found a material issue on the chair. A few of the brightest yarn tips reflected more light than they received. I capped that response and checked both fabric resolutions. The change leaves the panel’s average colour effectively unchanged. The…

## [C26](index.html#C26) · Confine fragment discard to the tile spans that can contain a railway entrance

30 Dec 02:55:18 · [99988db326](https://github.com/Haoming9527/the-world-above/commit/99988db32617bb61ca0485d754141ad330a7156e) · [12 files](code/C26-99988db326.tsv) · [Full diff](code/C26-99988db326.diff) · +289 −45

- Before · [A374](index.html#A374) · 30 Dec 02:54:12 · The new riverside paths are walkable on both graphics profiles. I checked 139,506 positions per profile and reached all 30 outdoor seats. The bridge’s thin suspension wires also matched a 64-ray reference within 0.7% of the projected area.
- After · [A375](index.html#A375) · 30 Dec 02:55:26 · I found a material issue on the chair. A few of the brightest yarn tips reflected more light than they received. I capped that response and checked both fabric resolutions. The change leaves the panel’s average colour effectively unchanged. The…

## [C27](index.html#C27) · Continue hand-worn ash grain around rolled chair edges and verify every texture triangle

30 Dec 03:02:50 · [ee4878cdf6](https://github.com/Haoming9527/the-world-above/commit/ee4878cdf6e6d42df9e1eadbde4c72e2378031aa) · [3 files](code/C27-ee4878cdf6.tsv) · [Full diff](code/C27-ee4878cdf6.diff) · +44 −3

- Before · [A381](index.html#A381) · 30 Dec 03:01:56 · The installed lighting matched every sampled exposure reading. A separate terrain test caught one desktop pixel near the eastern tunnel that changed by three colour levels, above the two-level limit. The geometry matched exactly. I’m tracing…
- After · [A382](index.html#A382) · 30 Dec 03:03:00 · I’ve reproduced the difference on a patch of grass about 33 metres beyond the tracks. The tunnel edge and rails line up. I’m comparing the texture and light calculations separately to find which one changes. The verified waterfront lighting is…

## [C28](index.html#C28) · Rebake and verify the waterfront, civic square and house lighting and repeat fifteen one-hour traffic checks

30 Dec 03:02:51 · [60f7150110](https://github.com/Haoming9527/the-world-above/commit/60f715011051dc090088701df11cc5d549c594c5) · [20 files](code/C28-60f7150110.tsv) · [Full diff](code/C28-60f7150110.diff) · +17 −17

- Before · [A381](index.html#A381) · 30 Dec 03:01:56 · The installed lighting matched every sampled exposure reading. A separate terrain test caught one desktop pixel near the eastern tunnel that changed by three colour levels, above the two-level limit. The geometry matched exactly. I’m tracing…
- After · [A382](index.html#A382) · 30 Dec 03:03:00 · I’ve reproduced the difference on a patch of grass about 33 metres beyond the tracks. The tunnel edge and rails line up. I’m comparing the texture and light calculations separately to find which one changes. The verified waterfront lighting is…

## [C29](index.html#C29) · Allow the two upholstery maps in the isolated breakfast fixture

30 Dec 03:09:38 · [d9bcd10ca1](https://github.com/Haoming9527/the-world-above/commit/d9bcd10ca1a5d4be688ce4083b6abd678a3939bb) · [1 files](code/C29-d9bcd10ca1.tsv) · [Full diff](code/C29-d9bcd10ca1.diff) · +2 −1

- Before · [A387](index.html#A387) · 30 Dec 03:09:27 · The 80-view comparison passed. All surface coordinates matched, and across each set of 40 images only one displayed pixel changed by a single colour level. On the desktop GPU, terrain rendering fell from 5.12 to 2.30 ms at the balcony and from…
- After · [A388](index.html#A388) · 30 Dec 03:10:36 · A clean checkout from your private GitHub repo reproduced all 527 release files byte for byte. I’ve frozen this version and captured the same three views at the same walking positions. The next reviewer will see only those anonymous images and…

## [C30](index.html#C30) · Keep the full constrained crown on fine survey tiles and retain coarse-grid coverage

30 Dec 03:09:38 · [147d5d87c2](https://github.com/Haoming9527/the-world-above/commit/147d5d87c26f0dad2e0c324f4dbae64629077cb2) · [5 files](code/C30-147d5d87c2.tsv) · [Full diff](code/C30-147d5d87c2.diff) · +35 −7

- Before · [A387](index.html#A387) · 30 Dec 03:09:27 · The 80-view comparison passed. All surface coordinates matched, and across each set of 40 images only one displayed pixel changed by a single colour level. On the desktop GPU, terrain rendering fell from 5.12 to 2.30 ms at the balcony and from…
- After · [A388](index.html#A388) · 30 Dec 03:10:36 · A clean checkout from your private GitHub repo reproduced all 527 release files byte for byte. I’ve frozen this version and captured the same three views at the same walking positions. The next reviewer will see only those anonymous images and…

## [C31](index.html#C31) · Let the pullover settle under its own weight and check the rolled cuff

30 Dec 03:46:05 · [36cdb76b52](https://github.com/Haoming9527/the-world-above/commit/36cdb76b524fd3e579725bf0e98fd45997e0f9aa) · [11 files](code/C31-36cdb76b52.tsv) · [Full diff](code/C31-36cdb76b52.diff) · +550 −144

- Before · [A407](index.html#A407) · 30 Dec 03:44:16 · The clearance check found paving over a shrub beside the service path. I’ll adjust that edge and check the rest of the route against the planted beds, including the space a walker needs to get past.
- After · [A408](index.html#A408) · 30 Dec 03:46:25 · The paving now clears all 1,033 plants checked in this part of the district. I’ve also pushed the apartment, glass and lighting changes to the private GitHub repo and confirmed it’s still private. The public site remains unpublished while I…

## [C32](index.html#C32) · Seat oak lining on clips and reflect the loggia in the laminated guard

30 Dec 03:46:05 · [e970bc9d3a](https://github.com/Haoming9527/the-world-above/commit/e970bc9d3ab682aa194aacf0507d2c4696ea33d9) · [15 files](code/C32-e970bc9d3a.tsv) · [Full diff](code/C32-e970bc9d3a.diff) · +1,329 −34

- Before · [A407](index.html#A407) · 30 Dec 03:44:16 · The clearance check found paving over a shrub beside the service path. I’ll adjust that edge and check the rest of the route against the planted beds, including the space a walker needs to get past.
- After · [A408](index.html#A408) · 30 Dec 03:46:25 · The paving now clears all 1,033 plants checked in this part of the district. I’ve also pushed the apartment, glass and lighting changes to the private GitHub repo and confirmed it’s still private. The public site remains unpublished while I…

## [C33](index.html#C33) · Reacquire room transport and re-anchor moving detail in both light fields

30 Dec 03:46:05 · [c137161ce0](https://github.com/Haoming9527/the-world-above/commit/c137161ce04feb606859dc482cd2513b4f5decbb) · [11 files](code/C33-c137161ce0.tsv) · [Full diff](code/C33-c137161ce0.diff) · +3 −3

- Before · [A407](index.html#A407) · 30 Dec 03:44:16 · The clearance check found paving over a shrub beside the service path. I’ll adjust that edge and check the rest of the route against the planted beds, including the space a walker needs to get past.
- After · [A408](index.html#A408) · 30 Dec 03:46:25 · The paving now clears all 1,033 plants checked in this part of the district. I’ve also pushed the apartment, glass and lighting changes to the private GitHub repo and confirmed it’s still private. The public site remains unpublished while I…

## [C34](index.html#C34) · Resolve the sparrow’s call, planted toes and rail shadow in the live light field

30 Dec 03:48:20 · [62bb11f6d3](https://github.com/Haoming9527/the-world-above/commit/62bb11f6d390c96dea1613dda910ce513268a8ab) · [13 files](code/C34-62bb11f6d3.tsv) · [Full diff](code/C34-62bb11f6d3.diff) · +217 −77

- Before · [A408](index.html#A408) · 30 Dec 03:46:25 · The paving now clears all 1,033 plants checked in this part of the district. I’ve also pushed the apartment, glass and lighting changes to the private GitHub repo and confirmed it’s still private. The public site remains unpublished while I…
- After · [A409](index.html#A409) · 30 Dec 03:48:26 · The sparrow now turns toward its call, so its bill stands out against the river. The motion test found no foot slip across 42,614 grounded poses. I’ve checked the combined bird and apartment lighting through 4K, and the next benchmark will…

## [C35](index.html#C35) · Spread street textures, lift resources and audio startup across the approach

30 Dec 03:58:26 · [ec2d198051](https://github.com/Haoming9527/the-world-above/commit/ec2d1980519bfd312f801b44dfc2158b3535ac10) · [14 files](code/C35-ec2d198051.tsv) · [Full diff](code/C35-ec2d198051.diff) · +279 −129

- Before · [A414](index.html#A414) · 30 Dec 03:57:45 · The new steps and return path are in place. I found 65 old retaining stones that would protrude through the resurfaced areas. The builder now omits those exposed faces and keeps the remaining 129 stones along the slope.
- After · [A415](index.html#A415) · 30 Dec 04:01:22 · The gauge is working in both browser layouts. I checked five clock settings, including a return to sunrise, and the camera came back to its original position. Close views also exposed a lighting issue under the arches, where the recessed…

## [C36](index.html#C36) · Retain the measured shrub beds through the long views below both guideways

30 Dec 04:34:00 · [b9cdd838e1](https://github.com/Haoming9527/the-world-above/commit/b9cdd838e10465f14027f074af1dcd197fe8c248) · [15 files](code/C36-b9cdd838e1.tsv) · [Full diff](code/C36-b9cdd838e1.diff) · +1,241 −25

- Before · [A427](index.html#A427) · 30 Dec 04:32:50 · All 300 automated tests passed on the merged build. The browser walkthrough checked 139,506 locations along the neighbourhood routes in each layout, found no obstructions and confirmed all 30 outdoor table places remained reachable. I’m…
- After · [A428](index.html#A428) · 30 Dec 04:37:01 · I checked all 2,417 pedestrian and vehicle routes against the new barriers. The routes cleared 353,668 sampled positions across 13.81 km, and the updated waterworks and stairways are backed up in the private repository.

## [C37](index.html#C37) · Join the eastern and western frontages to the municipal streets and differentiate their paving

30 Dec 04:34:00 · [638e6639b1](https://github.com/Haoming9527/the-world-above/commit/638e6639b1e974ac92b98855ed221c625c8dfd3c) · [11 files](code/C37-638e6639b1.tsv) · [Full diff](code/C37-638e6639b1.diff) · +1,305 −10

- Before · [A427](index.html#A427) · 30 Dec 04:32:50 · All 300 automated tests passed on the merged build. The browser walkthrough checked 139,506 locations along the neighbourhood routes in each layout, found no obstructions and confirmed all 30 outdoor table places remained reachable. I’m…
- After · [A428](index.html#A428) · 30 Dec 04:37:01 · I checked all 2,417 pedestrian and vehicle routes against the new barriers. The routes cleared 353,668 sampled positions across 13.81 km, and the updated waterworks and stairways are backed up in the private repository.

## [C38](index.html#C38) · Preserve smooth plaster shading at grazing angles and fit the upholstery and cabinet wear

30 Dec 04:34:00 · [d3260b4c92](https://github.com/Haoming9527/the-world-above/commit/d3260b4c922ec774eea9cfdb2e3c5b9e62a57dea) · [11 files](code/C38-d3260b4c92.tsv) · [Full diff](code/C38-d3260b4c92.diff) · +657 −12

- Before · [A427](index.html#A427) · 30 Dec 04:32:50 · All 300 automated tests passed on the merged build. The browser walkthrough checked 139,506 locations along the neighbourhood routes in each layout, found no obstructions and confirmed all 30 outdoor table places remained reachable. I’m…
- After · [A428](index.html#A428) · 30 Dec 04:37:01 · I checked all 2,417 pedestrian and vehicle routes against the new barriers. The routes cleared 353,668 sampled positions across 13.81 km, and the updated waterworks and stairways are backed up in the private repository.

## [C39](index.html#C39) · Build the North Strand filter beds, water clock, stairs and five-bounce transfer field

30 Dec 04:34:00 · [bdc8187aa5](https://github.com/Haoming9527/the-world-above/commit/bdc8187aa521f6531f22388674b03619ffce6702) · [49 files](code/C39-bdc8187aa5.tsv) · [Full diff](code/C39-bdc8187aa5.diff) · +3,052 −121

- Before · [A427](index.html#A427) · 30 Dec 04:32:50 · All 300 automated tests passed on the merged build. The browser walkthrough checked 139,506 locations along the neighbourhood routes in each layout, found no obstructions and confirmed all 30 outdoor table places remained reachable. I’m…
- After · [A428](index.html#A428) · 30 Dec 04:37:01 · I checked all 2,417 pedestrian and vehicle routes against the new barriers. The routes cleared 353,668 sampled positions across 13.81 km, and the updated waterworks and stairways are backed up in the private repository.

## [C40](index.html#C40) · Connect each place and asset generator to the editable field guide

30 Dec 04:39:42 · [a19e28134f](https://github.com/Haoming9527/the-world-above/commit/a19e28134f4150da11c94531dc02fed11db4f576) · [3 files](code/C40-a19e28134f.tsv) · [Full diff](code/C40-a19e28134f.diff) · +96 −0

- Before · [A430](index.html#A430) · 30 Dec 04:39:23 · The new blinds and gallery openings passed a direct sunlight test. At three afternoon angles, 15,566 rays reached an open gallery and the lowered blind next door blocked the matching rays. I’ve also added a field guide to the source so you can…
- After · [A431](index.html#A431) · 30 Dec 04:42:06 · The housing changes passed the combined build. A separate lighting check caught an issue the main tests missed. The updated pear trees let more sky through than the ground shading assumed, so I’m recalculating the shade from the actual branches…

## [C41](index.html#C41) · Fit blinds, glazed staircases and gallery roofs to 42 uphill leases

30 Dec 04:44:03 · [455cd1ae48](https://github.com/Haoming9527/the-world-above/commit/455cd1ae4844bea2ea8a36276d9ff0235e40f2e1) · [22 files](code/C41-455cd1ae48.tsv) · [Full diff](code/C41-455cd1ae48.diff) · +1,381 −69

- Before · [A431](index.html#A431) · 30 Dec 04:42:06 · The housing changes passed the combined build. A separate lighting check caught an issue the main tests missed. The updated pear trees let more sky through than the ground shading assumed, so I’m recalculating the shade from the actual branches…
- After · [A432](index.html#A432) · 30 Dec 04:44:08 · The waterfront lighting is rebuilt with the new gallery houses. Both graphics settings reproduced the same morning water level after a full day cycle, and the GPU lighting samples matched the independent calculation to within 0.00002.

## [C42](index.html#C42) · Recompute the Strand bounce field with the fitted housing

30 Dec 04:44:03 · [84d6b1bbd8](https://github.com/Haoming9527/the-world-above/commit/84d6b1bbd8ab0e594678f57120a1f93cfef5ef7e) · [2 files](code/C42-84d6b1bbd8.tsv) · [Full diff](code/C42-84d6b1bbd8.diff) · +2 −2

- Before · [A431](index.html#A431) · 30 Dec 04:42:06 · The housing changes passed the combined build. A separate lighting check caught an issue the main tests missed. The updated pear trees let more sky through than the ground shading assumed, so I’m recalculating the shade from the actual branches…
- After · [A432](index.html#A432) · 30 Dec 04:44:08 · The waterfront lighting is rebuilt with the new gallery houses. Both graphics settings reproduced the same morning water level after a full day cycle, and the GPU lighting samples matched the independent calculation to within 0.00002.

## [C43](index.html#C43) · Fit crown and trunk projections to the current meshes and separate the local lighting checks

30 Dec 04:51:16 · [4cc6918093](https://github.com/Haoming9527/the-world-above/commit/4cc691809364dfdc3a97600905596a8232475037) · [8 files](code/C43-4cc6918093.tsv) · [Full diff](code/C43-4cc6918093.diff) · +142 −63

- Before · [A435](index.html#A435) · 30 Dec 04:50:30 · The compact layout passed the minimum WebGL texture test. I found a separate issue on desktops that expose the same 16-slot limit. The detailed terrain still rendered, but Three.js logged warnings every frame. I’m changing how those devices…
- After · [A436](index.html#A436) · 30 Dec 04:53:07 · I’ve packed the horizon data into an unused channel of the terrain map for those desktops. The next check compares over five million lighting samples against the original map, including the seam where the landscape wraps around the cylinder.

## [C44](index.html#C44) · Pack the horizon without sacrificing detail on a 16-unit desktop

30 Dec 04:56:42 · [605532fe74](https://github.com/Haoming9527/the-world-above/commit/605532fe74da8810e788221466f0cad8c9291c86) · [7 files](code/C44-605532fe74.tsv) · [Full diff](code/C44-605532fe74.diff) · +226 −6

- Before · [A439](index.html#A439) · 30 Dec 04:56:00 · The 16-slot desktop fix passed 5,253,125 GPU comparisons with no texture warnings. It kept the 4096-pixel terrain tiles. On the emulated phone, leaving the apartment freed 96.77 MiB of graphics storage, and two return trips restored every…
- After · [A440](index.html#A440) · 30 Dec 04:57:04 · All 307 automated tests passed. I’ve saved the sixth review build in the private repository and started capturing the same three viewpoints used in the previous round. I’ll compare the repairs at the original scale before sending the anonymous…

## [C45](index.html#C45) · Retain distant room detail across the street and stagger the return of the full mip chains

30 Dec 04:56:47 · [cb8242e64e](https://github.com/Haoming9527/the-world-above/commit/cb8242e64e098a4afb79fae7df12192210b1e940) · [6 files](code/C45-cb8242e64e.tsv) · [Full diff](code/C45-cb8242e64e.diff) · +397 −0

- Before · [A439](index.html#A439) · 30 Dec 04:56:00 · The 16-slot desktop fix passed 5,253,125 GPU comparisons with no texture warnings. It kept the 4096-pixel terrain tiles. On the emulated phone, leaving the apartment freed 96.77 MiB of graphics storage, and two return trips restored every…
- After · [A440](index.html#A440) · 30 Dec 04:57:04 · All 307 automated tests passed. I’ve saved the sixth review build in the private repository and started capturing the same three viewpoints used in the previous round. I’ll compare the repairs at the original scale before sending the anonymous…

## [C46](index.html#C46) · Isolate ground return timing from the separate district shadow and diagnose invalid graphics draws

30 Dec 05:06:23 · [cbea9b5f6a](https://github.com/Haoming9527/the-world-above/commit/cbea9b5f6a0ba2805a5b3b222f65ff6a4d660949) · [1 files](code/C46-cbea9b5f6a.tsv) · [Full diff](code/C46-cbea9b5f6a.diff) · +5 −2

- Before · [A444](index.html#A444) · 30 Dec 05:06:04 · The current build held about 60 FPS in the steady scenes I tested on the desktop GPU. A few transitions still hit 100–117 ms, so I’m tracking those separately. The touch results come from browser emulation on the same GPU. I haven’t verified…
- After · [A445](index.html#A445) · 30 Dec 05:07:33 · I found two concrete causes of the review findings. The camera was capping the sun’s brightness before calculating lens scatter, and the river renderer was cutting off wave crests where they meet the ferries. I’ve preserved the reviewed build…

## [C47](index.html#C47) · Regrow the two window plants, turn their ceramics and relight the apartment and mulberry shade

30 Dec 06:14:35 · [5cc5592fe7](https://github.com/Haoming9527/the-world-above/commit/5cc5592fe773eaa1f1ff57f192e0062633d15211) · [41 files](code/C47-5cc5592fe7.tsv) · [Full diff](code/C47-5cc5592fe7.diff) · +2,079 −258

- Before · [A464](index.html#A464) · 30 Dec 06:13:28 · I checked Gallery 17 at sunrise, midday, sunset and night in Chrome, then returned to sunrise. All three lighting grids returned to their original values. The installed version matched all 21 portrait captures exactly. Across 21 desktop…
- After · [A465](index.html#A465) · 30 Dec 06:14:51 · The apartment update is saved in your [private GitHub repository](https://github.com/Haoming9527/the-world-above/commit/5cc5592fe773eaa1f1ff57f192e0062633d15211). All 312 tests passed. I also compared 28 installed apartment views against the…

## [C48](index.html#C48) · Seat six gallery pots on risers and tile, light each vessel and guard the full footprints

30 Dec 06:20:17 · [1a76371df6](https://github.com/Haoming9527/the-world-above/commit/1a76371df6d88cc9a4dbf98025766e5751c6f448) · [36 files](code/C48-1a76371df6.tsv) · [Full diff](code/C48-1a76371df6.diff) · +701 −79

- Before · [A466](index.html#A466) · 30 Dec 06:18:46 · I traced light independently on both sides of 2,304 leaf samples in the apartment and another 2,304 in the gallery. The current lighting misses some light arriving diagonally. A trial that includes those directions cut the gallery’s sky-light…
- After · [A467](index.html#A467) · 30 Dec 06:22:50 · The sunrise check now passes on keyboard and emulated touch walks. Before exposure, the direct sun measured about 151 times brighter than the strongest river glint on desktop and 176 times brighter in portrait. When I moved the camera behind…

## [C49](index.html#C49) · Record cold launches, plant draw cost and measured ceramic relief in Camellia

30 Dec 06:33:12 · [e2f513b777](https://github.com/Haoming9527/the-world-above/commit/e2f513b7771a5a0e0fd773aaa6e20ddbf24d7a70) · [1 files](code/C49-e2f513b777.tsv) · [Full diff](code/C49-e2f513b777.diff) · +46 −15

- Before · [A469](index.html#A469) · 30 Dec 06:31:05 · I found that a few leaves could reach beyond the area where their lighting was sampled, especially at the gallery wall. I’ve expanded that coverage and separated the balcony herbs from the tomato plant below them so light can’t bleed through…
- After · [A470](index.html#A470) · 30 Dec 06:33:58 · All 39,794 moving gallery vertices now stay inside their lighting volumes through the full gust and flutter range. The smallest margin is 9.75 mm. I also confirmed that changing the waterfront parcels left all 36,744 untouched lots in place.

## [C50](index.html#C50) · Recover directions of soft light across moving leaves in the apartment and gallery

30 Dec 07:15:42 · [0a71642d3c](https://github.com/Haoming9527/the-world-above/commit/0a71642d3cadc653debd2fd3c207dc2b330e8cb1) · [24 files](code/C50-0a71642d3c.tsv) · [Full diff](code/C50-0a71642d3c.diff) · +648 −192

- Before · [A488](index.html#A488) · 30 Dec 07:14:21 · The memory tests found another useful saving. In Chrome’s touch run, releasing the drawing surfaces behind uploaded signs freed about 47 MiB at startup and 73 MiB after travel. All 602 texture levels matched after re-upload, including after a…
- After · [A489](index.html#A489) · 30 Dec 07:16:57 · The updated waterfront, ferries, clouds, sunlight and plant lighting are now backed up in the [private GitHub repo](https://github.com/Haoming9527/the-world-above/tree/production/tamarind). The combined build passed 346 tests. The separate…

## [C51](index.html#C51) · Build out the wharf parcels, service courts and skyline structure

30 Dec 07:16:42 · [61ce11cdd7](https://github.com/Haoming9527/the-world-above/commit/61ce11cdd7d4809fc6b7309e63f5308c538fb588) · [80 files](code/C51-61ce11cdd7.tsv) · [Full diff](code/C51-61ce11cdd7.diff) · +7,038 −133

- Before · [A488](index.html#A488) · 30 Dec 07:14:21 · The memory tests found another useful saving. In Chrome’s touch run, releasing the drawing surfaces behind uploaded signs freed about 47 MiB at startup and 73 MiB after travel. All 602 texture levels matched after re-upload, including after a…
- After · [A489](index.html#A489) · 30 Dec 07:16:57 · The updated waterfront, ferries, clouds, sunlight and plant lighting are now backed up in the [private GitHub repo](https://github.com/Haoming9527/the-world-above/tree/production/tamarind). The combined build passed 346 tests. The separate…

## [C52](index.html#C52) · Give express, commuter and intake vessels distinct hulls and equipment

30 Dec 07:16:42 · [d1578a9910](https://github.com/Haoming9527/the-world-above/commit/d1578a99108ba5b9719388a47168266d9d57151a) · [16 files](code/C52-d1578a9910.tsv) · [Full diff](code/C52-d1578a9910.diff) · +829 −135

- Before · [A488](index.html#A488) · 30 Dec 07:14:21 · The memory tests found another useful saving. In Chrome’s touch run, releasing the drawing surfaces behind uploaded signs freed about 47 MiB at startup and 73 MiB after travel. All 602 texture levels matched after re-upload, including after a…
- After · [A489](index.html#A489) · 30 Dec 07:16:57 · The updated waterfront, ferries, clouds, sunlight and plant lighting are now backed up in the [private GitHub repo](https://github.com/Haoming9527/the-world-above/tree/production/tamarind). The combined build passed 346 tests. The separate…

## [C53](index.html#C53) · Couple river waves, reflected sunlight, clouds and lens glare

30 Dec 07:16:42 · [fc534c0e27](https://github.com/Haoming9527/the-world-above/commit/fc534c0e27cf87666282ba89e93b49d46c69193d) · [42 files](code/C53-fc534c0e27.tsv) · [Full diff](code/C53-fc534c0e27.diff) · +2,732 −449

- Before · [A488](index.html#A488) · 30 Dec 07:14:21 · The memory tests found another useful saving. In Chrome’s touch run, releasing the drawing surfaces behind uploaded signs freed about 47 MiB at startup and 73 MiB after travel. All 602 texture levels matched after re-upload, including after a…
- After · [A489](index.html#A489) · 30 Dec 07:16:57 · The updated waterfront, ferries, clouds, sunlight and plant lighting are now backed up in the [private GitHub repo](https://github.com/Haoming9527/the-world-above/tree/production/tamarind). The combined build passed 346 tests. The separate…

## [C54](index.html#C54) · Defer conservatively occluded storefront uploads on Lite

30 Dec 07:19:21 · [83af81389a](https://github.com/Haoming9527/the-world-above/commit/83af81389aad85e4db8c079520417d923073a536) · [9 files](code/C54-83af81389a.tsv) · [Full diff](code/C54-83af81389a.diff) · +415 −3

- Before · [A490](index.html#A490) · 30 Dec 07:19:09 · The combined build now passes 353 tests. All 128 street finishes hidden by the apartment floor could be skipped during the Lite reflection pass without changing the measured reflection. Looking closely at the room also revealed a thin dotted…
- After · [A491](index.html#A491) · 30 Dec 07:21:29 · The dotted highlight came from direct sunlight leaking through the shadow calculation at the plaster–concrete joint. Letting the concrete cast a shadow from both faces removed it. I’ll check the sunlit side for false shadows before keeping the…

## [C55](index.html#C55) · Keep sunlight behind the solid jamb without dimming exposed concrete

30 Dec 07:28:51 · [7e621bd00b](https://github.com/Haoming9527/the-world-above/commit/7e621bd00b3fc5f07a622cb145f5fa6221e6d786) · [5 files](code/C55-7e621bd00b.tsv) · [Full diff](code/C55-7e621bd00b.diff) · +169 −1

- Before · [A493](index.html#A493) · 30 Dec 07:25:04 · The window joint now passes all four graphics tiers. The revised shadow calculation matched the expected result at 3.69 million sample points across five sun angles. In the actual bedroom view, the 165 bright spots along the seam dropped to zero.
- After · [A494](index.html#A494) · 30 Dec 07:28:56 · I’ve kept the final independent review in reserve. The next check is how much morning light passes through the curtains as they open. The earlier lighting model treated the fabric too uniformly, which made the light on nearby surfaces less…

## [C56](index.html#C56) · Reconnect South Steps with a sheltered tap and a raised walk through Pear Court

30 Dec 07:30:17 · [8f968799b5](https://github.com/Haoming9527/the-world-above/commit/8f968799b532142196c3c84b1e324ed7817bf261) · [8 files](code/C56-8f968799b5.tsv) · [Full diff](code/C56-8f968799b5.diff) · +582 −6

- Before · [A494](index.html#A494) · 30 Dec 07:28:56 · I’ve kept the final independent review in reserve. The next check is how much morning light passes through the curtains as they open. The earlier lighting model treated the fabric too uniformly, which made the light on nearby surfaces less…
- After · [A495](index.html#A495) · 30 Dec 07:30:52 · Pear Court is now in the main build. I fixed a 3.8-metre gap in the pavement and added a sheltered bench, cycle parking and a working drinking tap. Walking, running, landing and using the tap passed on desktop and emulated touch. I’m…

## [C57](index.html#C57) · Integrate the waterfront gates, yards, trees and shop canopies into bank lighting

30 Dec 07:37:12 · [6a4d618557](https://github.com/Haoming9527/the-world-above/commit/6a4d6185573be1d69f60d3cdce254eb5906af569) · [3 files](code/C57-6a4d618557.tsv) · [Full diff](code/C57-6a4d618557.diff) · +9 −9

- Before · [A498](index.html#A498) · 30 Dec 07:37:06 · Across 20 combinations of sun angle and curtain position, the total blocked light matched the camera reference within 0.07% on desktop and 0.52% on the compact setting. I also checked the rebuilt garden entrance in the browser. The old wall’s…
- After · [A499](index.html#A499) · 30 Dec 07:38:21 · The neighborhood, housing and station-square lighting now all use the same 23-million-triangle survey. A second export reproduced the geometry and sample positions byte for byte. I’ll check the installed lighting against that survey on desktop…

## [C58](index.html#C58) · Rebuild ground, homes and station lighting from the same surveyed district

30 Dec 07:55:38 · [eec7b42630](https://github.com/Haoming9527/the-world-above/commit/eec7b42630204d3cfb077cc12692cbc431258fed) · [19 files](code/C58-eec7b42630.tsv) · [Full diff](code/C58-eec7b42630.diff) · +16 −16

- Before · [A505](index.html#A505) · 30 Dec 07:55:18 · The compact sunrise view now differs from the full lighting by an average of 0.14 levels on a 255-level color scale at the same screen size. A separate test caught a shader error when the rug switched to its fallback material. I fixed the…
- After · [A506](index.html#A506) · 30 Dec 07:59:07 · I’m checking the latest browser tests and the saved build so I can give you an accurate percentage.

## [C59](index.html#C59) · Clip distant roads, trees and terrain through the actual apartment openings

30 Dec 07:56:07 · [04085413fc](https://github.com/Haoming9527/the-world-above/commit/04085413fc3561f7796062009302b1d76afa09b1) · [12 files](code/C59-04085413fc.tsv) · [Full diff](code/C59-04085413fc.diff) · +1,167 −17

- Before · [A505](index.html#A505) · 30 Dec 07:55:18 · The compact sunrise view now differs from the full lighting by an average of 0.14 levels on a 255-level color scale at the same screen size. A separate test caught a shader error when the rug switched to its fallback material. I fixed the…
- After · [A506](index.html#A506) · 30 Dec 07:59:07 · I’m checking the latest browser tests and the saved build so I can give you an accurate percentage.

## [C60](index.html#C60) · Link the window visibility and timing checks from the field guide

30 Dec 07:56:26 · [ee04130192](https://github.com/Haoming9527/the-world-above/commit/ee041301923dbcfef4915adcdd327938ce191e7a) · [1 files](code/C60-ee04130192.tsv) · [Full diff](code/C60-ee04130192.diff) · +1 −1

- Before · [A505](index.html#A505) · 30 Dec 07:55:18 · The compact sunrise view now differs from the full lighting by an average of 0.14 levels on a 255-level color scale at the same screen size. A separate test caught a shader error when the rug switched to its fallback material. I fixed the…
- After · [A506](index.html#A506) · 30 Dec 07:59:07 · I’m checking the latest browser tests and the saved build so I can give you an accurate percentage.

## [C61](index.html#C61) · Trace the linen at three gatherings and filter the moving beam at the real folds

30 Dec 08:08:23 · [16cbcfd8ca](https://github.com/Haoming9527/the-world-above/commit/16cbcfd8caa02c26584bbca96ff1611cd9401c56) · [52 files](code/C61-16cbcfd8ca.tsv) · [Full diff](code/C61-16cbcfd8ca.diff) · +2,803 −74

- Before · [A510](index.html#A510) · 30 Dec 08:06:39 · The loading check now covers 409 mobile texture levels and 910 desktop levels, including the new curtain lighting and tiled pool surfaces. The browser readbacks matched the control. I’m adding those checks and the rebuild instructions to the…
- After · [A511](index.html#A511) · 30 Dec 08:08:49 · The curtain lighting and rebuild tools are saved in your private GitHub repo. An initial loading test on a simulated 96 Mbps connection cut about a second from desktop startup and half a second from touch startup. I’m repeating it in reverse…

## [C62](index.html#C62) · Fetch the valley and waterfront records alongside earlier scene work

30 Dec 08:22:17 · [949428bba5](https://github.com/Haoming9527/the-world-above/commit/949428bba5babfc78089bec824da47482fb1af24) · [5 files](code/C62-949428bba5.tsv) · [Full diff](code/C62-949428bba5.diff) · +29 −9

- Before · [A514](index.html#A514) · 30 Dec 08:18:41 · I’ve added a check that traces light through the same air independently of the renderer. It will flag places where the new shadows remove more light than the haze could have contributed, especially around the brightest part of the sunrise.
- After · [U23](index.html#U23) · 30 Dec 08:22:22 · are we finally done😭

## [C63](index.html#C63) · Seat the gate fittings, align the sawn timber and rebake the painted steel

30 Dec 08:32:50 · [bf3cc20540](https://github.com/Haoming9527/the-world-above/commit/bf3cc20540702f00f20437ef7a615aaa34864b6f) · [10 files](code/C63-bf3cc20540.tsv) · [Full diff](code/C63-bf3cc20540.diff) · +424 −35

- Before · [A517](index.html#A517) · 30 Dec 08:28:58 · The rebuilt lighting now carries through the garden gate without leaving a dark stripe where the wall used to be. All 19 courtyard checks passed. I’ve also confirmed that the private GitHub copy is current through the loading fixes.
- After · [A518](index.html#A518) · 30 Dec 08:33:01 · The combined build passed 376 tests, and all 534 site files matched their local checksums. I also forced the browser to lose its graphics context. It recovered on Lite and restored all 612 tested sign textures and detail levels correctly.…

## [C64](index.html#C64) · Let compact browsers release uploaded prints and reconstruct the exact mip chains

30 Dec 08:32:50 · [12385cda09](https://github.com/Haoming9527/the-world-above/commit/12385cda0985957086d580d1000876918b9e4d58) · [10 files](code/C64-12385cda09.tsv) · [Full diff](code/C64-12385cda09.diff) · +448 −15

- Before · [A517](index.html#A517) · 30 Dec 08:28:58 · The rebuilt lighting now carries through the garden gate without leaving a dark stripe where the wall used to be. All 19 courtyard checks passed. I’ve also confirmed that the private GitHub copy is current through the loading fixes.
- After · [A518](index.html#A518) · 30 Dec 08:33:01 · The combined build passed 376 tests, and all 534 site files matched their local checksums. I also forced the browser to lose its graphics context. It recovered on Lite and restored all 612 tested sign textures and detail levels correctly.…

## [C65](index.html#C65) · Fit the west embankment and connect its footpaths to the street and beach

30 Dec 08:35:04 · [02bcb867d4](https://github.com/Haoming9527/the-world-above/commit/02bcb867d44696544ac1dce7a2236f9150b2eb5a) · [12 files](code/C65-02bcb867d4.tsv) · [Full diff](code/C65-02bcb867d4.diff) · +520 −4

- Before · [A518](index.html#A518) · 30 Dec 08:33:01 · The combined build passed 376 tests, and all 534 site files matched their local checksums. I also forced the browser to lose its graphics context. It recovered on Lite and restored all 612 tested sign textures and detail levels correctly.…
- After · [A519](index.html#A519) · 30 Dec 08:35:53 · I’ve frozen the version for the final review. A fresh checkout from your private GitHub repo rebuilt all 534 files byte for byte. Both keyboard and touch tests made it from the apartment down to the quay and back by lift.

