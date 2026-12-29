import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {airGLSL} from '../../src/land/haze.js';
import {crossingsGLSL,riverSections} from '../../src/river/crossings.js';

export async function evaluate(){
  const bridges=await (await fetch('/network/bridges.json')).json();
  const field=riverSections({bridges}),u=field.uniforms;
  const n=bridges.length+1;
  u.canalSpanCount.value=n;
  for(let i=0;i<n;i++)u.canalOrder.value[i]=i;
  const rays=new Float32Array(await (await fetch('/rays.bin')).arrayBuffer());
  const width=256,h=Math.ceil(rays.length/(width*8));
  const entries=new Float32Array(width*h*8);entries.set(rays);
  const chart=new T.DataTexture(entries,width*2,h,T.RGBAFormat,T.FloatType);chart.needsUpdate=true;
  const output=new T.WebGLRenderTarget(width,h,{depthBuffer:false,type:T.FloatType});
  const renderer=new T.WebGLRenderer();
  const mat=new T.ShaderMaterial({
    uniforms:{...u,chart:{value:chart},uAperture:{value:new T.Vector3(1000,2000,-10240)},uDay:{value:1},uSkylight:{value:new T.Color(.42,.56,.8)},uFlux:{value:new T.Color(5,4,3)}},
    depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform highp sampler2D chart;
      ${airGLSL}
      ${crossingsGLSL}
      void main(){
        ivec2 uv=ivec2(gl_FragCoord.xy)*ivec2(2,1);
        vec4 a=texelFetch(chart,uv,0),b=texelFetch(chart,uv+ivec2(1,0),0);
        float t;vec4 shade=crossed(a.xyz,b.xyz,groundUp(a.xyz),a.w,b.w,t);
        gl_FragColor=vec4(shade.w,t,overhead(a.xyz,100.),shade.g);
      }
    `
  });
  const pass=new FullScreenQuad(mat);
  const data=new Float32Array(width*h*4);
  try{
    renderer.setRenderTarget(output);pass.render(renderer);
    renderer.readRenderTargetPixels(output,0,0,width,h,data);
    if(renderer.getContext().getError())throw Error('Failed to read projection');
    return data;
  }finally{pass.dispose();mat.dispose();chart.dispose();field.dispose();output.dispose();renderer.dispose()}
}
