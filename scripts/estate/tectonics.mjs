// Confirm the unscaled volume of every tower shaft, roof, girder, dormer
// and planter is connected to an occupied foundation. Heights and convex
// sections are measured in building coordinates before tangent transport.
import {measure} from './survey.mjs';
import {design} from '../../src/land/estate/near.js';
import {cladding as F,wall} from '../../src/land/estate/plans.js';
import {parseArgs} from 'node:util';
import {writeFileSync} from 'node:fs';
const {values:opt}=parseArgs({options:{report:{type:'string'},only:{type:'string'},inspect:{type:'boolean'}}});
const survey=measure();
const tau=Math.PI*2,slop=.0015;
const report={total:0,roof:0,towers:0,plants:0,interior:[],masses:0,connections:0,unseated:[],objects:[],blocked:[]};
function contour(e,y=0){
  if(e.shape&&e.profile>=0)return e.shape;
  const n=e.profile===1?3:e.profile===2?5:8;
  const cut=e.profile===1?.122:e.profile===2?.321:.5;
  const spin=e.options.turn??0,c=Math.cos(spin),s=Math.sin(spin);
  const shape=[];
  function add(u,v){shape.push(e.x+u*c+v*s,e.z+v*c-u*s)}
  if(e.profile>0){
    for(let j=0;j<4;j++)for(let k=0;k<n+(cut===.5?0:1);k++){
      const angle=(j+k/n)*tau*.25;
      add((Math.sign(Math.cos((j+.5)*tau*.25))*(.5-cut)+Math.cos(angle)*cut)*e.w,
        ((j<2?1:-1)*(.5-cut)+Math.sin(angle)*cut)*e.d);
    }
  }else{
    let u=e.w*.5,v=e.d*.5;
    if(e.profile<0&&y>e.lift+e.h+.125){
      const retreat=e.profile===-2?Math.min(.364*e.w,.534*e.d):0;
      const rise=e.top-y;
      v=Math.max(0,rise)*.5*e.d/e.roof;
      if(e.profile===-2)u=u-retreat+rise*(retreat+.263)/(e.roof*(1+.592/e.d));
    }
    add(-u,-v);add(u,-v);add(u,v);add(-u,v);
  }
  return e.shape=shape;
}
function separate(a,b){
  for(let j=0,k=a.length-2;j<a.length;k=j,j+=2){
    const dx=a[j+1]-a[k+1],dz=a[k]-a[j];
    const limit=a[j]*dx+a[j+1]*dz+slop*Math.hypot(dx,dz);
    let ok=false;
    for(let m=0;m<b.length;m+=2){
      if(b[m]*dx+b[m+1]*dz<=limit){ok=true;break}
    }
    if(!ok)return true;
  }
  return false;
}
function touch(a,b){
  if(a.top<b.bottom-slop||b.top<a.bottom-slop)return false;
  if(Math.abs(b.x-a.x)>a.rx+b.rx+slop||Math.abs(b.z-a.z)>a.rz+b.rz+slop)return false;
  const y=Math.max(a.bottom,b.bottom);
  const pa=contour(a,y),pb=contour(b,y);
  return !separate(pa,pb)&&!separate(pb,pa);
}
function volume(e){
  const spin=e.options.turn??0,c=Math.abs(Math.cos(spin)),s=Math.abs(Math.sin(spin));
  e.rx=.5*(c*e.w+s*e.d);
  e.rz=.5*(c*e.d+s*e.w);
  e.bottom=e.lift-e.foundation;
  e.top=e.lift+e.h+e.roof+(e.profile<0?.128:0);
  return e;
}
function inspect(id){
  const {a,details:p}=design(survey,id);
  report.total++;
  report.masses+=p.length;
  if(a.higher)report.towers++;if(a.rise)report.roof++;
  const links=[],anchors=[];
  for(let j=0;j<p.length;j++){
    const q=volume(p[j]);
    if(q.bottom<.01)anchors.push(j);
    links[j]=[];
    for(let k=0;k<j;k++)if(touch(q,p[k])){
      report.connections++;
      links[j].push(k);links[k].push(j);
    }
  }
  for(const mode of [0,2,1]){
    const shown=k=>mode===1||k.level===0||(mode===2&&k.level===2);
    const stack=anchors.filter(i=>shown(p[i])),reached=new Set(stack);
    while(stack.length){
      for(const j of links[stack.pop()]){
        if(!shown(p[j])||reached.has(j))continue;
        reached.add(j);stack.push(j);
      }
    }
    const gaps=p.filter((q,k)=>shown(q)&&!reached.has(k));
    if(gaps.length){
      const key=mode===1?'objects':'unseated';
      report[key].push({id,mode,n:gaps.length,items:gaps.map(({kind,x,lift,z,w,h,d,level},j)=>
        [Object.keys(F)[kind],x,lift,z,w,h,d,level])});
    }
  }
  if(a.higher)for(const work of p){
    if(work.options.gallery){
      for(const e of p){
        if(![F.fan,F.array,F.parapet,F.plants].includes(e.kind)||!touch(work,e))continue;
        if(work.bottom>=e.top-.01||e.bottom>=work.top-.01)continue;
        report.interior.push({id,reason:'gallery intersects roof fitting',kind:e.kind,
          gallery:[work.x,work.z,work.lift],fitting:[e.x,e.z,e.lift]});
      }
    }
    if(![F.fan,F.array,F.parapet,F.plants].includes(work.kind))continue;
    for(const e of p){
      if(!wall(e.kind)||e.top<work.bottom+.091||!touch(work,e))continue;
      report.interior.push({id,reason:'hardware overlaps wall',kind:work.kind,
        work:[work.x,work.z,work.lift,work.w,work.d],wall:[e.kind,e.x,e.z,e.lift,e.w,e.d]});
    }
  }
  for(const t of a.orchard??[]){
    report.plants++;
    const ivy=t.kind==='ivy';
    const near=volume({options:{},x:t.x,z:t.z,lift:t.y-.061,
      w:ivy?.366:.091,d:ivy?.366:.091,h:.069,profile:0,roof:0,foundation:0});
    const root=p.some(e=>(e.kind===F.seam||e.kind===F.white||e.kind===F.parapet)&&touch(e,near));
    if(!root)report.blocked.push({id,reason:'root',t});
    if(!ivy){
      const height=t.h*(t.kind==='pear'?7.:1.8);
      const stem={...near,lift:t.y+.05,h:height*.831};
      volume(stem);
      const overlap=p.find(q=>(wall(q.kind)||q.options.gallery)&&touch(q,stem));
      if(overlap)report.blocked.push({id,reason:'wall',t,wall:[overlap.kind,overlap.x,overlap.z,overlap.lift]});
    }
  }
}
for(let i=0;i<survey.homeCount;i++){
  if(opt.only&&!opt.only.split(',').includes(String(i)))continue;
  if(!survey.excludes.has(i))inspect(i);
}
if(opt.report)writeFileSync(opt.report,JSON.stringify(report));
const summary={...report};
for(const k of ['unseated','objects','blocked','interior']){
  const items=report[k];
  summary[k]=items.length;
  if(!items.length)continue;
  console.log(k, items.slice(0,10).map(a=>[a.id,a.mode,a.n,a.reason??a.items?.[0]?.[0]]));
  if(!opt.inspect)process.exitCode=1;
}
console.log(summary);
