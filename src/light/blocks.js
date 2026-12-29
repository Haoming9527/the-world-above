import * as T from 'three';
import {solarDepth} from './depth.js';
import {quayLight} from './quay.js';
import {R,L,C,HOME,toSHZ,toXYZ,upAt,clamp,mix,smooth} from '../base/space.js';

// Two nested perspective maps share a colour atlas. The eye of each is at
// the *actual* solar relay. Encoding distance in metres keeps loss below 2 mm
// even when the light has moved to the far end of the cylinder.
const encode=/*glsl*/`
varying vec3 vP;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  float travel=length(vP-cameraPosition);
  float d=floor(travel*640.);
  vec3 rgb=mod(floor(d*vec3(1./65536.,1./256.,1.)),vec3(256.));
  #ifdef GROUND_CASTER
    // The map up axis follows the local vertical. Near grazing
    // incidence almost all the depth change is along this axis.
    float rise=dFdy(travel);
    // Reserve unit alpha for other casters. A square-root encoding
    // keeps fine increments near level and accommodates gradients
    // exceeding 40 m per texel at low sun on the compact tier.
    float encoded=min(sqrt(max(0.,(rise+1.)*(1./50.))),254./255.);
    gl_FragColor=vec4(rgb/255.,encoded);
  #else
    gl_FragColor=vec4(rgb/255.,1.);
  #endif
}
`;
const standardVertex=/*glsl*/`
varying vec3 vP;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  vec4 p=vec4(position,1.);
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
  #endif
  vec4 wp=modelMatrix*p;
  vP=wp.xyz;
  gl_Position=projectionMatrix*viewMatrix*wp;
  #include <logdepthbuf_vertex>
}`;

