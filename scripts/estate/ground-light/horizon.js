import * as T from 'three';
import {sampleHorizon} from '../../../src/land/solar-plate.js';

// Decode level zero at texel centres, across both boundaries and at
// fractional offsets. Subtract in linear light before the display curve.
export async function check(app){
  const {renderer:r,land:{ground,survey}}=app;
  const {uCover}=ground.uniforms;
  if(!ground.parts.every(p=>p.mesh.material.defines.PACKED_HORIZON&&!p.mesh.material.defines.BASE_MAP_ONLY))
    throw Error('Expected narrow desktop path with the full aerial overlay');
  await ground.pendingDetail;
  const width=Math.min(...ground.parts.map(p=>p.u.uTile.value.image.width));
  const n=survey.horizon.image.width;
  const target=new T.WebGLRenderTarget(n,n,{type:T.FloatType,depthBuffer:false});
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,2),scene=new T.Scene(),shift=new T.Vector2();
  const mat=new T.ShaderMaterial({
    uniforms:{uCover,raw:{value:survey.horizon},offset:{value:shift}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform vec2 offset;
      uniform sampler2D uCover,raw;
      ${sampleHorizon}
      void main(){
        vec2 uv=(gl_FragCoord.xy+offset)/1025.;
        vec3 reference=textureLod(raw,uv,0.).xyz;
        gl_FragColor=vec4(abs(reference-packedHorizon(uv))*255.,1.);
      }
    `
  });
  const panel=new T.PlaneGeometry(2,2);
  const face=new T.Mesh(panel,mat);
  face.frustumCulled=false;
  scene.add(face);
  const original=r.getRenderTarget();
  let centres=0,cover=0,total=0,worst=0,squares=0;
  try{
    const values=new Float32Array(n*n*4);
    for(const [x,y] of [[0,0],[.5,.5],[-.5,.5],[.23,-.34],[-1.42,1.71]]){
      shift.set(x,y);
      r.setRenderTarget(target);r.render(scene,camera);
      r.readRenderTargetPixels(target,0,0,n,n,values);
      total+=n*n;
      for(let i=0;i<values.length;i+=4){
        if(values[i+3]!==1)throw Error('Invalid readback');
        for(let j=i;j<i+3;j++){
          const e=values[j];
          if(!x&&!y&&e>.5)centres++;
          worst=Math.max(worst,e);
          squares+=e*e;
        }
      }
    }
    const c=document.createElement('canvas');
    c.width=c.height=survey.cover.image.width;
    const ctx=c.getContext('2d');
    ctx.drawImage(survey.cover.image,0,0);
    const source=ctx.getImageData(0,0,c.width,c.height).data;
    const now=uCover.value.image.data;
    for(let i=0;i<source.length;i+=4)for(let j=i;j<i+3;j++)if(source[j]!==now[j])cover++;
  }finally{
    r.setRenderTarget(original);
    target.dispose();panel.dispose();mat.dispose();
  }
  return {total,worst,centres,cover,width,rms:Math.sqrt(squares/(3*total)),gl:r.getContext().getError()};
}
