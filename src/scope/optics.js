import * as T from 'three';
import {add,material} from '../base/form.js';
import {roomReflection} from '../light/reflection.js';

// Single transparent dielectric coating on crown glass. Unpolarized power
// is averaged AFTER summing the internal reflections for each polarization.
export const coating=/*glsl*/`
vec3 filmPower(float a,float b,vec3 phase){
  vec3 crossTerm=2.*a*b*phase;
  return (a*a+b*b+crossTerm)/(1.+a*a*b*b+crossTerm);
}
vec3 coating(float c){
  const float n=1.38;
  const float g=1.5168;
  float h=max(0.,1.-c*c);
  float t=sqrt(1.-h/(n*n));
  float v=sqrt(1.-h/(g*g));
  float s01=(c-n*t)/(c+n*t);
  float s12=(n*t-g*v)/(n*t+g*v);
  float p01=(n*c-t)/(n*c+t);
  float p12=(g*t-n*v)/(g*t+n*v);
  vec3 phase=cos(12.5663706*n*98.*t/vec3(617.,546.,466.));
  return .5*(filmPower(s01,s12,phase)+filmPower(p01,p12,phase));
}
`;

export function crown(day={}){
  const m=material(0xf5f5f5,.035,0,{
    name:'Lens glass',transparent:true,depthWrite:false
  });
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{
      uSun:{value:new T.Vector3(0,1,0)},
      uFlux:{value:new T.Color(0)},
      uStudio:{value:null},uStudioWeight:{value:0},uStudioCenter:{value:new T.Vector3()}
    },day,m.userData.reflection);
    s.fragmentShader=roomReflection+coating+'uniform vec3 uSun;uniform vec3 uFlux;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',/*glsl*/`
      vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 V=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
      vec3 origin=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 R=reflect(-V,N);
      vec3 F=coating(clamp(dot(V,N),0.,1.));
      vec3 path=sampleStudio(R,origin,.025);
      path+=reflectedLight.indirectSpecular*(1.-uStudioWeight)/.04;
      float sunDisk=smoothstep(.99993,1.,dot(R,uSun));
      vec3 glint=min(vec3(7.),reflectedLight.directSpecular)*F/.04;
      glint+=F*uFlux*sunDisk;
      float absorption=.008;
      diffuseColor.a=min(1.,dot(F,vec3(.2126,.7152,.0722))+absorption);
      outgoingLight=(path*F+glint)/diffuseColor.a;
      #include <opaque_fragment>
    `);
  };
  return m;
}

// Mark a clear aperture on a sphere. The reference station is the machined
// seating edge, distinct from the vertex of the convex crown.
export function lens(g,m,name,edge,r,R,sign,n,stacks){
  const aperture=Math.asin(r/R);
  const geometry=new T.SphereGeometry(.001*R,n,stacks,0,Math.PI*2,0,aperture);
  const center=.001*(edge-sign*R*Math.cos(aperture));
  const l=add(g,geometry,m,[0,center,0],[sign<0?Math.PI:0,0,0],name);
  l.renderOrder=2;
  return l;
}
