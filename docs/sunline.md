# Sunline

At 06:18, look along the light from the apartment toward the east gate. The bright disc sits inside an annular bearing. Four pipes come out of the back of the bearing and turn up into the long, suspended truss. The collector plates along one edge show a line of glints. By noon the projector is overhead. It reaches the opposite bearing at 17:42.

## Where the image forms

The [optical schedule](../src/base/day.js) controls both the incident light and the centre of the visible image. The apparent angular diameter at the reference eye `(0, 55.6, 0)` stays close to 0.53°. The renderer sets the physical radius to 0.004625 times the distance from that eye. The diameter falls from about 98 m at either end to 23 m at noon. Observers elsewhere see a different angle as they approach the working head.

The [guide](../src/sky/sunline.js) has 146 straight spans. At each joint, the running pipe is one image radius plus 26 m away from the centre of the prescribed image, along a direction tilted 0.41 rad from +Y about +Z. The saddle follows the grade of the pipe. An independent swivel aims the last optic along the line from the saddle to the image. It leaves at least 0.8 m of air beyond the exit pupil over the full stroke. Between 18:15 and 05:45 the unlit head retraces its route. Its position and orientation remain continuous across midnight.

At each end, ten bays of the heavy ring and the parallel lip turn into two forks around the [bearing](../src/sky/throat.js). A split tie takes the place of the spoke across the opening. The clear radius is 126 m. The bearing sits 37 m above the image centre to accommodate the guide. Its 24 shoes follow the local slope and depth of the [pressure dome](../src/sky/cap.js). The lining continues behind the louvres.

At long range the renderer combines the thinner truss members into a single batch. Each gate, the truss and the head switch detail independently according to projected size. The mirror plates keep their true dimensions, orientation and material. Changing focal length leaves the optical schedule, the disc and the direction of illumination alone.

## Verification and limits

Run `node --test tests/sunline.test.mjs` to check the line of sight from the apartment and the return stroke. The test uses the generated steel, the live clock model and both levels of detail. In a separate sweep, all sampled rays from the balcony cleared the sky structure over 749 luminous minutes. Each endpoint used 16,384 rays across the disc. A conservative check between samples enclosed the moving disc in a sphere and checked the cone from the eye to that sphere against the stationary triangles. The projecting head lies behind the disc in this view.

The check concerns the overhead structure. A room wall, mist or a nearby building can obscure the view. On the opposite bank, actual rails and the back of the truss can cross the image. The light field approximates the effect of one active optical outlet. The model omits the detailed paths of rays through the collectors, the power budget and the thermal and structural analysis needed to build such a device.

## Study

The suspended receiver and separate cable bridge in a [2012 Arecibo photograph credited to Universal Images Group via Getty Images](https://www.businessinsider.com/photos-legendary-arecibo-observatory-2-years-after-collapse-2022-11) informed the arrangement of the platform. The [Thornton Tomasetti investigation, figure 2 and appendix A](https://www.naic.edu/arecibo/phil/hardware/telescope/Arecibo-Telescope-Collapse-Forensic-Investigation-508c.pdf#page=10) helped distinguish the moving apparatus, its guide and its supports. All the geometry here is original and generated in code. The project includes no material copied from the photograph or report.
