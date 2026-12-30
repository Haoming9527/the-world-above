import test from 'node:test';
import assert from 'node:assert/strict';
import {measure} from '../scripts/estate/survey.mjs';
import {lots} from '../src/land/estate/lots.js';
import {estate} from '../src/land/estate/plans.js';
import {frontage} from '../src/land/estate/storeys.js';
import {materialAt} from '../src/land/estate/kilns.js';
import {orchard} from '../src/land/estate/orchard.js';
import {trees} from '../src/land/estate/trees.js';

test('The roof record leaves every door bearing and apron width intact',()=>{
  const survey=measure(),plots=lots(survey.homeCount);
  const flags=new Uint16Array(survey.homeCount);
  const pitch=new Float32Array(survey.homeCount);
  let classified=0;
  for(let i=0;i<survey.homeCount;i++){
    if(survey.excludes.has(i))continue;
    const a=estate(survey,i);
    frontage(a);
    plots.add(a);
    const commercial=a.floors>4||a.w>32;
    const width=commercial?2.307:a.kind===3?.514:.73+a.seed*.477;
    flags[i]=Math.round(width*100)*16+(commercial?4:0)+(a.path?8:0)+a.door;
    // An upright prism of this height has the same volume as the
    // triangular centre plus two pyramidal ends of the measured hip.
    const end=a.hip||0;
    const section=(a.sw-2*end)*a.sd*a.rise*.5+2*end*a.sd*a.rise/3;
    pitch[i]=section/(a.sw*a.sd);
    if(Math.hypot(a.x,a.z)<812)assert.equal(materialAt(i),0);
    if(!a.rise||a.use===3||!materialAt(i))continue;
    assert.equal(a.tile<3?1:a.tile===3?2:3,materialAt(i));
    classified++;
  }
  assert.ok(classified>10000);
  const sites=plots.finish();
  for(let i=0;i<survey.homeCount;i++){
    const value=sites.table[12*i+11];
    assert.equal(Math.floor(value),flags[i]);
    assert.ok(Math.abs((value%1)*2.56-pitch[i])<.00501);
  }
  const stems=Buffer.from(orchard,'base64');
  const tail=trees.byteLength-stems.length;
  assert.ok(stems.length>0&&stems.length%6===0);
  for(let j=0;j<stems.length;j+=6){
    const x=stems.readInt16LE(j)/3,z=stems.readInt16LE(j+2)/3;
    assert.equal(trees.getInt16(tail+j,true)/3,x);
    assert.equal(trees.getInt16(tail+j+2,true)/3,z);
    assert.ok(Math.hypot(x,z)>812);
    assert.ok(sites.clearance(x,z)>=.19);
  }
});
