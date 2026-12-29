// Verify that static albedo and the actual WebGL vertex key address the
// same stave. Also check dimensional bounds for the normal correction.
import assert from 'node:assert/strict';
import * as T from 'three';
import {shell,finishes} from '../../../src/home/shell.js';
import {createSurfaces} from '../../../src/surfaces/index.js';
import {staveLot,timberAlbedo,lot} from '../../../src/home/timber.js';
import {launch} from '../../../tests/browser.mjs';
import {acquire} from '../../../src/light/export.js';
import {layout,surfaceSet} from '../../../src/light/layout.js';

const room=new T.Group();
const stock=finishes(createSurfaces({load:()=>new T.Texture()}));
shell(room,stock);
const bounds=[];
room.traverse(o=>{
  const b=o.geometry?.userData.jointBounds;
  if(b)bounds.push(b);
});
const reflectance=stock.ground.userData.albedo;
const stats={area:0,meanFactor:[0,0,0],maxDepth:0,minDepth:0,steepest:0};
const keys=bounds.map(staveLot);
assert(bounds.length===290);
assert(new Set(keys.map(k=>k.toString())).size===bounds.length);
for(const [id,b] of bounds.entries()){
  const [shade,oiled,cup,twist]=keys[id];
  assert(keys[id].every(x=>Math.abs(x)<=1));
  const w=b[1]-b[0],d=b[3]-b[2],a=w*d;
  assert(w>.14&&d>.2);
  const color=timberAlbedo(b,reflectance);
  stats.area+=a;
  for(let i=0;i<3;i++){
    assert(color[i]>0&&color[i]<1);
    const f=color[i]/reflectance[i];
    assert(Math.abs(f-(1+[.081,.101,.128][i]*shade-[.074,.114,.157][i]*.57*oiled))<1.e-10);
    stats.meanFactor[i]+=f*a;
  }
  const edge=.000118+.000229*cup,taper=.000052*twist;
  for(const u of [-1,-.71,.03,.61,1])for(const v of [-1,-.52,.752,1]){
    const depth=edge+taper*v;
    // Independent derivative of the signed profile in metric space.
    const h=(x,z)=>(4*(x/w)**2-1)*(edge+taper*z*2/d);
    const x=u*w*.5,z=v*d*.5,eps=.00001;
    const gx=(h(x+eps,z)-h(x-eps,z))/(2*eps),gz=(h(x,z+eps)-h(x,z-eps))/(2*eps);
    assert(Math.abs(gx-4*u*depth/w)<1.e-9&&Math.abs(gz-2*taper*(u*u-1)/d)<1.e-9);
    if(Math.abs(u)===1)assert(Math.abs(h(x,z))<1.e-10);
    stats.maxDepth=Math.max(stats.maxDepth,depth);
    stats.minDepth=Math.min(stats.minDepth,depth);
    stats.steepest=Math.max(stats.steepest,Math.hypot(gx,gz));
  }
}
stats.meanFactor=stats.meanFactor.map(t=>t/stats.area);
console.log(stats);
assert(Math.abs(stats.area-8.406*7.913)<.001);
assert(stats.meanFactor.every(t=>Math.abs(t-1)<.015));
assert(stats.steepest<.012&&stats.maxDepth<.0004&&stats.minDepth>-.00017);
// Exercise the exporter's actual face order and pigment records. Bevels,
// edges and backs must use the same cut as the reflection on the top.
const layoutData=layout(surfaceSet(room),58);
const {tri}=acquire(room,58,layoutData,[]);
let start=0,checked=0;
for(const {g} of layoutData.records){
  const end=start+5*(g.index?g.index.count:g.attributes.position.count);
  if(g.userData.jointBounds){
    const color=timberAlbedo(g.userData.jointBounds,reflectance).map(Math.fround);
    for(let j=start;j<end;j+=15){
      for(let k=0;k<3;k++){
        assert.equal(tri[j+9+k],color[k]);
        assert.equal(tri[j+12+k],0);
      }
      checked++;
    }
  }
  start=end;
}
assert.equal(start,tri.length);
assert(checked>=bounds.length*12);
console.log('Verified material records across',checked,'timber triangles');
const {page,browser,errors}=await launch({url:null});
try {
  const data=await page.evaluate(({bounds,lot})=>{
    const canvas=document.createElement('canvas');canvas.width=bounds.length;canvas.height=1;
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:false});
    const p=gl.createProgram();
    function compile(type,body){
      const s=gl.createShader(type);
      gl.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;\n'+body);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);
    }
    compile(gl.VERTEX_SHADER,
      'layout(location=0) in vec4 jointBounds;flat out vec4 vLot;'+
      'void main(){'+lot+
      'gl_Position=vec4(2.*(float(gl_VertexID)+.5)/'+bounds.length+'.-1.,0.,0.,1.);gl_PointSize=1.;}');
    compile(gl.FRAGMENT_SHADER,'flat in vec4 vLot;out vec4 result;void main(){result=.5*(vLot+1.);}');
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(bounds.flat()),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
    gl.disable(gl.DITHER);
    gl.drawArrays(gl.POINTS,0,bounds.length);
    const bytes=new Uint8Array(bounds.length*4);
    gl.readPixels(0,0,bounds.length,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError())throw Error('Invalid readback');
    return Array.from(bytes);
  },{bounds,lot});
  const expected=keys.flat().map(v=>Math.round((v+1)*127.5));
  assert.deepEqual(data,expected);
  assert.deepEqual(errors,[]);
  console.log('Exact CPU and GPU lot key agreement',data.length/4,'boards');
} finally {await browser.close()}
