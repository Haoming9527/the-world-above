import * as T from 'three';
import {upAt,tangentAt,bend,smooth} from '../base/space.js';
import {airGLSL} from '../land/haze.js';
import {shadowGLSL} from '../light/blocks.js';
import {S,H,Z,pi,half,signs,here} from './works.js';

import {offset,drift,z0,water as surface} from './hydraulics.js';

const poolX=6.157,poolZ=6.784;
const lip=.389;

function railing(k,w,n){
  const p=k.p,top=1.099;
  k.box(p.cut,0,.143,0,w,.348,.327,{step:.347,faces:15});
  k.box(p.dark,0,.278,0,w,.061,.349,{step:.36});
  k.box(p.cream,0,lip-.047,0,w,.094,.406,{step:.35});
  k.box(p.green2,0,top-.027,0,w,.052,.056);
  k.detail(1,()=>{
    k.rod(p.bronze,[-w/2,top,0],[w/2,top,0],.032);
    for(const h of [.491,.96])k.rod(p.green,[-w/2,h,0],[w/2,h,0],.019,{seg:8});
    for(let j=0;j<n;j++){
      const x=(j/n-.5)*w;
      k.rod(p.green2,[x,lip,0],[x,top-.019,0],.038,{seg:9,taper:.72});
      k.rod(p.green,[x,lip-.004,0],[x,lip+.083,0],.069,{seg:10,taper:.72});
      k.rod(p.brass,[x,top-.137,0],[x,top-.042,0],.037,{seg:9,taper:1.34});
      k.box(p.cut,x,.351,0,.009,.08,.412);
      // Almost clear laminated inserts, held behind the original uprights.
      const z=.008,a=x+.035,b=x+w/n-.035;
      k.quad(p.glass,[b,.489,z],[a,.489,z],[a,.963,z],[b,.963,z]);
    }
  });
  k.detail(2,()=>{
    for(let j=0;j<n;j++){
      const x=(j/n-.5)*w;
      k.rod(p.brass,[x,.452,0],[x,.493,0],.048);
      k.box(p.green2,x,.398,0,.126,.022,.182);
      for(const side of signs){
        const x0=x+side*.048;
        k.box(p.bronze,x0,.922,0,.066,.044,.04);
        k.box(p.bronze,x0,.533,0,.066,.044,.04);
      }
    }
  });
}

export function floor(k){
  const p=k.p;
  const rect=(m,x0,x1,z0,z1,opt={})=>k.quad(m,[x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0],{
    uv:(x,y,z)=>[x,-z],step:.289,...opt,
  });
  // Two stone borders and a thin burnt slip at the edge of the tank.
  const stripe=(m,x,z,b)=>{
    rect(m,-x-b,x+b,-z-b,-z);
    rect(m,-x-b,x+b,z,z+b);
    rect(m,-x-b,-x,-z,z);
    rect(m,x,x+b,-z,z);
  };
  stripe(p.pale,poolX,poolZ,.482);
  stripe(p.rose,poolX+.482,poolZ+.482,.117);
  stripe(p.blue,poolX+.599,poolZ+.599,.294);
  const x=poolX+.893,z=poolZ+.893;
  rect(p.pale,-x,x,z,12.58);
  rect(p.pale,-x,x,-12.58,-z);
  rect(p.pale,-14.24,-x,-12.58,12.58);
  rect(p.pale,x,14.24,-12.58,12.58);
  const w=2*poolX+.328,d=2*poolZ+.328;
  for(const s of signs){
    k.frame(0,0,s*d*.5,s<0?0:pi,()=>railing(k,w,9));
    k.frame(s*w*.5,0,0,s<0?half:-half,()=>railing(k,d,10));
  }
  k.floor(-14.24,14.24,-12.58,12.58,0,'Cistern • The old intake','tile');
  k.block(0,0,w+.404,d+.404,-.318,1.13);
  // A continuous spill kerb below the first course meets each entrance.
  for(const s of signs){
    k.box(p.cut,0,-.082,s*12.51,28.479,.148,.144,{step:1.29});
    k.box(p.cut,s*14.161,-.083,0,.141,.144,25.161,{step:1.22});
  }
  k.shot('water',1.05,0,-8.73,-.84,1.5,3.72);
  k.shot('vault',-2.14,0,-10.309,.93,3.136,.203);
  k.shot('return',-5.93,0,9.339,2.114,1.475,-5.58);
  k.shot('doors',1.268,0,-13.48,-1.391,2.97,3.932);
  k.shot('approach',10.23,0,-30.11,0,3.38,-10.771);
  k.shot('wing',8.002,0,-.945,-1.07,2.54,3.23);
  k.shot('nave',.551,0,8.241,0,1.8,-4.49);
  k.shot('fromAbove',53.286,20,-44.91,-.39,1.8,.49);
}

