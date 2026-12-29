import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DataUtils,LinearFilter,Vector3} from 'three';
import {R,WATER,toXYZ} from '../src/base/space.js';
import {S,Z,LENGTH,grade,arcStart,arcEnd} from '../src/fold/route.js';
import {ribHeight,ribOffset} from '../src/fold/span.js';
import {alignment} from '../src/ways/alignment.js';
import {riverSections} from '../src/river/crossings.js';

const bridges=JSON.parse(readFileSync(new URL('../public/network/bridges.json',import.meta.url)));
const profile={bridges};

test('Soffit and girder profiles sample the existing span in metres',()=>{
  const packageData=riverSections(profile);
  const {canalSections:{value:map},canalForm:{value:form}}=packageData.uniforms;
  assert.equal(map.minFilter,LinearFilter);
  assert.equal(map.magFilter,LinearFilter);
  assert.equal(map.generateMipmaps,false);
  const {width,height,data}=map.image;
  assert.equal(height,10);
  assert.equal(data.byteLength,20560);
  const sample=(i,j,k)=>DataUtils.fromHalfFloat(data[(i*width+j)*4+k]);
  for(let j=0;j<width;j++){
    const t=LENGTH*j/(width-1);
    assert(Math.abs(sample(0,j,0)-grade(t)+.221)<.008);
    assert(sample(0,j,1)>grade(t));
    if(t<arcStart||t>arcEnd)continue;
    const y=ribHeight(t);
    assert(Math.abs(sample(0,j,2)-y)<.009);
    assert(Math.abs(sample(0,j,3)-ribOffset(y))<.003);
  }
  for(const [row,b] of bridges.entries()){
    const r=alignment(b,()=>0);
    const middle=r.S(r.length/2);
    assert.equal(form[row+1].w,(row+1.5)/height);
    for(let j=0;j<width;j++){
      const t=r.length*j/(width-1);
      const dy=R*(1-Math.cos((r.S(t)-middle)/R));
      const lower=sample(row+1,j,0);
      assert(Number.isFinite(lower)&&Math.abs(lower-r.grade(t)-dy+1.5)<.008);
      assert(lower<sample(row+1,j,1));
      for(let k=1;k<4;k++)assert(Number.isFinite(sample(row+1,j,k)));
    }
  }
  packageData.dispose();
});

test('A physically reachable reflected ray keeps its casting bridge resident',()=>{
  const spans=riverSections(profile),p=new Vector3();
  const list=spans.uniforms.canalOrder.value,count=spans.uniforms.canalSpanCount;
  const ranges=bridges.map(b=>alignment(b,()=>-5.5));
  ranges.unshift({S:()=>S,Z,length:LENGTH});
  const dirs=[new Vector3(0,1,0),new Vector3(0,0,-1),new Vector3(0,0,1),new Vector3(-.8,.6,0)];
  for(const [i,r] of ranges.entries()){
    for(const t of [.04,.29,.46,.71,.95])for(const dir of dirs){
      toXYZ(r.S(t*r.length),WATER,r.Z(t*r.length),p);
      p.addScaledVector(dir,1530+315);
      spans.update(p);
      assert(list.slice(0,count.value).includes(i));
    }
  }
  spans.update(new Vector3(0,R,0));
  assert.equal(count.value,0);
  spans.dispose();
});

test('River-only scenes omit any bridge they did not build',()=>{
  const alone=riverSections(),bank=riverSections({bridges:[]}),eye=toXYZ(S,5,Z(100));
  alone.update(eye);bank.update(eye);
  assert.equal(alone.uniforms.canalSpanCount.value,0);
  assert.equal(bank.uniforms.canalSpanCount.value,1);
  assert.throws(()=>riverSections({bridges:[...bridges,bridges[0]]}),/survey is full/);
  alone.dispose();bank.dispose();
});
