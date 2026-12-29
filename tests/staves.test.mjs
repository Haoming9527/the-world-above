import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {seams,roundover} from '../src/home/staves.js';
import {shell,finishes} from '../src/home/shell.js';
import {geometryFor} from '../src/light/batch.js';
import {surfaceSet} from '../src/light/layout.js';

const room=new T.Group(),m=finishes(()=>new T.MeshStandardMaterial());
shell(room,m);
const boards=surfaceSet(room).filter(rec=>rec.mat===m.ground).map(geometryFor);
const getBounds=geo=>Array.from(geo.attributes.jointBounds.array.slice(0,4));
test('Deck 17D • real expansion gaps and roundovers survive transport batching',()=>{
  assert.equal(boards.length,290);
  for(const geo of boards){
    const {position:p,jointBounds:b}=geo.attributes;
    const bounds=getBounds(geo);
    const box=new T.Box3().setFromBufferAttribute(p);
    const measured=[box.min.x,box.max.x,box.min.z,box.max.z];
    for(let j=0;j<4;j++)assert.ok(Math.abs(Math.abs(measured[j]-bounds[j])*2-seams[j>>1])<1.e-6);
    assert.ok(Math.abs(box.max.y)<1.e-7&&Math.abs(box.min.y+.018)<1.e-7);
    for(let i=0;i<p.count;i++){
      for(let k=0;k<4;k++)assert.equal(b.array[i*4+k],bounds[k]);
      if(Math.abs(p.getY(i))>1.e-7)continue;
      assert.ok(Math.abs(Math.min(p.getX(i)-bounds[0],bounds[1]-p.getX(i))-seams[0]/2-roundover)<1.e-6);
      assert.ok(Math.abs(Math.min(p.getZ(i)-bounds[2],bounds[3]-p.getZ(i))-seams[1]/2-roundover)<1.e-6);
    }
  }
});
test('Deck 17D • projected top faces meet and cover the full floor after seam integration',()=>{
  const runs=new Map();
  for(const geo of boards){
    const [x0,x1,z0,z1]=getBounds(geo);
    const {position:p}=geo.attributes,index=geo.index.array;
    // Same switch and half-space test as the vertex stage, at jointAmount=1.
    let area=0;
    for(let k=0;k<index.length;k+=3){
      const ids=[index[k],index[k+1],index[k+2]];
      if(ids.some(i=>p.getY(i)<-roundover-.000008))continue;
      const [a,b,c]=ids.map(i=>[p.getX(i)<(x0+x1)/2?x0:x1,p.getZ(i)<(z0+z1)/2?z0:z1]);
      const part=((c[0]-a[0])*(b[1]-a[1])-(c[1]-a[1])*(b[0]-a[0]))*.5;
      assert.ok(part>=0);area+=part;
    }
    assert.equal(area,(x1-x0)*(z1-z0));
    if(!runs.has(x0))runs.set(x0,{x1,boards:[]});
    assert.equal(runs.get(x0).x1,x1);
    runs.get(x0).boards.push([z0,z1]);
  }
  let x=Math.fround(-4.203);
  for(const [start,{x1,boards:staves}] of [...runs].sort((a,b)=>a[0]-b[0])){
    assert.equal(start,x);x=x1;
    let z=Math.fround(-3.708);
    for(const [first,last] of staves.sort((a,b)=>a[0]-b[0])){
      assert.equal(first,z);z=last;
    }
    assert.equal(z,Math.fround(4.205));
  }
  assert.equal(x,Math.fround(4.203));
});
