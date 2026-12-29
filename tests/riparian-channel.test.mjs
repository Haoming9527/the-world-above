import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {navigation,express} from '../src/flotilla/navigation.js';
import {shelfRoom} from '../src/land/riverpark.js';
import {bays,terracing} from '../src/riparian/berms.js';
import {bevel,joints} from '../src/riparian/wale.js';
import {fenders,ladders} from '../src/riparian/deposits.js';

test('Low planted sills maintain the reserved waterway and bridge clearance',async context=>{
  const survey=JSON.parse(await readFile(new URL('../public/geography/river.json',import.meta.url)));
  const tracks=navigation(survey);
  // Bound the full face of each bed and both sides of every elliptical
  // cut, including the spaces between adjacent mesh samples.
  const boxes=[];
  for(const bed of bays.map(terracing)){
    const x=[],y=[];
    for(const row of bed.rows){
      for(const {s,h,z} of row.data){
        assert.ok(shelfRoom(s,z)>.1);
        assert.ok(h< -1.975);
        x.push(s);y.push(z);
      }
    }
    for(const {s,z,e,n} of joints(bed.edges))for(const r of [-.204*bevel,.204*bevel]){
      x.push(s+r*e);y.push(z+r*n);
    }
    boxes.push([Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)]);
  }
  for(const [a,b] of fenders)boxes.push([a-.32,b+.32,-332.3,-330.42]);
  for(const s of ladders)boxes.push([s-.34,s+.34,-332.3,-330.95]);
  // The largest stake and iron collar reach 216 mm beyond a log end.
  // Keep 250 mm for that hardware and another metre for moving leaves.
  // Circumscribe even the small launches with the largest hull diagonal.
  const reserve=.25+1+.5*Math.hypot(express.length,express.beam);
  for(const [name,course] of Object.entries(tracks)){
    let near=Infinity,gap=0;
    for(let i=0;i<course.nodes.length;i++){
      const {s,z,dist}=course.nodes[i];
      if(i)gap=Math.max(gap,dist-course.nodes[i-1].dist);
      for(const [a,b,c,d] of boxes){
        const x=Math.max(0,a-s,s-b),y=Math.max(0,c-z,z-d);
        near=Math.min(near,x*x+y*y);
      }
    }
    // The pilot interpolates linearly on each segment, so no point on
    // the course can be more than half a segment from a tested centre.
    const clear=Math.sqrt(near)-.5*gap-reserve;
    context.diagnostic(name+' conservative hull clearance '+clear.toFixed(3)+' m');
    assert.ok(clear>4);
  }
  // The short lateral docking movement lies outside the node table.
  // The ship stays at fixed s and never crosses the lane endpoint.
  const dockZ=Math.min(tracks.ride.sample(0).z,tracks.ride.nodes[0].z);
  for(const [,,,z] of boxes)assert.ok(dockZ-z-reserve>4);
});
