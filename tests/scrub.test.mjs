import assert from 'node:assert/strict';
import test from 'node:test';
import {calendar} from '../src/controls/walk.js';
test('use the short arc around midnight, deferring expensive reflections until the fade ends',()=>{
 const clock=calendar();
 clock.choose(22.5,0);
 clock.choose(1.5,.75);
 clock.advance(.375);
 assert.equal(clock.hour,0);assert.equal(clock.changing,true);
 clock.advance(.375);assert.equal(clock.hour,1.5);assert.equal(clock.changing,false);
});
test('a slider edit replaces an automatic fade and delays one environment capture',()=>{
 const clock=calendar();
 clock.choose(22,1);clock.advance(.42);
 clock.scrub(10);
 assert.equal(clock.hour,10);assert.equal(clock.changing,true);
 for(let i=0;i<20;i++){
   clock.advance(.08);
   assert.equal(clock.changing,true);
   clock.scrub(10+i*.18);
 }
 clock.rate=0;clock.advance(.19);assert.equal(clock.changing,false);
 assert.ok(Math.abs(clock.hour-13.42)<1e-9);
});
