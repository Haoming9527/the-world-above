// A conservative occupancy bound for the full set of fittings. Test all
// eye positions in each horizontal bin over the entire range of heights
// admitted by near.js. Omitting the final vertical distance test and
// adding each overlapping level can only increase the packet count.
import {parseArgs} from 'node:util';
import {writeFileSync} from 'node:fs';
import {R,C,L} from '../../src/base/space.js';
import {measure} from './survey.mjs';
import {design,belt} from '../../src/land/estate/near.js';
import {coats,limits} from '../../src/land/estate/smith.js';
import {dress} from '../../src/land/estate/dress.js';
import {LIP} from '../../src/land/estate/lots.js';
const {values:q}=parseArgs({options:{report:{type:'string'},inspect:{type:'boolean'},fine:{type:'boolean'}}});
const survey=measure();
const M=q.fine?2:1,X=2048*M,Z=2560*M;
const col=C/X,row=L/Z;
const buffers=Array.from({length:3},()=>new Uint32Array(X*Z));
const byLease=[];
for(let id=0;id<survey.homeCount;id++){
  if(survey.excludes.has(id))continue;
  const e=design(survey,id),{a}=e;
  const parts=new Uint32Array(9);
  for(let level=0;level<3;level++){
    const j=level*3;
    if(level)parts.set(parts.subarray(j-3,j),j);
    dress({a,e,coat:coats,level,align(){},box(){parts[j]++},rod(){parts[j+1]++},gable(){parts[j+2]++}});
  }
  byLease.push({parts,x:Math.fround(a.x),z:Math.fround(a.z),level:Math.fround(a.level),h:Math.fround(a.h),
    c:Math.fround(e.c),s:Math.fround(e.s),w:Math.fround(.5*a.sw+LIP),d:Math.fround(.5*a.sd+LIP)});
}
const summary={leases:byLease.length,cells:X*Z,qualities:[]};
let failures=0;
for(const [tier,b] of belt.entries()){
  const r=b*1.437;
  const far=Math.min(1.05*r,r+2)+.001;
  const outer=far*far,middle=(r*.728+.001)**2,inner=(r*.388+.001)**2;
  for(const buf of buffers)buf.fill(0);
  const [box,tube,end]=buffers;
  for(const {parts,x,z,level,h,c,s,w,d} of byLease){
    const min=1-Math.min(660,level+h+r+13)/R;
    const max=1-(level-r-13)/R;
    const dist=far+Math.hypot(w,d)+.01;
    const reach=R*Math.asin(dist/(R*min));
    const lo=Math.floor((.5+(x-reach)/C)*X),hi=Math.floor((.5+(x+reach)/C)*X);
    const south=Math.max(0,Math.floor((.5+(z-dist)/L)*Z)),north=Math.min(Z-1,Math.floor((.5+(z+dist)/L)*Z));
    for(let i=lo;i<=hi;i++){
      const iv=i&(X-1);
      let l=R*Math.sin((i*col-.5*C-x)/R),u=R*Math.sin(((i+1)*col-.5*C-x)/R);
      l*=l<0?max:min;
      u*=u<0?min:max;
      const dx=(l+u)*.5,ex=(u-l)*.5;
      const width=w+Math.abs(c)*ex+Math.abs(s)*.5*row;
      const depth=d+Math.abs(s)*ex+Math.abs(c)*.5*row;
      for(let j=south;j<=north;j++){
        const dz=(j+.5)*row-.5*L-z;
        const U=Math.max(0,Math.abs(dx*c-dz*s)-width);
        const V=Math.max(0,Math.abs(dx*s+dz*c)-depth);
        const sq=U*U+V*V;
        if(sq>outer)continue;
        const k=iv+j*X,o=sq<=inner?6:sq<=middle?3:0;
        box[k]+=parts[o];tube[k]+=parts[o+1];end[k]+=parts[o+2];
      }
    }
  }
  const rows=buffers.map((buf,k)=>{
    let peak=0,at=0;
    for(let j=0;j<buf.length;j++)if(buf[j]>peak){at=j;peak=buf[j]}
    const capacity=limits[tier][k];
    if(peak>capacity)failures++;
    return {type:['plate','tube','gable'][k],peak,capacity,
      at:[((at%X)+.5)*col-.5*C,(Math.floor(at/X)+.5)*row-.5*L]};
  });
  summary.qualities.push(rows);
  console.log(tier,rows.map(r=>r.peak+'/'+r.capacity).join(' '));
}
if(q.report)writeFileSync(q.report,JSON.stringify(summary,null,2));
if(!q.inspect&&failures)process.exitCode=1;
