import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,PerspectiveCamera,ShaderMaterial,Vector3,WebGLRenderTarget,OneFactor,ZeroFactor} from 'three';
import {attention} from '../src/controls/attention.js';
import {createDepthOfField} from '../src/optics/index.js';
import {transmissionDepth} from '../src/optics/transmission.js';
import {prescription,circleRadius} from '../src/optics/lens.js';

function close(a,b,epsilon=2e-9){
  assert.ok(Math.abs(a-b)<epsilon,`${a} and ${b} differ by ${Math.abs(a-b)}`);
}

test('Measured circle sizes match refracted marginal rays across sensor formats',()=>{
  for(const [width,height] of [[1920,1080],[3840,2160],[420,893],[900,900]]){
    for(const [f,stop,S] of [[35,4,1.85],[55,8,.254],[28,9,1.25]]){
      const camera=new PerspectiveCamera(53,width/height,.038,26000);
      const film=35/Math.max(1,width/height);
      const plane=f*S*1000/(S*1000-f);
      camera.setFocalLength(plane);
      camera.updateMatrixWorld();
      const focus={eye:camera.position,target:new Vector3(0,0,-S),optics:{fStop:stop}};
      const lens=prescription(camera,focus,height,2);
      close(lens.focalLength,f);
      close(lens.pupil,f/stop);
      close(lens.gate,film);
      for(const z of [.094,.16,.24,S,.7,1.2,3.1,13,2560,Infinity]){
        // Trace from an on-axis object, through the top of the iris, to
        // the sensor. The far field inverts the sign of this intercept.
        const ray=f/(2*stop),incident=ray/(1000*z),outgoing=incident-ray/f;
        const intercept=ray+plane*outgoing;
        close(circleRadius(lens,z),-height*intercept/film);
      }
    }
  }
});

test('Inspection approach and exit recover the same focus without history',()=>{
  const c=new PerspectiveCamera(58,16/9,.038,26000);
  c.position.set(.18,1.65,1.24);
  const target=new Vector3(0,1.316,0);
  const eye=target.clone().add(new Vector3(.049,.132,.217));
  c.lookAt(target);c.updateMatrixWorld();
  const start=c.position.clone();
  const actions=attention({velocity:new Vector3()},c,{},null);
  actions.inspect({eye,target,vertical:16,horizontal:25,optics:{distance:.254,fStop:8}});
  const sample=()=>{
    const l=prescription(c,actions.focus,1080,2);
    if(!l)return 0;
    const point=target.clone().sub(eye).setLength(.254).add(eye);
    close(l.distance,-point.applyMatrix4(c.matrixWorldInverse).z);
    return circleRadius(l,Infinity);
  };
  const frames=[sample()];
  for(let i=0;i<48;i++){
    actions.frame(.61/48,58);
    frames.push(sample());
  }
  assert.ok(frames.at(-1)>50&&frames.at(-1)<54);
  for(let i=1;i<frames.length;i++)assert.ok(frames[i]>=frames[i-1]);
  actions.back();
  for(let i=0;i<48;i++){
    actions.frame(.61/48,58);
    close(sample(),frames[47-i]);
  }
  close(c.position.distanceTo(start),0);
  assert.equal(prescription(c,actions.focus,1080,2),null);
});

test('Pinching crops the frame once, preserving pupil size and the tracked subject',()=>{
  for(const [width,height] of [[1360,765],[420,893]]){
    const c=new PerspectiveCamera(58,width/height,.038,26000);
    const eye=new Vector3(35,1.476,-81.144);
    const target=eye.clone().add(new Vector3(-.015,-.08,-.265));
    const a=attention({velocity:new Vector3()},c,{},null);
    a.inspect({eye,target,vertical:16,horizontal:25,optics:{distance:.254,fStop:8}});
    a.frame(.7,58);
    a.look(.287,-.112);a.frame(0,58);
    const initial=prescription(c,a.focus,height,2);
    const startingScale=c.projectionMatrix.elements[5];
    for(const zoom of [1.2,1.72,2.51,.86,1]){
      a.zoom(Math.log(zoom/a.focus.zoom));a.frame(0,58);
      const l=prescription(c,a.focus,height,2);
      close(l.pupil,initial.pupil);
      close(l.distance,initial.distance);
      close(l.factor/initial.factor,c.projectionMatrix.elements[5]/startingScale);
    }
  }
});

