// Compare irradiance on real leaf blades with a solve against the room
// shell. The packed plant visibility is applied afterwards, on both sides.
import * as T from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {decodePlants} from '../../../src/botany/index.js';

const root=resolve(process.argv[2]),solver=resolve(process.argv[3]);
const name=key=>resolve(root,key);
const meta=JSON.parse(readFileSync(name('meta.json')));
const gallery=meta.section==='gallery';
assert.ok(gallery||!meta.section);
const settings=JSON.parse(readFileSync(name('settings.json')));
const per=Number(process.env.BLADES||192),spp=Number(process.env.BLADE_SPP||8192);
await MeshoptDecoder.ready;
const models=decodePlants(Uint8Array.from(readFileSync('public/botany/botany.bin')).buffer);
const all=[],sets=[];
for(const f of meta.fixtures){
  const g=models.get(f.id).geometry;
  const {position,normal,garden}=g.attributes;
  const m=new T.Matrix4().fromArray(f.matrix);
  const turn=new T.Matrix3().getNormalMatrix(m);
  const ids=[];
  for(let i=0;i<position.count;i++)if(garden.getZ(i)>.4)ids.push(i);
  if(ids.length<per)continue;
  const item={name:f.id,offset:all.length/6,count:2*per};
  for(let j=0;j<per;j++){
    const id=ids[Math.floor((j+.5)*ids.length/per)];
    const p=new T.Vector3().fromBufferAttribute(position,id).applyMatrix4(m);
    const n=new T.Vector3().fromBufferAttribute(normal,id).applyNormalMatrix(turn);
    assert.ok(n.lengthSq()>.999);
    for(const sign of [1,-1])all.push(...p.toArray(),...n.toArray().map(q=>sign*q));
  }
  sets.push(item);
}
const sites=all.length/6;
assert.ok(sites>0);
writeFileSync(name('blades.pts'),Float32Array.from(all));
writeFileSync(name('blades.json'),JSON.stringify({spp,sites,sets}));
const args=[name('shell.bin'),name('blades.pts'),name('blades.lit'),
  '--spp',String(spp),'--bounces',String(settings.bounces),'--batch','8388608','--seed','68617'];
if(process.env.VESSEL_CPU==='1')args.push('--cpu');
if(!gallery)args.push('--portal','-3.85','0.055','3.85','2.692','-3.786');
for(const sun of meta.suns)args.push('--sun',...sun.map(String));
console.log({sites,spp,sets});
execFileSync(solver,args,{stdio:'inherit'});
