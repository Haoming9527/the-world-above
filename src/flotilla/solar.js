// The town atlas resolves bridge shadows. A second local map resolves the
// details a few centimetres wide on the closest ship. Only the light's
// direction in hull space and the boarding gear can invalidate its cache.
import * as T from 'three';
import { X,Z } from '../base/space.js';
import { step,doorwayTravel } from './navigation.js';

export const slide=/*glsl*/`
uniform float fDoor;
uniform float fStep;
attribute float leaf;
vec3 rotateStep(vec3 v,float angle){
  float c=cos(angle),s=sin(angle);
  return vec3(v.x,c*v.y+s*v.z,c*v.z-s*v.y);
}
vec3 doorPosition(vec3 p,float opened,float angle){
  if(leaf>2.5)return p-vec3(opened*1.696,0.,0.);
  if(leaf>1.5){
    const vec3 axis=vec3(0.,${step.h},${step.z});
    return rotateStep(p-axis,angle)+axis;
  }
  p.z+=abs(leaf)*${doorwayTravel.out}*smoothstep(.0,.275,opened);
  p.x+=leaf*${doorwayTravel.along}*smoothstep(.239,1.,opened);
  return p;
}
`;

export const localSolar=/*glsl*/`
uniform sampler2D fSunMap;
uniform vec4 fMeter;
uniform mat4 fSolarView;
uniform float fNumber;
uniform vec3 fBounds;
varying vec3 vHullNormal;
float plateDepth(vec2 st){
  vec2 t=textureLod(fSunMap,st,0.).rg;
  return dot(t,vec2(256.,1.))*(255./1480.);
}
float testPlate(vec2 st,float limit,float soft){
  return smoothstep(-soft,soft,plateDepth(st)-limit);
}
float bilinearPlate(vec2 st,float limit,float softness){
  vec2 size=vec2(textureSize(fSunMap,0));
  vec2 c=st*size-.5;
  vec2 uv=(floor(c)+.5)/size,delta=1./size;
  vec2 f=fract(c);
  float a=testPlate(uv,limit,softness);
  float b=testPlate(uv+vec2(delta.x,0.),limit,softness);
  float d=testPlate(uv+vec2(0.,delta.y),limit,softness);
  float e=testPlate(uv+delta,limit,softness);
  return mix(mix(a,b,f.x),mix(d,e,f.x),f.y);
}

// Identify the blocker in the coarser atlas. A depth inside the vessel
// belongs to the local pass. A bridge, bank or other ship still shades it.
float outsideShadow(vec3 p,vec3 wp,vec3 normal){
  if(abs(fNumber-fMeter.w)<.1&&fMeter.z>0.&&sFoot.z>0.){
    vec4 clip=sTight*vec4(wp,1.);
    vec2 ndc=clip.xy/max(.0001,clip.w);
    if(max(abs(ndc.x),abs(ndc.y))<.98){
      vec2 uv=(ndc*.5+.5)*vec2(.5,1.);
      float d=length(wp-sLight)-mapDist(uv);
      vec3 light=vec3(fSolarView[0].z,fSolarView[1].z,fSolarView[2].z);
      vec3 hit=p+light*d;
      vec3 margin=vec3(.76,.12,.44)+min(.55,clip.w*sFoot.x);
      if(d<.0||all(lessThan(abs(hit),fBounds+margin)))return 1.;
    }
  }
  return shadowVisibility(wp,normal);
}
float plateShadow(vec3 p,float incidence){
  if(abs(fNumber-fMeter.w)>.1||fMeter.z<=0.)return 1.;
  vec3 n=normalize(vHullNormal)*(gl_FrontFacing?1.:-1.);
  vec3 biased=p+n*fMeter.z*(.32+.64*sqrt(max(0.,1.-incidence)));
  vec3 q=(fSolarView*vec4(biased,1.)).xyz;
  vec2 uv=.5+q.xy*fMeter.xy;
  vec2 r=abs(uv-.5);
  if(max(r.x,r.y)>.499)return 1.;
  float limit=-q.z-.29*fMeter.z-.00079;
  float centre=plateDepth(uv);
  float pixel=fMeter.z;
  float deviation=min(.026,.004625*max(0.,limit-centre));
  vec2 stepUV=fMeter.xy*(.84*pixel+deviation);
  float soft=.00095+pixel*(1.06-incidence);
  if(textureSize(fSunMap,0).x<700)return bilinearPlate(uv,limit,soft);
  float v=bilinearPlate(uv,limit,soft)*.32;
  v+=bilinearPlate(uv+vec2(.909,.349)*stepUV,limit,soft)*.17;
  v+=bilinearPlate(uv+vec2(-.349,.909)*stepUV,limit,soft)*.17;
  v+=bilinearPlate(uv-vec2(.909,.349)*stepUV,limit,soft)*.17;
  v+=bilinearPlate(uv-vec2(-.349,.909)*stepUV,limit,soft)*.17;
  return v;
}
`;

