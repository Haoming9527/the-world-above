// Exercise the actual vertex shader lookup against a separate CPU integrator.
// Read the uploaded half-float textures in place in the application's GL context.
import assert from 'node:assert/strict';
import {launch} from '../../../tests/browser.mjs';
import {canopyGLSL} from '../../../src/light/canopy.js';

const url=new URL('?q='+(process.env.TOUCH?0:3)+'&freeze',process.env.WORLD_URL||'http://127.0.0.1:5178/');
const touch=!!process.env.TOUCH;
const {browser,page,errors}=await launch({url:url.href,touch,width:touch?390:1280,height:touch?844:720});
try{
  const measures=await page.evaluate(glsl=>{
    const {indirect,quay,renderer}=app;
    const sources=[...indirect.canopy.grids,...quay.plants.grids];
    const gl=renderer.getContext();
    const program=gl.createProgram();
    function attach(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,`#version 300 es
      precision highp float;
      layout(location=0) in vec3 p;
      layout(location=1) in vec3 normal;
      out vec3 towards;
      out vec3 away;
      ${glsl}
      void main(){
        leafField(p,normalize(normal),towards,away);
        gl_Position=vec4(0.,0.,0.,1.);
      }`);
    attach(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      out vec4 colour;
      void main(){ colour=vec4(0.); }`);
    gl.transformFeedbackVaryings(program,['towards','away'],gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    for(const {map} of sources)renderer.initTexture(map);
    renderer.resetState();
    gl.useProgram(program);
    const vao=gl.createVertexArray(),input=gl.createBuffer(),output=gl.createBuffer();
    const handle=name=>gl.getUniformLocation(program,name);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(handle('canopyField'),0);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,input);
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i);
    }
    gl.enable(gl.RASTERIZER_DISCARD);
    let seed=36717;
    function u(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
    const stats=[];
    for(const {map,uniforms} of sources){
      const origin=uniforms.canopyCorner.value.toArray();
      const scale=uniforms.canopyScale.value.toArray();
      gl.uniform3fv(handle('canopyCorner'),origin);
      gl.uniform3fv(handle('canopyScale'),scale);
      gl.bindTexture(gl.TEXTURE_3D,renderer.properties.get(map).__webglTexture);
      const {data,width:w,height:h,depth:d}=map.image,ny=h/9;
      const weights=Float64Array.from(data,v=>{
        const e=(v>>10)&31;
        return (v&32768?-1:1)*((v&1023)+(e?1024:0))*2**(Math.max(1,e)-25);
      });
      const pts=[];
      const add=(a,b,c)=>pts.push(origin[0]+a/scale[0],origin[1]+b/scale[1],origin[2]+c/scale[2],u()-.5,u()-.5,u()-.5);
      for(let i=0;i<w;i++)for(let j=0;j<ny;j++)for(let k=0;k<d;k++)add(i/(w-1),j/(ny-1),k/(d-1));
      for(let i=0;i<1024;i++)add(u(),u(),u());
      const positions=new Float32Array(pts),result=new Float32Array(pts.length);
      gl.bufferData(gl.ARRAY_BUFFER,positions,gl.STREAM_DRAW);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,result.byteLength,gl.STREAM_READ);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,0,pts.length/6);
      gl.endTransformFeedback();
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,result);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Vertex readback failed');
      const extent=[w-1,ny-1,d-1];
      let squared=0,energy=0,peak=0;
      for(let i=0;i<positions.length;i+=6){
        const vec=positions.slice(i+3,i+6);
        const len=Math.hypot(...vec);
        const [x,y,z]=Array.from(vec,v=>v/len);
        const pos=extent.map((m,j)=>Math.max(0,Math.min(m,(positions[i+j]-origin[j])*scale[j]*m)));
        const cell=pos.map((v,j)=>Math.min(extent[j]-1,Math.floor(v)));
        const [a,b,c]=pos.map((v,j)=>v-cell[j]);
        const estimate=new Float64Array(6);
        for(let dx=0;dx<=1;dx++)for(let dy=0;dy<=1;dy++)for(let dz=0;dz<=1;dz++){
          const f=(dx?a:1-a)*(dy?b:1-b)*(dz?c:1-c);
          const off=cell[0]+dx+w*(cell[1]+dy+h*(cell[2]+dz));
          for(let channel=0;channel<3;channel++){
            const g=n=>weights[4*(off+n*w*ny)+channel];
            const even=x*x*g(0)+y*y*g(1)+z*z*g(2)+x*y*g(6)+y*z*g(7)+z*x*g(8);
            const odd=x*g(3)+y*g(4)+z*g(5);
            estimate[channel]+=f*(even+odd);
            estimate[channel+3]+=f*(even-odd);
          }
        }
        for(let j=0;j<6;j++){
          const ref=Math.max(estimate[j],0);
          const delta=ref-result[i+j];
          squared+=delta*delta;energy+=ref*ref;
          peak=Math.max(peak,Math.abs(delta));
        }
      }
      stats.push({locations:pts.length/6,peak,relative:Math.sqrt(squared/energy)});
    }
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(input);gl.deleteBuffer(output);gl.deleteProgram(program);
    renderer.resetState();
    return stats;
  },canopyGLSL);
  console.table(measures);
  assert.equal(measures.length,9);
  assert.ok(measures.every(row=>row.relative<.005));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
