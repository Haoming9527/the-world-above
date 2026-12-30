// Compare the actual scene and three isolated diagnostic passes at
// identical visible wall samples. RGBA8 files are bottom-up, linear.
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {join} from 'node:path';
import {measure} from './survey.mjs';
import {cladding as F,estate} from '../../src/land/estate/plans.js';
import {houses} from '../../src/land/estate/housing.js';

const folder=join(process.env.OUT||'../private/estate/housing','desktop');
const {w,h,age}=JSON.parse(read(join(folder,'camera.json')));
assert.deepEqual([w,h,age],[1920,1080,308]);
function raw(name){
  const bytes=read(join(folder,name+'.rgba'));
  assert.equal(bytes.length,4*w*h);
  return bytes;
}
const [ids,light,filter,surface,full,detail,sky,contact]=
  ['lease','light','filter','surface','radiance','unfiltered','no-horizon','no-contact'].map(raw);
const survey=measure(),homes=new Map();
const vertical=[F.lime,F.ceramic,F.brick,F.terrace,F.loft];
const points=[];
const Y=(a,p)=>(.2126*a[p]+.7152*a[p+1]+.0722*a[p+2])/1020;
for(let y=550;y<881;y++){
  for(let x=1280;x<w;x++){
    const p=4*((h-1-y)*w+x),id=ids[p]+256*ids[p+1]-1;
    if(id<0||ids[p+3]<1||ids[p+3]>4||surface[p+1]*2400>=1350*255||!vertical.includes(ids[p+2]))continue;
    if(!homes.has(id))homes.set(id,estate(survey,id));
    if(homes.get(id).higher)continue;
    const luma=Y(full,p);
    const clipped=[full,detail,sky,contact].some(a=>a[p]===255||a[p+1]===255||a[p+2]===255);
    points.push({id,cut:light[p]/255,occlusion:1-light[p+1]/255,sun:light[p+2]/255,
      coarse:filter[p]/255,far:filter[p+1]/255,luma,clipped:+clipped,
      filters:Math.abs(luma-Y(detail,p)),sky:Math.abs(luma-Y(sky,p)),contact:Math.abs(luma-Y(contact,p))});
  }
}
const round=x=>Math.round(x*1e6)/1e6;
function summarize(area){
  const n=area.length;
  assert.ok(n);
  const output={pixels:n,homes:new Set(area.map(a=>a.id)).size};
  for(const key of Object.keys(area[0]).slice(1)){
    const data=area.map(a=>a[key]).sort((a,b)=>a-b);
    output[key]=[data.reduce((a,b)=>a+b)/n,data[Math.floor(n*.5)],data[Math.floor(n*.95)]].map(round);
  }
  return output;
}
console.log(JSON.stringify({
  stats:['mean','median','p95'],
  walls:summarize(points),
  revised:summarize(points.filter(p=>houses.has(p.id))),
  galleries:summarize(points.filter(p=>houses.get(p.id)?.gallery))
},null,2));
