import * as T from 'three';
import {rng,TAU,upAt,tangentAt} from '../base/space.js';
import {S,here,water} from './site.js';
import {airGLSL} from '../land/haze.js';

// A fraction of the entrained liquid breaks away from the impact crown.
// Fine droplets fly for 60–300 ms and leave the image when they return to
// the surface. The parent jet is the origin and the amount of spray follows
// its arriving discharge, including the flight time from the nozzle.
const vertex=/*glsl*/`
attribute vec3 ejection;
uniform vec3 up,tangent,jet[8],origin;
uniform float uTime,px;
varying float vSeed,vAge;
varying vec3 vDrop;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  int i=int(ejection.z);
  vec3 wet=jet[i];
  float vertical=ejection.x*(.688+.444*wet.z);
  float age=fract(position.z+uTime*4.9033/vertical);
  float t=age*vertical*.203945;
  vec2 direction=position.xy;
  vec2 p=wet.xy+direction*(ejection.y+t*.57*vertical);
  float h=.003+t*(vertical-t*4.9033)+.5*p.x*p.x/2560.;
  vDrop=origin+up*h+tangent*p.x+vec3(0.,0.,p.y);
  vAge=age;vSeed=position.z;
  gl_Position=projectionMatrix*viewMatrix*vec4(vDrop,1.);
  gl_PointSize=clamp(px*(.0012+.0041*position.z)*(.73+.486*wet.z)/max(.02,gl_Position.w),.81,22.);
  #include <logdepthbuf_vertex>
}`;
const fragment=/*glsl*/`
varying float vSeed,vAge;
varying vec3 vDrop;
`+airGLSL+/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=2.*gl_PointCoord-1.;
  float a=(1.-smoothstep(.44,1.,dot(p,p)))*(.52+.39*sin(vAge*3.1415926));
  vec3 gloss=.67*uSkylight+uFlux*.12*(.52+.48*cos(vSeed*31.+vAge*11.));
  gl_FragColor=vec4(lightThroughAir(gloss,vDrop),a);
}`;
export function spray(k,jet){
  const random=rng(6130),uv=[],launch=[];
  for(let i=0;i<8;i++){
    for(let j=0;j<47;j++){
      const a=random(0,TAU);
      uv.push(Math.cos(a),Math.sin(a),random());
      launch.push(random(.39,1.656),random(.002,.05),i);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(uv,3));
  g.setAttribute('ejection',new T.Float32BufferAttribute(launch,3));
  const origin=here(0,water,0);
  g.boundingSphere=new T.Sphere(origin,2.72);
  const u={...k.app.rig.uniforms,jet,origin:{value:origin},px:{value:860},
           up:{value:upAt(S)},tangent:{value:tangentAt(S)}};
  const m=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false});
  const points=new T.Points(g,m);
  points.name='Broken crest';
  k.out.add(points);
  return camera=>{
    points.visible=camera.position.distanceToSquared(origin)<12.6**2;
    if(points.visible)u.px.value=.5*k.app.renderer.domElement.height*camera.projectionMatrix.elements[5];
  };
}
