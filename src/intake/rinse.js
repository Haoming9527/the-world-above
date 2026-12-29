import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {S,here,origin,signs,half} from './works.js';
import {rng,upAt,smooth,TAU} from '../base/space.js';
import {airGLSL} from '../land/haze.js';
import {shadowGLSL} from '../light/blocks.js';
import {plaque,lettering} from './inscriptions.js';

import {exit,water,z0,offset,drift,jet,jetTime} from './hydraulics.js';

const west=-offset;
const valveY=1.185,valveZ=7.698;

export function galleryReturns(k){
  const p=k.p;
  k.detail(1,()=>{
    for(const x of [west,-west]){
      k.block(x,7.683,1.027,1.217,0,2.44);
      k.box(p.cut,x,.141,7.741,.914,.277,.892,{step:.237});
      k.box(p.cream,x,.306,7.741,.934,.089,.921,{step:.244});
      k.rod(p.green2,[x,.335,valveZ],[x,.674,valveZ],.286,{seg:22,taper:.715});
      k.rod(p.green,[x,.605,valveZ],[x,1.793,valveZ],.171,{seg:24});
      for(const y of [.671,1.494]){
        k.rod(p.green2,[x,y-.038,valveZ],[x,y+.041,valveZ],.224,{seg:20});
        k.rod(p.bronze,[x,y-.009,valveZ],[x,y+.008,valveZ],.228,{seg:20});
      }
      // A bypass line remains open when the lever is parked.
      k.rod(p.green2,[x,.929,valveZ],[x,1.395,valveZ],.209,{seg:20});
      k.rod(p.green2,[x,valveY,valveZ],[x,valveY,8.001],.142,{seg:16});
      k.rod(p.brass,[x,valveY,7.986],[x,valveY,8.023],.157,{seg:36});
      k.box(p.green2,x,1.779,8.061,.417,.088,.471);
      k.box(p.lamp,x,1.717,8.144,.286,.039,.15);
      k.box(p.brass,x,1.723,8.296,.44,.093,.032);
      k.rod(p.steel,[x,valveY,8.022],[x,valveY,8.127],.048,{seg:12});
      if(x<0){
        k.frame(x,1.721,8.315,Math.PI,()=>lettering(k,'wash',0,0,0,.401,.049));
        k.ring(p.bronze,x,valveY,8.028,.137,.011,{seg:42,cross:7});
        for(let j=0;j<8;j++){
          const a=j*TAU/8,x0=x+.114*Math.cos(a),y=valveY+.114*Math.sin(a);
          k.rod(p.zinc,[x0,y,8.019],[x0,y,8.051],.014,{seg:6});
        }
      }
      if(x>0){
        k.rod(p.bronze,[x,valveY,8.124],[x,valveY,8.162],.071,{seg:6});
        k.frame(x,.709,8.061,Math.PI,()=>plaque(k,'water',0,0,0,.512,.249));
        k.box(p.green2,x,.529,7.989,.103,.341,.12);
      }
      const curve=[[x,1.749,valveZ],[x,1.898,valveZ],[x,2.079,7.654],
        [x,2.205,7.495],[x,2.231,7.32],[x,2.231,6.469],[x,2.173,6.267],
        [x,2.075,6.13],[x,1.912,z0],[x,1.761,z0]];
      k.tube(p.green,curve,.169,{seg:18,segs:26});
      for(const z of [6.607,7.197]){
        k.rod(p.bronze,[x,2.231,z-.044],[x,2.231,z+.044],.207,{seg:18});
        k.rod(p.brass,[x,2.231,z-.015],[x,2.231,z+.015],.212,{seg:18});
      }
      k.rod(p.green2,[x,1.621,z0],[x,1.816,z0],.119,{seg:20,taper:1.521});
      k.rod(p.brass,[x,exit,z0],[x,1.653,z0],.086,{seg:20,taper:1.52});
      k.rod(p.bronze,[x,exit-.009,z0],[x,exit+.039,z0],.117,{seg:22});
      k.rod(p.iron,[x,exit-.017,z0],[x,exit+.006,z0],.068,{seg:18});
      k.detail(2,()=>{
        for(let j=0;j<8;j++){
          const c=Math.cos(j*TAU/8),s=Math.sin(j*TAU/8);
          for(const y of [.671,1.494]){
            k.rod(p.zinc,[x+.196*c,y-.056,valveZ+.196*s],[x+.196*c,y+.061,valveZ+.196*s],.014,{seg:6});
          }
        }
        k.tube(p.brass,[[x+.115,1.041,valveZ],[x+.241,1.041,valveZ],[x+.275,1.116,valveZ],
          [x+.275,1.68,valveZ],[x+.216,1.727,valveZ],[x+.112,1.727,valveZ]],.021,{seg:7,segs:15});
        k.rod(p.green2,[x+.28,1.203,valveZ],[x+.28,1.283,valveZ],.046,{seg:10});
      });
    }
  });
  k.shot('spill',-5.238,0,7.796,-2.707,1.328,6.489);
  k.shot('returnValve',-2.65,0,9.903,-2.65,1.262,7.863);
}

