import * as T from 'three';
import {X,Y,groundQuat} from '../../base/space.js';
import {outdoor} from './lining.js';
import {roofFinish} from './pottery.js';
import {contact} from './service.js';

// Actual overlapping pans, used only where a 12 mm course lip can be
// resolved. A patch carries 32 leaves of the tile schedule. The vertex
// offsets are in manufactured coordinates, before the roof slope.
const width=8,height=4;
const fields=['iAnchor','iPitch','iCut','iSpan','iFlashing'];
const limits=[4.84,7.26,10.15,13.4];
const sizes=[96,186,316,494];
const cross=[.0,.119,.317,.528,.671,.767,.87,.967,1.];
export function section(){
  const pos=[],index=[],cell=[];
  function mark(x,y,a,b,z,kind){
    pos.push(a,b,z);cell.push(x,y,kind);
  }
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const k=pos.length/3;
    for(let m=0;m<cross.length;m++){
      const u=cross[m];
      mark(i,j,u,0,0,0);mark(i,j,u,0,1,0);mark(i,j,u,1,1,0);
      if(m){
        // Lip and wearing face. At the lower edge the fired return
        // closes the tile all the way to the supporting waterproof plane.
        const a=k+3*(m-1);
        index.push(a,a+3,a+4,a,a+4,a+1,a+1,a+4,a+5,a+1,a+5,a+2);
      }
    }
    for(const side of [0,1]){
      const a=pos.length/3;
      mark(i,j,side,0,0,1);mark(i,j,side,1,0,1);
      mark(i,j,side,1,1,1);mark(i,j,side,0,1,1);
      if(side)index.push(a,a+1,a+2,a,a+2,a+3);
      else index.push(a,a+2,a+1,a,a+3,a+2);
    }
  }
  const geo=new T.InstancedBufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('course',new T.Float32BufferAttribute(cell,3));
  return geo;
}

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 course;
uniform float uClayRange;
attribute vec4 iAnchor;
attribute vec4 iPitch;
attribute vec4 iCut;
attribute vec4 iSpan;
attribute vec4 iFlashing;
flat varying vec4 vPitch;
flat varying vec4 vKind;
flat varying vec4 vLap;
varying vec3 vP;
varying vec3 vLocal;
varying float vFade;
vec3 turnTile(vec3 p){return p+2.*cross(iPitch.xyz,cross(iPitch.xyz,p)+iPitch.w*p);}
float variation(float x){
  vec3 p=fract(vec3(x,x,x)*vec3(.127,.192,.393));
  p+=dot(p,p.yzx+23.79);
  return fract((p.x+p.y)*p.z);
}
void main(){
  float kind=mod(iCut.w,8.);
  vLap=iFlashing;
  bool metal=kind>3.5,slate=kind>2.5;
  vec2 row=course.xy+iCut.xy;
  float tone=variation(dot(row,vec2(.272955,8.761))+iAnchor.w*5.73);
  float u=position.x,v=position.y;
  float shift=slate&&!metal?.5*mod(row.y,2.):.0;
  float x=(row.x+u-shift-.5)*iSpan.z;
  float y=(row.y+v)*iSpan.w;
  x+=(.5-u)*(metal?.0003:.00163);
  y=clamp(y,.0,iSpan.x);
  float clipWidth=mix(iCut.z,iSpan.y,y/iSpan.x);
  x=clamp(x,-clipWidth,clipWidth);
  float clay=.006+.012*(1.-smoothstep(.0,.313,u))+.021*smoothstep(.574,.822,u);
  float z=metal?.0035+.021*exp(-pow(abs(u-.967)*17.,2.)):slate?.0051:clay;
  z+=(metal?.0027:slate?.0098:.0141)*(1.-v);
  z+=tone*.00137;
  z*=position.z;
  vec3 plane=iAnchor.xyz+turnTile(vec3(x,y,0.));
  vec3 delta=cameraPosition-plane;
  float fade=1.-smoothstep(.681,1.,length(delta)/uClayRange);
  z=mix(-.004,z,fade);
  vLocal=vec3(x,y,z);vFade=fade;
  vKind=vec4(iCut.w,iSpan.zw,iAnchor.w);
  vPitch=iPitch;
  vec3 off=turnTile(vLocal);
  vP=iAnchor.xyz+off;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*((iAnchor.xyz-cameraPosition)+off),1.);
  #include <logdepthbuf_vertex>
}
`;

const fragment=/*glsl*/`
${outdoor}
uniform sampler2D uGrit;
uniform sampler2D uGritN;
uniform sampler2D uOxide;
${roofFinish}
flat varying vec4 vPitch;
flat varying vec4 vKind;
flat varying vec4 vLap;
varying vec3 vP;
varying vec3 vLocal;
varying float vFade;
vec3 surface(vec3 p){return p+2.*cross(vPitch.xyz,cross(vPitch.xyz,p)+vPitch.w*p);}
void main(){
  #include <logdepthbuf_fragment>
  vec3 geometric=normalize(cross(dFdx(vLocal),dFdy(vLocal)));
  vec3 base,normal;
  float occ,rough;
  panFinish(vLocal.xy,dFdx(vLocal.xy),dFdy(vLocal.xy),vKind.yz,mod(vKind.x,8.),vKind.w,
    geometric,vFade,base,normal,rough,occ);
  if(vKind.x>=8.){
    // Water runs down the pitch, deflecting around an upstand at the
    // corners. The width and coordinates are the physical flashing hem.
    float last=floor(vKind.x*.125)-1.;
    float centre=vLap.x;
    if(last>.5){
      float stepSize=-2.*vLap.x/last;
      centre+=stepSize*clamp(floor((vLocal.x-centre)/stepSize+.5),.0,last);
    }
    float side=abs(vLocal.x-centre)-vLap.y;
    float low=vLap.z-vLocal.y;
    float high=vLocal.y-vLap.w;
    float scope=length(max(vec2(side,max(low,high)),vec2(0.)));
    float mark=mottling(vLocal.xy*vec2(22.4,4.57)+vKind.w*73.);
    float pool=exp(-scope*10.63);
    float press=exp(-scope*48.71);
    float drip=exp(-abs(side-.023)*11.6-1.39*max(.0,low)-8.1*max(.0,high));
    float line=(.19+.69*mark)*max(drip,.61*pool);
    float dew=clamp(.642*line+.262*pool+uWet*.16,.0,1.);
    base*=1.-vFade*(.346*line+.147*pool+.173*press);
    base+=vec3(.009,.014,.007)*vFade*line;
    occ*=1.-vFade*(.406*pool+.195*press);
    rough=max(.183,rough-vFade*.139*dew);
  }
  vec3 N=surface(normal),U=groundUp(vP),L=dirLight(vP);
  vec3 V=normalize(cameraPosition-vP);
  float sky=solarAccess(estateCoords(vP),U,L)*cloudVisibility(vP,uAperture,uTime);
  float nl=max(.0,dot(N,L)),nv=max(.0,dot(N,V));
  float sun=nl>.0?sky*localSunVisibility(vP,surface(vec3(0.,0.,1.))):0.;
  float access=clamp(.464+.465*dot(N,U),.148,1.);
  vec3 ambient=uSkylight*access+uFlux*max(0.,dot(U,L))*.021*(1.-access);
  vec3 colour=base*(ambient*occ+uFlux*sun*nl/hPi);
  colour+=uFlux*sun*estimateSpecular(nl,nv,N,V,L,rough,vec3(.036));
  if(rough<.454){
    float fresnel=.042+.887*fifth(1.-nv);
    colour+=surveyReflection(vP,reflect(-V,N),rough)*fresnel*(.454-rough)*occ;
  }
  gl_FragColor=vec4(lightThroughAir(max(vec3(.0),colour),vP),1.);
}
`;

const delta=new T.Vector3();
const pose=new T.Quaternion(),axis=new T.Quaternion();
function roofFaces(e){
  const {a}=e;
  const {sw:w,sd:d,hip,rise,h}=a;
  const overhang=.592*rise/d;
  const peak=rise+overhang;
  const tile=a.tile;
  const panX=tile>3?.527:tile===3?.224:.213;
  const panY=tile>3?2.671:tile===3?.239:.325;
  const out=[];
  for(let side=0;side<4;side++){
    const end=side&1;
    if(end&&!hip)continue;
    const half=end?d*.5+.296:w*.5+.263;
    const line=end?w*.5+.263:.5*d+.296;
    const reach=end?hip+.263:.5*d+.296;
    const taper=end?0:hip?w*.5-hip:half;
    const slant=Math.hypot(reach,peak);
    const shift=Math.atan2(reach,peak);
    groundQuat(a.x,pose).multiply(axis.setFromAxisAngle(Y,a.yaw+side*Math.PI*.5));
    const start=new T.Vector3(0,h+.128-overhang,line).applyQuaternion(pose).add(e.origin);
    const pitch=pose.clone().multiply(axis.setFromAxisAngle(X,-shift));
    const normal=new T.Vector3(0,0,1).applyQuaternion(pitch);
    const span=Math.ceil(slant/panY);
    const py=slant/span;
    const face={normal,start,pitch,units:[]};
    const [countCut,...lap]=contact(e,side);
    const radius=.5*Math.hypot(width*panX+.13,height*py)+.12;
    for(let j=0;j<span;j+=height){
      const across=half+(taper-half)*j/span;
      const count=Math.ceil(across/panX)+1;
      for(let i=-count;i<count+2;i+=width){
        const x=(i+.5*width-.874)*panX,y=(j+height*.5)*py;
        const position=new T.Vector3(x,y,0).applyQuaternion(pitch).add(start);
        const data=new Float32Array([...start,a.seed,...pitch,i,j,half,tile+8*countCut,slant,taper,panX,py,...lap]);
        face.units.push({position,data,radius,d:0});
      }
    }
    out.push(face);
  }
  return out;
}

export function tiling(group,uniforms,depot,packet,stats){
  const u={...uniforms,uClayRange:{value:limits[2]},
    uGrit:{value:depot.field.texture('limestone')},uGritN:{value:depot.field.texture('limestone','n')},
    uOxide:{value:depot.field.texture('corten')}};
  const material=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,
    name:'Roof · slate, zinc and clay'});
  const cap=sizes[depot.compact?0:3];
  const tile=packet(group,'Overlapping pans',cap,section(),material,null,fields);
  const prior=new T.Vector3(Infinity,0,0),work=[];
  let quality=-1;
  return function update(eye,q,rank,local){
    if(q===quality&&prior.distanceToSquared(eye)<.671*.671)return;
    quality=q;prior.copy(eye);
    const reach=limits[q];
    work.length=0;
    for(const e of rank){
      const {a}=e;
      if(!a.rise||e.distance>(reach+4.)**2)continue;
      if(Math.abs(local.y-a.level-a.h-.5*a.rise)>reach+.5*a.rise+4.2)continue;
      const faces=e.pans??(e.pans=roofFaces(e));
      for(const f of faces){
        if(delta.subVectors(eye,f.start).dot(f.normal)<-.76)continue;
        for(const row of f.units){
          const d=Math.max(0,eye.distanceTo(row.position)-row.radius);
          if(d<reach+.754){row.d=d;work.push(row)}
        }
      }
    }
    const n=tile.n=Math.min(work.length,cap,sizes[q]);
    const data=tile.mesh.geometry.attributes.iAnchor.data.array;
    if(n<work.length)work.sort((a,b)=>a.d-b.d);
    u.uClayRange.value=n&&work.length>n?Math.min(reach,Math.max(.001,work[n].d-.703)):reach;
    for(let i=0;i<n;i++)data.set(work[i].data,i*fields.length*4);
    tile.flush();
    stats.layers={near:n,patches:work.length,reach:u.uClayRange.value};
  };
}
