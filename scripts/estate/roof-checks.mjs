// Roof contacts and service clearances. This exercises the installed cut
// lists, not a photograph. Every close detail level is cumulative.
import * as T from 'three';
import {writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {measure} from './survey.mjs';
import {R,C,L} from '../../src/base/space.js';
import {design} from '../../src/land/estate/near.js';
import {cladding as F} from '../../src/land/estate/plans.js';
import {coats} from '../../src/land/estate/smith.js';
import {accessWork,chimney,contact,skylights} from '../../src/land/estate/service.js';
import {apron,balcony,flatRoof,guard} from '../../src/land/estate/dress.js';
import {radius,capacity} from '../../src/land/estate/cast.js';
import {fixtures} from '../../src/land/estate/wharf/fixtures.js';

const {values:opt}=parseArgs({options:{report:{type:'string'},inspect:{type:'boolean'},only:{type:'string'}}});
const survey=measure();
const summary={houses:0,roofs:0,dormers:0,openings:0,flues:0,gardens:0,planters:0,hatches:0,paths:0,pads:0,
  ridge:Infinity,serviceMargin:Infinity,panelMargin:Infinity,corners:0,parts:[0,0,0],casts:[],rails:{height:Infinity,span:0,spacing:0,posts:0,corners:0,rods:0},failures:{},first:[]};
const fails=(id,tag,item)=>{
  const f=summary.failures;
  f[tag]=(f[tag]??0)+1;
  if(summary.first.length<24)summary.first.push({id,tag,item});
};
const V=T.Vector3,Q=T.Quaternion;
const axes=[new V(1,0,0),new V(0,1,0),new V(0,0,1)];
const tilt=new Q(),turn=new Q();
const delta=new V(),cross=new V();
function obb(p,q,w,h,d,label,anchor=false){
  return {p,ax:axes.map(v=>v.clone().applyQuaternion(q)),half:[.5*w,.5*h,.5*d],r:.5*Math.hypot(w,h,d),
    label,joined:anchor};
}
function meet(a,b){
  delta.subVectors(a.p,b.p);
  if(delta.lengthSq()>(a.r+b.r+.0009)**2)return false;
  const touch=n=>{
    let reach=.0009*n.length();
    for(let j=0;j<3;j++)reach+=Math.abs(n.dot(a.ax[j]))*a.half[j]+Math.abs(n.dot(b.ax[j]))*b.half[j];
    return Math.abs(n.dot(delta))<=reach;
  };
  for(const v of a.ax)if(!touch(v))return false;
  for(const v of b.ax)if(!touch(v))return false;
  for(const v of a.ax)for(const w of b.ax){
    cross.crossVectors(v,w);
    if(cross.lengthSq()>1.e-13&&!touch(cross))return false;
  }
  return true;
}
function support(e,make){
  const {a,details}=e;
  const base=details.filter(k=>k.profile===0&&k.kind!==F.plants).map(k=>
    obb(new V(k.x,k.lift+.5*k.h,k.z),turn.identity(),k.w,k.h,k.d,k.kind,true));
  if(make===fixtures)for(const {x,z,w,h,d,lift,roof,kind,profile,options} of details){
    if(kind===F.fan||profile===3&&options.element==='flange'){
      // Inscribed chords through the actual pairs of attachment points.
      const n=kind===F.fan?3:6;
      for(let i=0;i<n;i++)base.push(obb(new V(x,lift+.5*h,z),
        turn.setFromAxisAngle(axes[1],i*Math.PI/n),w*.978,h,d*.169,kind,true));
    }
    if(kind!==F.monitor)continue;
    base.push(obb(new V(x,lift+h*.5,z),turn.identity(),w,h,d,kind,true));
    // A staircase inscribed in the gable keeps the air outside the
    // front face free. The actual folded cap is an inclined section.
    for(let i=1;i<=15;i++)base.push(obb(new V(x,lift+h+roof*(i-.5)/16,z),
      turn.identity(),w,roof/16,d*(1.-i/16),kind,true));
    const reach=d*.5+.296,slope=2*roof/d,stretch=Math.hypot(1,slope);
    for(const side of [-1,1])base.push(obb(new V(x,lift+h+roof+.128-.5*reach*slope-.053*stretch,
      z+side*.5*reach),turn.setFromAxisAngle(axes[0],side*Math.atan(slope)),w+.526,.106,reach*stretch,kind,true));
  }
  if(a.rise){
    const side=make===chimney?-1:1;
    const slope=2*a.rise/a.sd;
    const reach=a.sd*.5+.296;
    // Continuous structural face beneath the tile overlap.
    const y=a.h+a.rise+.128-.5*reach*slope;
    base.push(obb(new V(0,y-.053*Math.hypot(1,slope),.5*side*reach),turn.setFromAxisAngle(axes[0],side*Math.atan(slope)),
      a.sw+.526,.106,reach*Math.hypot(1,slope),-1,true));
  }
  let xform=new Q(),origin=new V();
  const align=(side=0,x=0,y=0,z=0)=>{xform.setFromAxisAngle(axes[1],side*Math.PI*.5);origin.set(x,y,z)};
  const add=(kind,x,y,z,w,h,d,axis=0,angle=0)=>{
    const q=turn.copy(xform).multiply(tilt.setFromAxisAngle(axes[axis],angle));
    const p=new V(x,y,z).applyQuaternion(xform).add(origin);
    if(!Number.isFinite(w*h*d*p.x*p.y*p.z)||Math.min(w,h,d)<=0)fails(a.id,'invalid member',[w,h,d]);
    base.push(obb(p,q,w,h,d,[kind,x,y,z,w,h,d,angle]));
  };
  const box=(k,m,x,y,z,w,h,d,axis,angle)=>add(k,x,y,z,w,h,d,axis,angle);
  // An inscribed square gives a conservative contact for each tube.
  const rod=(k,m,x,y,z,d,h,axis,angle)=>add(k,x,y,z,d*Math.SQRT1_2,h,d*Math.SQRT1_2,axis,angle);
  for(let level=0;level<3;level++){
    const start=base.length;
    const ctx={a,e,level,align,box,rod,coat:coats};
    if(make===balcony)flatRoof(ctx);
    make(ctx);
    if(base.length===start)continue;
    summary.parts[level]+=base.length-start;
    const waiting=base.filter(b=>b.joined);
    for(let j=0;j<waiting.length;j++)for(let k=start;k<base.length;k++){
      const t=base[k];
      if(!t.joined&&meet(waiting[j],t)){t.joined=true;waiting.push(t)}
    }
    const lost=base.filter(k=>!k.joined);
    for(const t of lost){
      fails(a.id,make.name+level,t.label);
      t.joined=true;
    }
  }
}
// Walk the actual four rail schedules in deck coordinates. A post at
// each handrail return is shared by the perpendicular infill runs.
function checkRail(a,paint){
  const {rails:r}=summary;
  const lines=[],posts=[],runs=[];
  let side;
  guard({a,coat:coats,level:0,align(k){side=k},
    box(kind,m,x,y,z,w,h,d){
      if(kind===coats.gripRail){
        const height=y+h*.5-paint.lift-paint.h;
        r.height=Math.min(r.height,height);
        if(height<1.158||h<.045||d<.09)fails(a.id,'handrail section',[w,h,d,height]);
      }
      if(h>.61){
        const v=new V(x,y,z+.5*(side&1?a.sw:a.sd)).applyAxisAngle(axes[1],side*Math.PI*.5);
        posts.push(v);
        r.posts++;
      }
    },
    rod(k,m,x,y,z,d,length){
      if(!runs[side])runs[side]=[];
      runs[side].push({y,d});lines[side]=length;r.rods++;
    }
  });
  for(let side=0;side<4;side++){
    if(!runs[side]||runs[side].length!==6){fails(a.id,'rail count',side);continue}
    const axis=side&1?'x':'z',along=side&1?'z':'x';
    const off=(side>=2?-1:1)*(.5*(side&1?a.sw:a.sd)+.087);
    const centers=posts.filter(p=>Math.abs(p[axis]-off)<.0001).map(p=>p[along]).sort((u,v)=>u-v);
    if(centers.length<2||Math.abs(centers[0]+lines[side]*.5)>.0002||Math.abs(centers.at(-1)-lines[side]*.5)>.0002)
      fails(a.id,'unseated rail end',side);
    else r.corners++;
    for(let i=1;i<centers.length;i++){
      const span=centers[i]-centers[i-1];
      if(span>1.7841||span<.5)fails(a.id,'post spacing',span);
      r.span=Math.max(r.span,span);
    }
    for(let i=1;i<runs[side].length;i++){
      const b=runs[side][i],c=runs[side][i-1],space=b.y-c.y-.5*(b.d+c.d);
      if(space<.053||space>.079)fails(a.id,'infill spacing',space);
      r.spacing=Math.max(space,r.spacing);
    }
  }
}
function deck(e){
  const {a,details}=e,t=a.deck;
  const paint=details.find(k=>k.options.tile===12);
  const upper=details.find(k=>k.options.tile===13);
  const panel=details.filter(k=>k.kind===F.parapet);
  summary.gardens++;
  checkRail(a,paint);
  const layout=Math.fround(paint.options.inlay);
  if(layout!==paint.options.inlay)fails(a.id,'precision',layout);
  const pitch=paint.w-2.151;
  const n=Math.min(4,Math.max(1,Math.round(pitch/4.328)));
  const step=pitch/n;
  const z=t.dir*(paint.d*.5-.703);
  let used=0;
  for(let j=0;j<n;j++){
    const module=Math.floor(layout/64**j)%64;
    if(!module)continue;
    used++;
    const u=step*(j+.5-n*.5),w=step*(.661+.00527*module);
    if(!panel.some(k=>Math.abs(k.x-u)+Math.abs(k.z-z)+Math.abs(k.w-w)<.0001))fails(a.id,'planter alignment',j);
    if(t.trellis)for(const s of [-1,1]){
      const v=t.trellis;
      const gap=Math.max(Math.abs(z-v.z-t.dir*(.5*v.depth-.141))-.3235,Math.abs(u-v.x-s*(.5*v.width-.129))-.5*w)-.057;
      summary.panelMargin=Math.min(summary.panelMargin,gap);
      if(gap<.016)fails(a.id,'trellis contact',gap);
    }
  }
  summary.planters+=used;
  if(panel.length!==used)fails(a.id,'planter count',used);
  support(e,balcony);
  if(!t.hatch)return;
  summary.hatches++;
  const {u,v,at,side,count,box}=t.hatch;
  const kit=upper.options.inlay;
  if((kit-1)%4!==side||Math.floor((kit-1)/4)!==count)fails(a.id,'access code',kit);
  const real=details.find(k=>k.kind===F.seam&&k.w===1.682);
  if(Math.abs(box.x+upper.x-real.x)+Math.abs(box.z+upper.z-real.z)>.0001)fails(a.id,'hatch offset',box);
  support(e,accessWork);
  if(!count)return;
  summary.paths++;summary.pads+=count;
  for(const end of [-1,1])for(const edge of [-1,1]){
    const p=new V(end*.566,0,at+edge*.414).applyAxisAngle(axes[1],side*Math.PI*.5);
    const gap=Math.min(t.w*.5-Math.abs(p.x+u-t.x),t.d*.5-Math.abs(p.z+v-t.z));
    summary.corners++;
    summary.serviceMargin=Math.min(summary.serviceMargin,gap);
    if(gap<.465)fails(a.id,'vent reserve',gap);
  }
}
function pitched(e){
  const {details,a}=e;
  summary.roofs++;
  const sleep=details.filter(k=>k.kind===F.loft);
  if(sleep.length){
    summary.dormers+=sleep.length;
    support(e,apron);
  }
  const light=skylights(a);
  if(light)summary.openings+=light.n;
  const pipe=details.find(k=>k.kind===F.seam);
  if(pipe){
    summary.flues++;
    const gap=-pipe.z-.5*pipe.d;
    summary.ridge=Math.min(summary.ridge,gap);
    if(gap<.3469)fails(a.id,'flue ridge',gap);
    support(e,chimney);
  }
  for(const face of [0,2]){
    const [n,x,half,lo,hi]=contact(e,face);
    if(!n)continue;
    const slope=2*a.rise/a.sd,stretch=Math.hypot(1,slope),run=.5*a.sd+.296;
    const z=run-hi/stretch;
    const span=a.sw*.5+(a.hip? -a.hip+z*(a.hip+.263)/run:.263);
    const clearance=span-Math.abs(x)-half;
    if(clearance<.005||lo<.016||z<.023||hi<=lo)fails(a.id,'slope overlap',{face,clearance,lo,z,hi});
    if(n>1&&-x*2/(n-1)<2*half+.014)fails(a.id,'flashing repeat',{n,x,half});
  }
}

// The close caster selector rejects buildings whose horizontal distance
// to the contracted lease exceeds radius+2. Sum each entire list over
// every chart bin touched by a superset of that circle, through the
// maximum eye altitude used by the building streamer.
const X=2048,Z=2560,row=X+1;
const chart=capacity.map(()=>new Int32Array(row*Z));
function count(e){
  const {a,details}=e;
  const range=radius+2.001+Math.hypot(.5*a.sw+.154,.5*a.sd+.154);
  const by=capacity.map(()=>0);
  for(const k of details)by[k.profile+2]++;
  const min=Math.max(0,Math.floor(Z*(.5+(a.z-range)/L))),max=Math.min(Z-1,Math.floor(Z*(.5+(a.z+range)/L)));
  for(let j=min;j<=max;j++){
    const dz=Math.max(0,Math.abs((j+.5)*L/Z-.5*L-a.z)-.5*L/Z);
    const reach=R*Math.asin(Math.sqrt(Math.max(0,range*range-dz*dz))/(R-660));
    const index=v=>(Math.floor(X*(.5+v/C))+X)%X;
    const m=index(a.x-reach),n=index(a.x+reach),k=j*row;
    for(let l=0;l<by.length;l++){
      if(!by[l])continue;
      const p=chart[l];p[k+m]+=by[l];p[k+n+1]-=by[l];
      if(m>n){p[k]+=by[l];p[k+X]-=by[l]}
    }
  }
}
for(let id=0;id<survey.homeCount;id++){
  if(survey.excludes.has(id)||opt.only&&!opt.only.split(',').includes(String(id)))continue;
  const e=design(survey,id);
  summary.houses++;count(e);
  if(e.a.rise)pitched(e);
  if(e.a.deck)deck(e);
  if(e.a.wharf)support(e,fixtures);
}
for(const [k,p] of chart.entries()){
  let peak=0,s,z;
  for(let j=0;j<Z;j++){
    let n=0;
    for(let i=0;i<X;i++){
      n+=p[row*j+i];
      if(n>peak){peak=n;s=(i+.5)*C/X-.5*C;z=(j+.5)*L/Z-.5*L}
    }
  }
  summary.casts.push({profile:k-2,peak,capacity:capacity[k],at:[s,z]});
  if(peak>capacity[k])fails(-1,'caster budget',k);
}
if(opt.report)writeFileSync(opt.report,JSON.stringify(summary,null,2));
console.log({...summary,first:summary.first.slice(0,4)});
if(!opt.inspect&&summary.first.length)process.exitCode=1;

