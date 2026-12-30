import * as T from 'three';
import {SUN_RADIUS,HOME} from '../base/space.js';

// Match a view through the fabric from the receiving surface to the sun.
// The visible mesh already accounts for the second layer around each return.
// A depth test selects the nearest layer here for exactly the same reason.
export function windowFilter(home,u,compact){
  const step=compact?80:160;
  const camera=new T.OrthographicCamera(-4,4,3.1,-.1,1,5);
  const scene=new T.Scene();
  const target=new T.WebGLRenderTarget(8*step,3.2*step,{
    format:T.RGFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  });
  target.texture.name='Flax • directional transmission';
  const uniforms={flaxBeam:{value:target.texture}};
  const previousColour=new T.Color();
  let last=-Infinity,lastG=-1,lastOpen=-1,lastHour=-1;
  const state=home.state;
  function update(renderer){
    const sun=u.uSun.value;
    if(sun.z>=-.06||u.uFlux.value.r<.000001)return;
    const time=u.uTime.value,hour=u.uHour.value;
    if(last<=time&&time-last<(compact?1/20:1/30)&&Math.abs(state.gather-lastG)<.00015&&
        Math.abs(state.slide-lastOpen)<.003&&Math.abs(hour-lastHour)<.0003)return;
    if(!scene.children.length){
      if(home.drape.faces.length!==2)return;
      for(const {drape} of home.drape.faces){
        const m=drape.material.clone();
        m.onBeforeCompile=drape.material.onBeforeCompile;
        m.name='Beam through flax';
        m.defines={...m.defines,FLAX_SHADOW:1};
        m.transparent=false;
        m.blending=T.NoBlending;
        m.toneMapped=false;
        const o=new T.Mesh(drape.geometry,m);
        o.frustumCulled=false;
        scene.add(o);
      }
    }
    const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    const alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
    renderer.getClearColor(previousColour);
    try{
      renderer.autoClear=true;
      renderer.setClearColor(0,0);
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
    }finally{
      renderer.setRenderTarget(old,face,level);
      renderer.setClearColor(previousColour,alpha);
      renderer.autoClear=auto;
    }
    last=time;lastHour=hour;lastG=state.gather;lastOpen=state.slide;
  }
  return {uniforms,target,scene,camera,update};
}

export const filterGLSL=/*glsl*/`
uniform sampler2D flaxBeam;
void applyVeil(inout ReflectedLight c,vec3 point){
  if(sunInRoom.z>=-.06)return;
  float t=(-3.512-point.z)/sunInRoom.z;
  vec2 p=point.xy+sunInRoom.xy*t-vec2(0.,${HOME}.);
  vec2 u=(p+vec2(4.,.1))/vec2(8.,3.2);
  float pixel=max(length(dFdx(p)),length(dFdy(p)));
  if(point.z<=-3.875||abs(p.x)>4.||p.y<-.1||p.y>3.1)return;
  // The marginal variance of a projected solar disc is radius²/4.
  // Trilinear reconstruction adds a footprint close to half a texel RMS.
  float radius=max(t,0.)*${SUN_RADIUS}/max(.22,-sunInRoom.z);
  float density=float(textureSize(flaxBeam,0).x)*.125;
  float lod=log2(max(1.,density*length(vec2(radius,.72*pixel))));
  vec2 moments=textureLod(flaxBeam,u,lod).rg;
  float z=moments.y/max(moments.x,.0039)-3.875;
  float loss=moments.x*smoothstep(z-.004,z+.004,point.z);
  c.directDiffuse*=1.-loss;
  c.directSpecular*=1.-loss;
}
`;
