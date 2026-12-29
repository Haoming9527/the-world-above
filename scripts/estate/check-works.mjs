// Direct checks on the deployed cut lists and ground transforms. This file
// has no DOM, renderer or screenshot dependency.
import * as T from 'three';
import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {R,toSHZ} from '../../src/base/space.js';
import {Barriers} from '../../src/controls/physics.js';
import {civicFrame,civicFootprints} from '../../src/civic/sites.js';
import {lots} from '../../src/land/estate/lots.js';
import {estate} from '../../src/land/estate/plans.js';
import {readSites} from '../../src/land/estate/yards/grid.js';
import {edge} from '../../src/land/estate/yards/edge.js';
import {envelope} from '../../src/land/estate/yards/course.js';
import {shelterWork} from '../../src/land/estate/yards/shelter.js';
import {numberPanels} from '../../src/land/estate/yards/transfer.js';
import {hedge,shoots} from '../../src/land/estate/yards/patterns.js';
import {measure} from './survey.mjs';

const {values:opt}=parseArgs({options:{
  plan:{type:'string',default:'public/estate'},
  report:{type:'string'},partial:{type:'boolean'}
}});
const V=T.Vector3;
const file=f=>readFileSync(resolve(opt.plan,f));
const raw=file('plots.bin'),survey=measure();
const chart=lots(survey.homeCount);
for(let i=0;i<survey.homeCount;i++)if(!survey.excludes.has(i))chart.add(estate(survey,i));
const plot=chart.finish(),barriers=new Barriers(),street=[];
const grid=readSites(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),survey,plot,barriers,street);
const report={...grid.stats,barriers:barriers.items.length};
let failures=0;
function check(test,sample){
  if(test)return;
  if(failures<8)console.error(sample);
  failures++;
}
function touching(a,b){
  const d=new V().subVectors(b.p,a.p);
  if(d.lengthSq()>(a.r+b.r+.002)**2)return false;
  const overlap=n=>{
    let length=.0018*n.length();
    for(let j=0;j<3;j++){
      length+=Math.abs(n.dot(a.ax[j]))*a.h[j]+Math.abs(n.dot(b.ax[j]))*b.h[j];
    }
    return Math.abs(n.dot(d))<=length;
  };
  for(const n of a.ax)if(!overlap(n))return false;
  for(const n of b.ax)if(!overlap(n))return false;
  const vector=new V();
  for(const u of a.ax)for(const v of b.ax){
    vector.crossVectors(u,v);
    if(vector.lengthSq()>1e-12&&!overlap(vector))return false;
  }
  return true;
}
function body(buf,j,part){
  const p=new V().fromArray(buf,j),r=new T.Quaternion().fromArray(buf,j+4);
  const h=[buf[j+8]*.5,buf[j+9]*.5,buf[j+10]*.5];
  const axes=[new V(1,0,0),new V(0,1,0),new V(0,0,1)].map(v=>v.applyQuaternion(r));
  const k=buf[j+3];
  const c=new V();
  let gap=Infinity;
  for(const a of [-1,1])for(const b of [-1,1])for(const d of [-1,1]){
    c.copy(p).addScaledVector(axes[0],a*h[0]).addScaledVector(axes[1],b*h[1]).addScaledVector(axes[2],d*h[2]);
    toSHZ(c,c);
    gap=Math.min(gap,c.y-survey.height(c.x,c.z));
  }
  return {p,h,ax:axes,k,gap,r:Math.hypot(...h),name:part+'.'+j/16};
}
function linked(pages){
  const items=[],queue=[];
  for(let k=0;k<4;k++){
    const p=pages[k];if(!p)continue;
    for(let j=0;j<p.length;j+=16)items.push(body(p,j,k));
  }
  for(const a of items)if(a.gap<.003){a.connected=true;queue.push(a)}
  while(queue.length){
    const node=queue.pop();
    for(const other of items)if(!other.connected&&touching(node,other)){
      other.connected=true;queue.push(other);
    }
  }
  return items.filter(a=>!a.connected);
}
function meshTest(g,isCrown=false){
  const {position:P,normal:N}=g.attributes;
  const p=new V(),q=new V(),r=new V(),n=new V(),t=new V();
  let bad=0;
  for(let j=0;j<g.index.count;j+=3){
    const a=g.index.getX(j),b=g.index.getX(j+1),c=g.index.getX(j+2);
    p.fromBufferAttribute(P,a);q.fromBufferAttribute(P,b);r.fromBufferAttribute(P,c);
    n.crossVectors(q.clone().sub(p),r.clone().sub(p));
    if(n.lengthSq()<1.e-17||n.dot(t.fromBufferAttribute(N,a))<0)bad++;
    if(isCrown&&n.dot(p)<-.00001)bad++;
  }
  return bad;
}
report.inverted={hedge:meshTest(hedge(),true),shoots:meshTest(shoots())};
check(!report.inverted.hedge&&!report.inverted.shoots,report.inverted);
const civic={};
for(const item of street){
  const [w,d,h]=civicFootprints[item.kind];
  assert.ok(h>0&&item.managed);
  const f=civicFrame(item);
  const out=civic[item.kind]??(civic[item.kind]={count:0,grade:0,residual:0});
  out.count++;
  const p=new V();
  let err=0;
  for(const x of [-.5,0,.5])for(const z of [-.5,0,.5]){
    p.set(w*x,0,d*z).applyMatrix4(f.mat);
    toSHZ(p,p);
    err=Math.max(err,Math.abs(p.y-survey.height(p.x,p.z)));
  }
  const grade=Math.hypot(item.slopeX/(1-item.h/R),item.slopeZ);
  out.grade=Math.max(out.grade,grade);out.residual=Math.max(out.residual,err);
  check(grade<.04&&err<(['rack','bicycle'].includes(item.kind)?.01:.015),{grade,err,item});
}
report.furniture=civic;
let fit=0,spans=0,open=0;
const counts=[0,0,0],missed=[0,0,0],floating=[0,0,0],pieces=[0,0,0];
for(let id=0;id<grid.count;id++){
  const e=envelope(grid,id,survey);
  check(grid.clearance(e.s,e.z)<0,{id,code:'Missing atlas occupancy'});
  const p=new V(e.s,e.h,e.z);
  if(e.kind===8||e.kind===11||e.kind>=9&&!e.code){
    barriers.resolve(p);
    check(Math.hypot(p.x-e.s,p.z-e.z)<.0001,{id,code:'Court centre blocked'});
    open++;
  }
  if(e.kind<8){
    barriers.resolve(p);
    check(Math.hypot(p.x-e.s,p.z-e.z)>.28,{id,code:'Missing barrier'});
    spans++;
  }
  for(let l=0;l<3;l++){
    const make=e.kind<8?edge:shelterWork;
    const pages=numberPanels(e,l,make(e,survey,l));
    for(const page of pages){
      if(!page)continue;
      for(let j=0;j<page.length;j+=16){
        const w=page[j+8],h=page[j+9],d=page[j+10];
        const unit=page[j+4]**2+page[j+5]**2+page[j+6]**2+page[j+7]**2;
        check(w>0&&h>0&&d>0&&Math.abs(unit-1)<1.e-5,{id,l,j,w,h,d,unit});
        counts[l]++;
      }
    }
    if(e.kind>=8&&e.kind<=12){
      const lose=linked(pages);
      pieces[l]+=pages.slice(0,4).reduce((sum,s)=>sum+(s?.length??0)/16,0);
      if(lose.length){
        floating[l]+=lose.length;
        if(missed[l]++<2)console.log('Unsupported',id,e.kind,e.code,l,lose.slice(0,23).map(v=>v.name+':'+v.k).join(' '));
      }
    }
  }
  fit++;
}
Object.assign(report,{piecesAtLevels:counts,edgesTested:spans,plotsTested:fit,openCentres:open,
  support:{unlinked:floating,of:pieces,affectedSites:missed},failures});
if(opt.report)writeFileSync(opt.report,JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
if(!opt.partial){
  assert.equal(failures,0);
  assert.equal(floating.reduce((a,b)=>a+b),0);
}

