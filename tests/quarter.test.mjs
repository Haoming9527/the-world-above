import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {lots} from '../src/quarter/address.js';
import {streets} from '../src/quarter/streets.js';
import {courts,stepAt} from '../src/quarter/lanes.js';
import {trails} from '../src/quarter/prospect.js';
import {knoll,restoreSoil} from '../src/quarter/earth.js';
import {R} from '../src/base/space.js';
const patch=streets({m:{},app:{ward:{access:{register(){}}},depot:{field:()=>({})}},planting:{exclude:[]}});
const route=courts({ways:patch,residents:{addresses:lots}});
const gardens=trails({ways:patch,lanes:route});
const point=new Vector3();
test('all dwellings have a distinct front step at the finished floor',()=>{
  const a=new Set(lots.map(l=>l.addr));
  assert.equal(a.size,36);
  assert.equal(route.connections.length,lots.length);
  for(const l of lots){
    const {p0,p1,support,access}=route.connections.find(e=>e.name===l.name);
    const step=stepAt(l).intrinsic(0,0,0);
    assert.ok(Math.hypot(p0[0]-step.x,p0[1]-step.z)<.0004,l.name);
    assert.ok(access.width>2.59,l.name);
    if(!support)assert.ok(['Tern Gallery'].includes(l.name),l.name);
    for(let k=0;k<=64;k++){
      const u=k/32-1;
      const pt=access.sample(0,u,point);
      const target=.096+(R-.096)*(1-1/Math.cos((l.s-pt.x)/R));
      assert.ok(Math.abs(target-pt.y)<.000113,l.name+' broken step');
      const curb=access.sample(1,u,point);
      if(!support)continue;
      const h=support.grade(curb.x,curb.z);
      assert.ok(Math.abs(h-curb.y)<.0004,l.name+' / '+support.title+' at '+u+' Δ '+(h-curb.y));
    }
  }
});
test('curvilinear paving and support agree across each crossfall',()=>{
  let max=0,peak=0;
  for(const rec of patch.patches){
    for(let i=0;i<=37;i++){
      for(let j=0;j<=9;j++){
        const t=i/37,u=j/4.5-1;
        const {x,y,z}=rec.sample(t,u,point);
        const h=rec.grade(x,z);
        assert.ok(Number.isFinite(h),rec.title+' trajectory '+[x,y,z]+' '+[i,j]);
        max=Math.max(max,Math.abs(h-y));
        const dx=rec.sample(t+.0001,u,point);
        const slope=Math.abs((dx.y-y)/Math.hypot(x-dx.x,z-dx.z));
        peak=Math.max(peak,slope);
        assert.ok(slope<.102,rec.title+' grade '+slope);
      }
    }
  }
  assert.ok(max<.0003,'height fit '+max);
});
test('mitered municipal intersections match at their surveyed edges',()=>{
  const bad=[];
  for(const [i,p] of patch.patches.entries()){
    for(let j=0;j<=21;j++)for(let k=0;k<4;k++){
      const t=j/21;
      const pt=p.sample(k<2?k:t,k<2?2*t-1:k===2?-1:1,point);
      for(const [j,q] of patch.patches.entries()){
        if(i===j||pt.x<q.a||pt.x>q.b||pt.z<q.c||pt.z>q.d)continue;
        const h=q.grade(pt.x,pt.z);
        if(!Number.isFinite(h)||Math.abs(pt.y-h)<.0003)continue;
        if(!bad.find(b=>b[0]===i&&b[1]===j))bad.push([i,j,p.title,q.title,pt.x,pt.z,h-pt.y]);
      }
    }
  }
  assert.deepEqual(bad,[]);
});


