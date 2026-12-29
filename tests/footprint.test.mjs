import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,MeshStandardMaterial,PerspectiveCamera,Scene,Texture,Vector3} from 'three';
import {works} from '../src/quay/works.js';
import {boxFootprint} from '../src/quay/footprint.js';
import {projectedCourse} from '../src/seedgarden/coverage.js';
import {walkways,brow} from '../src/harbour/ramp.js';
import {ramp} from '../src/harbour/plan.js';

const blank=()=>works({scene:new Scene(),settings:{tier:0}},{light:null});
const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,`${a} differs from ${b}`);
const row=(a,j)=>a.array.slice(j*a.itemSize,(j+1)*a.itemSize);
const extra=K=>K.group.children.filter(m=>!K.stock.includes(m));
function contents(mesh){
  const {index,attributes:a}=mesh.geometry;
  return [index,a.position,a.normal,a.uv,a.panelFinish,mesh.instanceMatrix,mesh.instanceColor]
    .map(attribute=>attribute.array);
}
function compile(mesh){
  const program={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'};
  mesh.material.onBeforeCompile(program);
  return program;
}
const viewport={getCurrentViewport:v=>v.set(0,0,499,1080),getRenderTarget:()=>({samples:2})};

test('Water Gate keeps disjoint course layers in construction order as detail changes',()=>{
  const eye=new PerspectiveCamera(),K=blank(),c=projectedCourse(eye);
  const paint=new MeshStandardMaterial(),wood=new MeshStandardMaterial({map:new Texture()});
  const stone=new MeshStandardMaterial({map:new Texture()});
  const f=K.origin(17,0,-75,.37).frame;
  c.bar(f,1.472);
  c.stay(f,1.25);
  c.stone(f,.804,.897);
  K.box(paint,0,1.472,0,2.8,.044,.052,{level:1});
  K.box(wood,0,1.472+.033,0,2.782,.035,.065,{level:2});
  K.box(paint,0,1.25,-.051,2.8,.009,.008,{level:2});
  K.box(stone,.804,.897,.002,.9,.113,.382,{level:1});
  K.box(paint,0,1.25,.095,2.8,.009,.008,{level:2});
  K.commit();
  const update=c.build(K),layers=extra(K).sort((a,b)=>a.renderOrder-b.renderOrder);
  const depth=layers.pop();
  assert.deepEqual(layers.map(l=>[l.renderOrder,l.geometry.attributes.courseStock.getX(0)]),
    [[-52,4],[-51,3],[-50,2],[-50,1]]);
  assert.ok(layers.every(l=>l.count===1));
  const {uCourseTimber}=compile(layers[0]).uniforms;
  for(const [z,n,timber] of [[0,4,true],[150,2,false],[670,0,false],[0,4,true]]){
    eye.position.set(17,55,z);
    K.update(eye);update();
    assert.equal(uCourseTimber.value,timber);
    assert.equal(depth.count,n);
    assert.equal(depth.visible,n>0);
    assert.equal(layers.filter(l=>l.visible).length,n);
  }
});

function rails(note){
  const K=blank(),metal=new MeshStandardMaterial(),glass=new MeshStandardMaterial({transparent:true});
  const m=new Proxy({},{get:(o,key)=>key==='glass'?glass:metal});
  walkways(K,m,{rect(){}},note);
  return K.commit();
}

test('Gangway extraction keeps all public works and exact depth on the six registered boxes',()=>{
  const eye=new PerspectiveCamera(),p=boxFootprint(eye,'Gangway');
  const K=rails(p.note),original=rails(),update=p.build(K);
  eye.position.set(0,55,-3);K.update(eye);update();
  assert.deepEqual(K.stock.map(contents),original.stock.map(contents));
  const [layer,depth]=extra(K);
  assert.equal(extra(K).length,2);
  for(const l of [layer,depth]){
    assert.equal(l.castShadow,false);
    assert.equal(l.userData.peninsulaIgnore,true);
    assert.equal(l.count,6);
    assert.equal(l.material.transparent,true);
  }
  assert.equal(layer.material.depthWrite,false);
  assert.ok(depth.material.depthWrite&&!depth.material.colorWrite);
  assert.ok(layer.renderOrder<depth.renderOrder);
  assert.deepEqual(layer.instanceMatrix.array,depth.instanceMatrix.array);
  const tagged=K.stock.filter(m=>m.geometry.attributes.courseStock);
  assert.equal(tagged.length,1);
  const base=tagged[0],attr=base.geometry.attributes;
  let j=0;
  for(let i=0;i<base.count;i++)if(attr.courseStock.getX(i)){
    for(const [a,b] of [[layer.instanceMatrix,base.instanceMatrix],[layer.instanceColor,base.instanceColor],
      [layer.geometry.attributes.panelFinish,attr.panelFinish]])assert.deepEqual(row(a,j),row(b,i));
    j++;
  }
  assert.equal(j,6);
  const {uCourseCell,uCourseSamples}=compile(layer).uniforms;
  base.onBeforeRender(viewport,null,eye);
  assert.deepEqual(uCourseCell.value.toArray(),[2/499,2/1080]);
  assert.equal(uCourseSamples.value,2);
  layer.onBeforeRender(viewport,null,new PerspectiveCamera());
  assert.deepEqual(uCourseCell.value.toArray(),[0,0]);
  const revision=depth.instanceMatrix.version;
  update();assert.equal(depth.instanceMatrix.version,revision);
  for(const [h,visible,expected] of [[1.61,true,false],[6,false,false],[55,true,true]]){
    eye.position.y=h;base.visible=visible;update();
    assert.equal(layer.visible,expected);assert.equal(depth.visible,expected);
    assert.equal(depth.count,expected?6:0);
  }
});

test('Both folded plate lids lie within their seats and the flange ray uses the fitted deck width',()=>{
  const p=boxFootprint(new PerspectiveCamera(),'Gangway'),K=rails(p.note);
  p.build(K);
  const layer=extra(K)[0],flags=layer.geometry.attributes.courseStock;
  const {length,rise,f}=brow(),inverse=f.mat.clone().multiply(new Matrix4().makeRotationZ(rise)).invert();
  const w=ramp.d-ramp.c,across=w-.074-.254/2;
  near(across,2.78);
  const stock=[];
  for(let i=0;i<layer.count;i++){
    const m=new Matrix4();
    layer.getMatrixAt(i,m);
    m.premultiply(inverse);
    const c=new Vector3().setFromMatrixPosition(m),s=new Vector3().setFromMatrixScale(m);
    near(c.x,0);
    stock.push({kind:flags.getX(i),c,s});
  }
  for(const side of [-1,1]){
    const get=kind=>stock.find(o=>o.kind===kind&&Math.sign(o.c.z)===side);
    const lip=get(8),seat=get(7),flange=get(side>0?5:6);
    near(flange.c.z,side*(w/2-.074));
    near(flange.c.y,1.116);near(flange.s.x,length);
    near(flange.s.y,.154);near(flange.s.z,.172);
    // Two independent float32 Z positions at 134 m may differ by one ULP.
    near(seat.c.z,flange.c.z-side*.089,2**-16);
    near(seat.c.y,.462);near(seat.s.y,.051);near(seat.s.z,.087);
    near(lip.c.z,seat.c.z);
    near(lip.c.y+.194,seat.c.y);
    near(lip.c.y+lip.s.y/2,seat.c.y);
    near((seat.s.z-lip.s.z)/2,.016);
    near((seat.s.x-lip.s.x)/2,.0035);
    for(let degrees=1;degrees<90;degrees++){
      const theta=degrees*Math.PI/180;
      const landing=flange.c.z-side*flange.c.y/Math.tan(theta);
      const reaches=2.78*Math.sin(theta)-1.116*Math.cos(theta)>0;
      // The outer 53 mm of the near toe is backed by the channel.
      // Test the far edge of the planks on the opposite bank.
      assert.equal(reaches,landing*side>-(w-.254)/2);
      if(landing*side>(w-.254)/2)assert.ok(Math.abs(landing-flange.c.z)<.127/2);
    }
  }
});
