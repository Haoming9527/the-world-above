import { FloatType, UnsignedByteType, Vector4, WebGLRenderTarget } from 'three';
import { screenPass } from '../../src/view/film.js';
import { boreLightGLSL } from '../../src/tracks/radiance.js';
import { size,volume } from '../../src/tracks/probes.js';

// Exercise the same shader, volume, trilinear wrapping and observer units as
// the railway. The CPU comparison never reuses a GPU texture or readback.
export function photometry({app,tracks}){
  const {renderer}=app,gl=renderer.getContext();
  const {tBounce}=tracks.group.children[0].material.uniforms;
  const [width,height,slices]=size;
  const h=height*slices+1,w=width*2;
  const floats=renderer.extensions.has('EXT_color_buffer_float');
  const target=new WebGLRenderTarget(w,h,{depthBuffer:false,type:floats?FloatType:UnsignedByteType});
  const pixels=floats?new Float32Array(w*h*4):new Uint8Array(w*h*4);
  const old=renderer.getRenderTarget();
  const pass=screenPass({tBounce,tObserver:{value:new Vector4(-2.15,2.72,0,0)}},/*glsl*/`
    #define TIER 2
    uniform vec4 tObserver;
    ${boreLightGLSL}
    void main(){
      vec2 index=floor(gl_FragCoord.xy);
      vec3 a=vec3(1.,0.,0.),b=vec3(0.,1.,0.),c=vec3(0.,0.,1.);
      if(index.y<240.){
        vec3 grid=vec3(mod(index.x,16.),mod(index.y,10.),floor(index.y/10.)+.5*step(16.,index.x));
        vec3 p=vec3((grid.x/15.-.5)*11.48,grid.y/9.*7.11-.44,grid.z*.5);
        gl_FragColor=.5/.962*vec4(wallBounce(p,a).r,wallBounce(p,b).r,wallBounce(p,-b).r,wallBounce(p,c).r);
        return;
      }
      if(index.x<1.){
        gl_FragColor=vec4(diffuser(-a*2.,-a,1.),diffuser(-a*4.,-a,1.),diffuser(-a*2.,a,1.),1.);
        return;
      }
      if(index.x<2.){
        vec3 p=vec3(4.58,.42,0.);
        gl_FragColor=vec4(boreLighting(p,b,18).g,boreLighting(p+c*6.,b,18).g,
          boreLighting(p+c*12.,b,18).g,boreLighting(p+c*6.-a*9.16,b,18).g);
        return;
      }
      vec3 p=vec3(-1.3975,0.,3.);
      vec3 l=normalize(vec3(5.47,2.275,12.)-p);
      vec3 n=normalize(l+normalize(tObserver.xyz-p));
      gl_FragColor=.1*vec4(tunnelMirror(p,n,.16).g,tunnelMirror(p,n,.42).g,
        tunnelMirror(p,b,.16).g,tunnelMirror(p,c,.16).g);
    }
  `);
  pass.draw(renderer,target);
  renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
  renderer.setRenderTarget(old);
  target.dispose();pass.mat.dispose();
  const field=Uint8Array.from(atob(volume),c=>c.charCodeAt(0));
  const scalar=i=>pixels[i]/(floats?1:255);
  const row=i=>Array.from({length:4},(_,j)=>scalar(((h-1)*w+i)*4+j));
  let peak=0,rms=0,count=0;
  for(let k=0;k<slices;k++)for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    for(let offset=0;offset<2;offset++){
      const read=(k,l)=>field[(i+width*(j+k%24*height))*4+l]/255;
      const sample=l=>.5*(read(k,l)+read(k+offset,l));
      const mean=sample(0)**2;
      const values=[1,2,-2,3].map(n=>mean*Math.max(.16,1+(4*sample(Math.abs(n))-2)*Math.sign(n)));
      const origin=(i+offset*width+(j+k*height)*w)*4;
      for(let q=0;q<4;q++){
        const error=Math.abs(values[q]-2*scalar(origin+q));
        peak=Math.max(peak,error);rms+=error*error;count++;
      }
    }
  }
  rms=Math.sqrt(rms/count);
  const [near,far,back]=row(0),[pool,between,following,opposite]=row(1);
  const [polished,brushed,turned]=row(2);
  return {floats,count,peak,rms,ratio:near/far,back,pool,between,following,opposite,
    polished,brushed,turned,error:gl.getError()};
}
