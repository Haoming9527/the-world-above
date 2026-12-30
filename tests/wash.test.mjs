import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {rollers} from '../src/river/rollers.js';
import {brokenWater} from '../src/flotilla/spray.js';
import {express,tender} from '../src/flotilla/navigation.js';

test('the wash uses the gradients of the same periodic tracer across tile seams',()=>{
  const a=rollers(),b=rollers();
  try{
    const {width,height,data}=a.image;
    assert.deepEqual(data,b.image.data);
    assert.equal(a.wrapS,T.RepeatWrapping);assert.equal(a.wrapT,T.RepeatWrapping);
    assert.equal(a.minFilter,T.LinearMipmapLinearFilter);
    assert(a.generateMipmaps);
    const green=(x,y)=>data[4*((x+width)%width+width*((y+height)%height))+1];
    const derivative=(p,q,v)=>{
      // One quantisation of each height, then one of their derivative.
      // A saturated endpoint has lost its relief and cannot be inverted.
      if(p>0&&p<255&&q>0&&q<255){
        const expected=T.MathUtils.clamp(127.5+239*(p-q)/178,0,255);
        assert(Math.abs(v-expected)<=.5+239/178+1.e-6);
      }
    };
    const sums=[0,0,0,0];
    let seams=0;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=4*(x+y*width);
      for(let c=0;c<4;c++)sums[c]+=data[i+c];
      derivative(green(x+1,y),green(x-1,y),data[i+2]);
      derivative(green(x,y+1),green(x,y-1),data[i+3]);
      if(x===0||y===0)seams++;
    }
    assert.equal(seams,width+height-1);
    // The low-frequency advection cross-fade assumes a centred tracer.
    // A biased gradient would pull every reflected feature to one side.
    const mean=[.395,.524,.5,.5];
    for(let c=0;c<4;c++){
      assert(Math.abs(sums[c]/(width*height*255)-mean[c])<=.5/255);
    }
  }finally{a.dispose();b.dispose()}
});

test('spray stays coupled to the moving express and the river owns the common tracer',()=>{
  const foam={value:rollers()};
  let releases=0;
  foam.value.addEventListener('dispose',()=>releases++);
  const spray=brokenWater({rig:{uniforms:{}},shadows:{uniforms:{}},
    clouds:{shadowUniforms:{}},river:{foam}});
  const body=new T.Group(),other=new T.Group();
  assert.equal(spray.attach(other,tender,1),null);
  const vessel={...express,speed:0};
  const update=spray.attach(body,vessel,0);
  const second=spray.attach(other,{...express,speed:9},2);
  update(1,12,2);
  assert(body.children.every(o=>!o.visible));
  vessel.speed=8.9;
  update(2,24,2);second(2,24,2);
  assert(body.children.every(o=>o.visible));
  const sheet=body.children.find(o=>o.isMesh);
  const points=body.children.find(o=>o.isPoints);
  const u=sheet.material.uniforms;
  assert.equal(u.canalFoam,foam);
  assert.equal(u.fWash,points.material.uniforms.fWash);
  assert.deepEqual(u.fWash.value.toArray(),[2,8.9,vessel.length,1]);
  assert.deepEqual(u.fDemi.value.toArray(),[vessel.demiOffset,vessel.demiBeam*.5,vessel.entrance]);
  for(const child of body.children){
    const twin=other.children.find(o=>o.name===child.name);
    assert(child.material.alphaToCoverage);
    assert.equal(child.geometry,twin.geometry);
    assert.notEqual(child.material.uniforms.fWash,twin.material.uniforms.fWash);
    assert(child.geometry.boundingSphere.radius>vessel.length*.5);
  }
  update(3,280,2);
  assert(sheet.visible&&!points.visible);
  update(4,20,0);
  assert(body.children.every(o=>!o.visible));
  update(5,500,2);
  assert(body.children.every(o=>!o.visible));
  spray.dispose();
  assert.equal(releases,0);
  foam.value.dispose();
  assert.equal(releases,1);
});
