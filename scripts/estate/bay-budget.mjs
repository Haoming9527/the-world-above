// Maximum roller, shutter, wall and entrance packet usage anywhere on the
// survey. Each cell spans the entire altitude interval accepted by the
// streaming selector. For a wall visible anywhere in the cell, conservatively
// include every eligible opening on the wall regardless of distance.
import assert from 'node:assert/strict';
import {Group} from 'three';
import {R,C,L} from '../../src/base/space.js';
import {measure} from './survey.mjs';
import {near,design,belt} from '../../src/land/estate/near.js';
import {estateKey,sunScreen} from '../../src/land/estate/openings.js';
import {cladding as F} from '../../src/land/estate/plans.js';

const site=measure();
const counts=Array.from({length:4},()=>new Uint16Array(2048*2560));
const labels=['Exterior roller blinds','Open shutters','Thresholds','Retaining walls'];

function limits(compact){
  const group=new Group();
  near(site,{},group,{}, {compact,field:{texture(){}}},{},{});
  const hood=group.children.find(m=>m.name==='Lease · Porch hoods').geometry.attributes.iAnchor.count;
  const measured=labels.map(name=>group.children.find(m=>m.name==='Lease · '+name)
    .geometry.attributes.iAnchor.count);
  assert(hood>=measured[2]);
  return measured;
}
// The address decal canvas is unrelated to packet sizing. Keep this
// check headless while constructing the same groups and GPU allocations.
const canvas2D={fillRect(){},fillText(){},beginPath(){},arc(){},stroke(){},moveTo(){},lineTo(){}};
globalThis.document={createElement:()=>({getContext:()=>canvas2D})};
const compact=limits(true),full=limits(false);
delete globalThis.document;

// A retaining wall can occupy any bay below grade. The survey gives
// the same floor and column values used by the interactive selector.
const leases=[];
for(let id=0;id<site.homeCount;id++){
  if(site.excludes.has(id))continue;
  const {a,facades,c,s}=design(site,id);
  const faces=[];
  for(const f of facades){
    const {kind,style,side,floors,cols,opening}=f;
    let r=0,b=0,t=0,m=0;
    const eligible=kind===F.lime||kind===F.ceramic||kind===F.brick;
    if(f.grade||f.door||eligible){
      for(let col=0;col<cols;col++)for(let row=0;row<floors;row++){
        if(row===0&&f.door&&col===(cols>>1)){t++;continue}
        if(f.grade&&f.grade[col]+.118>row*f.story+opening.sill){m++;continue}
        if(!eligible)continue;
        if(kind===F.lime&&style<5)b++;
        else if(sunScreen(estateKey(a,side,col,row,f.tenant)))r++;
      }
    }
    if(!r&&!b&&!t&&!m)continue;
    faces.push({rx:f.x*c+f.z*s,rz:f.z*c-f.x*s,r,b,m,t,
      ca:f.cos,sa:f.sin,w:f.width*.5});
  }
  if(faces.length)leases.push({x:a.x,z:a.z,base:a.level,top:a.level+a.h,faces});
}
const X=2048,Z=2560,S=C/X,A=L/Z;
for(const [tier,radius] of belt.entries()){
  for(const grid of counts)grid.fill(0);
  const max=full.map((capacity,i)=>Math.min(capacity,compact[i]));
  for(const {x,z,base,top,faces} of leases){
    const a=radius*1.437+13.01;
    const min=1-Math.min(660,top+a)/R;
    const high=1-(base-a)/R;
    for(const {rx,rz,ca,sa,w,r,b,m,t} of faces){
      const span=radius+w+.01;
      const lo=x+R*Math.asin((rx-span)/(R*(rx-span<0?min:high)));
      const hi=x+R*Math.asin((rx+span)/(R*(rx+span<0?high:min)));
      const off=z+rz+.5*L;
      const first=Math.max(0,Math.floor((off-span)/A));
      const last=Math.min(Z-1,Math.floor((off+span)/A));
      const end=Math.floor((hi+.5*C)/S);
      for(let i=Math.floor((lo+.5*C)/S);i<=end;i++){
        let u=R*Math.sin((i*S-.5*C-x)/R);
        let v=R*Math.sin(((i+1)*S-.5*C-x)/R);
        u*=u<0?high:min;
        v*=v<0?min:high;
        const dx=(u+v)*.5-rx,rxHalf=(v-u)*.5;
        const T=Math.abs(ca)*rxHalf+Math.abs(sa)*A*.5+w;
        const N=Math.abs(sa)*rxHalf+Math.abs(ca)*A*.5;
        for(let j=first;j<=last;j++){
          const dz=(j+.5)*A-off;
          const normal=dx*sa+dz*ca;
          if(normal+N<-.82||normal-N>radius)continue;
          const n=Math.max(0,Math.abs(normal)-N);
          const p=Math.max(0,Math.abs(dx*ca-dz*sa)-T);
          if(p*p+n*n>radius*radius)continue;
          const key=(i&(X-1))+X*j;
          counts[0][key]+=r;
          counts[1][key]+=b;
          counts[2][key]+=t;
          counts[3][key]+=m;
        }
      }
    }
  }
  for(const [i,grid] of counts.entries()){
    let peak=0,key=0;
    for(let k=0;k<grid.length;k++)if(grid[k]>peak){peak=grid[k];key=k}
    console.log(tier,labels[i],peak,'/',max[i],[(key%X+.5)*S-.5*C,((key/X|0)+.5)*A-.5*L]);
    assert(peak<=max[i]);
  }
}