test('a dry horizontal shoulder separates every strip of paving and the instrument court from the raised root zones',()=>{
  const w=1537,stride=2049,values=new Float32Array(w*w),half=new Uint16Array(w*stride);
  const data={w,stride,values,half};
  const count=restoreSoil(data),before=values.reduce((sum,h)=>sum+h,0);
  assert.ok(count>6000);
  assert.equal(restoreSoil(data),count);
  assert.equal(values.reduce((sum,h)=>sum+h,0),before);
  let maxSlope=0;
  for(let z=67;z<153;z++)for(let x=-225;x<169;x++){
    const i=x+768+(z+768)*w,h=values[i];
    const j=x+768+(z+768)*stride;
    assert.ok(Math.abs(h-knoll(x,z))<.000051,[x,z,h,knoll(x,z)]);
    if(!h)continue;
    assert.ok(half[j]>0);
    maxSlope=Math.max(maxSlope,Math.hypot(h-values[i+1],h-values[i+w]));
    assert.ok(x< -145.42||x> -122.58||z<100.58||z>123.42);
    for(const r of patch.patches){
      if(z<r.c-1.42||z>r.d+1.42||x<r.a-1.42||x>r.b+1.42)continue;
      if(x>r.a&&x<r.b&&z>r.c&&z<r.d)assert.ok(!Number.isFinite(r.grade(x,z)),r.title);
      for(let j=0;j<4;j++){
        const [a,b]=r.corners[j],[u,v]=r.corners[(j+1)%4],dx=u-a,dz=v-b;
        const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx**2+dz**2)));
        const d=Math.hypot(x-a-t*dx,z-b-t*dz);
        assert.ok(d>1.42,r.title+' near '+[x,z,d]);
      }
    }
  }
  assert.ok(maxSlope<.475,maxSlope);
});
test('the three sculpture approaches and four pool ramps have continuous wearing courses',()=>{
  for(const [s,z,h,u,v] of [[-134,102,.058,1.66,0],[-144,112,.058,0,1.66],
    [-124,112,.058,0,1.66],[115,4,.08,0,2.9],[143,-26,.012,2.016,0],
    [169,4,.012,0,1.56],[143,34,.08,2,0],[124.511133,34,.08,1.484056,0]]){
    for(let j=-73;j<=73;j++){
      const x=s+j*u/73,y=z+j*v/73;
      const ok=patch.patches.find(r=>r.a<=x&&x<=r.b&&r.c<=y&&y<=r.d&&
        r.title!=='Pool Road'&&Math.abs(r.grade(x,y)-h)<.00011);
      assert.ok(ok,'gap at '+[x,y]);
    }
  }
});


import {atGrade,lines} from '../src/quarter/lanterns.js';
test('every lamp footing is wholly supported, with the lens hanging over the walk',()=>{
  assert.equal(lines.length,73);
  for(const [x,z,a,h] of lines){
    const f=atGrade(patch,x,z,a);
    for(let j=0;j<48;j++){
      const angle=j*Math.PI/24;
      const xf=x+.143*Math.cos(angle),zf=z+.143*Math.sin(angle);
      const floor=atGrade(patch,xf,zf,0);
      assert.ok(Math.abs(floor.intrinsic(0,0,0).y-f.intrinsic(0,0,0).y)<.007);
    }
    const lx=x+.521*Math.sin(a),lz=z+.521*Math.cos(a);
    const ground=atGrade(patch,lx,lz,0).intrinsic(0,0,0);
    assert.ok(f.intrinsic(0,h-.363,.521).y-ground.y>2.89);
  }
});


test('the two kerbs and the carriageway drain into the same 14 mm slots',()=>{
  let pairs=0,run=0;
  for(const r of patch.patches){
    if(!r.water)continue;
    const {setback,slot,camber}=r.water;
    assert.equal(slot,.014);
    for(const sign of [-1,1]){
      const throat=sign*(1-2*setback/r.width);
      for(const t of [.09,.3,.5,.8,.93]){
        const z=camber(t,throat),outside=camber(t,sign),middle=camber(t,0);
        assert.ok(z<outside&&z<middle,r.title+' reversed crossfall');
        assert.equal(Math.abs(outside),0);
        assert.ok(r.sample(t,throat,point).y>.033,r.title+' invert under the deck');
        for(let i=0;i<=64;i++){
          const e=sign*i/64;
          assert.ok(camber(t,e)+1e-9>=z);
          assert.equal(Math.abs(camber(0,e))+Math.abs(camber(1,e)),0);
        }
      }
    }
    run+=2*r.length;pairs++;
  }
  assert.ok(pairs>33&&run>2000);
  console.log(pairs+' paired streets, '+run.toFixed(2)+' m of channels');
});
