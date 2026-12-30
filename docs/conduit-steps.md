# Steps to Conduit Lane

The narrower stair climbs from the second opening of the viaduct walk, at chainage 145.955 m. It leaves the original step in place and adds 14 rises up to the lane. At the other end, a 3.28 m wide stair descends in two flights of 22 and 16 rises. The nearly level walk between flights turns around the garden on the middle bench. It joins the lower path beside the pear tree.

The [Rue Maurice-Utrillo steps](https://commons.wikimedia.org/wiki/File:Escaliers,_rue_Maurice-Utrillo_(50).jpg) informed the changes of direction and positions of the lamps. A [Montmartre handrail](https://commons.wikimedia.org/wiki/File:Paris_75018_Montmartre_stairs_handrail_01a.jpg) informed the spacing of the ironwork above the low coping. The green sleeves and exposed tread edges draw on [Eleanor Street in Pittsburgh](https://commons.wikimedia.org/wiki/File:Mission_Street_and_Eleanor_Street,_South_Side_Slopes,_Pittsburgh,_2019-09-14.jpg). No photographs are distributed.

## Construction

In the diagonal survey of [North Strand](strand-cut.md), the upper gate meets the lane at (3.12, −4.35) and elevation 5.825 m. At the other end the approach reaches 6.800 m at (116.6, 7.025). The centreline around the switchback runs between 3.698 and 3.774 m. The lower path leaves at (106.65, 39.1) and elevation 1.299 m.

Each staircase has one tangent frame. Its slight fall drains toward transverse iron grates at the head and foot of every flight. The wearing surfaces include eased limestone nosings and two narrow aggregate strips. Different lengths of stone break the vertical joints. Grilled weeps open through the exposed facing of the lower return. Seven of the original bank keys continue beneath the stonework with at least 225 mm of cover. All pier drains remain exposed. The buried pipework is implied.

The walking surface follows radial intersections with the same inclined slabs and 8 mm bevels. Narrow setts at the four entrances meet the sampled ground at their outer ends. These parts share the shop instance batches and the four shades use their existing light collector. The guard walls have continuous collision along both sides. The soil, original walk, trees and shrubs keep their surveyed positions.

## Checks

Run from the project root against a development server. The inventory adds live barriers and tree placements to the offline geometry test. Omit `--views` to skip the three street-level views.

```sh
export WORLD_URL=http://127.0.0.1:5178/
export OUT=../private/conduit-steps
VIEWS=loggia node scripts/estate/strand/watch.mjs --inventory --links --tables
SITES="$OUT/input.json" node scripts/estate/strand/stair.mjs
node scripts/estate/strand/stairwalk.mjs --views
node scripts/estate/strand/stairwalk.mjs --touch --views
```

The geometry check compares the packed triangles, body support and ground at 118,887 positions. A further 411,120 samples at quarter-millimetre spacing test continuity over the nosings. It checks the masonry bedding, post sockets, grips, tree crowns and old drains independently. The live test drives the player uphill and downhill at walking and running pace, including both turns through the old opening. It also drives into both sides of the rails and compares the route with the half-float terrain used for rendering. On desktop and touch layouts each set of 36 trips covered 1,129 m with 96 grate crossings and no stalls.
