import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {TAU,groundQuat,tangentAt,upAt,smooth,mix} from '../base/space.js';
import {airGLSL} from '../land/haze.js';
import {shadowGLSL} from '../light/blocks.js';
import {S,H,Z,half,deep,water,here} from './site.js';
import {jets,elevation,outlets,nozzle,lip,duration,pressure,stream,reach} from './hydraulics.js';

const pivot=[-.53,.529,0];
function turn(k,m,y0,y1,r0,r1=r0,flute=0,count=5){
  const h=y1-y0,dr=r1-r0;
  k.grid(m,64,count,(u,v)=>{
    const a=TAU*u,c=Math.cos(a),s=Math.sin(a),b=Math.sin(v*Math.PI);
    const g=flute*(.5+.5*Math.cos(8*a));
    const r=mix(r0,r1,v)+b*g;
    const az=-4*flute*Math.sin(8*a)*b;
    const slope=(dr+Math.PI*Math.cos(v*Math.PI)*g)/h;
    const scale=1/Math.hypot(1,az/r,slope);
    return [[r*s,mix(y0,y1,v),r*c],[(s-az/r*c)*scale,-slope*scale,(c+az/r*s)*scale],[u*TAU*r0,v*h]];
  },{xs:4,ys:count});
}
export function fountain(k){
  const p=k.p;
  k.circle(0,0,.649,-.23,1.19);
  turn(k,p.cobalt,deep,-.002,.592,.592,0,2);
  turn(k,p.jade,-.003,.041,.592,.57);
  turn(k,p.etched,.039,.106,.573,.471);
  turn(k,p.patina,.105,.488,.472,.268,.073,9);
  turn(k,p.oxide,.487,.613,.267,.442,.051);
  turn(k,p.bronze,.608,.641,.44,.458);
  turn(k,p.etched,.64,.687,.458,.421);
  turn(k,p.patina,.682,.797,.424,.291);
  turn(k,p.oxide,.794,.858,.296,.061,.031);
  k.orb(p.brass,0,.865,0,.099,{seg:22,rows:9});
  k.detail(1,()=>{
    k.ring(p.brass,0,.102,0,.467,.016,{seg:64,cross:6,rot:[half,0,0]});
    k.ring(p.brass,0,.498,0,.284,.022,{seg:64,cross:7,rot:[half,0,0]});
    k.ring(p.polished,0,.648,0,.452,.012,{seg:64,cross:6,rot:[half,0,0]});
    k.ring(p.green2,0,.813,0,.246,.014,{seg:48,cross:7,rot:[half,0,0]});
    for(const {a} of outlets){
      k.frame(0,0,0,half-a,()=>{
        // Hooded opal inspection slots illuminate the mixing chamber
        // perimeter from immediately above the operating waterline.
        k.box(p.bronze,0,.013,.588,.156,.063,.033);
        k.box(p.etched,0,.042,.599,.176,.015,.058);
        k.box(p.lamp,0,.008,.607,.129,.024,.012,{faces:2});
        const xx=Math.cos(elevation),yy=Math.sin(elevation);
        const point=t=>[0,nozzle-yy*t,lip-xx*t];
        const tube=(m,r,s,t,g)=>k.rod(m,point(s),point(t),r,{seg:14,open:g===1,taper:g});
        // Bronze swan-neck returns and removable threaded screens.
        k.tube(p.etched,[[0,.495,.22],[0,.533,.306],[0,.571,.396],[0,.61,.451],point(.08)],.048,{segs:8,seg:10});
        tube(p.bronze,.065,.127,.174,.96);
        tube(p.brass,.042,.109,.149,1.35);
        tube(p.polished,.039,0,.114,1.1);
        tube(p.bronze,.029,-.0008,.007,.98);
        tube(p.shadow,.022,-.0014,.001,.99);
        k.detail(2,()=>{
          tube(p.etched,.048,.025,.053,1);
          tube(p.brass,.051,.038,.044,1);
          for(const d of [-1,1])k.rod(p.brass,[d*.049,.575,.414],[d*.049,.593,.434],.012,{seg:6});
          // Bronze crush washer and flush hex-head bolts for lifting
          // the domed crown. The bolts bear normal to its sloping face.
          k.rod(p.bronze,[0,.715,.374],[0,.725,.383],.023,{seg:12});
          k.rod(p.brass,[0,.721,.38],[0,.729,.387],.015,{seg:6});
          for(const d of [-1,1]){
            k.rod(p.bronze,[.066*d,.048,.605],[.066*d,.053,.605],.008,{seg:8});
            k.box(p.shadow,.066*d,.0533,.605,.011,.0012,.0017);
          }
        });
      });
    }
    for(const {a} of outlets)k.frame(0,0,0,a+Math.PI/8,()=>{
      k.tube(p.etched,[[0,.109,.472],[0,.156,.481],[0,.261,.464],[0,.385,.403],[0,.499,.281]],.012,{segs:8,seg:6});
      k.tube(p.brass,[[0,.812,.256],[0,.841,.201],[0,.854,.136],[0,.856,.07]],.007,{segs:5,seg:5});
      k.orb(p.brass,0,.16,.479,.021,{seg:8,rows:5});
    });
  });
  k.frame(0,0,0,-half,()=>{
    k.rod(p.patina,[0,.439,.234],[0,.44,.507],.136,{seg:20,taper:.786});
    k.rod(p.etched,[0,.445,.49],[0,.445,.516],.114,{seg:28});
    k.rod(p.green2,[0,.454,.512],[0,.454,.523],.094,{seg:22});
    k.rod(p.polished,[0,.529,.496],[0,.529,.553],.052,{seg:20});
    k.rod(p.bronze,[0,.529,.545],[0,.529,.561],.026,{seg:6});
    k.detail(2,()=>{
      k.ring(p.brass,0,.454,.525,.093,.005,{seg:22,cross:5});
      for(const s of [-1,1])k.rod(p.brass,[s*.064,.448,.518],[s*.064,.448,.535],.008,{seg:6});
      k.ring(p.etched,0,.453,.524,.052,.004,{seg:24,cross:6,arc:Math.PI});
    });
  });
}

