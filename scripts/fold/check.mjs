// Run from the application directory: node scripts/fold/check.mjs
import {strict as assert} from 'node:assert';
import {fixture,count} from './fixture.mjs';
import {survey} from './survey.mjs';
import {geometry} from './geometry.mjs';
import {crossing} from './walk.mjs';
import {boatClearances} from './boats.mjs';

const site=survey(),app=fixture(site);
const shell=geometry(app);
const walk=crossing(app);
const boats=boatClearances(site.river,shell.primary);
console.log(shell);
console.table(walk.walk);
console.log('Player frames',walk.total,'rail slides',walk.rail,'landings',walk.landings,'collisions at entries',walk.ends,'clear passes',walk.returns);
console.table(boats);
const tiers=[];
for(let tier=0;tier<4;++tier){
  const balcony=count(app,'balcony',0,tier);
  let draws=0,triangles=0;
  for(let t=0;t<=218;t+=2){
    const here=count(app,t,0,tier);
    draws=Math.max(draws,here.draws);
    triangles=Math.max(triangles,here.triangles);
  }
  assert.ok(balcony.draws<15&&draws<38);
  tiers.push({tier,draws,triangles,balcony:balcony.draws,balconyTriangles:balcony.triangles});
}
console.table(tiers);