const vertex=/*glsl*/`
varying vec3 vSurface;
varying vec2 vFloor;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  vFloor=uv;vSurface=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
}`;
const fragment=/*glsl*/`
varying vec3 vSurface;
varying vec2 vFloor;
uniform sampler2D reflectionView, buriedStone;
uniform vec3 tangentX;
uniform float recirculate,hasMirror;
uniform vec3 jetsXZ;
`+airGLSL+shadowGLSL+/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
const vec2 tank=vec2(6.157,6.784);
const vec3 axis=vec3(0.,0.,1.);
const vec3 deep=vec3(.0044,.031,.037);
vec2 wake(vec2 p,vec2 c,float amp){
  float r=max(.02,length(p-c));
  return amp*exp(-.539*r)*normalize(p-c)*(.019*sin(29.*r-uTime*16.77)+.007*sin(48.*r-uTime*21.7));
}
vec2 ripples(vec2 p){
  vec2 d=vec2(.0011*cos(p.x*9.1+p.y*4.4-uTime*9.96),.0014*sin(p.y*6.41-uTime*7.93));
  d+=.00082*vec2(cos(p.x*26.5-p.y*14.3-uTime*17.17),sin(p.x*11.32+p.y*20.3-uTime*15.12));
  d+=wake(p,jetsXZ.xz,recirculate)+wake(p,jetsXZ.yz,.51);
  return d;
}
float particleSeed(vec2 c){
  vec3 f=fract(c.xyx*vec3(.1031,.11369,.13787));
  f+=dot(f,f.yzx+19.19);
  return fract((f.x+f.y)*f.z);
}
float bubbles(vec2 x){
  vec2 a=floor(x),f=fract(x);
  f=f*f*(3.-2.*f);
  return mix(mix(particleSeed(a),particleSeed(a+vec2(1.,0.)),f.x),
             mix(particleSeed(a+vec2(0.,1.)),particleSeed(a+vec2(1.,1.)),f.x),f.y);
}
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=(vFloor-.5)*tank*2.;
  vec3 up=groundUp(vSurface),eye=normalize(cameraPosition-vSurface);
  vec2 swash=ripples(p);
  vec3 n=normalize(up+tangentX*swash.x+axis*swash.y);
  float c=clamp(dot(eye,n),0.,1.);
  vec2 edge=tank-abs(p);
  float trim=smoothstep(.017,.193,min(edge.x,edge.y));
  vec2 d=vec2(dot(tangentX,eye),eye.z);
  // The virtual camera sees the complete outline through an off-centre
  // projection. Small slopes deflect the reflected ray at twice their angle.
  vec2 st=vFloor+swash*(.294+.29*c)*trim;
  vec3 reflected=mix(uSkylight*.21,texture2D(reflectionView,clamp(st,.0002,.9998)).rgb,hasMirror);
  float fresnel=.0204+.9796*pow(1.-c,5.);
  vec3 r=refract(-eye,n,1./1.333);
  vec2 side=vec2(dot(r,tangentX),r.z);
  vec2 gap=(tank-sign(side)*p)/max(abs(side),vec2(.00001));
  float bed=2.787/max(.01,-dot(up,r));
  float dist=min(bed,min(gap.x,gap.y));
  vec2 s=p+dist*side;
  vec2 mapUV=dist==bed?s:vec2(gap.x<gap.y?s.y:s.x,dot(up,r)*dist);
  vec3 tile=texture2D(buriedStone,mapUV*.287).rgb;
  float seam=1.-smoothstep(.008,.012,min(edge.x,edge.y));
  vec3 tau=exp(-vec3(.9,.32,.302)*dist);
  float a=sin(4.7*s.x+2.5*s.y+uTime*.95)+sin(3.4*s.y+.82*cos(s.x-uTime*.332));
  float flicker=.878+.122*sin(a*5.9+uTime*.317);
  vec3 light=uSkylight*.051+vec3(.0041,.0071,.0072)*uNight;
  float solar=shadowVisibility(vSurface,up);
  vec3 sun=normalize(uAperture-vSurface);
  light+=uFlux*(.085*solar*flicker*max(dot(sun,n),0.));
  vec3 sediment=tile*vec3(.49,.83,.74)*light;
  vec3 inside=tau*sediment+deep*(1.-tau)*(uSkylight*.49+.071);
  vec3 color=mix(inside,reflected,fresnel);
  color+=uFlux*solar*.189*pow(max(0.,dot(sun,reflect(-eye,n))),1024.);
  vec2 center=p.x<0.?jetsXZ.xz:jetsXZ.yz;
  float returnFlow=p.x<0.?recirculate:.614;
  vec2 q=(p-center)/(.044+.107*returnFlow);
  float radial=length(q);
  float scale=1.-smoothstep(.023,.116,length(fwidth(q)));
  if(radial<2.1){
    // Air bubbles are broken up in the shear layer around the plume,
    // then advected outwards in an aerated patch. Subpixel bubbles
    // converge to their areal coverage instead of forming alias rings.
    vec2 a=q*(1.+.094*sin(6.*radial-uTime*15.));
    float spread=bubbles(a*5.21+vec2(2.99,-3.27)*uTime);
    float foamlet=bubbles(a*22.3+vec2(-6.09,8.93)*uTime);
    float foam=exp(-max(.0,1.92*dot(q,q)+1.33*(spread-.5)))*(.675+.832*(foamlet-.5)*scale);
    color+=foam*(uSkylight*.38+uNight*.026)*(.76+.23*returnFlow);
  }
  color*=mix(.71,1.,trim)*(1.-.463*seam);
  gl_FragColor=vec4(lightThroughAir(color,vSurface),1.);
}`;

// Project the wet face onto a virtual eye on the other side of its tangent
// plane. The geometrical surface itself follows the actual cylindrical datum.
export function cistern(k){
  const {scene,renderer,rig,time}=k.app;
  const g=new T.PlaneGeometry(poolX*2,poolZ*2,24,1);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,S+pos.getX(i),H+surface,Z+pos.getY(i));
  const idx=g.index;
  for(let i=0;i<idx.count;i+=3){
    const b=idx.getX(i+2);idx.setX(i+2,idx.getX(i+1));idx.setX(i+1,b);
  }
  g.computeVertexNormals();
  bend(g);
  const u={...rig.uniforms,...k.app.shadows.uniforms,
    reflectionView:{value:null},buriedStone:{value:k.p.pale.mat.map},
    jetsXZ:{value:new T.Vector3(-offset+drift,offset+drift,z0)},
    tangentX:{value:tangentAt(S)},hasMirror:{value:0},recirculate:{value:.53}};
  const water=new T.Mesh(g,new T.ShaderMaterial({name:'First settling cell',uniforms:u,vertexShader:vertex,fragmentShader:fragment}));
  water.name='Two hours of garden water';
  k.out.add(water);
  const O=here(0,surface,0),N=upAt(S),T0=tangentAt(S),A=new T.Vector3();
  const virtual=new T.PerspectiveCamera();virtual.far=6840;
  // The deck lies well below this virtual eye's near cut. Keep its
  // batches out of the local water pass along with the distant city.
  const excluded=k.parts.filter(p=>p.section===1).map(p=>p.mesh);
  const hidden=[];
  const last=new T.Vector3(Infinity,Infinity,Infinity);
  let previousHour=-1,previousTime=-1;
  const bounds=new T.Box3().setFromObject(water);
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  const sky=new T.Color();
  let w=768,mirror=null,captures=0,lastQuality=-1;
  function setQuality(tier){
    if(lastQuality===tier)return;
    lastQuality=tier;w=[284,448,768,1088][tier];u.hasMirror.value=0;
    mirror?.setSize(w,Math.round(w*poolZ/poolX));
  }
  setQuality(k.app.settings.tier);
  let x=0,z=0;
  virtual.updateProjectionMatrix=function(){
    this.projectionMatrix.makePerspective(-x-poolX,-x+poolX,-z+poolZ,-z-poolZ,this.near,this.far,T.WebGLCoordinateSystem,this.reversedDepth);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  };
  function render(camera){
    const p=camera.position;
    const distance=p.distanceTo(O);
    if(distance>=28){u.hasMirror.value=0;return}
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp,T.WebGLCoordinateSystem,camera.reversedDepth);
    if(!frustum.intersectsBox(bounds))return;
    A.subVectors(p,O);
    const h=A.dot(N);
    if(h<.013){u.hasMirror.value=0;return}
    // One projective map contains the complete basin, so looking around
    // in place only requires updates for moving leaves, people and hands.
    // Translating by half a mirror texel requests a fresh map immediately.
    if(u.hasMirror.value>.5&&last.distanceToSquared(p)<poolX*poolX/(w*w)
      &&Math.abs(time.hour-previousHour)<.00081
      &&Math.abs(time.elapsed-previousTime)<[.071,.059,.042,.028][lastQuality])return;
    if(!mirror)mirror=new T.WebGLRenderTarget(w,Math.round(w*poolZ/poolX),{
      type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
      depthBuffer:true, minFilter:T.LinearFilter,magFilter:T.LinearFilter,
    });
    x=A.dot(T0);z=A.z;virtual.near=h;
    virtual.position.copy(p).addScaledVector(N,-2*h);
    virtual.up.set(0,0,1);virtual.lookAt(A.copy(virtual.position).add(N));
    virtual.updateProjectionMatrix();virtual.updateMatrixWorld();
    const old=renderer.getRenderTarget(),saved=renderer.shadowMap.autoUpdate,bg=scene.background;
    const trees=k.app.woods.grove.group,people=k.app.crowd?.group,terrain=k.app.land.ground.group;
    for(const o of scene.children)if(o.visible&&o!==k.out&&o!==trees&&o!==people&&o!==terrain&&!o.isLight)hidden.push(o);
    for(const o of excluded)if(o.visible)hidden.push(o);
    for(const child of hidden)child.visible=false;
    water.visible=false;renderer.shadowMap.autoUpdate=false;
    sky.copy(rig.uniforms.uSkylight.value).multiplyScalar(.946);
    scene.background=sky;
    try{
      renderer.setRenderTarget(mirror);renderer.render(scene,virtual);
    }finally{
      renderer.setRenderTarget(old);
      scene.background=bg;
      renderer.shadowMap.autoUpdate=saved;water.visible=true;
      for(const child of hidden)child.visible=true;
      hidden.length=0;
    }
    last.copy(p);previousTime=time.elapsed;previousHour=time.hour;
    captures++;
    u.reflectionView.value=mirror.texture;u.hasMirror.value=1-smooth(21,28,distance);
  }
  return {water,render,setQuality,u,get captures(){return captures}};
}
