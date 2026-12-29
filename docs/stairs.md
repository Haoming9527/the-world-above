# The four stairs at Tamarind

At either end of either platform a visitor can follow the brass return rail around the corner and descend to the quay. The paired illuminated boards at street level show the next station on that platform. Their arrows point toward the lifts. A young grafted pear stands in a raised bed by each stair. A short stake supports each trunk below its first fork. Slots under small metal hoods let the bed drain onto the court. The low enclosure beneath the first flight houses the stair services. The open spans above the remaining piers let pedestrians cross the court.

## References and credits

The daylight coming through glass onto stone at [Custom House](https://www.alliesandmorrison.com/projects/custom-house-elizabeth-line-station) informed the proportions of the concrete waist and the guards. The return bends, dark contrasting nosings and tactile approach paving draw on the [Paddington Bakerloo line upgrade](https://www.scottbrownrigg.com/work/projects/paddington-bakerloo-line-station/) and [Bank station](https://www.bselcontracts.co.uk/projects/bank-station-bloomberg/). The planted edge over the open stair follows a study of the [High Line extension](https://www.metalocus.es/en/news/high-line-opens-its-third-and-final-phase). Network Rail’s [vertical circulation guide](https://www.networkrail.co.uk/wp-content/uploads/2022/11/Vertical-Circulation.pdf#page=34) and [tactile paving guide](https://www.networkrail.co.uk/wp-content/uploads/2024/05/NR-GN-CIV-300-06-Tactile-Paving-wayfinding.pdf#page=50) informed the spacing of landings, guards and tactile strips.

All geometry and sign artwork are original. The signs use the station’s existing typography and names. The garden and finishes reuse the same assets as the market street. No photographs or additional binary assets ship with the stairs.

## Geometry and lighting

The vertical distance from the court to the station is 9.981 m. Each stair has five flights of twelve risers, each 166.35 mm high. The going is 281 mm, measured at each tread's finished radius. The first riser is 29 m from the station centre in rail chainage. The uppermost step meets the opening at 51.86016 m and the turn landing ends at 54.56133 m. The nominal clearance between handrails is 1.842 m. Intermediate landings are 1.86 m deep. The swept walking surface follows a line through the centres of the treads and settles to the exact level on the landings. The model is for exploration in a fictional setting.

Most geometry shares the station’s instanced draw streams. Each side adds three meshes for pavement, lettering and wear surfaces. One additional instanced mesh runs across all four stairs. It describes the sixteen seamless brass returns with 46 mm tubes bent on 70 mm radii. Short compression sleeves cover their joints with the straight rails. The tread shader estimates the sky occluded by the nearby riser and side channel, then integrates the illuminated strip as a downward line source. The line-source approximation is less exact near the ends of the handrail runs. Direct sunlight and reflections share the city lighting and continue to respond to the clock and viewpoint.

## Reproduction

From the application directory, run the geometric test with Node.js and the browser checks against the development server on port 5178. Chrome is configurable through `CHROME`. The second browser command emulates touch and a narrow screen on the same computer.

```sh
node scripts/stairs/check.mjs
node scripts/stairs/proof.mjs ../private/stairs/desktop
PHONE=1 node scripts/stairs/proof.mjs ../private/stairs/phone
```

The geometric test cast 2,604 rays. It compared a curved return to the expected analytical surface area and measured a 0.75% deficit from polygonal approximation. Every triangle faced outward. A test of both pear mesh resolutions checked eight contacts between the trunks and their supports. At rest the closest vertex of these trees was 165 mm from the boundary of the planting strip. Among 444 sampled street positions beneath the clear span the least headroom measured 3.12 m. The largest discrepancy between a sampled tread and its intended elevation was 0.011 mm. The desktop and touch-layout browser checks each ran 144 traversals using the actual player movement and collision solver. They tested both directions, three lateral positions, walking and running at 10, 30 and 60 simulation ticks per second. Each run also checked 2,648 upper landing points, 1,456 guard contacts and 5,064 ground positions along the lift approaches. The tick rates are prescribed test inputs. Each browser run also saved nineteen views covering the four approaches, handrail fittings, gardens, signs, climbing, descent and night lighting.
