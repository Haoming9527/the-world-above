// A small ballistic component where the free surface actually breaks.
// Working in metres and seconds keeps spray speed and flight height
// consistent with the current vessel rather than the screen or camera.
import * as T from 'three';
import { OMEGA,R,WATER,rng } from '../base/space.js';
import { airGLSL } from '../land/haze.js';
import { cloudShadowGLSL } from '../clouds/index.js';
import { shadowGLSL } from '../light/blocks.js';

const gravity=(OMEGA*OMEGA*(R-WATER)).toFixed(7);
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
varying vec3 vPacket;
varying float vWeight;
void main(){
  float speed=fWash.y;
  float thrown=smoothstep(3.2,11.7,speed);
  float g=${gravity};
  bool aft=jet.w<.564;
  float vy=aft?1.09+2.64*jet.y:1.02+1.87*jet.y;
  float rise=aft?.084:.142;
  // A parcel detaches from the moving lip. Keep its clock independent
  // of thrust so a speed change does not reshuffle the entire sheet.
  float period=(vy+sqrt(vy*vy+2.*g*rise))/g;
  float age=period*fract(fWash.x/period+jet.z);
  float h=(rise+vy*age)*thrown-.5*g*age*age;
  float side=jet.x>.5?1.:-1.;
  vec3 p;
  if(aft){
    float x=-.5*fWash.z+.126*scatter.y-speed*age*(.85+.61*scatter.x);
    float z=fDemi.x+.063+(fract(2.*jet.x)-.5)*(.84+age*3.92);
    p=vec3(x,h,side*z);
  }else{
    float run=.41+scatter.y*fDemi.z*.88;
    float station=1.-run/fDemi.z;
    float lip=fDemi.x+fDemi.y*(1.-.974*station*station);
    float x=.5*fWash.z-run-speed*age*(.718+.253*scatter.x);
    float z=lip+.057+speed*age*(.43-.212*scatter.y+.14*scatter.x);
    p=vec3(x,h,side*z);
  }
  vec4 q=modelViewMatrix*vec4(p,1.);
  float size=(aft?.016:.014)*(1.+2.73*scatter.z)*(.93+.22*jet.y);
  float pixels=size*fPixels*projectionMatrix[1][1]/max(.05,-q.z);
  vLocation=(modelMatrix*vec4(p,1.)).xyz;
  vec2 axis=scatter.xy-.5;
  axis*=inversesqrt(max(1.e-8,dot(axis,axis)));
  vPacket=vec3(axis,smoothstep(1.15,4.2,pixels));
  vLight=.75+.25*scatter.y;
  vWeight=.88*fWash.w*thrown*smoothstep(.01,.11,h)*smoothstep(0.,.026,age)*min(1.,pixels*pixels);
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
varying vec3 vPacket;
varying float vWeight;
void main(){
  #include <logdepthbuf_fragment>
  vec2 p=gl_PointCoord*2.-1.;
  // Resolve the larger spray packets into a primary drop and a
  // smaller satellite. Merge the pair once they share a pixel.
  vec2 q=vec2(dot(p,vPacket.xy),dot(p,vec2(-vPacket.y,vPacket.x)));
  vec2 head=q+vec2(.21,.056),tail=q-vec2(.55,.15);
  float pair=max(1.-smoothstep(.026,.44,dot(head,head)),
                 1.-smoothstep(.005,.11,dot(tail,tail)));
  float cover=vWeight*mix(1.-smoothstep(.18,1.,dot(p,p)),pair,vPacket.z);
  if(cover<.132)discard;
  vec3 up=groundUp(vLocation),sun=dirLight(vLocation);
  float light=shadowVisibility(vLocation,up)*cloudVisibility(vLocation,uAperture,uTime);
  vec3 c=vec3(.69,.735,.746)*vLight*(uSkylight*.83+uFlux*light*(.18+.82*max(0.,dot(up,sun)))/hPi);
  gl_FragColor=vec4(lightThroughAir(c,vLocation),cover);
}
`;

// The splash has a silhouette from deck level. Follow a strip of
// emitted parcels through its short ballistic flight, leaving the
// submerged part to the normal river depth test. Wave breaking lifts
// the side sheet. The transom discharges a faster, narrower one.
function sheets(){
  const g=new T.BufferGeometry(),positions=[],faces=[];
  for(const d of [-1,1])for(const aft of [false,true]){
    const across=aft?21:46,steps=aft?14:11;
    for(let j=0;j<=steps;j++)for(let k=0;k<=across;k++){
      const i=positions.length/3;
      positions.push(d*(aft?2:1),k/across,j/steps);
      if(j>0&&k>0)faces.push(i-across-2,i-1,i,i,i-across-1,i-across-2);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(faces);
  g.boundingSphere=new T.Sphere(new T.Vector3(-6,0,0),21.);
  return g;
}

const sheetVertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform sampler2D canalFoam;
uniform vec4 fWash;
uniform vec3 fDemi;
uniform float fSheet;
varying vec3 vLocation;
varying float vWeight;
varying vec2 vTracer;
varying vec3 vSheet;
void main(){
  float U=fWash.y;
  float load=smoothstep(2.9,10.3,U);
  bool aft=abs(position.x)>1.5;
  float side=sign(position.x);
  float u=position.y,age=position.z*(aft?.67:.56);
  // Evaluate the nozzle velocity at emission. Detail slides astern
  // with the strip and a change of thrust cannot reset the clock.
  vec2 seed=vec2(u*(aft?.25:.54)+.27*side,(fWash.x-age)*.36+.129*position.x);
  seed.x+=(fWash.x-age)*.027;
  vec2 roll=textureLod(canalFoam,seed,2.13).gb-.5;
  float vy=(aft?2.13+roll.x*1.72:2.06+roll.x*1.55)*load;
  float g=${gravity};
  float h=vy*age-.5*g*age*age;
  // Tangents to the mean launch line and the instantaneous flight
  // velocity give a smooth facing through the crest. The fine tracer
  // perturbs it in the fragment shader, independently of tessellation.
  float vertical=vy-g*age;
  vec3 p,n;
  if(aft){
    float vx=U*(1.19+.16*roll.y);
    n=vec3(vertical,vx,0.);
    float x=-.5*fWash.z+.071-vx*age;
    float z=fDemi.x+.066+(u-.5)*(.91+3.97*age)+age*roll.x*1.89;
    p=vec3(x,h+.064*load,side*z);
  }else{
    float run=.54+u*fDemi.z*.81;
    float r=1.-run/fDemi.z;
    float lip=fDemi.x+fDemi.y*(1.-.974*r*r);
    float vx=U*(.886+.17*roll.y);
    float vz=U*(.487-.296*u+.17*roll.y);
    float rate=(1.948*fDemi.y*r-.296*U*age/.81)/fDemi.z;
    n=vec3(-rate*vertical,max(.041,vz-rate*vx),-side*vertical);
    float x=.5*fWash.z-run-vx*age;
    float z=lip+.052+vz*age;
    p=vec3(x,h+load*(.147+.061*r),side*z);
  }
  vSheet=mat3(modelMatrix)*normalize(n);
  vTracer=seed*vec2(2.61,4.4)+.037*roll;
  vLocation=(modelMatrix*vec4(p,1.)).xyz;
  vWeight=fSheet*load*smoothstep(0.,.226,min(u,1.-u))*
          smoothstep(0.,.07,age)*(1.-smoothstep(.28,.65,age));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  #include <logdepthbuf_vertex>
}
`;

const sheetFragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${cloudShadowGLSL}
${shadowGLSL}
uniform sampler2D canalFoam;
varying vec3 vLocation;
varying float vWeight;
varying vec2 vTracer;
varying vec3 vSheet;
void main(){
  #include <logdepthbuf_fragment>
  vec3 up=groundUp(vLocation),sun=dirLight(vLocation);
  vec4 edge=texture2D(canalFoam,vTracer);
  // A close view resolves clear openings and smaller aerated folds.
  // Keep their boundaries near a pixel wide. The averaged coverage
  // takes over as the projected footprint grows.
  float span=min(length(dFdx(vLocation)),length(dFdy(vLocation)));
  float resolved=1.-smoothstep(.024,.079,span);
  vec4 lace=texture2D(canalFoam,vTracer*3.22+.114*edge.gb);
  vec4 spray=texture2D(canalFoam,vTracer*10.4+.061*lace.rg);
  float cover=vWeight*(.063+1.17*edge.r+.35*(edge.g-.26));
  float mass=cover+vWeight*(1.07*(lace.r-.395)+1.03*(spray.r-.395));
  float width=clamp(.42*fwidth(mass),.05,.26);
  float coverage=mix(cover,smoothstep(.59-width,.59+width,mass),resolved);
  if(coverage<.137)discard;
  vec2 tilt=.81*(edge.ba-.5)+resolved*(1.48*(lace.ba-.5)+.91*(spray.ba-.5));
  vec3 normal=normalize(vSheet+vec3(tilt.x,.054,tilt.y));
  float access=shadowVisibility(vLocation,up)*cloudVisibility(vLocation,uAperture,uTime);
  float slope=.56+.44*abs(dot(normal,up));
  float direct=.24+.76*max(0.,dot(sun,normalize(up+.68*normal)));
  vec3 incident=slope*uSkylight+access*direct*uFlux/hPi;
  float density=.76+.19*edge.r+.13*edge.g;
  density+=resolved*(.48*(lace.g-.524)+.32*(spray.g-.524)-.073);
  vec3 c=vec3(.69,.724,.734)*incident*density;
  gl_FragColor=vec4(lightThroughAir(c,vLocation),min(1.,coverage));
}
`;

export function brokenWater({rig,shadows,clouds,river}){
  const plumes=sheets();
  const count=2560,random=rng(863971);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(count*3),3));
  geo.setAttribute('jet',new T.Float32BufferAttribute(Array.from({length:count*4},()=>random()),4));
  geo.setAttribute('scatter',new T.Float32BufferAttribute(Array.from({length:count*3},()=>random()),3));
  geo.boundingSphere=new T.Sphere(new T.Vector3(-7,0,0),21.6);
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
    const cover={value:0};
    const wet=new T.ShaderMaterial({
      name:'Reed Line · breaking sheets',
      vertexShader:sheetVertex,fragmentShader:sheetFragment,
      uniforms:{...mat.uniforms,canalFoam:river.foam,fSheet:cover},
      side:T.DoubleSide,toneMapped:false,alphaToCoverage:true
    });
    const surface=new T.Mesh(plumes,wet);
    surface.name='Breaking sheets';
    body.add(points,surface);materials.push(mat,wet);
    return (elapsed,distance,quality)=>{
      points.visible=quality>=2&&distance<172&&v.speed>4.2;
      surface.visible=quality>=2&&distance<448&&v.speed>3.1;
      cover.value=1-T.MathUtils.smoothstep(distance,304,448);
      wash.set(elapsed+2.91*i,v.speed,v.length,1-T.MathUtils.smoothstep(distance,92,172));
    };
  }
  return {attach,dispose(){geo.dispose();plumes.dispose();for(const m of materials)m.dispose()}};
}