function streamGeometry(){
  const pos=[],chart=[],indices=[];
  const rows=32,cols=16;
  for(const s of signs){
    let first=pos.length/3;
    for(let j=0;j<=rows;j++){
      const t=jetTime*j/rows;
      const {x,y,speed}=jet(t);
      const pt=here(x+s*offset,y,z0);
      for(let i=0;i<=cols;i++){
        pos.push(pt.x,pt.y,pt.z);
        chart.push(s*speed,t,Math.cos(i*TAU/cols),Math.sin(i*TAU/cols));
        const q=first+j*(cols+1)+i;
        if(j&&i)indices.push(q-cols-2,q-cols-1,q,q-cols-2,q,q-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('flow',new T.Float32BufferAttribute(chart,4));g.setIndex(indices);
  return g;
}
const vs=/*glsl*/`
attribute vec4 flow;
uniform float uTime,uAge;
varying vec3 vWet,vN;
varying vec2 vSt;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  // At fixed discharge, cross section falls inversely with speed.
  float v=abs(flow.x);
  float t=uTime-flow.y;
  float ripple=sin(117.*t+flow.z)*.028+cos(58.*t-3.*flow.w)*.049;
  float age=uAge-flow.y;
  float open=smoothstep(.285,.893,age)-smoothstep(9.475,10.28,age);
  float r0=flow.x>.0?.026:.014+.043*open;
  float r=r0*sqrt(1.13/v)*(1.+ripple);
  vec2 a=normalize(vec2(2560.-position.y,position.x));
  vN=vec3(flow.z*a,flow.w);
  vWet=position+r*vN;
  vSt=vec2(t,ripple);
  gl_Position=projectionMatrix*viewMatrix*vec4(vWet,1.);
  #include <logdepthbuf_vertex>
}`;
const fs=/*glsl*/`
varying vec3 vWet,vN;
varying vec2 vSt;
uniform samplerCube uMews;
uniform float uMewsWeight;
uniform vec3 uMewsCenter;
`+airGLSL+shadowGLSL+/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec3 e=normalize(cameraPosition-vWet);
  vec3 n=normalize(vN+groundUp(vWet)*vSt.y*3.84);
  float fresnel=.0204+.9796*pow(1.-min(1.,abs(dot(n,e))),5.);
  float white=.064+.76*abs(vSt.y)+.046*sin(vSt.x*379.+dot(vN,vec3(3.,19.,7.)));
  float weight=uMewsWeight*(1.-smoothstep(5.,29.,distance(vWet,uMewsCenter)));
  vec3 glow=uSkylight*vec3(.932,.962,.981)+vec3(.091,.061,.037)*uNight;
  vec3 spec=glow,behind=glow*.159;
  if(weight>.0001){
    vec3 back=refract(-e,n,1./1.333);
    // Approximate a second bend at the back of a cylindrical column.
    vec3 up=groundUp(vWet);
    vec3 chord=normalize(back-up*dot(up,back));
    vec3 farN=reflect(n,chord);
    vec3 through=refract(back,-farN,1.333);
    spec=mix(spec,textureLod(uMews,reflect(-e,n),.78).rgb,weight);
    behind=mix(behind,textureLod(uMews,through,1.06).rgb,weight);
  }
  vec3 h=normalize(dirLight(vWet)+e);
  vec3 c=mix(behind,spec,min(1.,1.6*fresnel))+glow*white;
  c+=uFlux*shadowVisibility(vWet,n)*pow(max(.0,dot(n,h)),64.);
  gl_FragColor=vec4(lightThroughAir(c,vWet),min(.923,.619+white+fresnel));
}`;

// Individual beads shed from the crown at the base of either jet. Their
// travel is short enough to use a constant radial acceleration here.
function spray(app,pressure){
  const g=new T.BufferGeometry();
  const pos=[],attributes=[],random=rng(6142118);
  for(const side of signs){
    const p=here(side*offset+drift,water,z0);
    for(let i=0;i<137;i++){
      pos.push(...p.toArray());
      attributes.push(side*random(.12,1),random(0,TAU),random(.41,1.381),random());
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('bead',new T.Float32BufferAttribute(attributes,4));
  g.computeBoundingSphere();g.boundingSphere.radius+=.44;
  const view=new T.Vector4(),size={value:900};
  const m=new T.ShaderMaterial({
    uniforms:{...app.rig.uniforms,uPlume:pressure,uFrame:size},
    transparent:true,depthWrite:false,
    vertexShader:/*glsl*/`
      attribute vec4 bead;
      uniform float uTime,uPlume,uFrame;
      varying float vDensity,vSpark;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        float spread=bead.x<0.?mix(.417,1.,uPlume):.618;
        float launch=bead.z*spread;
        float age=fract(bead.w+4.18*uTime/launch);
        float t=age*launch*(2./9.80665);
        vec3 vertical=normalize(vec3(-position.x,2560.-position.y,.0));
        vec3 sideways=vec3(vertical.y,-vertical.x,0.);
        vec3 radial=sin(bead.y)*sideways+cos(bead.y)*vec3(0.,0.,1.);
        vec3 p=position+vertical*(t*(launch-4.903325*t)+.007)
              +radial*spread*(.027+t*(.084+.874*abs(bead.x)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        float d=.005*bead.w+.002;
        float diameter=abs(.5*uFrame*projectionMatrix[1][1]*d/gl_Position.w);
        gl_PointSize=clamp(diameter,1.,5.);
        vDensity=min(1.,diameter*diameter)*sin(3.14159265*age)*spread;
        vSpark=pow(max(.0,sin(bead.y*11.+age*9.)),7.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:/*glsl*/`
      varying float vDensity,vSpark;
      uniform vec3 uSkylight;
      uniform float uNight;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float coverage=1.-smoothstep(.179,.5,distance(gl_PointCoord,vec2(.5)));
        vec3 c=(uSkylight+.057*uNight)*(.464+1.231*vSpark);
        gl_FragColor=vec4(c,coverage*vDensity);
      }
    `
  });
  const drops=new T.Points(g,m);
  drops.name='Cistern • splash crown';
  drops.renderOrder=3;
  drops.onBeforeRender=renderer=>{size.value=renderer.getCurrentViewport(view).w};
  return drops;
}

function lever(){
  const coords=[];
  for(const [g,x,y,z,c] of [
    [new T.CylinderGeometry(.014,.026,.381,12),0,.187,0,0xb68656],
    [new T.CylinderGeometry(.073,.072,.063,36).rotateX(half),0,0,0,0xc1a574],
    [new T.CylinderGeometry(.047,.047,.022,6).rotateX(half),0,0,.039,0x805135],
    [new T.CylinderGeometry(.023,.023,.014,16).rotateX(half),0,0,.054,0xc99643],
    [new T.TorusGeometry(.071,.007,8,36),0,0,.033,0x86572e],
    [new T.CylinderGeometry(.037,.034,.147,24),0,.344,0,0xa03219],
    [new T.SphereGeometry(.036,12,6),0,.418,0,0x923119],
    [new T.SphereGeometry(.036,12,6),0,.276,0,0xb03e22],
  ]){
    const tint=new T.Color(c),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    coords.push(g.translate(x,y,z));
  }
  return new T.Mesh(mergeGeometries(coords),new T.MeshStandardMaterial({roughness:.41,metalness:.381,vertexColors:true}));
}

export function rinse(k,basin){
  const {app}=k;
  const frame=origin(west,valveY,8.144);
  const handle=frame.align(lever());
  handle.castShadow=handle.receiveShadow=true;
  const uFlush={value:0},uAge={value:12},uPlume={value:0};
  const beads=spray(app,uPlume);
  const {uMews,uMewsCenter,uMewsWeight}=app.quay.light.u;
  const flow=new T.Mesh(streamGeometry(),new T.ShaderMaterial({
    uniforms:{...app.rig.uniforms,...app.shadows.uniforms,uAge,uMews,uMewsWeight,uMewsCenter},vertexShader:vs,fragmentShader:fs,
    transparent:true,depthWrite:false,
  }));
  flow.name='Intake bypasses • the clear return';
  flow.renderOrder=2;handle.name='Wash valve • ten second spring return';k.out.add(flow,handle,beads);
  let age=Infinity;
  const grip=here(west-.17,valveY+.252,8.144);
  app.actions.add({id:'wash-line',label:'Open the wash valve',point:grip,reach:2.071,radius:.264,
    enabled:({p})=>p.z>grip.z+.081&&age>10.5,
    use:()=>{age=0},sound:'latch',
    inspect:{eye:here(-4.267,1.686,8.575),target:here(-2.633,1.234,7.179),
      up:upAt(S-4.267),vertical:62,horizontal:75,turn:.691,lean:.521,back:'Step back'},
  });
  function update(dt,near){
    const prior=age;
    age+=dt;
    if(prior<9.65&&age>=9.65)app.sound?.play('latch',grip,.63);
    const f=smooth(0,.528,age)-smooth(9.1,9.84,age);
    handle.visible=flow.visible=near;
    beads.visible=near&&app.camera.position.distanceToSquared(grip)<13**2;
    handle.quaternion.copy(frame.q);
    handle.rotateZ(.629-1.606*f);
    const openness=t=>smooth(.285,.893,t)-smooth(9.475,10.28,t);
    uAge.value=Math.min(12,age);
    uFlush.value=openness(age);
    uPlume.value=openness(age-jetTime);
    basin.u.recirculate.value=.391+1.248*uPlume.value;
  }
  return {update,flow,handle,uFlush,uPlume};
}
