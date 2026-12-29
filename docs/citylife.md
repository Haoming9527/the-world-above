# People on the way to work

A person crossing Tamarind Square has a destination and a shift. At the end of a shift the renderer waits until a nearby walker is outside the observer's view to change the roster. A deliberate time jump can replace the roster immediately. The same seat number controls both its occupant and the visitor's ability to sit there. A neighbour on the other half of a bench can stay seated.

## Routes and motion

The permanent street survey in `public/citylife/courses.bin` carries knots and curve radii. Elevation changes the metric in the spin direction. `course.js` uses an arc scale of 1 − h/R and inserts tangent circular arcs at turns. The visitor can keep pace with a cyclist and see the wheels roll. The rider position and the cargo box use the same distance along the curve. The thirty-six freight courses have wider swept paths than ordinary bicycles.

The street survey includes 96,458 permanent obstacles. It covers both reaches of the north riverfront, handrails, the approaches to the 96 support footings, the kitchen gardens and the new stalls and moorings. The route generator decodes the elevation PNGs and applies the graded banks before taking any road heights. The browser uses its packed elevation files. The two heights agreed at all 1,976,088 tested positions. Two independent runs from the fixed obstacles produced identical 542,504-byte course files. There are 2,417 courses including 2,124 pedestrian, 257 cycle and 36 freight courses. Their lengths totalled 1,367.425 km including returns, with 1,223.192 km of distinct paths. This describes the network. Only the stretches near the visitor need live actors. After travelling 27 m the loader revisits the streets within 369 m. A stable seed restores local clothing, starting phases and working hours when a street is revisited. The short arcs in the central district use separately authored routes.

At the north landing of Spindle Bridge, three more circuits follow the terrain of the shore. Thirteen walkers use Mill Gardens, five pass the tea tables at Net Makers and eight follow the Flood Doors circuit. Twenty-eight of the 46 individual seats have scheduled visitors. The circuits use different outgoing and return paths where the terrain allows it. The survey for the longer routes is separate from these local circuits.

`courtesy.js` looks ahead from a shared snapshot. Its 16 positions at intervals of 164 ms anticipate a conflict up to 2.46 seconds away. People who have already stepped off the kerb have priority. The local crossing file stores the 22 pedestrian and cycle approach intervals detected by sweeping in 49 mm steps. Actor speeds, road distances and changes of bearing drive the nearby sounds.

## Reproduction

Run against a local development server. Use a temporary directory before replacing a course file. The default origin is `http://127.0.0.1:5178/`. Change it with `WORLD_URL`.

```sh
D=../scratch/travel
node scripts/citylife/obstacles.mjs "$D"
node scripts/citylife/export.mjs "$D" "$D/candidate"
cmp "$D/candidate/courses.bin" public/citylife/courses.bin
node scripts/citylife/crossings.mjs --check
node --test tests/bank.test.mjs tests/citylife.test.mjs tests/riverbed.test.mjs
node scripts/quarter/site.mjs "$D"
node scripts/citylife/fit.mjs "$D/plan.json"
node tests/citylife.mjs "$D/day" --numbers
node tests/citylife.mjs "$D/touch" --numbers --touch
OUT="$D/bank" node tests/bank.mjs --numbers
OUT="$D/bank" node tests/bank.mjs --numbers --touch
```

For a changed district, inspect `survey.json` and replace `public/citylife/courses.bin` with the verified candidate. Re-run the browser tests. Rebuild the local crossings by omitting `--check` after changing `src/citylife/lines.js`.

## Shift and clearance tests

The central sweep tested 228,995 positions over 5.832 km. The North Bank walk checked 96,594 contacts at roughly 47 mm spacing with offsets of ±49 mm. No fixture shortened a stride. Each direction remained at least 526 mm from the returning line in the bank test.

The repeatable test below runs for one simulated hour at 30 Hz at each location. A negative hour activates all shifts together. Each collector counts nearby pedestrians against other pedestrians and bikes within its 152 m wide survey square. It separately checks fixed obstacles and pairs of oriented vehicle bounds. The headings use local scene coordinates s and z in metres.

```sh
for visit in "0 -25 7.417" "-85 -66 -1" "65 -69 -1" "0 31 -1" "-130 10 -1" \
  "-217 -371 -1" "-92 -369 -1" "36 -355 -1" "148 -360 -1" "261 -303 -1" "334 -241 -1"
do
  node scripts/citylife/rush.mjs "$D/plan.json" 3600 $visit
done
```

The original five central runs counted 405,737,967 pair checks. Six North Bank runs counted 69,140,641. All four collision counters stayed at zero. The longest stops were 5.967 and 4.033 seconds, respectively. These are simulations of the local walkers, bicycles and cargo traffic. They omit the remote streets and do not measure browser frame rate.

