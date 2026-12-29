// A small ballistic component where the free surface actually breaks.
// Working in metres and seconds keeps spray speed and flight height
// consistent with the current vessel rather than the screen or camera.
import * as T from 'three';
import { rng } from '../base/space.js';
import { airGLSL } from '../land/haze.js';
import { cloudShadowGLSL } from '../clouds/index.js';
import { shadowGLSL } from '../light/blocks.js';

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 jet;
attribute vec3 scatter;
uniform vec4 fWash;
uniform vec3 fDemi;
uniform float fPixels;
varying vec3 vLocation;
varying float vLight;
varying float vWeight;
void main(){
  float speed=fWash.y;
  float thrown=smoothstep(3.2,11.7,speed);
  float g=9.816;
  bool aft=jet.w<.672;
  float vy=aft?.81+2.426*jet.y:.708+1.28*jet.y;
  // A parcel is renewed under the surface at the end of its fixed clock.
  // At lower speeds it spends more of this interval below the waterline.
  float period=2.*vy/g;
  float age=period*fract(fWash.x/period+jet.z);
  float h=vy*thrown*age-.5*g*age*age;
  float side=jet.x>.5?1.:-1.;
  vec3 p;
  if(aft){
    float x=-.5*fWash.z+.206*scatter.y-speed*age*(.73+.74*scatter.x);
    float z=fDemi.x+(fract(2.*jet.x)-.5)*(1.03+age*3.874);
    p=vec3(x,h-.019,side*z);
  }else{
    float run=.497+scatter.y*fDemi.z*.741;
    float station=1.-run/fDemi.z;
    float lip=fDemi.x+fDemi.y*(1.-.974*station*station);
    float x=.5*fWash.z-run-speed*age*(.728+.226*scatter.x);
    float z=lip+.037+speed*age*(.36-.185*scatter.y+.123*scatter.x);
    p=vec3(x,h+.002,side*z);
  }
  vec4 q=modelViewMatrix*vec4(p,1.);
  float size=(aft?.0087:.0067)*(1.+2.19*scatter.z)*(.68+.32*jet.y);
  float pixels=size*fPixels*projectionMatrix[1][1]/max(.05,-q.z);
  vLocation=(modelMatrix*vec4(p,1.)).xyz;
  vLight=.58+.42*scatter.y;
  vWeight=.884*fWash.w*thrown*smoothstep(-.004,.062,h)*min(1.,pixels*pixels);
  gl_PointSize=clamp(pixels,1.,12.);
  gl_Position=projectionMatrix*q;
  #include <logdepthbuf_vertex>
}
`;

const fragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${cloudShadowGLSL}
${shadowGLSL}
varying vec3 vLocation;
varying float vLight;
varying float vWeight;
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=gl_PointCoord*2.-1.;
  float cover=vWeight*(1.-smoothstep(.18,1.,dot(p,p)));
  if(cover<.132)discard;
  vec3 up=groundUp(vLocation),sun=dirLight(vLocation);
  float light=shadowVisibility(vLocation,up)*cloudVisibility(vLocation,uAperture,uTime);
  vec3 c=vec3(.69,.735,.746)*vLight*(uSkylight*.83+uFlux*light*(.18+.82*max(0.,dot(up,sun)))/hPi);
  gl_FragColor=vec4(lightThroughAir(c,vLocation),cover);
}
`;

export function brokenWater({rig,shadows,clouds}){
  const count=2560,random=rng(863971);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(count*3),3));
  geo.setAttribute('jet',new T.Float32BufferAttribute(Array.from({length:count*4},()=>random()),4));
  geo.setAttribute('scatter',new T.Float32BufferAttribute(Array.from({length:count*3},()=>random()),3));
  geo.boundingSphere=new T.Sphere(new T.Vector3(-4,0,0),17.2);
  const size=new T.Vector4();
  const materials=[];
  function attach(body,v,i){
    if(!v.demiOffset)return null;
    const wash=new T.Vector4();
    const mat=new T.ShaderMaterial({
      name:'Reed Line · spray',
      vertexShader:vertex,fragmentShader:fragment,
      uniforms:{...rig.uniforms,...shadows.uniforms,...clouds.shadowUniforms,
        fWash:{value:wash},fPixels:{value:512},
        fDemi:{value:new T.Vector3(v.demiOffset,v.demiBeam*.5,v.entrance)}
      },
      toneMapped:false,alphaToCoverage:true,
    });
    const points=new T.Points(geo,mat);
    points.name='Propulsor spray';
    points.onBeforeRender=r=>{
      r.getCurrentViewport(size);
      mat.uniforms.fPixels.value=size.w*.5;
    };
    body.add(points);materials.push(mat);
    return (elapsed,distance,quality)=>{
      points.visible=quality>=2&&distance<172&&v.speed>4.2;
      wash.set(elapsed+2.91*i,v.speed,v.length,1-T.MathUtils.smoothstep(distance,92,172));
    };
  }
  return {attach,dispose(){geo.dispose();for(const m of materials)m.dispose()}};
}
