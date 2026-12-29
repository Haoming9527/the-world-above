// Compare moving atmospheric shadows, the apparent illumination side and
// the clear + wet transmittance on the path between the Egret and the ship.
import assert from 'node:assert/strict';
import {Vector3,Group} from 'three';
import {gunzipSync} from 'node:zlib';
import {readFile} from 'node:fs/promises';
import {state,place} from '../../src/soundings/flight.js';
import {lightRig,aperture} from '../../src/base/day.js';
import {columnOpacity,directVisibility} from '../../src/clouds/shadow.js';
import {toSHZ,R} from '../../src/base/space.js';

const data=gunzipSync(await readFile(new URL('../../public/clouds/banks.bin',import.meta.url)));
const map=columnOpacity({image:{width:256,height:512,depth:32,data}});
const rig=lightRig(),root=new Group();
const eye=new Vector3(2.4348981550927182,55.565372277469606,-5.6865404609774375);
function sample(hour,t){
  place(root,state(t));rig.set(hour,t);
  const u=rig.uniforms,range=root.position.distanceTo(eye),sun=aperture(hour);
  const axis=sun.clone().sub(root.position).normalize();
  const visibility=directVisibility(map,root.position,sun,t);
  const body=axis.clone().applyQuaternion(root.quaternion.clone().invert());
  const scatter=u.uExtinction.value,mist=u.uMist.value;
  // Independent midpoint quadrature along the actual cylindrical chord.
  // Compare channels before the additive solar and sky scatter terms.
  let dry=0,wet=0;
  for(let j=0;j<128;j++){
    const p=eye.clone().lerp(root.position,(j+.5)/128);
    const h=toSHZ(p).y;
    dry+=Math.exp(-9.80665*(h-h*h/(2*R))/(287.05*295.15))/128;
    wet+=Math.exp(-h*.0064*Math.LN2)/128;
  }
  const direct=u.uFlux.value.toArray().map(c=>c*visibility);
  const tr=[.584,.751,1.033].map(c=>Math.exp(-scatter*range*(dry*c+wet*(.38+.83*mist))));
  const phase=axis.dot(eye.clone().sub(root.position).normalize());
  assert(tr.every(x=>x>0&&x<=1)&&tr[0]>tr[2]);
  assert(visibility>=.1599&&visibility<=1);
  return {hour,t,range,visibility,direct,transmittance:tr,body:body.toArray(),phase};
}
const samples=[];
for(const hour of [6.3,7.6,8.4,12,15,17.7,22.1]){
  const shot=sample(hour,11.2);
  const values=Array.from({length:601},(_,t)=>sample(hour,t).visibility);
  shot.overTenMinutes=[Math.min(...values),Math.max(...values)];
  samples.push(shot);
}
assert(samples[0].phase<-.90&&samples[0].body[2]<0);
assert(samples[3].body[1]>.9);
assert(samples[5].phase>.80&&samples[5].body[2]>0);
assert(samples[6].direct.every(x=>x===0));
const lit=Array.from({length:1440},(_,m)=>sample((6.3+m/60)%24,m*60)).filter(p=>p.direct[0]>0);
const filtered=lit.filter(p=>p.visibility<.9999).length;
assert(filtered>0&&filtered<lit.length);
console.log(JSON.stringify({samples,lit:lit.length,filtered},(_,v)=>typeof v==='number'?+v.toFixed(5):v,2));
