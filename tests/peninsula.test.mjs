import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {Vector3} from 'three';
import {charts,beds,air,width,rows,expanded,resolution} from '../src/peninsula/layout.js';
import {fieldGLSL} from '../src/peninsula/field.js';
import {readMeter} from '../src/peninsula/meter.js';
import {dockHeight,receivers} from '../scripts/peninsula/receivers.js';
import {toXYZ,toSHZ,upAt,tangentAt,R} from '../src/base/space.js';
import {ramp,FLOOR,stair} from '../src/harbour/plan.js';
import {brow} from '../src/harbour/ramp.js';
import {COURT} from '../src/quay/address.js';

const file=key=>new URL('../public/peninsula/'+key,import.meta.url);
const record=JSON.parse(readFileSync(file('field.json')));
const close=(x,y,tol)=>assert.ok(Math.abs(x-y)<=tol,`${x} differs from ${y}`);

test('both atlas sizes preserve every chart, signed slice and texture address',()=>{
  assert.deepEqual(record.layout,charts);
  assert.deepEqual(record.beds,beds);assert.deepEqual(record.air,air);
  assert.deepEqual([...beds,...air].sort(),charts.map(c=>c.name).sort());
  assert.equal(record.format,2);assert.equal(record.width,width);
  for(const compact of [true,false]){
    const q=resolution(compact),w=width/q,h=rows/q;
    assert.ok(w<=2048&&h*2<=2048);
    const occupied=new Uint8Array(w*h);
    let count=0;
    for(const c of charts){
      const [W,H]=expanded(c);
      for(const key of ['x','y','w','h'])assert.equal(c[key]%q,0);
      assert.ok(c.x+W<=width&&c.y+H<=rows);
      assert.ok(Number.isSafeInteger(H/q));
      if(c.levels)for(let i=1;i<c.levels.length;i++)assert.ok(c.levels[i]>c.levels[i-1]);
      for(let i=c.y/q;i<(c.y+H)/q;i++)for(let j=c.x/q;j<(c.x+W)/q;j++){
        const k=i*w+j;
        if(occupied[k])assert.fail('overlap at '+c.name);
        occupied[k]=1;count++;
      }
    }
    assert.equal(count*q*q,record.points);
    assert.equal(statSync(file((compact?'compact/':'')+'field.webp')).size,record.bytes[+compact]);
    for(const mode of ['air','bed','both']){
      const glsl=fieldGLSL(record,compact,mode);
      assert.equal(glsl.match(/uniform sampler2D/g).length,1);
      assert.doesNotMatch(glsl,/undefined|NaN|Infinity/);
    }
  }
});

test('rigid chord and individual treads follow the physical harbour',()=>{
  const span=brow();
  for(let i=0;i<=1000;i++){
    const t=i/1000,s=ramp.a+(ramp.b-ramp.a)*t;
    const y=dockHeight(s,-134.2);
    close(y,span.cross(s),1e-11);
    const shader=FLOOR+(COURT-FLOOR)*t+t*(1-t)*(ramp.b-ramp.a)**2/(2*R);
    close(y,shader,.0003);
  }
  for(let i=0;i<stair.n;i++){
    const z=stair.z0+(stair.z1-stair.z0)*(i+.5)/stair.n;
    close(dockHeight(0,z),COURT-(COURT-FLOOR)*(i+.5)/stair.n,1e-8);
  }
});

