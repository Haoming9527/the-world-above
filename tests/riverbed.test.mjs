import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Texture,Vector3} from 'three';
import {measure} from '../scripts/estate/survey.mjs';
import {surveys} from '../src/land/survey.js';
import {WATER,R,rng,toXYZ,toSHZ} from '../src/base/space.js';

async function basins(t){
  // Production decoder reads the packed DEM while the course survey
  // reconstructs the PNG scanlines independently from their filters.
  t.mock.method(globalThis,'fetch',async url=>{
    if(!/^\/geography\/[a-z]+\.(?:json|bin)$/.test(url))throw Error('Unexpected survey input '+url);
    return new Response(await readFile(new URL('../public'+url,import.meta.url)));
  });
  return surveys({compact:false,loader:{loadAsync:async()=>new Texture()}});
}

test('The street survey and browser sample the same graded river approaches',async t=>{
  const survey=await basins(t),traveller=measure({river:true});
  let count=0,max=0;
  for(let z=-292;z<=250;z+=.451){
    for(let x=-513;x<=248;x+=.463){
      const difference=Math.abs(survey.height(x,z)-traveller.height(x,z));
      max=Math.max(difference,max);count++;
    }
  }
  t.diagnostic(count+' positions, largest discrepancy '+max+' m');
  assert.ok(max<.000001);
});

// Intersect the line between the camera and a resolved terrain point
// using a quadratic in segment fraction. Compare to a radial crossing
// by bisection and an independent projection onto the local surface.
function column(eye,point){
  const radius=R-WATER;
  const c=radius*radius-eye.x**2-(eye.y-R)**2;
  if(c<radius*.4)return null;
  const x=point.x-eye.x,y=point.y-eye.y;
  const a=x*x+y*y,b=eye.x*x+(eye.y-R)*y;
  const deriv=Math.sqrt(Math.max(0,b*b+a*c));
  const entry=c/Math.max(.0001,deriv+b);
  if(entry>=1)return null;
  return {entry,projected:deriv*(1-entry)/radius};
}

test('Deep-water material rejection keeps the refracting and contact bands',async t=>{
  const {height}=await basins(t);
  const random=rng(4598753),radius=R-WATER;
  const eye=new Vector3(),bed=new Vector3(),p=new Vector3(),loc=new Vector3();
  let full=0,shallow=0,entryError=0,projectionError=0,min=1e4;
  for(let i=0;i<104000;i++){
    const s=random(-430,420),z=random(-498,298),h=height(s,z);
    if(h>WATER-2.75)continue;
    const a=random(-Math.PI,Math.PI),distance=random(.05,356);
    toXYZ(s+distance*Math.cos(a),random(.38,142)+WATER,z+distance*Math.sin(a),eye);
    toXYZ(s,h,z,bed);
    const hit=column(eye,bed);
    assert.ok(hit&&hit.entry>0&&hit.entry<1);
    let lo=0,hi=1;
    for(let j=0;j<42;j++){
      const m=.5*(lo+hi);
      p.lerpVectors(eye,bed,m);
      if(Math.hypot(p.x,p.y-R)<radius)lo=m;else hi=m;
    }
    p.lerpVectors(eye,bed,(lo+hi)/2);
    const incidence=((bed.x-p.x)*p.x+(bed.y-p.y)*(p.y-R))/radius;
    entryError=Math.max(entryError,Math.abs(hit.entry-(lo+hi)/2)*eye.distanceTo(bed));
    projectionError=Math.max(projectionError,Math.abs(incidence-hit.projected));
    toSHZ(p,loc);
    const depth=WATER-height(loc.x,loc.z);
    if(hit.projected<2.75||depth<=2.75){shallow++;continue}
    full++;
    // Allow a trough of 40 cm below nominal in either depth test.
    min=Math.min(min,incidence-.4,depth-.4);
  }
  t.diagnostic(JSON.stringify({full,shallow,entryError,projectionError,min}));
  assert.ok(full>3000&&shallow>200);
  assert.ok(entryError<2e-8&&projectionError<2e-8);
  assert.ok(min>2.28);
});
