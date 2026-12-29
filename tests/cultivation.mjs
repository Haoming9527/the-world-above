// Drive the actual crop convolution and ground slope on a floating-point
// WebGL2 target. The CPU expectation uses the independent Fourier transform
// of a pair of rectangular stripes and a parabolic reconstruction kernel.
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {cropsGLSL} from '../src/land/crops.js';
import {surveyNormals} from '../src/land/relief.js';

const bins=[.006,.021,.07,.131,.253,.67,1.06,1.68,2.334,3.,4.715,5.179,6.28,7.66,8.334,9.812,10.947,13.21,24.,33.72];
const cases=[];
for(const pitch of [18,24])for(const r of [.093,.159,.226,.438])for(const w of bins)cases.push([pitch,r,w]);
const {browser,page,errors}=await launch({url:null});
try{
  const distance=await page.evaluate(({cases,crop,contour})=>{
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl2');
    if(!gl?.getExtension('EXT_color_buffer_float'))throw Error('Requires renderable float textures');
    function compile(kind,source){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    function link(body){
      const program=gl.createProgram();
      const vs=compile(gl.VERTEX_SHADER,`#version 300 es
        void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`);
      const fs=compile(gl.FRAGMENT_SHADER,`#version 300 es
        precision highp float;
        precision highp int;
        out vec4 result;
        ${body}`);
      gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      return program;
    }
    function target(w,h){
      const t=gl.createTexture(),f=gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,w,h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete target');
      gl.viewport(0,0,w,h);
      return ()=>{
        gl.drawArrays(gl.TRIANGLES,0,3);
        const pixels=new Float32Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,pixels);
        if(gl.getError()!==0)throw Error('Invalid readback');
        return pixels;
      };
    }
    const n=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),8192);
    const draw=target(n,cases.length);
    const p=link(`${crop}
       uniform vec3 bands[${cases.length}];
       void main(){
         vec3 code=bands[int(gl_FragCoord.y)];
         float x=abs(gl_FragCoord.x/${n}.-.5)*code.x;
         result=vec4(pressPair(x,code.y,code.z,code.x),0.,0.,1.);
       }`);
    gl.uniform3fv(gl.getUniformLocation(p,'bands'),new Float32Array(cases.flat()));
    const result=draw();
    const checks=cases.map(([span],j)=>{
      let avg=0,fundamental=0,low=1,high=0;
      for(let i=0;i<n;i++){
        const m=result[4*(j*n+i)];
        avg+=m;fundamental+=m*Math.cos(2*Math.PI*((i+.5)/n-.5));
        low=Math.min(low,m);high=Math.max(high,m);
      }
      return {area:avg*span/n,first:fundamental*span/n,low,high};
    });
    // Supply a ramp whose native R16F grid values are exactly representable.
    const ground=gl.createTexture();
    const grid=2049;
    const ramp=new Float32Array(grid*grid);
    for(let z=0;z<grid;z++)for(let x=0;x<grid;x++)
      ramp[z*grid+x]=42+(x-1024)*.75-(z-1024)*1.25;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,ground);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.R16F,grid,grid,1);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,0,grid,grid,1,gl.RED,gl.FLOAT,ramp);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const tilt=target(16,16);
    const t=link(`${contour}
       uniform vec3 profile;
       void main(){
         vec3 up=vec3(-sin(profile.x),cos(profile.x),0.);
         vec3 norm=surveyedSlope(up,up,vec2(.5),42.,profile.y,profile.z*gl_FragCoord.xy);
         result=vec4(norm,1.);
       }`);
    gl.uniform1i(gl.getUniformLocation(t,'uDEM'),0);
    const slopes=[];
    for(const a of [-2.48,-1.21,0.,.75,1.48,2.748])for(const [range,pixel] of [[300,1],[4100,5],[5000,26]]){
      gl.uniform3f(gl.getUniformLocation(t,'profile'),a,range,pixel);
      slopes.push({a,range,pixel,n:Array.from(tilt().slice(0,3))});
    }
    return {checks,slopes,n};
  },{cases,crop:cropsGLSL.slice(cropsGLSL.indexOf('float pressBand'),cropsGLSL.indexOf('vec3 cultivated')),contour:surveyNormals});
  let area=0,first=0,loss=0,normal=0;
  for(const [j,{area:total,first:coefficient,low,high}] of distance.checks.entries()){
    const [span,r,w]=cases[j];
    const k=2*Math.PI/span;
    const u=.839*Math.min(w,.44*span)*k;
    const kernel=3*(Math.sin(u)-u*Math.cos(u))/(u*u*u);
    const x=Math.min(1,Math.max(0,(w/span-.257)/(.463-.257)));
    const analytic=4*Math.sin(k*r)/k*Math.cos(.836*k)*kernel*(1-x*x*(3-2*x));
    first=Math.max(first,Math.abs(coefficient-analytic));
    area=Math.max(area,Math.abs(total-4*r));
    if(x===1)loss=Math.max(loss,high-low);
    assert.ok(Number.isFinite(low)&&low>=-1e-6&&high<1.000001);
  }
  for(const {a,range,pixel,n} of distance.slopes){
    const close=range<680||pixel>21;
    const dx=close?0:-.75/(2.5*Math.PI)*2560/(2560-42);
    const dz=close?0:.125;
    const s=Math.sin(a),c=Math.cos(a),length=Math.hypot(1,dx,dz);
    const expected=[-s+c*dx,c+s*dx,dz].map(v=>v/length);
    normal=Math.max(normal,Math.hypot(...n.map((v,i)=>v-expected[i])));
  }
  console.log({bands:cases.length,slopes:distance.slopes.length,subdivisions:distance.n,area,first,loss,normal});
  assert.ok(area<.0013&&first<.0013,'integrated area and contrast within 1.3 mm');
  assert.ok(loss<1e-6,'no stripes beyond the spatial cutoff');
  assert.ok(normal<.001,'R16F normals transformed to the wrong tangent frame');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