test('Ordinary walking, the telescope and the lowest tier bypass depth of field',()=>{
  const c=new PerspectiveCamera(58,1,.038,26000);
  c.updateMatrixWorld();
  const f={eye:c.position,target:new Vector3(0,0,-.56)};
  assert.ok(prescription(c,f,1000,2));
  assert.equal(prescription(c,f,1000,0),null);
  assert.equal(prescription(c,null,1000,3),null);
  for(const options of [{amount:0},{ocular:true},{optics:false},{optics:{enabled:false}},
      {target:new Vector3(0,0,1)},{target:new Vector3(0,0,-.01)},{target:new Vector3(0,0,-15)}]){
    assert.equal(prescription(c,{...f,...options},1000,3),null);
  }
});

test('Transmissive distance preserves the colour blend and opaque depth',()=>{
  const subject=new Mesh(undefined,new ShaderMaterial());
  subject.renderOrder=3;
  const distance=transmissionDepth(subject);
  assert.equal(distance.parent,subject);
  assert.ok(distance.renderOrder>subject.renderOrder);
  assert.equal(distance.geometry,subject.geometry);
  const material=distance.material;
  assert.equal(material.uniforms,subject.material.uniforms);
  assert.equal(material.depthWrite,false);
  assert.equal(material.blendSrc,ZeroFactor);
  assert.equal(material.blendDst,OneFactor);
  assert.equal(material.blendSrcAlpha,OneFactor);
  assert.equal(material.blendDstAlpha,ZeroFactor);
  // A clear sample among four prevents a partly covered pixel from
  // inheriting an incorrect distance as the wing moves over the sky.
  for(const metres of [.038,.254,1.,3.9]){
    const encoded=-metres/16;
    close(-16*encoded,metres);
    for(let n=0;n<4;n++)assert.ok((n*encoded+4-n)/4>0);
  }
  material.dispose();subject.material.dispose();subject.geometry.dispose();
});

test('Warm allocation is limited to non-touch desktops and released on tier 0',()=>{
  const globals=Object.getOwnPropertyDescriptor(globalThis,'matchMedia');
  const agent=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  try{
    for(const [fine,points,w,h,tier,expected] of [
      [true,0,1920,1080,2,1920],
      [true,0,2048,1536,3,2048],
      [true,0,3840,2160,3,8],
      [true,10,1366,1024,2,8],
      [false,1,421,907,1,8],
      [true,0,1360,765,1,8],
      [true,0,1920,1080,0,1],
    ]){
      Object.defineProperty(globalThis,'matchMedia',{value:()=>({matches:fine}),configurable:true});
      Object.defineProperty(globalThis,'navigator',{value:{maxTouchPoints:points},configurable:true});
      const camera=new PerspectiveCamera(25,w/h,.038,26000);
      camera.updateMatrixWorld();
      const renderer={getContext:()=>({getParameter:()=>4}),extensions:{has:()=>true}};
      let calls=0;
      const screenPass=()=>({draw(){calls++},mat:{dispose(){}}});
      const hdrTarget=(_,x,y)=>new WebGLRenderTarget(x,y);
      const field=createDepthOfField({renderer,camera,screenPass,hdrTarget,uniforms:{}});
      const target=hdrTarget(null,w,h);
      field.render(target,tier,null);
      assert.equal(field.targets.frame.width,expected);
      assert.equal(calls,tier===0?0:5);
      calls=0;
      field.render(target,tier,null);
      assert.equal(calls,0);
      if(tier>0){
        field.render(target,tier,{eye:camera.position,target:new Vector3(0,0,-.5)});
        assert.equal(field.targets.frame.width,w);
        assert.equal(field.targets.frame.height,h);
        assert.equal(field.targets.layers.width,Math.ceil(w/2));
        assert.equal(calls,5);
      }
      field.render(target,0,null);
      assert.equal(field.targets.frame.width,1);
      assert.equal(field.targets.layers.width,1);
      field.dispose();target.dispose();
    }
  }finally{
    if(globals)Object.defineProperty(globalThis,'matchMedia',globals);
    else delete globalThis.matchMedia;
    if(agent)Object.defineProperty(globalThis,'navigator',agent);
    else delete globalThis.navigator;
  }
});
