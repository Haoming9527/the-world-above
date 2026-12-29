import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {writeFileSync,unlinkSync,mkdtempSync,rmdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {Vector3} from 'three';
import {toXYZ,toSHZ,upAt,groundQuat,C,R,L,HOME,WATER,OMEGA,rng} from '../src/base/space.js';
import {lightRig,DAWN} from '../src/base/day.js';
test('co-rotating scene agrees with the independent mechanics and projection checks',()=>{
 const points=[],random=rng(91);
 for(let i=0;i<1000;i++){
   const s=random(-C/2,C/2),h=i%3===2?WATER:random(-12,R-.1),z=random(-L/2,L/2);
   const p=toXYZ(s,h,z);
   assert.ok(toSHZ(p).distanceTo(new Vector3(s,h,z))<1e-7);
   assert.ok(upAt(s).distanceTo(new Vector3(0,1,0).applyQuaternion(groundQuat(s)))<1e-8);
   points.push({shz:[s,h,z],xyz:p.toArray(),up:upAt(s).toArray(),water:h===WATER});
 }
 const {uniforms:u,set}=lightRig();
 set(DAWN);
 const sun={receiver:[0,HOME+1.6,0],source:u.uAperture.value.toArray(),toSource:u.uSun.value.toArray()};
 const dir=mkdtempSync(tmpdir()+'/orbit-'),infile=dir+'/coords.json';
 writeFileSync(infile,JSON.stringify({points,omega:OMEGA,sun}));
 try{
   const t=spawnSync('python3',['tests/engineering.py','--samples',infile],{encoding:'utf8'});
   assert.equal(t.status,0,t.stderr);
   const s=JSON.parse(t.stdout);assert.equal(s.runtime_comparison.checked_points,points.length);
 }finally{unlinkSync(infile);rmdirSync(dir)}
});
test('continuous, finite illumination over 24 h and no directed sun outside the day',()=>{
 const rig=lightRig(),u=rig.uniforms,p=new Vector3();
 for(let i=0;i<=2400;i++){
   rig.set(i/100);
   const power=u.uFlux.value;
   if(i<570||i>1830)assert.equal(power.r,0);
   assert.ok(u.uSun.value.length()>.99999);
   if(i>0&&power.r>0)assert.ok(p.distanceTo(u.uSun.value)<.05);
   p.copy(u.uSun.value);
 }
});

test('The light direction and bent float geometry agree with the analytic cylinder at all four presets',t=>{
 const dir=mkdtempSync(tmpdir()+'/aster-'),data=dir+'/geometry.json';
 try{
   for(const hour of [6.3,12,17.7,22.1]){
     const run=spawnSync(process.execPath,['scripts/engineering/sample.mjs',String(hour)],
       {encoding:'utf8',maxBuffer:8*1024*1024});
     assert.equal(run.status,0,run.stderr);
     writeFileSync(data,run.stdout);
     const result=spawnSync('python3',['tests/engineering.py','--samples',data],{encoding:'utf8'});
     assert.equal(result.status,0,result.stderr);
     const comparison=JSON.parse(result.stdout).runtime_comparison;
     assert.equal(comparison.checked_points,6450);
     assert.ok(comparison.max_position_error_m<.0004);
     t.diagnostic(hour+' h, '+comparison.checked_points+' vertices, '+
       (comparison.max_position_error_m*1000).toFixed(4)+' mm maximum error');
     unlinkSync(data);
   }
 }finally{rmSync(dir,{recursive:true,force:true})}
});
