import * as T from 'three';
import {tangentAt,upAt,smooth,toXYZ} from '../base/space.js';
import {airGLSL} from '../land/haze.js';
import {shadowGLSL} from '../light/blocks.js';
import {S,H,Z,rx,rz,water,wet,rho,here} from './site.js';
import {bounce,pattern} from './finish.js';
const vertex=bounce+/*glsl*/`
varying vec3 vSurface;
varying vec2 vFloor;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  lidoLight=reflectedLightAt();
  vFloor=uv*vec2(.5,-.5);
  vSurface=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
}`;
const fragment=/*glsl*/`
centroid varying vec3 lidoLight;
varying vec3 vSurface;
varying vec2 vFloor;
uniform sampler2D mirrorImage,mirrorDepth,mosaic,joints,crest,lens;
uniform vec4 parallax;
uniform vec3 mirrorEye;
uniform vec4 wake[5];
uniform vec3 jet[8];
uniform samplerCube uMews;
uniform float uMewsWeight,uYardSun,hasMirror;
uniform vec3 uMewsCenter;
`+airGLSL+shadowGLSL+pattern+/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
const vec2 radii=vec2(10.8,14.4);
const vec2 edge=radii*${wet};
const vec3 axis=vec3(0.,0.,1.);
const float ramp=.217/.326;
const float toe=.674;
float depthAt(float radius){
  return .184-ramp*max(.0,radius-toe);
}
vec2 gradeAt(vec2 p,float radius){
  return (radius<toe)?vec2(0.):p*ramp/(radii*radii*radius);
}
// Refract at the free surface, then solve the sloping floor intersection
// in the intrinsic rim chart. The cap above the last wet mosaic is 0 mm.
vec3 traceBed(vec2 p,vec2 travel,float down){
  float t=max(0.,depthAt(length(p/radii))/down);
  for(int i=0;i<2;++i){
    vec2 q=p+t*travel;
    float r=length(q/radii);
    t+=(depthAt(r)-t*down)/(down+dot(gradeAt(q,r),travel));
  }
  t=max(0.,t);
  return vec3(p+t*travel,t);
}
// Linear capillary-gravity waves. For each component k is in rad/m,
// amplitude in metres, and omega^2=(g k+sigma/rho k^3) tanh(k d).
vec2 wave(vec2 p,vec2 k,float omega,float amplitude,float t){
  return amplitude*k*cos(dot(p,k)-omega*t);
}
// Three copies of a 164-mode packet. Each constituent has the same
// phase speed along its chart X. Rotating the whole packet preserves
// dispersion, taking care to rotate both components of its derivative.
const mat2 first=mat2(.8,.6,-.6,.8);
const mat2 second=mat2(-.6,.8,-.8,-.6);
const mat2 third=mat2(-.28,-.96,.96,-.28);
vec2 sampleAt(vec2 p,mat2 rot,float offset){
  return (rot*p-vec2(.381*uTime,offset))/2.614;
}
vec2 smallWaves(vec2 p,mat2 rot,float offset){
  return ((texture2D(crest,sampleAt(p,rot,offset)).xy-.5)*vec2(.148,.084))*rot;
}
vec2 slopes(vec2 p,float foot){
  float t=uTime;
  vec2 a=wave(p,vec2(5.74,1.64),6.85,.00218,t)
        +wave(p,vec2(-1.435,12.71),11.10,.00126,t)
        +wave(p,vec2(11.50,-9.70),12.11,.000946,t);
  float aa=1.-smoothstep(.053,.157,foot);
  a+=aa*(wave(p,vec2(22.4,10.71),15.64,.000659,t)
        +wave(p,vec2(-18.3,15.08),15.29,.00064,t)
        +wave(p,vec2(32.41,-1.7),17.94,.000391,t));
  return a+smallWaves(p,first,.5)+smallWaves(p,second,.29)*.81+smallWaves(p,third,.0)*.72;
}
vec2 ring(vec2 v,float d,float wavefront,float pulse){
  float t=wavefront-d;
  float a=.034*sin(27.04*t)+.026*sin(46.76*t);
  return pulse*a*exp(-1.56*d-.773*abs(t))*v/d;
}
vec2 fountains(vec2 p,out float foam){
  vec2 a=vec2(0.);
  float spray=0.;
  if(dot(p,p)<34.){
    for(int i=0;i<8;++i){
      vec2 v=p-jet[i].xy;
      float d=max(.012,length(v)),w=jet[i].z;
      vec2 e=v/d;
      float q=14.86*d-uTime*12.08+float(i);
      a+=exp(-.995*d)*(.022+.063*w)*e*(.57*sin(1.87*q)+.3*sin(3.08*q)+.186*cos(q));
      float size=.055+.068*w;
      spray=max(spray,exp(-d*d/(size*size))*(.48+.366*w));
    }
  }
  foam=spray;
  return a;
}
float churn(vec2 p){
  vec2 a=fract(p*vec2(.1361,.08131));
  a+=dot(a,a.yx+19.53);
  return fract((a.x+a.y)*a.y);
}
mat2 hessian(vec2 p,mat2 rot,float offset){
  vec3 d=(texture2D(lens,sampleAt(p,rot,offset)).rgb-.5)*vec3(12.8,7.8,5.5);
  return transpose(rot)*mat2(d.x,d.y,d.y,d.z)*rot;
}
// Area ratio of the projected entrance pupil of the refracted bundle.
// Preserve the crossed derivative in the transfer determinant. Finite
// emitter size and absorption limit diverging folds of the wavefront.
float focusing(vec2 p,float cosine,float depth){
  float vertical=sqrt(1.-.563*(1.-cosine*cosine));
  mat2 curvature=hessian(p,first,.5)+hessian(p,second,.29)*.81+hessian(p,third,.0)*.72;
  mat2 transfer=mat2(1.)+curvature*(depth*(vertical-.75*cosine)/vertical);
  float ratio=determinant(transfer);
  return clamp(1.023/(.079+abs(ratio)),.41,3.29);
}
// The district map sees several piers per tile. Resolve the machine
// itself using the known axial profile and the apparent relay diameter.
float cone(vec2 p,vec2 axis,float a,float b,float ra,float rb){
  float y=clamp(-dot(axis,p)/max(.001,dot(axis,axis)),a,b);
  float margin=length(p+y*axis)-mix(ra,rb,(y-a)/(b-a));
  float penumbra=.007+.0072*y*length(axis);
  return smoothstep(-penumbra,penumbra,margin);
}
float shade(vec2 p,vec2 axis){
  return min(min(cone(p,axis,.0,.141,.592,.471),cone(p,axis,.141,.521,.471,.284)),
             min(cone(p,axis,.521,.671,.284,.462),cone(p,axis,.671,.916,.462,.063)));
}
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=vFloor;
  float foot=length(fwidth(p));
  vec3 up=groundUp(vSurface);
  vec3 tx=vec3(up.y,-up.x,0.);
  vec3 eye=normalize(cameraPosition-vSurface);
  float localDepth=depthAt(length(p/radii));
  float trim=smoothstep(.0,.023,localDepth);
  float foam;
  vec2 slope=slopes(p,foot)+fountains(p,foam);
  for(int i=0;i<5;++i){
    float age=uTime-wake[i].z;
    if(age>=.0&&age<2.9){
      vec2 v=p-wake[i].xy;
      float d=max(.021,length(v));
      if(d<age*1.3+.22)slope+=ring(v,d,age*1.28,wake[i].w);
    }
  }
  slope*=trim;
  vec3 n=normalize(up-tx*slope.x-axis*slope.y);
  float cosine=clamp(dot(eye,n),.0,1.);
  vec3 spec=reflect(-eye,n);
  vec3 fallback=uSkylight*mix(vec3(.231,.177,.094),vec3(.871,.984,1.),smoothstep(-.12,.43,dot(spec,up)));
  if(uMewsWeight>.0)fallback=mix(fallback,min(textureLod(uMews,spec,.937).rgb,2.94*uSkylight+.38),
    uMewsWeight*(1.-smoothstep(14.,39.,distance(uMewsCenter,vSurface))));
  // Mirror UV stores the projected tangent plane in metres. Deflection
  // is twice the surface angle, damped at the rim where the waves run out.
  float reach=clamp(distance(vSurface,cameraPosition),.44,8.);
  vec2 horizontal=p-mirrorEye.xy;
  float height=p.x*p.x/5120.;
  vec2 basis=p-slope*reach*1.339-horizontal*(height/max(.17,mirrorEye.z+height));
  vec2 coord=.5+.5*basis/edge;
  // Hold the reflected image between captures, but not its parallax.
  // Each texel retains the height of the object above the tangent. Move
  // that texel to the intersection at the current, continuously moving eye.
  if(hasMirror>.0){
    float d=texture2D(mirrorDepth,clamp(coord,.0001,.9999)).r;
    #ifdef USE_LOGDEPTHBUF
      float t=1.-parallax.w/max(parallax.w,exp2(d*log2(65.))-1.);
    #else
      float t=(1.-d)*(1.-parallax.w/64.);
    #endif
    coord+=.5*t*(parallax.xy+parallax.z*(basis-mirrorEye.xy))/edge;
  }
  float border=1.-smoothstep(.483,.501,max(abs(coord.x-.5),abs(coord.y-.5)));
  vec4 image=texture2D(mirrorImage,clamp(coord,.0,1.));
  vec3 reflected=mix(fallback,image.rgb+fallback*(1.-image.a),hasMirror*border);
  vec3 travel=refract(-eye,n,1./1.333);
  vec3 bed=traceBed(p,vec2(dot(travel,tx),travel.z),-dot(travel,up));
  vec2 st=bed.xy*vec2(1.,-1.)/.864;
  vec3 tile=texture2D(mosaic,st).rgb*ribbon(bed.xy,foot);
  float grout=smoothstep(.5,.899,texture2D(joints,st).g);
  tile=mix(tile,vec3(.413,.376,.31),.54*grout);
  vec3 solar=dirLight(vSurface);
  float key=max(.0,dot(solar,up));
  vec2 sh=vec2(dot(solar,tx),solar.z);
  float depth=depthAt(length(bed.xy/radii));
  vec2 entrance=bed.xy+sh*(.75*depth/sqrt(1.-.563*(1.-key*key)));
  float light=shadowVisibility(vSurface,up)*uYardSun;
  light*=shade(entrance,sh/max(.041,key));
  float gain=focusing(entrance,key,depth);
  vec3 sun=uFlux*(light*key*.318309886);
  vec3 tau=exp(-vec3(.823,.314,.26)*(bed.z+max(.0,depth)));
  float contact=smoothstep(.54,1.225,length(p));
  vec3 inside=tau*tile*(lidoLight*(.536+.464*contact)+sun*gain)+vec3(.029,.166,.199)*(1.-tau)*uSkylight;
  float f=.0204+.9796*pow(1.-cosine,5.);
  vec3 color=mix(inside,reflected,f);
  // GGX roughness represents unresolved wavelets and the angular diameter
  // of the solar relay. The finite specular peak is exposed by the film.
  vec3 halfway=normalize(eye+solar);
  float nh=max(.0,dot(n,halfway));
  float vh=clamp(dot(eye,halfway),.0,1.);
  float a=.011+.048*smoothstep(.012,.087,foot);
  float g=1.-nh*nh*(1.-a*a);
  float specular=.07957747*a*a/(g*g)*(.0204+.9796*pow(1.-vh,5.))/max(.093,cosine);
  color+=uFlux*min(15.1,specular)*light*smoothstep(.0,.032,key);
  if(foam>.002){
    float spots=churn(floor(p*124.+vec2(5.,-9.)*uTime));
    color=mix(color,(lidoLight+sun)*(.43+.536*spots),foam);
  }
  color*=1.-.127*(1.-trim);
  gl_FragColor=vec4(lightThroughAir(color,vSurface),1.);
}`;

// Re-use the traced receivers of the mosaic including the exact last row.
// A separate mesh retains the full bed in free flight below the lip.
function surface(k){
  const floor=k.parts.find(q=>q.mesh.material===k.p.pool.mat).mesh.geometry;
  const {uv,archDiffuse,archFill}=floor.attributes;
  const p=new T.Vector3(),idx=floor.index.array,tri=[];
  const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(uv.count*3),3);
  for(let i=0;i<uv.count;i++){
    const x=uv.getX(i)/2,z=-uv.getY(i)/2;
    toXYZ(S+x,H+water,Z+z,p);
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    if(rho(uv.getX(c)/2,uv.getY(c)/2) <= wet+.000001&&
       rho(uv.getX(a)/2,uv.getY(a)/2) <= wet+.000001)tri.push(a,b,c);
  }
  g.setIndex(tri);
  g.setAttribute('position',pos);
  g.setAttribute('uv',uv);g.setAttribute('archDiffuse',archDiffuse);g.setAttribute('archFill',archFill);
  g.computeBoundingSphere();
  return g;
}

export function bath(k){
  const {scene,renderer,time,user}=k.app;
  const field=name=>{
    const map=k.app.depot.loader.load('/lido/'+name+'.webp');
    map.wrapS=map.wrapT=T.RepeatWrapping;map.flipY=false;map.anisotropy=2;
    return map;
  };
  const u={...k.app.quay.light.u,crest:{value:field('crest')},lens:{value:field('lens')},
    mirrorImage:{value:null},mirrorDepth:{value:null},parallax:{value:new T.Vector4()},
    mirrorEye:{value:new T.Vector3()},mosaic:{value:k.p.pool.mat.map},joints:{value:k.p.pool.mat.roughnessMap},
    wake:{value:Array.from({length:5},()=>new T.Vector4(0,0,-1e4,0))},
    jet:{value:Array.from({length:8},()=>new T.Vector3())},
    hasMirror:{value:0}};
  const sheet=new T.Mesh(surface(k),new T.ShaderMaterial({name:'Warm flowing water',uniforms:u,vertexShader:vertex,fragmentShader:fragment}));
  sheet.name='East Lido • 29°C';
  k.out.add(sheet);
  const O=here(0,water,0),N=upAt(S),T0=tangentAt(S),A=new T.Vector3();
  const virtual=new T.PerspectiveCamera();virtual.far=64;
  const hidden=[],coarse=[],draw={calls:0,tris:0},last=new T.Vector3(Infinity,Infinity,Infinity);
  let previousHour=-1,previousTime=-1;
  const bounds=new T.Box3().setFromObject(sheet);
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  let w=680,mirror=null,captures=0,lastQuality=-1;
  function setQuality(tier){
    if(lastQuality===tier)return;
    lastQuality=tier;w=[260,433,682,968][tier];u.hasMirror.value=0;
    mirror?.setSize(w,Math.round(w*rz/rx));
  }
  setQuality(k.app.settings.tier);
  let x=0,z=0,h0=1;
  virtual.updateProjectionMatrix=function(){
    this.projectionMatrix.makePerspective(-x-rx*wet,-x+rx*wet,-z+rz*wet,-z-rz*wet,this.near,this.far,T.WebGLCoordinateSystem,this.reversedDepth);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  };
  const clear=new T.Color();
  function render(camera){
    const p=camera.position,distance=p.distanceTo(O);
    if(distance>=42){u.hasMirror.value=0;return}
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp,T.WebGLCoordinateSystem,camera.reversedDepth);
    if(!frustum.intersectsBox(bounds))return;
    A.subVectors(p,O);
    const h=A.dot(N),cx=A.dot(T0),cz=A.z;
    u.mirrorEye.value.set(cx,cz,h);
    if(h<.033){
      u.hasMirror.value=0;
      u.parallax.value.set(0,0,0,h0);
      return;
    }
    u.parallax.value.set(x-cx,z-cz,h0/h-1,h0);
    const travel=last.distanceToSquared(p);
    const cadence=travel>.0004?[.088,.071,.044,.031]:[.23,.187,.129,.094];
    if(u.hasMirror.value>.04&&travel<.264**2&&Math.abs(time.hour-previousHour)<.018
      &&Math.abs(time.elapsed-previousTime)<cadence[lastQuality])return;
    if(!mirror)mirror=new T.WebGLRenderTarget(w,Math.round(w*rz/rx),{
      type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
      depthBuffer:true,depthTexture:new T.DepthTexture(w,Math.round(w*rz/rx),
        renderer.capabilities.reversedDepthBuffer?T.FloatType:T.UnsignedIntType),minFilter:T.LinearFilter,magFilter:T.LinearFilter,
    });
    x=cx;z=cz;h0=h;virtual.near=h;
    u.parallax.value.set(0,0,0,h0);
    virtual.position.copy(p).addScaledVector(N,-2*h);
    virtual.up.set(0,0,1);virtual.lookAt(A.copy(virtual.position).add(N));
    virtual.updateProjectionMatrix();virtual.updateMatrixWorld();
    const old=renderer.getRenderTarget(),saved=renderer.shadowMap.autoUpdate,bg=scene.background;
    const alpha=renderer.getClearAlpha();renderer.getClearColor(clear);
    const people=k.app.crowd?.group;
    for(const o of scene.children)if(o.visible&&o!==k.out&&o!==people&&!o.isLight)hidden.push(o);
    // The same corners support the lower tessellation and retain their
    // baked radiance. Preserve the opal fittings and the moving slats.
    for(const part of k.parts){
      const {mesh,level,far}=part;
      if(!mesh.visible)continue;
      const m=mesh.material;
      if(m===k.p.pool.mat||level>0&&!m.userData.lantern&&!m.userData.slider)hidden.push(mesh);
      else if(far){mesh.geometry.index=far;coarse.push(part)}
    }
    for(const child of hidden)child.visible=false;
    sheet.visible=false;renderer.shadowMap.autoUpdate=false;
    renderer.setClearColor(0,0);scene.background=null;
    try{
      const {calls,triangles}=renderer.info.render;
      renderer.setRenderTarget(mirror);renderer.render(scene,virtual);
      draw.calls=renderer.info.render.calls-calls;draw.tris=renderer.info.render.triangles-triangles;
    }finally{
      renderer.setRenderTarget(old);renderer.setClearColor(clear,alpha);
      scene.background=bg;
      renderer.shadowMap.autoUpdate=saved;sheet.visible=true;
      for(const child of hidden)child.visible=true;
      for(const part of coarse)part.mesh.geometry.index=part.near;
      hidden.length=coarse.length=0;
    }
    last.copy(p);previousTime=time.elapsed;previousHour=time.hour;
    captures++;
    u.mirrorImage.value=mirror.texture;u.mirrorDepth.value=mirror.depthTexture;u.hasMirror.value=1-smooth(31,42,distance);
  }
  let step=-1,slot=0;
  function advance(impact){
    for(let i=0;i<8;i++){
      const [s,,z,w]=impact[i];
      u.jet.value[i].set(s-S,z-Z,w);
    }
    const p=user.p;
    if(user.flight||rho(p.x-S,p.z-Z)>wet)return;
    const next=Math.floor(user.phase/Math.PI);
    if(next!==step&&user.speed>.12){
      const side=next%2?.111:-.111;
      u.wake.value[slot].set(p.x-S+side*Math.cos(user.yaw),p.z-Z-side*Math.sin(user.yaw),
        time.elapsed,.97+.43*user.speed);
      slot=(slot+1)%5;
    }
    step=next;
  }
  return {sheet,render,advance,setQuality,u,draw,get captures(){return captures}};
}
