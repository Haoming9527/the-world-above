import test from 'node:test';
import assert from 'node:assert/strict';
import {angleLimit,chime,clearance,shaft} from '../src/seedgarden/hammer.js';

test('The brass hammer meets and never passes the sound bow',()=>{
  assert(Math.abs(clearance(0)-.049582)<1e-6);
  assert(Math.abs(clearance(angleLimit))<5e-9);
  assert(clearance(angleLimit+.0001)<0);
  assert(shaft*Math.sin(angleLimit)<.074);
});
test('The first impact follows the pull at every supported frame interval',()=>{
  const first=[];
  for(const fps of [16,24,30,60,120,240,1000]){
    let times=[],peak=0,step=0;
    const c=chime(1.932,v=>{peak=Math.max(peak,Math.abs(c.theta));assert(v>.033&&v<1);times.push(step/fps)});
    assert(c.tug());assert.equal(c.tug(),false);
    for(step=1;step<=fps*11;step++){
      if(step===fps+1)assert(c.tug());
      c.advance(1/fps);
      peak=Math.max(peak,Math.abs(c.theta));
      assert(clearance(c.theta)>-1e-10);
    }
    assert(peak>.367&&peak<=angleLimit);
    assert(Math.abs(c.rate)<.001&&Math.abs(c.theta)<.0001);
    assert.equal(times.length,2);
    assert(Math.abs(times[1]-times[0]-1)<1/fps+.023);
    first.push([times[0],fps]);
  }
  const t=first.at(-1)[0];assert(t>.062&&t<.135);
  first.forEach(([value,fps])=>assert(Math.abs(value-t)<1/fps+.003));
});
