// Exercise the occupied plans and their actual solid assemblies at
// full detail. The larger tectonics and physical sweeps cover the town.
import assert from 'node:assert/strict';
import {measure} from './survey.mjs';
import {design} from '../../src/land/estate/near.js';
import {houses,airing,sliding,winterRooms,setback,landings} from '../../src/land/estate/housing.js';
import {cladding as F} from '../../src/land/estate/plans.js';
import {estateKey,sunScreen} from '../../src/land/estate/openings.js';

const survey=measure();
const totals={anchors:0,sliders:[0,0,0,0],galleries:0,doors:0,winter:0,guards:0,blinds:0,racks:0,landings:0};
const minimum={};
function check(k,x,bound){
  assert.ok(x>=bound,k+' '+x+' below '+bound);
  minimum[k]=Math.min(x,minimum[k]??Infinity);
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
function anchor({a,facades}){
  const {x,z,w,d,sw,sd,level,yaw,h,floors,use,path,door,landing,seed,stone}=a;
  const entry=facades.find(f=>f.door);
  return {x,z,w,d,sw,sd,level,yaw,h,floors,use,path,door,landing,seed,stone,origin:entry.origin.toArray(),entry:entry.entry};
}
function shutters(a,facades){
  for(const f of facades.filter(f=>f.y===0)){
    assert.ok(f.sliding&&f.kind===F.lime&&f.style<5);
    const {width,height,sill}=f.opening;
    check('railEnd',.5*f.unit-1.002*width-.021,.053);
    check('catch',.007*width-.001,.005);
    check('head',f.story-height-sill,.142);
    for(let i=0;i<f.cols;i++)for(let row=0;row<f.floors;row++){
      if(row===0&&f.door&&i===(f.cols>>1))continue;
      if(f.grade&&f.grade[i]+.118>sill+row*f.story)continue;
      const drop=sunScreen(estateKey(a,f.side,i,row,f.tenant));
      totals.sliders[drop===0?0:drop<.395?1:drop<=.59?2:3]++;
    }
  }
}
function stair({a,facades,details}){
  const {side,offset,blocks}=landings.get(a.id);
  const sign=side<2?1:-1,turn=side&1;
  const f=facades.find(p=>p.side===side&&(a.order.gallery?p.upper:p.y===0));
  const origin=sign*(turn?-f.z:f.x);
  const col=(offset-origin)/f.unit+.5*f.cols-.5;
  assert.ok(Math.abs(col-Math.round(col))*f.unit<.001);
  const pane=details.find(p=>p.options.element==='glass blocks');
  const width=turn?pane.d:pane.w;
  close(offset,sign*(turn?-pane.z:pane.x));
  close(width,.4*blocks+.303);
  check('claddingOverlap',.5*(width-f.opening.width)-.102,.071);
  const front=sign*(turn?pane.x:pane.z)+.5*(turn?pane.w:pane.d)-.5*(turn?a.sw:a.sd);
  check('outerFace',front-.273,.105);
  const beams=details.filter(p=>p.options.element==='landing');
  assert.equal(beams.length,a.baseFloors??a.floors);
  totals.landings+=beams.length-1;
}
function section({a,facades,details}){
  const side=a.order.gallery[0],turn=side&1,sign=side<2?1:-1;
  const f=facades.find(f=>f.side===side&&f.upper);
  const depth=setback[f.style],out=(turn?a.sw:a.sd)*.5;
  close(sign*(turn?f.x:f.z),out-depth);
  close(f.y,3.2);
  const solids=details.map(p=>{
    const x=(turn?-p.z:p.x)*sign,z=(turn?p.x:p.z)*sign-out;
    const width=turn?p.d:p.w,d=turn?p.w:p.d;
    return {x,z,left:x-width*.5,right:x+width*.5,back:z-d*.5,front:z+d*.5,
      lo:p.lift,hi:p.lift+p.h,item:p.options.element};
  });
  const items=k=>solids.filter(p=>p.item===k);
  const covers=x=>p=>p.left<=x&&p.right>=x;
  const near=(p,q)=>Math.abs(p.x-q.x)<.001&&Math.abs(p.lo-q.lo)<1.2;
  const slabs=items('slab'),guards=items('guard'),blinds=items('shade');
  assert.equal(guards.length,slabs.length);
  const [lo,hi]=winterRooms.get(a.id)??[-1,-1];
  assert.equal(items('winter').length,+(lo>=0));
  for(let i=0;i<f.cols;i++){
    const x=(i+.5-.5*f.cols)*f.unit;
    if(i>=lo&&i<hi){
      assert.ok(items('winter').some(covers(x)));
      totals.winter+=f.floors;
      continue;
    }
    const layers=slabs.concat(items('ceiling')).filter(covers(x)).sort((a,b)=>a.lo-b.lo);
    assert.equal(layers.length,f.floors+1);
    for(let row=0;row<f.floors;row++){
      const y=f.y+row*f.story,floor=layers[row],above=layers[row+1];
      const guard=guards.find(p=>covers(x)(p)&&Math.abs(p.lo-y)<.04),cap=items('cap').find(p=>near(p,guard));
      check('guard',cap.hi-floor.hi,1.14);
      check('seat',floor.hi-guard.lo,.01);
      if(guard.hi<cap.lo){
        const posts=items('stanchion').filter(p=>covers(p.x)(cap)&&p.hi>cap.lo&&p.lo<guard.hi);
        assert.ok(posts.length>=2&&cap.lo-guard.hi<.09);
        posts.sort((a,b)=>a.x-b.x);
        close(posts[0].x,guard.left);close(posts.at(-1).x,guard.right);
        for(let k=0;k<posts.length;k++){
          check('postSeat',guard.hi-posts[k].lo,.021);
          check('coping',posts[k].hi-cap.lo,.014);
          if(k)assert.ok(posts[k].x-posts[k-1].x<=1.38);
        }
      }else check('coping',guard.hi-cap.lo,.014);
      check('walkway',guard.back+depth-.261,1.25);
      check('headroom',above.lo-floor.hi,2.7);
      const key=estateKey(a,side,i,row,f.tenant);
      const drop=sunScreen(key);
      const shade=blinds.find(p=>covers(x)(p)&&p.lo>y&&p.hi<y+f.story);
      assert.equal(!!shade,drop>0);
      if(shade){
        close(shade.x,x);
        close(shade.hi-shade.lo,.051+drop*(above.lo-y-.089));
        check('embed',shade.hi-above.lo,.02);
        const tracks=items('track').filter(p=>p.lo<shade.lo&&p.hi>above.lo&&p.right>=shade.left&&p.left<=shade.right);
        assert.equal(tracks.length,2);
        const bar=items('bar').find(p=>near(p,shade)&&p.lo<shade.lo&&p.hi>shade.lo);
        assert.ok(bar);
        check('hemClearance',bar.lo-floor.hi,.29);
      }
      totals.doors++;
    }
  }
  const racks=airing.get(a.id)?.length??0;
  assert.equal(items('hook').length,8*racks);
  assert.equal(items('rod').length,5*racks);
  assert.equal(items('towel').length,4*racks);
  // Follow the actual three-axis contact path, from coping to bracket
  // to rod to each cloth fall. Ignore contacts through another towel.
  const contact=(a,b)=>a.right>b.left&&a.left<b.right&&a.hi>b.lo&&a.lo<b.hi&&
    a.front>b.back&&a.back<b.front;
  const supported=items('cap'),hooks=new Set(items('hook'));
  for(const p of supported)for(const q of hooks)if(contact(p,q)){
    hooks.delete(q);supported.push(q);
  }
  assert.equal(hooks.size,0);
  for(const rod of items('rod'))assert.equal(items('hook').filter(h=>contact(rod,h)).length,2);
  for(const p of items('towel')){
    assert.equal(items('rod').filter(q=>contact(q,p)).length,1);
    const rail=guards.find(q=>covers(p.x)(q)&&p.lo>q.lo&&p.lo<q.hi);
    assert.ok(rail&&items('cap').some(q=>near(q,rail)&&p.hi<q.lo));
    check('linen',p.back-.156,.04);
  }
  totals.galleries++;totals.blinds+=blinds.length;totals.guards+=guards.length;totals.racks+=racks;
}

for(const id of [...sliding,...landings.keys()])assert.ok(houses.has(id));
for(const id of [...airing.keys(),...winterRooms.keys()])assert.ok(houses.get(id)?.gallery);
for(const [id,order] of [...houses]){
  assert.ok(!survey.excludes.has(id));
  const e=design(survey,id);
  assert.ok(!e.a.higher);
  // Remove the frontage order only in this process, leaving the source
  // survey untouched. Both builds must land at the very same doorway.
  houses.delete(id);
  try{assert.deepEqual(anchor(e),anchor(design(survey,id)))}finally{houses.set(id,order)}
  totals.anchors++;
  if(sliding.has(id))shutters(e.a,e.facades);
  if(order.gallery)section(e);
  if(landings.has(id))stair(e);
}
// Verify the analytic slab projection against a finite vertical footprint.
// The second integral samples the open rectangle in angular coordinates
// alpha = atan(x/g), beta = atan(y/hypot(x,g)) to resolve grazing cases.
const errors={pixel:0,soffit:0};
for(const [d,clear] of [[setback[10]+.072,1.848],[setback[11]+.139,1.76]]){
  for(const gap of [-.08,.01,.21,1.37,2.77])for(const py of [.003,.57,1.8]){
    const a=Math.max(0,gap-.5*py),b=Math.max(0,gap+.5*py);
    const avg=(a+b)/(Math.hypot(a,d)+Math.hypot(b,d));
    let sum=0;
    for(let i=0;i<2048;i++){
      const y=a+(i+.5)*(b-a)/2048;
      sum+=y/Math.hypot(y,d);
    }
    errors.pixel=Math.max(errors.pixel,Math.abs(avg-sum/2048));
  }
  for(const g of [.041,.3,1,d]){
    const k=Math.hypot(g,clear);
    let exact=0,sampled=0;
    for(const end of [.231,5.127]){
      const span=Math.atan(end/g);
      exact+=(span-g/k*Math.atan(end/k))/(2*Math.PI);
      for(let i=0;i<384;i++){
        const top=Math.atan(clear*Math.cos(span*(i+.5)/384)/g);
        for(let j=0;j<384;j++){
          const a=top*(j+.5)/384;
          sampled+=Math.sin(a)*Math.cos(a)*top*span/(Math.PI*384*384);
        }
      }
    }
    errors.soffit=Math.max(errors.soffit,Math.abs(exact-sampled));
  }
}
assert.ok(errors.pixel<1e-6&&errors.soffit<1e-5);
console.log({totals,minimum,errors});