export const shadowGLSL=/*glsl*/`
uniform sampler2D sTown;
uniform mat4 sTight;
uniform mat4 sWide;
uniform vec3 sLight;
uniform vec3 sFoot;
float mapDist(vec2 uv){
  return dot(textureLod(sTown,uv,0.).rgb,vec3(65536.,256.,1.))*(255./640.);
}
float leakTest(vec2 uv,float limit,float soft){
  return smoothstep(-soft,soft,mapDist(uv)-limit);
}
// A single filter tap can span a fold between two different
// slopes. Compare also against the second receiving plane.
// The alpha value 1 keeps all other occluders unchanged.
float receiverTest(vec2 uv,float limit,float soft,float dy,float slopeY){
  #ifdef GROUND_RECEIVER
    vec4 tap=textureLod(sTown,uv,0.);
    float depth=dot(tap.rgb,vec3(65536.,256.,1.))*(255./640.);
    float delta=(slopeY+1.-50.*tap.a*tap.a)*dy;
    // Bound the additional distance along the grazing ray to keep
    // detached ridges in shadow, even on the wide map.
    float bias=(1.-step(.998,tap.a))*clamp(delta,0.,17.);
    return smoothstep(-soft,soft,depth-limit+bias);
  #else
    return leakTest(uv,limit,soft);
  #endif
}
// A quadratic B-spline reconstructs the comparison at a subtexel
// location. The cheaper mobile and long-range path uses a linear tent.
vec3 townWeights(float t){
  return vec3(.5*(1.-t)*(1.-t),.5+t*(1.-t),.5*t*t);
}
float occluders(vec3 wp,vec3 n,mat4 vp,float scale,float tile,float outside){
  vec4 projected=vp*vec4(wp,1.);
  if(projected.w<.01)return outside;
  float d=max(abs(projected.x),abs(projected.y))/projected.w;
  if(d>.996)return outside;
  float pixel=scale*projected.w;
  vec2 stepUV=sFoot.zz*vec2(.5,1.);
  vec2 st=(projected.xy/projected.w*.5+.5+vec2(tile,0.))/sFoot.z;
  vec3 ray=sLight-wp;
  float dist=length(ray);
  float cosine=dot(n,ray)/dist;
  // A neighbouring light ray hits the local receiver plane at a
  // different distance, especially at sunrise. The first two matrix
  // rows project the normal on orthogonal light-plane axes. Converting
  // them to unit axes costs a single scalar from the atlas parameters.
  #ifdef GROUND_RECEIVER
    // Terrain uses the actual receiver plane. At low sun the depth
    // changes by several metres across a filter tap. Permit a steeper
    // gradient and bound the bias at the low-resolution atlas edge.
    float slope=sign(cosine)/max(.024,abs(cosine));
    float grazing=1.-smoothstep(.085,.36,abs(cosine));
    float margin=grazing*min(1.45,pixel*.19/max(.046,abs(cosine)));
  #else
    float slope=sign(cosine)/max(.13,abs(cosine));
    float margin=0.;
  #endif
  vec2 grad=(vp*vec4(n,0.)).xy*(.5*scale*pixel*slope/sFoot.z);
  float limit=dist-(.348*pixel+.00156)-margin;
  float softness=.273*pixel;
  float mask=0.;
  if(tile>.5||sFoot.z>.00073){
    vec2 cell=floor(st-.5)+.5;
    vec2 f=st-cell;
    float a=receiverTest(cell*stepUV,limit-dot(f,grad),softness,-f.y,grad.y);
    float b=receiverTest((cell+vec2(1.,0.))*stepUV,limit-dot(f,grad)+grad.x,softness,-f.y,grad.y);
    float c=receiverTest((cell+vec2(0.,1.))*stepUV,limit-dot(f,grad)+grad.y,softness,1.-f.y,grad.y);
    float e=receiverTest((cell+vec2(1.))*stepUV,limit-dot(f,grad)+grad.x+grad.y,softness,1.-f.y,grad.y);
    mask=mix(mix(a,b,f.x),mix(c,e,f.x),f.y);
  }else{
    vec2 cell=floor(st)+.5,f=fract(st);
    vec3 wx=townWeights(f.x),wy=townWeights(f.y);
    float depth=limit+dot(.5-f,grad);
    for(int i=0;i<3;i++)for(int j=0;j<3;j++){
      vec2 offset=vec2(float(i-1),float(j-1));
      mask+=wx[i]*wy[j]*receiverTest((cell+offset)*stepUV,depth+dot(offset,grad),softness,.5-f.y+offset.y,grad.y);
    }
  }
  #ifdef GROUND_RECEIVER
    // Grazing rays expand the filter footprint along the receiving surface.
    // Narrow the penumbra about its half-light contour to retain contacts.
    mask=mix(mask,smoothstep(.155,.845,mask),grazing);
  #endif
  return mix(mask,outside,smoothstep(.88,.996,d));
}
float shadowVisibility(vec3 wp,vec3 n){
  if(sFoot.z<=0.)return 1.;
  vec4 q=sTight*vec4(wp,1.);
  float a=max(abs(q.x),abs(q.y));
  float farV=1.;
  if(a>q.w*.88)farV=occluders(wp,n,sWide,sFoot.y,1.,1.);
  return occluders(wp,n,sTight,sFoot.x,.0,farV);
}
`;
export function streetShadow(renderer,rig,quality){
  let size=[768,1280,2048,3072][quality];
  size=Math.min(size,Math.floor(renderer.capabilities.maxTextureSize*.5));
  const target=new T.WebGLRenderTarget(size*2,size,{depthBuffer:true,depthTexture:solarDepth(renderer,size*2,size),generateMipmaps:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  target.texture.name='Tamarind • daylight';
  const waterfront=quayLight(renderer,quality);
  const uniforms={...waterfront.u,
    sTown:{value:target.texture},sTight:{value:new T.Matrix4()},sWide:{value:new T.Matrix4()},
    sLight:{value:new T.Vector3()},sFoot:{value:new T.Vector3(0,0,0)}
  };
  const scene=new T.Scene();
  scene.background=new T.Color(0xffffff);
  const camera=new T.PerspectiveCamera();
  const tmp=new T.Vector3(),centre=new T.Vector3(0,29,-10),pause=new T.Vector3(),aim=new T.Vector3(),up=new T.Vector3(),anchor=new T.Vector3();
  const casters=[],cache=new Map();
  let lastSpan=0,changes=true,lastHour=-10,lastFrame=-10,terrain;
  const add=(o,{vertex=standardVertex,defines={},uniforms=null,cacheKey='',follow=false,side=T.FrontSide}={})=>{
    if(!o.geometry?.attributes?.position)return;
    const key=cacheKey||vertex+JSON.stringify(defines)+side;
    let mat=cache.get(key);
    if(!mat){
      // The solar pass shares the exact displaced terrain, but has no
      // receiver for the colour pass's irradiance varying.
      const flags=defines.GROUND_CASTER?{...defines,SOLAR_DEPTH_PASS:1}:defines;
      mat=new T.ShaderMaterial({name:'Solar depth',defines:flags,uniforms:uniforms||{},vertexShader:vertex,fragmentShader:encode,side});
      cache.set(key,mat);
    }
    const p=o.isInstancedMesh?new T.InstancedMesh(o.geometry,mat,0):new T.Mesh(o.geometry,mat);p.matrixAutoUpdate=false;
    if(o.isInstancedMesh){
      p.instanceMatrix=o.instanceMatrix;
      p.count=o.count;p.boundingSphere=o.boundingSphere;
    }
    if(vertex===standardVertex&&o.isInstancedMesh)p.userData.castMargin=0;
    o.updateWorldMatrix(true,false);p.matrix.copy(o.matrixWorld);
    p.frustumCulled=o.frustumCulled;
    scene.add(p);
    casters.push({p,o,follow});
    changes=true;
    return p;
  };
  function register(g,filter=m=>true){
    g.updateMatrixWorld(true);
    g.traverse(o=>{
      if(!o.isMesh||o.userData.depthOnly||!filter(o))return;
      if(o.userData.isBlock)add(o,{vertex:o.material.vertexShader,defines:o.material.defines});
      else if(o.material?.isShaderMaterial&&o.material.vertexShader.includes('varying vec3 vP;')){
        add(o,{vertex:o.material.vertexShader,defines:o.material.defines,uniforms:o.material.uniforms,cacheKey:'land'+o.material.name});
      }else add(o);
    });
  }
  const old=new T.Color(),vp=new T.Vector4(),box=new T.Vector4();
  function update(view,force=false){
    const f=rig.uniforms,u=uniforms,t=f.uTime.value;
    if(f.uDay.value<.01)return;
    const h=f.uHour.value;
    const source=f.uAperture.value;
    toSHZ(view.position,tmp);
    // Stay close to the hillside at walking height. Through the upper
    // storeys share the tight map between the observer and the street.
    // High free flight returns to the original valley-wide aim.
    const surface=terrain?.(tmp.x,tmp.z)??0;
    const above=tmp.y-surface;
    const close=1-smooth(372,658,above);
    const tower=smooth(104,220,above);
    const follow=Math.max(smooth(26,80,surface),tower)*close;
    const local=surface+clamp(above*mix(.27,.55,tower),14,231);
    tmp.y=mix(clamp(tmp.y*.27,14,231),local,follow);
    toXYZ(tmp.x,tmp.y,tmp.z,aim);

    // At the street, give narrow sash bars and guardrails enough
    // coverage. Widen for flight, balconies and rising terrain.
    const relief=Math.max(smooth(5,52,above),smooth(4,26,surface));
    const width=mix(128,383,relief);
    const travel=mix(13.5,38,relief);
    const moved=centre.distanceToSquared(aim)>travel*travel||
      Math.abs(lastSpan-width)>.103*lastSpan;
    const changed=source.distanceToSquared(u.sLight.value)>1.4;
    if(!force&&!changes&&!moved&&!changed)return;
    if(!force&&!changes&&t>lastFrame&&t-lastFrame<.08&&Math.abs(h-lastHour)<.015&&!moved)return;
    lastFrame=t;lastHour=h;
    if(moved||changes){centre.copy(aim);lastSpan=width;}
    u.sLight.value.copy(source);
    changes=false;
    const d=Math.max(16,source.distanceTo(centre));
    camera.position.copy(source);
    const axis=anchor.subVectors(centre,source).normalize();
    upAt(tmp.x,up);
    camera.up.copy(up);
    if(Math.abs(axis.dot(up))>.994)camera.up.set(0,0,-1);
    camera.lookAt(centre);
    camera.near=Math.max(.12,d-5400);camera.far=26000;
    camera.updateMatrixWorld(true);
    const prev=renderer.getRenderTarget();
    const savedAuto=renderer.autoClear;
    const keepScissor=renderer.getScissorTest();
    const keep=renderer.getClearAlpha();renderer.getClearColor(old);
    renderer.getViewport(vp);renderer.getScissor(box);
    for(const {p,o,follow} of casters){
      p.visible=o.visible;
      p.count=o.count;
      if(follow)p.matrix.copy(o.matrixWorld);
    }
    renderer.autoClear=false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0xffffff,1);renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    for(let k=0;k<2;k++){
      let span=k===0?lastSpan:3470;
      if(k===0)span+=124*smooth(142,309,above)*close;
      span*=1+.3*smooth(240,2000,tmp.y);
      camera.fov=2*Math.atan(span*.5/d)*180/Math.PI;
      camera.updateProjectionMatrix();
      const m=(k===0?u.sTight:u.sWide).value;
      m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      u.sFoot.value.setComponent(k,span/(d*size));
      renderer.setViewport(k*size,0,size,size);renderer.setScissor(k*size,0,size,size);
      renderer.render(scene,camera);
    }
    u.sFoot.value.z=1/size;
    waterfront.render(scene,source,view.position);
    renderer.setRenderTarget(prev);renderer.setClearColor(old,keep);renderer.autoClear=savedAuto;
    renderer.setViewport(vp);renderer.setScissor(box);renderer.setScissorTest(keepScissor);
  }
  return {uniforms,scene,add,register,target,waterfront,update,setTerrain(fn){terrain=fn;changes=true},dirty(){changes=true},setQuality(n){
    size=Math.min([768,1280,2048,3072][n],Math.floor(renderer.capabilities.maxTextureSize*.5));
    target.setSize(2*size,size);waterfront.setQuality(n);changes=true;
  }};
}

