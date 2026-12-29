import * as T from 'three';
import {X,Y,Z,R,TAU} from '../base/space.js';
import {airGLSL} from '../land/haze.js';

// Long-lens views of the primary steel, ceramic and optical service ways.
// A metre-scale secondary rib pattern is clipped by derivatives at distance.
const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 finish;
varying vec3 vP,vN,vTint,vUse;
varying vec2 vPanel;
void main(){
  vec4 a=instanceMatrix*vec4(position,1.);
  vP=(modelMatrix*a).xyz;
  mat3 m=mat3(modelMatrix*instanceMatrix);
  vec3 sz=vec3(length(m[0]),length(m[1]),length(m[2]));
  vN=normalize(m*(normal/(sz*sz)));
  vUse=finish;vTint=instanceColor;
  float width=abs(normal.x)>.5?sz.z:sz.x;
  vPanel=(uv-.5)*vec2(width,abs(normal.y)>.5?sz.z:sz.y);
  if(finish.z>.5)vPanel=vec2(uv.x*sz.x*3.14159,uv.y*sz.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  #include <logdepthbuf_vertex>
}
`;

const fragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
varying vec3 vP,vN,vTint,vUse;
varying vec2 vPanel;
float hash21(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.17271,.12173,.06612));
  q+=dot(q,q.yzx+29.36);
  return fract((q.x+q.y)*q.z);
}
float joint(float x,float w,float blur){
  float m=abs(fract(x+.5)-.5);
  return mix(1.-smoothstep(w-blur,w+blur,m),w*2.,smoothstep(.169,.44,blur));
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 n=normalize(vN);
  vec3 l=dirLight(vP),v=normalize(cameraPosition-vP);
  vec3 a=groundUp(vP+vec3(.0001,0.,0.));
  float nearOne=dot(a,n);
  vec3 tc=vTint;
  float k=vUse.x;
  vec2 g=vPanel/vec2(5.,8.);
  vec2 d=max(fwidth(g)*.61,vec2(.0001));
  float panel=hash21(floor(g));
  float slot=joint(g.x,.009,d.x)*.45+joint(g.y,.014,d.y)*.38;
  float fins=joint(vPanel.x*1.37,.138,d.x*6.85);
  float grate=step(1.5,k)*(1.-step(2.5,k));
  float glass=step(.5,k)*(1.-step(1.5,k));
  float hazard=step(2.5,k)*(1.-step(3.5,k));
  float warm=step(3.5,k)*(1.-step(4.5,k));
  float mirror=step(4.5,k)*(1.-step(5.5,k));
  float no=step(5.5,k);
  float rough=mix(.4,.09,max(glass,mirror));
  float h=clamp(dot(n,normalize(l+v)),0.,1.);
  float diffuse=max(.0,dot(n,l));
  float spec=pow(h,1.82/(rough*rough))*(.034+mirror*.28+glass*.07)/(rough*rough);
  tc*=1.-.52*grate*fins;
  tc*=(1.-.79*slot)*(.944+.116*panel);
  vec3 color=tc*((.46+.218*nearOne)*uSkylight+uFlux*diffuse/hPi);
  color+=uFlux*spec*diffuse;
  float fresnel=pow(1.-clamp(dot(n,v),.0,1.),5.);
  color+=uAir*(.058+.197*fresnel)*(1.+glass+.4*mirror);
  color+=mirror*(.194*uAir+.031*uFlux);
  float illuminated=1.-smoothstep(35.,325.,distance(vP,uAperture));
  color+=mirror*uFlux*illuminated*1.7;
  float blink=smoothstep(.8,.99,cos(uTime*2.48+vUse.y));
  color+=(uNight+.18)*hazard*vec3(1.,.105,.016)*(.15+blink*2.9);
  color+=vTint*warm*(1.16*uNight+.077);
  color+=vec3(.58,.366,.168)*glass*smoothstep(.51,.837,panel)*uNight;
  color=mix(color,vTint,no);
  gl_FragColor=vec4(lightThroughAir(color,vP),1.);
}
`;

const unit=new T.Vector3(1,1,1);
export const P={dark:0x323c42,steel:0x7b8386,glass:0x2e454e,zinc:0x849591,
  warm:0xb58b5e,ceramic:0xe1e0d5,cable:0x52585b,oxide:0xa45a35,lip:0xbfbdbc,light:0xffce9a};
const V=(x,y,z)=>new T.Vector3(x,y,z);
export const wheelPoint=(r,t,z)=>V(r*Math.sin(t),R-r*Math.cos(t),z);
export const rotate=(a,z=Z)=>new T.Quaternion().setFromAxisAngle(z,a);
const ladder=(a,b,r)=>new T.Quaternion().setFromUnitVectors(Y,b.clone().sub(a).normalize());
const p0=new T.Vector3();
export class Yard{
  constructor(name='Load path'){
    this.name=name;this.groups=new Map();this.count=0;
  }
  batch(tag,geo,pos,scale,orient,color,style=0,curved=0){
    if(!this.groups.has(tag))this.groups.set(tag,{g:geo(),m:[],color:[],use:[]});
    const dest=this.groups.get(tag);
    dest.m.push(new T.Matrix4().compose(pos,orient,scale));dest.color.push(new T.Color(color));
    dest.use.push(style,pos.z*.007+pos.x*.17,curved);
    this.count++;
  }
  box(pos,w,h,d,o,c,style){
    this.batch('box',()=>new T.BoxGeometry(),pos,V(w,h,d),o,c,style);
  }
  rod(a,b,r,c,k=0,n=6,ratio=1){
    this.batch('rod'+n+'_'+ratio,()=>new T.CylinderGeometry(ratio*.5,.5,1,n),
      a.clone().lerp(b,.5),V(r*2,a.distanceTo(b),r*2),ladder(a,b),c,k,1);
  }
  strut(a,b,w,d,c,k=0){
    this.box(a.clone().lerp(b,.5),w,a.distanceTo(b),d,ladder(a,b),c,k);
  }
  hoop(r,w,z,c,k=0,count=240){
    const name='tire'+r+'_'+w;
    this.batch(name,()=>new T.TorusGeometry(r,w,7,count),V(0,R,z),unit,rotate(0),c,k);
  }
  finish(root,rig){
    const group=new T.Group();
    group.name=this.name;root.add(group);
    const mat=new T.ShaderMaterial({
      name:'Station alloy',vertexShader:vertex,fragmentShader:fragment,uniforms:rig.uniforms
    });
    for(const [tag,{g,m,color,use}] of this.groups.entries()){
      g.clearGroups();g.setAttribute('finish',new T.InstancedBufferAttribute(new Float32Array(use),3));
      const obj=new T.InstancedMesh(g,mat,m.length);
      obj.name=this.name+' '+tag;obj.receiveShadow=false;
      m.forEach((a,i)=>{obj.setMatrixAt(i,a);obj.setColorAt(i,color[i])});
      obj.computeBoundingSphere();
      group.add(obj);
    }
    return group;
  }
}