export function solarDetail(renderer,rig){
  const target=new T.WebGLRenderTarget(1,1,{
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false
  });
  target.texture.name='Reed Line · local solar depth';
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,42);
  const scene=new T.Scene();
  scene.background=new T.Color(0xffffff);
  const door={value:0},fold={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{fDoor:door,fStep:fold},
    side:T.DoubleSide,
    vertexShader:/*glsl*/`
      ${slide}
      varying float depthM;
      void main(){
        vec4 q=modelViewMatrix*vec4(doorPosition(position,fDoor,fStep),1.);
        depthM=-q.z;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:/*glsl*/`
      varying float depthM;
      void main(){
        float d=floor(depthM*1480.);
        gl_FragColor=vec4(floor(d/256.),mod(d,256.),0.,255.)/255.;
      }`
  });
  const shapes=Array.from({length:3},()=>new T.Mesh(undefined,mat));
  scene.add(...shapes);
  const meter=new T.Vector4(0,0,0,-1);
  const uniforms={
    fSunMap:{value:target.texture},fMeter:{value:meter},fSolarView:{value:camera.matrixWorldInverse}
  };
  const inverse=new T.Quaternion(),dir=new T.Vector3(),right=new T.Vector3();
  const center=new T.Vector3(0,1.7,0),last=new T.Vector3();
  let previousGate=null,previousRamp=null;
  function update(ship,index,quality){
    const width=Math.min([576,768,1536,2048][quality],renderer.capabilities.maxTextureSize);
    if(!ship||rig.uniforms.uDay.value<.011){
      meter.z=0;
      // A quality downgrade can leave the previous tier's large map
      // behind when the nearest vessel moves out of the detailed range.
      // Disable sampling first. The next active vessel redraws its plate.
      if(target.width>width)target.setSize(1,1);
      return;
    }
    const {body,gateMesh,rampMesh,levels,v}=ship;
    const gate=index===0?1-v.gate:0,ramp=index===0?ship.fold:Math.PI*.5;
    door.value=gate;fold.value=ramp;
    inverse.copy(body.quaternion).invert();
    dir.subVectors(rig.uniforms.uAperture.value,body.position).normalize().applyQuaternion(inverse);
    if(meter.z>0&&meter.w===index&&width===target.width&&last.dot(dir)>(quality===0?.999998:.99999977)&&
       gate===previousGate&&Math.abs(ramp-previousRamp)<.006)return;
    const height=width*.75;
    target.setSize(width,height);
    previousGate=gate;previousRamp=ramp;last.copy(dir);
    const source=Math.abs(dir.x)>.982?Z:X;
    right.copy(source).addScaledVector(dir,-source.dot(dir)).normalize();
    camera.up.crossVectors(dir,right);
    camera.position.copy(center).addScaledVector(dir,20.5);
    camera.lookAt(center);
    const extent=a=>.18+Math.abs(a.x)*(v.length*.5)+Math.abs(a.y)*2.91+Math.abs(a.z)*(v.beam*.5+.63);
    const x=extent(right),y=extent(camera.up);
    meter.set(.5/x,.5/y,Math.max(2*x/width,2*y/height),index);
    camera.left=-x;camera.right=x;camera.top=y;camera.bottom=-y;
    camera.updateProjectionMatrix();
    const parts=[levels[0].solid,gateMesh,rampMesh];
    for(let i=0;i<parts.length;i++){
      const g=parts[i],o=shapes[i];
      o.visible=!!g&&g.visible;
      if(o.visible){o.geometry=g.geometry;o.position.copy(g.position)}
    }
    const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(old,face,level);
  }
  function prepare(geometry){
    // Precompile the private sun camera without allocating a solar map.
    shapes[0].geometry=geometry;
    renderer.compile(shapes[0],camera,scene);
  }
  return {uniforms,update,prepare,dispose(){mat.dispose();target.dispose()}};
}