const jetVS=/*glsl*/`
attribute vec2 velocity;
uniform float uTime;
varying vec3 vDrop,vNormal;
varying vec2 vHead;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  float age=velocity.x;
  float radius=velocity.y;
  float phase=uTime-age;
  float ripple=.041*sin(phase*127.+age*16.)+.052*cos(phase*211.+normal.z*3.);
  vHead=vec2(phase,ripple);vNormal=normal;
  vDrop=position+normal*radius*(1.+ripple*(.31+age*2.63));
  gl_Position=projectionMatrix*viewMatrix*vec4(vDrop,1.);
  #include <logdepthbuf_vertex>
}`;
const jetFS=/*glsl*/`
varying vec3 vDrop,vNormal;
varying vec2 vHead;
uniform samplerCube uMews;
uniform vec3 uMewsCenter;
uniform float uMewsWeight,uYardSun;
`+airGLSL+shadowGLSL+/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec3 up=groundUp(vDrop);
  // The departure phase travels with the parcel. Small capillary
  // ridges break a long specular line without displacing the stream axis.
  float phase=vHead.x;
  float gain=1.-smoothstep(.005,.011,fwidth(phase));
  float ridge=(sin(273.*phase+4.6*vNormal.x)+.64*cos(437.*phase-3.5*vNormal.z))*gain;
  vec3 n=normalize(vNormal+up*(vHead.y*.97+.056*ridge)+vec3(.024*ridge,0.,-.027*ridge));
  vec3 e=normalize(cameraPosition-vDrop);
  float c=min(1.,abs(dot(e,n)));
  vec3 r=reflect(-e,n);
  float weight=uMewsWeight*(1.-smoothstep(6.,28.,distance(vDrop,uMewsCenter)));
  float f=.0204+.9796*pow(1.-c,5.);
  vec3 ambient=uSkylight*vec3(.894,.948,1.)+uNight*vec3(.074,.049,.033);
  vec3 spec=ambient,under=ambient*.143;
  if(weight>.0001){
    vec3 bent=refract(-e,n,1./1.333);
    vec3 roundTrip=normalize(mix(-e,bent,.839)-.378*n);
    spec=mix(spec,textureLod(uMews,r,.648).rgb,weight);
    under=mix(under,textureLod(uMews,roundTrip,1.217).rgb,weight);
  }
  float glare=pow(max(.0,dot(r,dirLight(vDrop))),287.);
  vec3 color=mix(under,spec,f)+ambient*(.044+.82*abs(vHead.y)+.023*abs(ridge));
  if(glare>.001)color+=uFlux*uYardSun*shadowVisibility(vDrop,n)*glare*2.54;
  gl_FragColor=vec4(lightThroughAir(color,vDrop),.561+.271*f+.058*c);
}`;

function flows(k,impact){
  const rows=29,cols=9,N=jets*(rows+1)*(cols+1);
  const position=new T.BufferAttribute(new Float32Array(N*3),3);
  const normal=new T.BufferAttribute(new Float32Array(N*3),3);
  const velocity=new T.BufferAttribute(new Float32Array(N*2),2);
  const edge=Array.from({length:cols+1},(_,i)=>[Math.cos(TAU*i/cols),Math.sin(TAU*i/cols)]);
  const idx=[];
  for(let i=0;i<jets;i++)for(let j=1;j<=rows;j++)for(let l=1;l<=cols;l++){
    const q=(i*(rows+1)+j)*(cols+1)+l;
    idx.push(q-cols-2,q-cols-1,q,q-cols-2,q,q-1);
  }
  const g=new T.BufferGeometry();g.setIndex(idx);
  for(const [key,attr] of Object.entries({position,normal,velocity}))g.setAttribute(key,attr.setUsage(T.DynamicDrawUsage));
  g.boundingSphere=new T.Sphere(here(0,.53,0),2.61);
  const uniforms={...k.app.quay.light.u};
  const m=new T.ShaderMaterial({name:'Spring movements',uniforms,vertexShader:jetVS,fragmentShader:jetFS,transparent:true,depthWrite:false});
  const lines=new T.Mesh(g,m);lines.name='Sun wheel • returning water';k.out.add(lines);
  const u=new T.Vector3(),v=new T.Vector3(),tangent=new T.Vector3(),N0=upAt(S),X=tangentAt(S);
  const o=here(0,0,0),point=new T.Vector3();
  const temp={};let prev=-2;
  function update(age,visible){
    lines.visible=visible;
    if(!visible||age===prev)return;
    prev=age;
    let index=0;
    for(let i=0;i<jets;i++){
      const outlet=outlets[i],time=reach(i,age);
      for(let j=0;j<=rows;j++){
        const t=time*j/rows,w=pressure(i,age-t);
        const {x,y,z,dx,dy,dz,width}=stream(i,w,t,temp);
        point.copy(o).addScaledVector(X,x).addScaledVector(N0,y+x*x/5120);point.z+=z;
        tangent.set(dx*X.x+dy*N0.x,dx*X.y+dy*N0.y,dz).normalize();
        u.set(X.x*outlet.z,X.y*outlet.z,-outlet.x);
        v.crossVectors(tangent,u).normalize();u.crossVectors(v,tangent);
        for(let l=0;l<=cols;l++){
          const [c,s]=edge[l];
          normal.setXYZ(index,u.x*c+v.x*s,u.y*c+v.y*s,u.z*c+v.z*s);
          position.setXYZ(index,point.x,point.y,point.z);
          velocity.setXY(index,t,width);index++;
        }
        if(j===rows){
          const vec=impact[i];
          vec[0]=S+x;vec[1]=H+water;vec[2]=Z+z;vec[3]=w;
        }
      }
    }
    position.needsUpdate=normal.needsUpdate=velocity.needsUpdate=true;
  }
  update(-1,true);
  return {update,lines};
}

function lever(k){
  // Horizontal hinge, pulled down and outwards. At full stroke it stays
  // inside the plinth reveal rather than cutting through the visitor.
  const shaft=new T.CylinderGeometry(.013,.019,.193,11).translate(0,-.089,0);
  const handle=new T.CylinderGeometry(.027,.027,.184,13).rotateZ(half).translate(0,-.174,0);
  const ends=[-1,1].map(s=>new T.SphereGeometry(.027,12,8).translate(s*.09,-.174,0));
  const geo=mergeGeometries([shaft,handle,...ends]);
  const mat=k.app.depot.surface('steel',{color:0xffcf81,metalness:.78,roughness:.43,normalScale:.21});
  const grip=new T.Mesh(geo,mat);grip.name='Spill cam • pull once';
  const base=new T.Group();base.position.copy(here(...pivot));groundQuat(S+pivot[0],base.quaternion);base.rotateY(-half);
  base.add(grip);k.out.add(base);grip.castShadow=grip.receiveShadow=true;
  return grip;
}

export function springs(k){
  const grip=lever(k),app=k.app;
  const impact=outlets.map(()=>[S,H+water,Z,.24]);
  const flow=flows(k,impact);
  let age=-1,rate=.24;
  const centre=here(-.617,.397,0);
  app.actions.add({id:'springwheel',fixed:true,label:'Pull the spring lever',point:centre,
    reach:2.08,radius:.245,enabled:user=>age<0&&user.p.x<S-.471,
    use(){age=0;app.sound?.play('latch',centre,.35)}});
  function update(dt,visible){
    if(age>=0){
      age+=dt;
      if(age>=duration){app.sound?.play('latch',centre,.21);age=-1}
    }
    const open=age<0?0:smooth(0,.317,age)-smooth(duration-.46,duration,age);
    grip.rotation.x=-.426-.584*open;grip.visible=visible;
    flow.update(age,visible||age>=0);
    flow.lines.visible=visible;
    rate=0;
    for(const hit of impact)rate+=hit[3]/jets;
  }
  return {update,impact,grip,lines:flow.lines,get flow(){return rate},get age(){return age}};
}
