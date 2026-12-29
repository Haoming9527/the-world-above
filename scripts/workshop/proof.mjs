// Acquire the study cache in isolation. The shipped room uses the Quay solve.
import {writeFile,mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fixture,frame,definition} from './fixture.js';
import {acquire} from '../../src/light/export.js';
import {surfaceSet} from '../../src/light/layout.js';
import {aperture} from '../../src/base/day.js';

const out=process.argv[2]||'../private/workshop/cache';
const density=Number(process.argv[3]||40);
const cycleOcclusion=await readFile(new URL('../../public/cycles/indirect.bin',import.meta.url));
const {shop:{room},envelope}=await fixture({cycleOcclusion,local:false});
const proxies=surfaceSet(envelope);
for(const v of proxies)v.local.premultiply(frame.mat.clone().setPosition(0,0,0));
const {meta,tri,pts}=acquire(room,density,definition([room],density),proxies);
meta.section='workshop';
const focus=frame.point(0,1.60,0);
meta.suns=[6.3,7.93,11.8,17.7].map(h=>aperture(h).sub(focus).normalize().toArray());
await mkdir(out,{recursive:true});
for(const [key,data] of [['meta.json',JSON.stringify(meta)],['tri.bin',tri],['pts.bin',pts]]){
  await writeFile(join(out,key),data);
}
const {hash,total,count,vertexCount,totalPixels,emitters}=meta;
console.log({hash,total,count,vertexCount,totalPixels,emitters});
