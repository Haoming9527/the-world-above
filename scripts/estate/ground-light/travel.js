// Exercise recentering through the live WebGL renderer and compare the
// overlapping cells before and after each boundary. Use actual GPU data.
import * as T from 'three';
import {C,toXYZ} from '../../../src/base/space.js';
export async function travel(){
  const {land,renderer}=window.app;
  const ground=land.ground.parts[0].mesh.material,u=ground.uniforms,lot=u.uLots.value;
  const reg=land.city.stats.diffuse;
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const {side,top}=reg,rows=side*side/1024;
  const target=new T.WebGLRenderTarget(1024,rows,{type:T.FloatType,depthBuffer:false,magFilter:T.NearestFilter,minFilter:T.NearestFilter});
  const material=new T.ShaderMaterial({
    uniforms:{sam:{value:lot},row:{value:top}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform highp sampler2D sam;uniform int row;void main(){gl_FragColor=texelFetch(sam,ivec2(gl_FragCoord.xy)+ivec2(0,row),0);}',
    depthTest:false,depthWrite:false,blending:T.NoBlending
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;
  const frame=new T.OrthographicCamera(-1,1,1,-1,.01,10),position=toXYZ(222,1,-327);
  function get(k){
    const out=new Float32Array(4*side*side);
    material.uniforms.row.value=top+k*rows;
    material.uniformsNeedUpdate=true;
    renderer.setRenderTarget(target);renderer.render(quad,frame);
    renderer.readRenderTargetPixels(target,0,0,1024,rows,out);
    renderer.setRenderTarget(null);return out;
  }
  function move(s,z,h=1){toXYZ(s,h,z,position);land.city.lightGround(renderer,{position})}
  const attempts=[];
  for(let k=0;k<4;k++){
    const snap=C/2048*(1<<(2*k)),s=(Math.floor(219/snap)+.5)*snap,z=-342;
    move(s-.002,z);const before=get(k);
    move(s+.002,z);const after=get(k);
    let changed=0,max=0,mid=0,occupied=0,sum=0,sun=0,zero=0;
    for(let y=0;y<side;y++)for(let x=0;x<side*3/4;x++){
      const at=4*(y*side+x);
      if(after[at]!==16777215)occupied++;
      if(after[at+1]!==0)sun++;
      if(after[at]===0)zero++;
      for(let c=0;c<2;c++)for(let j=0;j<24;j+=8){
        const a=(before[at+side+c]>>j)&255,b=(after[at+c]>>j)&255;
        const diff=Math.abs(a-b);
        if(diff>0)changed++;if(diff>1)mid++;
        sum+=diff;max=Math.max(max,diff);
      }
    }
    if(!occupied||!sun||zero>=.1*side*side)throw Error('Missing plate '+k+' occupied '+occupied+' solar '+sun+' dark '+zero);
    attempts.push({k,s,occupied,sun,zero,changed,max,mid,sum});
  }
  const path=[],events=[];
  if(ext){
    gl.getParameter(ext.GPU_DISJOINT_EXT);
    function sample(s,z,h=1){
      const n=reg.refreshes.slice(),q=gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
      move(s,z,h);
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      const layers=reg.refreshes.map((x,i)=>x-n[i]);
      events.push({layers,q,s,z,h});
    }
    for(let j=0;j<=180;j++)sample(150+j*.75,-329+.079*j);
    for(let j=0;j<=26;j++)sample(301+j*32,-315-j*.19,9);
    for(const x of [0,4000,-C/2+.01,C/2-.01,124])sample(x,-355);
    gl.finish();
    for(let n=0;n<60&&events.some(({q})=>!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));n++)await new Promise(r=>requestAnimationFrame(r));
    for(const {q,s,z,h,layers} of events){
      if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))throw Error('Timing incomplete');
      const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;gl.deleteQuery(q);
      path.push({s,z,h,layers,ms});
    }
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU disjoint');
  }
  target.dispose();quad.geometry.dispose();material.dispose();
  const error=gl.getError();
  return {reg,attempts,path,error};
}
