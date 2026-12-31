import * as T from 'three';
import {joints} from '../civic/articulation.js';
import {HUB,WHEELBASE} from '../cycles/wheels.js';
import {shadowGLSL} from '../light/blocks.js';
import {cycleGLSL} from '../light/cycle-shadow.js';

// Each wheel has two sets of eight spokes per flange. At speed a wire
// seldom covers a whole pixel, but crosses several within an exposure.
// Integrate its projected width through a shutter interval on the ruled
// surface swept by the lacing. The hubs, valves, rims and rotors stay solid.
const period=Math.PI/4,outer=.294;
const cache=new WeakMap(),spinning=new WeakMap();
let surface;

// Isolate just the lacing in the existing wheel meshes. Match the hub and
// rim drillings at both ends, so the valve and rotor never go transparent.
export function withoutWires(g,level){
  if(cache.has(g.index))return cache.get(g.index);
  const {position:p,skinIndex:joint}=g.attributes;
  const holes=level===2?12:32,ring=[6,5,4][level];
  const stride=2*ring+(level===0?28:0);
  const remove=new Uint8Array(p.count);
  let found=0;
  for(let i=0;i<p.count-stride;i++){
    const id=joint.getX(i),rear=id===joints.rear;
    if(!rear&&id!==joints.front)continue;
    const z=rear?WHEELBASE:0;
    if(Math.abs(Math.abs(p.getX(i))-(rear?.0335:.0315))>.003)continue;
    const r=j=>Math.hypot(p.getY(j)-HUB,p.getZ(j)-z);
    if(Math.abs(r(i)-(rear?.045:.057))>.003||Math.abs(r(i+ring)-outer)>.003)continue;
    remove.fill(1,i,i+stride);
    found++;
    i+=stride-1;
  }
  if(found!==2*holes)throw new Error('Refresh the cycle spoke profile');
  const swept=new T.BufferAttribute(g.index.array.filter(i=>!remove[i]),1);
  cache.set(g.index,swept);
  return swept;
}

