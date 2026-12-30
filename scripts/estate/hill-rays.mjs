// Run the production far-light fragment on real leases and compare its
// half-light contour against independent world-space ray intersections.
// This small GL test needs Chrome, but no running development server.
import assert from 'node:assert/strict';
import {Vector3,Ray,Box3,Matrix4} from 'three';
import {launch} from '../../tests/browser.mjs';
import {C,R,upAt,tangentAt,toXYZ,rng,wrap} from '../../src/base/space.js';
import {aperture} from '../../src/base/day.js';
import {lots,parcelGLSL,LIP} from '../../src/land/estate/lots.js';
import {register} from '../../src/land/estate/diffuse.js';
import {uplandGLSL} from '../../src/land/estate/upland.js';
import {estate} from '../../src/land/estate/plans.js';
import {frontage} from '../../src/land/estate/storeys.js';
import {measure} from './survey.mjs';

const survey=measure(),random=rng(83813),sample=[];
for(let i=0;i<survey.homeCount&&sample.length<32;i++){
  const id=(439*i+713)%survey.homeCount;
  if(survey.excludes.has(id))continue;
  const a=estate(survey,id);
  if(a.sw>43||a.sd>41||a.h>67)continue;
  if(sample.some(b=>Math.hypot(wrap(b.x-a.x,C),b.z-a.z)<711))continue;
  frontage(a);
  sample.push(a);
}
assert.equal(sample.length,32);
assert.ok(sample.some(a=>a.hip>0));
const tests=lots(sample.length);
for(const [id,a] of sample.entries())tests.add({...a,id});
const sites=tests.finish();
const {head,begin}=register(sites,new DataView(new ArrayBuffer(0)),[],128);
const map=sites.u.uLots.value.image;
const cases=[],expected=[];
for(const [id,a] of sample.entries()){
  const matrix=new Matrix4().makeBasis(tangentAt(a.x),upAt(a.x),new Vector3(0,0,1));
  matrix.multiply(new Matrix4().makeRotationY(a.yaw)).setPosition(toXYZ(a.x,a.level,a.z));
  const local=matrix.invert();
  const half=a.sw*.5+LIP,depth=a.sd*.5+LIP;
  const plan=sites.table[12*id+11];
  const pitch=(plan%1)*2.56;
  assert.ok(Math.abs(pitch-(a.rise*.5-a.rise*(a.hip||0)/(3*a.sw)))<=.00501);
  const box=new Box3(new Vector3(-half,-200,-depth),new Vector3(half,a.h+pitch,depth));
  const small=box.clone().expandByScalar(-.04),large=box.clone().expandByScalar(.04);
  const reach=Math.min(188,Math.max(18,3.1*a.h));
  for(let j=0;j<272;j++){
    const arc=wrap(a.x+random(-1.,1.)*(reach*.59+half),C);
    const z=a.z+random(-1.,1.)*(reach*.59+depth);
    const h=survey.height(arc,z),point=toXYZ(arc,h,z);
    const p=point.clone().applyMatrix4(local);
    const gap=Math.hypot(Math.max(0,Math.abs(p.x)-half),Math.max(0,Math.abs(p.z)-depth));
    // Skip the building interior and outer fade. Compare the fully
    // resolved part of the field, excluding 4 cm either side of a boundary.
    if(gap<.2||gap>reach*.72)continue;
    for(const hour of [6.3,8.4,10.9,12,15.6,17.7]){
      const sun=aperture(hour).sub(point).normalize();
      const ray=new Ray(point.clone(),sun.clone()).applyMatrix4(local);
      if(ray.direction.y<.02||ray.intersectsBox(small)!==ray.intersectsBox(large))continue;
      cases.push(arc,z,h,1,...sun.toArray(),1);
      expected.push(ray.intersectsBox(box));
    }
  }
}
const field=/*glsl*/`
  precision highp float;
  precision highp int;
  const float worldR=2560.;
  uniform vec3 sFoot,uAperture;
  uniform mat4 sWide;
  uniform sampler2D cases;
  ${parcelGLSL}
  ${uplandGLSL}
  out vec4 colour;
  void main(){
    ivec2 pos=ivec2(gl_FragCoord.xy)*ivec2(2,1);
    vec3 p=texelFetch(cases,pos,0).xyz;
    float a=p.x/worldR;
    vec3 up=vec3(-sin(a),cos(a),0.);
    vec3 sun=texelFetch(cases,pos+ivec2(1,0),0).xyz;
    vec2 access=hillLight(p.xy,p.z,up,sun,.08,.004625);
    colour=vec4(access,.0,1.);
  }
`;
const encoded=a=>Buffer.from(a.buffer).toString('base64');
const {page,browser,errors}=await launch({url:null});
try{
  const probe=await page.evaluate(({field,head,begin,map,samples,n})=>{
    const canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=Math.ceil(n/256);
    const gl=canvas.getContext('webgl2',{antialias:false});
    const program=gl.createProgram();
    function attach(type,code){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'#version 300 es\n'+code);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    attach(gl.VERTEX_SHADER,'void main(){gl_Position=vec4((gl_VertexID==1)?3.:-1.,(gl_VertexID==2)?3.:-1.,.0,1.);}');
    attach(gl.FRAGMENT_SHADER,field);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    function texture(unit,key,bytes,w){
      const decoded=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0));
      const h=Math.ceil(decoded.length/(16*w));
      const value=new Float32Array(w*h*4);
      value.set(new Float32Array(decoded.buffer));
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,value);
      gl.uniform1i(gl.getUniformLocation(program,key),unit);
    }
    texture(0,'uLots',map,1024);
    texture(1,'cases',samples,512);
    gl.uniform3f(gl.getUniformLocation(program,'uEstate'),head,begin,1);
    gl.drawArrays(gl.TRIANGLES,0,3);
    const result=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,result);
    return {values:Array.from({length:n},(_,j)=>result[4*j+1]),gl:gl.getError()};
  },{field,head,begin,map:encoded(map.data),samples:encoded(Float32Array.from(cases)),n:expected.length});
  assert.deepEqual(errors,[]);
  assert.equal(probe.gl,0);
  const conflicts=probe.values.filter((v,j)=>(v>127)!==expected[j]).length;
  const shade=expected.filter(Boolean).length;
  console.log({leases:sample.length,rays:expected.length,shade,lit:expected.length-shade,conflicts});
  assert.ok(shade>1500&&expected.length-shade>10000);
  assert.equal(conflicts,0);
}finally{await browser.close()}