test('receiver directions and locations are measured in the local tangent frame',()=>{
  const app={land:{survey:{height:()=>0}},ward:{access:{floor:()=>({h:COURT})}}};
  const collector=receivers(app,8);
  const tl=toXYZ(-4,.123,-110),tr=toXYZ(4,.123,-110);
  const bl=toXYZ(-4,.123,-81),br=toXYZ(4,.123,-81);
  for(const row of [[tl,bl,tr],[tr,bl,br]]){
    collector.hit(new Float32Array(row.flatMap(v=>v.toArray())));
  }
  const {points,layout}=collector.finalize();
  const p=new Vector3(),q=new Vector3(),n=new Vector3();
  for(const c of layout){
    const [s0,s1,z0,z1]=c.bounds;
    const size=c.w*c.h;
    for(let i=0;i<c.count;i+=23){
      const idx=(c.first+i)*6;
      p.fromArray(points,idx);n.fromArray(points,idx+3);toSHZ(p,q);
      close(q.x,s0+(s1-s0)*(i%c.w)/(c.w-1),.00006);
      close(q.z,z0+(z1-z0)*Math.floor(i%size/c.w)/(c.h-1),.000012);
      close(n.length(),1,.000001);
      if(c.levels){
        const layer=Math.floor(i/size);
        const dir=[tangentAt(q.x),upAt(q.x),new Vector3(0,0,1)][layer%3];
        close(dir.dot(n),layer%6<3?1:-1,.000001);
        close(q.y,c.levels[Math.floor(layer/6)],.000004);
      }else if(c.name==='walk'&&Math.abs(q.x)<3.95&&q.z> -109.99&&q.z< -81.01){
        close(p.y,tl.y+.0014,.000002);close(n.y,1,.000001);
      }
    }
  }
  assert.ok(layout.find(c=>c.name==='walk').measured>150);
});

test('the independent square samples actual treads without moving the waterfront atlas',()=>{
  const app={land:{survey:{height:()=>0}},ward:{access:{floor:()=>({h:COURT})}}};
  const surface=receivers(app,8,true),plain=receivers(app,8);
  // Two small nominally level panels in the tangent frame. A higher
  // overhead panel must be ignored when choosing the actual tread.
  for(const y of [COURT-.011,COURT+.012,COURT+.88]){
    const p=[[-1,y,-3],[-1,y,-1],[1,y,-3],[1,y,-1]];
    for(const tri of [[0,1,2],[2,1,3]]){
      const packed=new Float32Array(tri.flatMap(i=>p[i]));
      surface.hit(packed);plain.hit(packed);
    }
  }
  const {points,layout,yard}=surface.finalize(),original=plain.finalize();
  assert.deepEqual(layout,original.layout);
  assert.deepEqual(points,original.points);
  assert.equal(original.yard,null);
  assert.equal(yard.data.length,701*801*6);
  assert.ok(yard.meta.measured>=19*19&&yard.meta.measured<=21*21);
  const id=6*(620*701+350);
  close(yard.data[id],0,.000002);
  close(yard.data[id+1],COURT+.012+.0014,.000002);
  close(yard.data[id+2],-2,.000002);
  close(yard.data[id+4],1,.000002);
});

test('meter reads the upward lobe and respects bounds, profiles and clouds',()=>{
  for(const compact of [true,false]){
    const q=resolution(compact),w=width/q;
    const data=new Uint8Array(w*w*4);
    const {exposure,spatial}=readMeter({image:{width:w,data}});
    const eye=toXYZ(16.8,.117,-138.);
    close(exposure(eye,1),1.86,.000002);
    close(exposure(eye,.12),1.1904,.000002);
    close(exposure(toXYZ(0,55.6,-1)),0,0);
    close(exposure(toXYZ(-235,1.63,0)),0,0);
    const c=charts.find(c=>c.name==='shelter');
    for(let l=0;l<c.levels.length;l++){
      const ix=l*6+1;
      const x=(c.x+(ix%c.cols)*c.w)/q,y=(c.y+Math.floor(ix/c.cols)*c.h)/q;
      for(let j=0;j<c.h/q;j++)for(let i=0;i<c.w/q;i++)data[4*(x+i+w*(y+j))]=l<2?128:255;
    }
    const half=1.08*(128/255)**2;
    close(spatial(16.8,c.levels[1],-138.),half,1e-8);
    close(spatial(16.8,(c.levels[1]+c.levels[2])/2,-138.),(half+1.08)/2,1e-8);
    close(exposure(eye,1),0,0);
  }
});