function lacing(){
  const pos=[],uv=[],faces=[],n=48;
  for(const rear of [0,1])for(const side of [-1,1]){
    const inside=rear?.045:.057,flange=rear?.0335:.0315;
    for(const t of [0,.1,.28,.57,1]){
      const x=side*(flange*(1-t)+.002*t);
      const a=(1-t)*inside*Math.SQRT1_2;
      const radius=Math.hypot(a+t*outer,a);
      for(let k=0;k<n;k++){
        const angle=k*2*Math.PI/n,i=pos.length/3,j=i+(k===n-1?1-n:1);
        pos.push(x,HUB+radius*Math.cos(angle),rear*WHEELBASE+radius*Math.sin(angle));
        uv.push(t,rear);
        if(t>0)faces.push(i-n,j-n,i,i,j-n,j);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(faces);
  g.computeBoundingSphere();g.boundingSphere.radius+=.22;
  return g;
}

const vertexShader=/* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform mat4 uFork;
  uniform vec2 uSpin,uSweep;
  uniform vec3 uSkylight,uMewsCenter;
  uniform samplerCube uMews;
  uniform float uHeight,uMewsWeight;
  varying vec4 vWheel;
  varying vec3 vPitch,vWire;
  varying vec2 vGlint;
  #ifdef SUN_ON_WIRES
    ${shadowGLSL}
    #ifdef BICYCLE_SHADE
      ${cycleGLSL}
    #endif
    // Integrate a GGX lobe across the visible arc of a cylindrical
    // wire. A highlight falls where the (view + light) half-vector
    // is perpendicular to the shaft. The two laces cross at different
    // angles, so the reflection travels along them independently.
    float steel(vec3 axis,vec3 h,vec3 eye){
      float a=dot(axis,h),b=dot(axis,eye);
      const float alpha2=.044;
      float q=inversesqrt(alpha2+a*a);
      return (.32/16.)*alpha2*q*q*q*inversesqrt(max(.15,1.-b*b));
    }
  #endif
  void main(){
    bool rear=uv.y>.5;
    vec2 yz=position.yz-vec2(.35,rear?1.14:0.);
    mat4 frame=rear?modelMatrix:modelMatrix*uFork;
    vec4 p=frame*vec4(position,1.);
    gl_Position=projectionMatrix*(viewMatrix*p);
    #include <logdepthbuf_vertex>
    float pixels=.5*uHeight*projectionMatrix[1][1]*length(frame[0].xyz)/max(.02,gl_Position.w);
    float start=(position.x>0.?1.5:.5)*PI/16.+(rear?.012+uSpin.y:uSpin.x);
    vWheel=vec4(yz,uv.x,rear?.045:.057);
    vPitch=vec3(start,rear?uSweep.y:uSweep.x,pixels);

    // For a polished cylinder, integrate the narrow specular line over
    // the circumference with the plaza probe's rough reflection mip.
    vec3 axis=normalize(mat3(frame)*vec3(0.,yz));
    vec3 eye=normalize(cameraPosition-p.xyz);
    vec3 ray=reflect(eye,axis);
    float sky=smoothstep(-.25,.38,ray.y);
    vec3 image=uSkylight*mix(vec3(.215,.154,.089),vec3(.87,.916,.955),sky);
    float availability=uMewsWeight*(1.-smoothstep(5.,29.,distance(p.xyz,uMewsCenter)));
    if(availability>.001)image=mix(image,textureLod(uMews,ray,3.5).rgb,availability);
    vWire=image*vec3(.267,.277,.281)+uSkylight*.035;
    vGlint=vec2(0.);
    #ifdef SUN_ON_WIRES
      // Reconstruct the shaft from each rim drilling to its flange
      // (offset by four holes). The axial component matters when the
      // viewer is almost directly behind a passing cyclist.
      vec2 rim=normalize(yz);
      float hub=vWheel.w*.70710678;
      float d=hub*(1.-uv.x);
      vec2 a=normalize(vec2(d+.294*uv.x,d));
      vec2 line=vec2(.294-hub,-hub);
      vec2 run=vec2(dot(a,line),a.x*line.y-a.y*line.x);
      vec2 skew=vec2(-rim.y,rim.x)*run.y;
      float dish=sign(position.x)*(.002-(rear?.0335:.0315));
      vec3 leading=normalize(mat3(frame)*vec3(dish,rim*run.x+skew));
      vec3 trailing=normalize(mat3(frame)*vec3(dish,rim*run.x-skew));
      vec3 sun=normalize(sLight-p.xyz);
      vec3 h=eye+sun;
      float h2=dot(h,h);
      h*=inversesqrt(max(.0001,h2));
      float lit=shadowVisibility(p.xyz,sun);
      #ifdef BICYCLE_SHADE
        lit=min(lit,cycleVisibility(p.xyz,sun,false));
      #endif
      // Masked microfacets contribute little at grazing incidence.
      lit*=h2/(h2+.079);
      vGlint=lit*vec2(steel(leading,h,eye),steel(trailing,h,eye));
    #endif
  }
`;

const fragmentShader=/* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec4 vWheel;
  varying vec3 vPitch,vWire;
  varying vec2 vGlint;
  uniform vec3 uFlux;
  const float gap=PI*.25;
  float coverage(float angle,float gradient,float halfPixels){
    float h=min(.5*gap,gradient*halfPixels);
    float w=max(.0001,length(vec2(1.21*gradient,vPitch.y)));
    // Overlap of the shutter interval with a wire and its neighbour.
    // At grazing incidence use the mean coverage of one complete pitch.
    if(w>=gap)return 2.*h/gap;
    float d=abs(mod(angle+.5*gap,gap)-.5*gap);
    vec2 overlap=clamp(h+.5*w-vec2(d,gap-d),0.,min(2.*h,w));
    // Filter the repeating crossings as their frequency approaches
    // the frame Nyquist limit. Conserve the integrated area of steel.
    return mix((overlap.x+overlap.y)/w,2.*h/gap,smoothstep(.08,.53,w));
  }
  void main(){
    #include <logdepthbuf_fragment>
    vec2 n=normalize(vWheel.xy);
    float t=vWheel.z,a=(1.-t)*vWheel.w*.70710678;
    float crossAngle=atan(a,a+.294*t);
    float angle=atan(n.y,n.x)-vPitch.x;
    // Differentiate the unit circle, avoiding atan's discontinuous seam.
    vec2 normalDir=vec2(-n.y,n.x);
    vec2 da=vec2(dot(dFdx(n),normalDir),dot(dFdy(n),normalDir));
    vec2 dc=vec2(dFdx(crossAngle),dFdy(crossAngle));
    float nipple=smoothstep(.943,.949,t),socket=smoothstep(.984,.99,t);
    float pixels=vPitch.z*(.00103+.0013*nipple+.00055*socket);
    float leading=coverage(angle-crossAngle,length(da-dc),pixels);
    float trailing=coverage(angle+crossAngle-.5*gap,length(da+dc),pixels);
    float alpha=1.-(1.-leading)*(1.-trailing);
    float glint=dot(vGlint,vec2(leading,trailing))/max(.0001,leading+trailing);
    vec3 steel=vWire*(1.+.2*nipple)+glint*uFlux;
    gl_FragColor=vec4(steel*(1.-.78*socket),clamp(alpha,0.,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function shutter(vehicle,u={},sky=u.uSkylight){
  const levels=vehicle.body.children[0].levels.map(({object},i)=>{
    const bike=object.children[0],solid=bike.geometry;
    if(!spinning.has(solid)){
      const swept=new T.BufferGeometry();
      for(const [name,a] of Object.entries(solid.attributes))swept.setAttribute(name,a);
      swept.setIndex(withoutWires(solid,i));
      swept.boundingSphere=solid.boundingSphere;swept.boundingBox=solid.boundingBox;
      spinning.set(solid,swept);
    }
    return {bike,solid,swept:spinning.get(solid)};
  });
  const viewport=new T.Vector4();
  const {sTown,sTight,sWide,sLight,sFoot,uFlux,uCycleDepth,uCycleLight,uCycleClip}=u;
  const material=new T.ShaderMaterial({
    defines:{...sTown&&{SUN_ON_WIRES:1},...uCycleDepth&&{BICYCLE_SHADE:1}},
    uniforms:{
      ...sTown&&{sTown,sTight,sWide,sLight,sFoot},
      ...uCycleDepth&&{uCycleDepth,uCycleLight,uCycleClip},
      uFlux:uFlux??{value:new T.Color(0)},
      uFork:{value:vehicle.skeleton.bones[joints.fork].matrixWorld},
      uSpin:{value:new T.Vector2()},uSweep:{value:new T.Vector2()},uHeight:{value:1},
      uSkylight:sky??{value:new T.Color(.45,.49,.55)},
      uMews:u.uMews??{value:null},uMewsCenter:u.uMewsCenter??{value:new T.Vector3()},
      uMewsWeight:u.uMewsWeight??{value:0}
    },
    transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,vertexShader,fragmentShader
  });
  const mesh=new T.Mesh(surface??=lacing(),material);
  mesh.name='Aster • swept spokes';
  mesh.visible=false;
  mesh.onBeforeRender=renderer=>{
    material.uniforms.uHeight.value=renderer.getCurrentViewport(viewport).w;
  };
  vehicle.body.add(mesh);
  return {
    update({riding,speed=0,spin=0,frontSpin=spin,steer=0,grounded=true,frame=1},visible=riding,inspect=false){
      // With a closed shutter, integrate only over the pixel footprint.
      // This resolves a stationary 2 mm wire at oblique viewing angles
      // without relying on individual sub-pixel triangle samples.
      const resolve=inspect||!!visible&&Math.abs(speed)>.15;
      if(resolve!==mesh.visible){
        for(const {bike,solid,swept} of levels)bike.geometry=resolve?swept:solid;
        mesh.visible=resolve;
      }
      if(!resolve)return;
      // Shorter daylight exposure keeps lacing legible when passing
      // another cyclist. Use the same shutter for both sets of wheels.
      const shutterHz=55+175*(u.uDay?.value??0);
      const sweep=visible?Math.abs(speed)/(frame*HUB*shutterHz):0;
      material.uniforms.uSpin.value.set(frontSpin%period,spin%period);
      material.uniforms.uSweep.value.set(grounded?sweep/Math.cos(steer):sweep,sweep);
    },
    dispose(){material.dispose()}
  };
}
