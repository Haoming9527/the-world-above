// Area measurements in the full application, from canal to landing
// to the open side of the Express. See housing-light.mjs for the walk.
import {waterfront} from './stations.mjs';
const {across,near,front}=waterfront;
export const elevations={
  across,near,front,
  railway:[[285,38,-393],[393,15,-477],6.6],
  northshore:[[275,25,-275],[261,5,-348],8.25],
  second:[[420,35,-380],[455,22,-505],8.1]
};
const details={
  rollers:[[224,1.62,-326.2],[228.8,5.87,-330.6],7.3],
  textile:[[223,7.3,-329.2],[231.5,7.1,-331.2],12.41],
  winter:[[246,5.3,-345],[253,6,-344],8.14],
  channel:[[240,4.6,-343],[255,6,-344],19.43],
  slides:[[175,2.17,-373.5],[175,4.38,-383],9.37],
  blinds:[[171.6,5.514,-379],[176.381,4.793,-382],8.14],
  corner:[[396,1.62,-535],[409,12,-550],9.23],
  landing:[[409,15,-538],[409,13,-547],13.71],
  stair:[[408,18,-413],[412,14,-432],7.39],
  landingGlass:[[413.45,11.87,-449.38],[417,11.36,-447.4],7.28],
  afterDark:[[398.46,1.62,-566.2],[403.7,4.654,-565.38],20.24],
  brick:[[444.9,9.7,-398.5],[441.3,8.1,-404.42],10.4]
};
const bench={open:waterfront.open,...elevations,winter:details.winter,slides:details.slides};
if(process.argv.includes('--bench')){
  for(const pose of Object.values(bench))pose[3]=waterfront.open[3];
  console.log(JSON.stringify(bench));
}else console.log(JSON.stringify(process.argv.includes('--detail')?details:elevations));
