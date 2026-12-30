// Oil-finished oak below the concrete balcony. Coordinates are measured
// from the apartment origin. Give the transport pass the actual profiles,
// support strips and per-cut pigment, even for sub-pixel joints.
import * as T from 'three';
import {box,group} from '../base/form.js';
import {rng,smooth} from '../base/space.js';
import {staveLot} from './timber.js';

const seat=2.8335,stock=.0185,edge=.00155,pitch=.13,first=-4.085;
const spacing=.413;
// Joints land on flat channels fastened to the slab. The end channels
// stay inboard of the party walls. Avoid a joint at the wind bell.
// For each course, list the intermediate strip numbers, source cuts
// (-1 for the longer veneer), and heartwood tint in linear percent.
// Turn alternate cuts over and separate the few distinctive knots.
const layout=[
  [[-6,-1,4,7],  [ 6,-1, 3, 2, 7], [ 27, 11,-18,  7, 24]],
  [[-7,-3,2,6],  [ 0, 5,-1, 8, 4], [-22,-15, 16,-23, -4]],
  [[-5,0,5],     [-1, 1,-1,-1],    [ -4,  7, 21, 18]],
  [[-6,-2,3,7],  [ 3, 4,-1, 5, 0], [  8,-12,-20, 24, -1]],
  [[-7,-3,1,6],  [ 4, 0, 6,-1, 7], [-24, 13, -8, 22,-12]],
  [[-5,0,4],     [-1,-1, 1,-1],    [ 22, 24,-21,-16]],
  [[-6,-2,3,7],  [ 2, 7, 5, 0, 4], [-19,-14, 17, 14,-18]],
  [[-7,-3,2,6],  [ 6, 3,-1, 8, 1], [ 23, 19,-22, 19,-27]],
  [[-4,1,5],     [-1, 4, 2,-1],    [ -9,  4,  8, 16]],
  [[-6,-1,4,7],  [ 7,-1, 3, 6, 0], [  7,  6,-22,-13, 17]],
  [[-5,0,6],     [ 0, 8,-1, 4],    [-14, 20, -8,  7]]
];
const floorEnds=[.147,.501,1.071,.142,.522,1.066,1.469,.060,1.029];

export function eaves(parent,m,height){
  const backing=group(parent,'Loggia • oak lining');
  for(let i=-10;i<=10;i++){
    box(backing,m.metal,[i*spacing,seat+stock+.00125,first-5.5*pitch],
       [Math.abs(i)===10?.028:.058,.0025,1.402],0,{name:'Clip strip'});
  }
  const pores=m.fumed.normalMap;
  const sawn=oil(m.ground,true,height,pores),plain=oil(m.fumed,false,height,pores);
  const rand=rng(8932);
  for(const [j,[positions,strips,tints]] of layout.entries()){
    const rim=first-j*pitch;
    // Trim the last two courses clear of the raking metal windbreak cap.
    const halfSpan=j<9?4.171:4.148;
    const cuts=[-halfSpan,...positions.map(n=>n*spacing),halfSpan];
    for(let k=1;k<cuts.length;k++){
      const a=cuts[k-1],b=cuts[k],bounds=[a,b,rim-pitch,rim];
      const [,film,pull,rip]=staveLot(bounds);
      const length=b-a-2*(.00094+.00016*pull),width=pitch-2*(.00130+.00031*rip);
      const strip=strips[k-1],short=strip>=0;
      const piece=box(backing,short?sawn:plain,[(a+b)*.5,seat+stock/2,rim-pitch/2],
          [length,stock,width],edge,{name:'Soffit stave',swap:'x'});
      const g=piece.geometry;
      g.userData.jointBounds=bounds;
      const {uv,position,chartFace}=g.attributes;
      const color=new T.BufferAttribute(new Float32Array(3*position.count),3);
      // The single-board strips come from the same two oak scans as the
      // joinery. Keep all four corners inside one cut, clear of old seams.
      const u=short?strip*1.7/9+rand(.013,.047):rand(.018,1.68);
      const run=short?Math.min(1.645,length*rand(.94,1.06)):rand(1.57,1.804);
      const v=short?floorEnds[strip]+rand(.022,1.678-run):rand(0,1.83);
      const reverse=rand()<.5,flip=rand()<.5;
      // Pigment variation in the sawn stock is independent of the
      // millimetre-keyed surface film shared with the room tracer.
      const heart=tints[k-1]*.01,hue=rand(-.068,.068);
      for(let i=0;i<position.count;i++){
        const end=chartFace.getX(i)<2;
        const along=uv.getY(i);
        uv.setXY(i,u+(flip?width-uv.getX(i):uv.getX(i)),
          v+run*((reverse?1:0)+(reverse?-1:1)*along/length));
        const exposure=smooth(4.44,5.87,-piece.position.z-position.getZ(i));
        const weather=exposure*(1-.21*film);
        // A small bias across the width follows the direction of the rip.
        const cross=rip*position.getZ(i)/width;
        const uptake=end?.83:1;
        color.setXYZ(i,(1+heart+.13*cross+.054*weather)*uptake,
          (1+1.08*heart+hue+.165*cross+.121*weather)*uptake,
          (1+1.14*heart+1.42*hue+.19*cross+.202*weather)*uptake);
      }
      g.setAttribute('color',color);
    }
  }
  return backing;
}

// Integrated solar return from the canal in this opening. The room
// reflection probe is captured before water is composited. Transport
// sees the terrace, but also misses this particular specular path.
// Elevation sine, centroid X/Y, then reflected fractions of incident
// red, green and blue irradiance. Average four sites and four wave phases.
const glints=[
  [.1786193,.1682625,-.2384935,.0200346,.0174287,.0137746],
  [.2104848,.1707305,-.2461698,.0300184,.0266720,.0218462],
  [.2591733,.1398980,-.2717229,.0338274,.0306639,.0259790],
  [.3019117,.1012171,-.2890452,.0285843,.0262491,.0227307],
  [.3475110,.0566303,-.3014997,.0189801,.0176308,.0155666],
  [.3998565,.0072084,-.3191115,.0089473,.0084112,.0075778],
  [.4572494,-.0154754,-.3372092,.0028722,.0027320,.0025107],
  [.6372048,-.0379809,-.3210133,0,0,0]
];
export function canalLobe(sun,target,bands=null){
  bands?.set(0,0,0);
  if(!sun||sun.z>=0||sun.y>=glints.at(-1)[0])return target.set(0,0,-1,0);
  let i=1;
  while(glints[i][0]<sun.y)i++;
  const a=glints[i-1],b=glints[i];
  const t=T.MathUtils.clamp((sun.y-a[0])/(b[0]-a[0]),0,1);
  const x=T.MathUtils.lerp(a[1],b[1],t),y=T.MathUtils.lerp(a[2],b[2],t);
  const red=T.MathUtils.lerp(a[3],b[3],t);
  bands?.set(red,T.MathUtils.lerp(a[4],b[4],t),T.MathUtils.lerp(a[5],b[5],t));
  return target.set(x,y,-Math.sqrt(1-x*x-y*y),red);
}

function oil(source,short,height,pores){
  const m=source.clone();
  m.name=short?'Soffit cut':'Soffit oak';
  // Oil and pigment belong to this stock. The short cuts use the other
  // oak scan without the apartment floor's traffic and rubbing treatment.
  m.vertexColors=true;
  m.userData.surface='exterior-oak';
  const tint=new T.Color(0xb5a995);
  const rgb=source.color.toArray();
  const factor=tint.toArray().map((c,i)=>c/rgb[i]);
  m.color.copy(tint);
  m.userData.albedo=(source.userData.albedo??rgb).map((v,i)=>v*factor[i]);
  m.roughness=short?1.14:1.02;
  m.normalScale.setScalar(short?1.54:1.18);
  m.customProgramCacheKey=()=> 'soffit-1';
  m.onBeforeCompile=function(s,renderer){
    s.uniforms.liningHeight=height(renderer);
    s.uniforms.oakPores={value:pores};
    s.uniforms.oakGreen={value:short?.304:.323};
    const beam=new T.Vector4(),bands=new T.Vector3(),uniforms=s.uniforms;
    s.uniforms.canalBands={get value(){
      canalLobe(uniforms.sunInRoom?.value,beam,bands);
      return bands;
    }};
    s.uniforms.canalGlint={get value(){return canalLobe(uniforms.sunInRoom?.value,beam)}};
    if(this.customProgramCacheKey().includes('-room-light-'))s.defines={...s.defines,EAVE_REFLECTION:1};
    s.vertexShader=shared+'attribute vec4 jointBounds; uniform float liningHeight;\n'+
      s.vertexShader.replace('#include <begin_vertex>',vertex);
    s.fragmentShader=shared+coverage+s.fragmentShader
      .replace('#include <normal_fragment_maps>',finish)
      .replace('#include <lights_fragment_end>',joint);
  };
  return m;
}
const shared=/*glsl*/`
  varying highp vec4 vClear;
  flat varying highp vec4 vLot;
  flat varying highp vec4 vClose;
`;
const vertex=/*glsl*/`
  #include <begin_vertex>
  // Same hash as staveLot. The last rows run past z = -5, so use a
  // signed conversion before reducing the millimetres modulo 2^32.
  uvec2 mm=uvec2(ivec2(floor((jointBounds.xz+5.)*1000.+.5)));
  uint k=mm.x*40503u+mm.y*91079u;
  k=(k^(k>>13u))*2654435761u;
  k=k^(k>>16u);
  vLot=vec4(uvec4(k,k>>8u,k>>16u,k>>24u)&255u)/127.5-1.;
  vec2 lo=jointBounds.xz,hi=jointBounds.yw;
  vec4 run=cameraPosition.xzxz-vec4(lo,hi);
  float rise=56.8335-cameraPosition.y;
  vec4 width=vec4(.00188,.0026,.00188,.0026);
  vec4 pixels=.5*abs(projectionMatrix[1].y)*liningHeight*rise*width/
    max(vec4(.000001),run*run+rise*rise);
  vec4 inside=step(vec4(-4.14,-5.514,-4.14,4.086),vec4(lo,-hi));
  vClose=(1.-smoothstep(1.0,2.4,pixels))*inside*step(0.,rise);
  // Close only unresolved gaps in the visible lower ring. Geometry
  // adjoining the walls and the two exposed returns stay full depth.
  if(position.y<2.83507){
    vec2 side=step(.5*(lo+hi),position.xz);
    transformed.xz=mix(position.xz,mix(lo,hi,side),mix(vClose.xy,vClose.zw,side));
  }
  vClear=vec4(transformed.xz-lo,hi-transformed.xz);
`;
const coverage=/*glsl*/`
  uniform vec4 canalGlint;
  uniform vec3 canalBands;
  uniform sampler2D oakPores;
  uniform float oakGreen;
  // Integral of a box footprint projected onto the normal of a joint.
  vec2 grooveIntegral(vec2 x,vec2 wide,vec2 narrow){
    vec2 tail=clamp(.5*(wide+narrow)-abs(x),vec2(0.),narrow);
    return sign(x)*(min(abs(x),.5*(wide-narrow))+.5*(narrow-tail*tail/narrow))/wide;
  }
`;
const finish=/*glsl*/`
  #include <normal_fragment_maps>
  vec2 eaveSpan=max(vec2(.001),vClear.xy+vClear.zw);
  vec2 axis=(vClear.xy-vClear.zw)/eaveSpan;
  vec2 dist=max(vec2(0.),min(vClear.xy,vClear.zw));
  float wind=smoothstep(4.44,5.87,(vec4(vViewPosition,0.)*viewMatrix).z-cameraPosition.z);
  float endSeal=1.-smoothstep(.001,.009,dist.x);
  // Wider earlywood vessels take up more oil. The diffuse and normal
  // textures share a grain frame with the measured roughness.
  vec3 cutTint=vec3(.081,.101,.128)*vLot.x-vec3(.04218,.06498,.08949)*vLot.y;
  diffuseColor.rgb*=1.+cutTint;
  float ring=0.;
  #ifdef USE_MAP
    ring=clamp((oakGreen-sampledDiffuseColor.g)*4.5,-.55,.76);
  #endif
  float oil=vLot.y-.65*wind+.36*endSeal-.43*ring;
  diffuseColor.rgb*=1.-vec3(.18,.23,.27)*ring;
  #ifdef USE_NORMALMAP_TANGENTSPACE
    // Fibres finer than the growth bands, registered to the same cut.
    // Filter the relief back to a neutral vector as the pores disappear.
    vec2 poreUv=vNormalMapUv*vec2(7.3,3.1)+vLot.xy;
    vec2 pore=texture2D(oakPores,poreUv).xy*2.-1.;
    float openPore=clamp(length(pore)*4.-.068,-.065,.57);
    diffuseColor.rgb*=1.-.32*openPore;
    oil-=.52*openPore;
    normal=normalize(normal+tbn*vec3(pore*(.94+.31*ring),0.));
  #endif
  roughnessFactor=clamp(roughnessFactor-.089*oil,.31,.83);
  float cup=.000078+.00025*vLot.z+.000064*vLot.w*axis.x;
  float face=smoothstep(.74,.993,dot(nonPerturbedNormal,mat3(viewMatrix)*vec3(0.,-1.,0.)));
  vec3 slope=mat3(viewMatrix)*vec3(.000128*vLot.w*(axis.y*axis.y-1.)/eaveSpan.x,0.,
                                4.*cup*axis.y/eaveSpan.y);
  normal=normalize(normal+face*(slope-.16*oil*(normal-nonPerturbedNormal)));
`;
const joint=/*glsl*/`
  #include <lights_fragment_end>
  vec2 shut=mix(vClose.xy,vClose.zw,step(vClear.zw,vClear.xy));
  vec2 sideA=abs(dFdx(vClear.xy)),sideB=abs(dFdy(vClear.xy));
  vec2 broad=max(vec2(.000001),max(sideA,sideB));
  vec2 narrow=max(.0001*broad,min(sideA,sideB));
  vec2 gap=vec2(.00094,.00130)+vLot.zw*vec2(.00016,.00031);
  vec2 relief=gap+.00155;
  vec2 line=clamp(grooveIntegral(dist+gap,broad,narrow)
                 -grooveIntegral(dist-gap,broad,narrow),0.,1.);
  vec2 shoulder=clamp(grooveIntegral(dist+relief,broad,narrow)
                 -grooveIntegral(dist-relief,broad,narrow)-line,0.,1.);
  vec2 cover=shut*(.78*line+.17*shoulder);
  vec2 spec=shut*(.92*line+.42*shoulder);

  // Contact against a neighbour is finer than the shadow texel. The
  // outer lip still receives direct light if the drip edge allows it.
  float outer=1.-smoothstep(-5.510,-5.506,(vec4(-vViewPosition,0.)*viewMatrix).z+cameraPosition.z);
  reflectedLight.directDiffuse*=outer;
  reflectedLight.directSpecular*=outer;
  #ifdef EAVE_REFLECTION
    if(canalGlint.w>0.){
      // The side wall stops the low return near the eastern reveal.
      float exitRun=max(0.,localPos.z+5.282)/(-canalGlint.z);
      float clear=1.-smoothstep(4.07,4.18,abs(localPos.x+canalGlint.x*exitRun));
      IncidentLight canal;
      canal.visible=true;
      canal.direction=mat3(viewMatrix)*canalGlint.xyz;
      canal.color=directEnergy*canalBands*(face*clear/(.61+.22*curtainFold));
      ReflectedLight returned=ReflectedLight(vec3(0.),vec3(0.),vec3(0.),vec3(0.));
      PhysicalMaterial spread=material;
      spread.roughness=sqrt(length(vec2(material.roughness*material.roughness,.022)));
      RE_Direct(canal,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,spread,returned);
      reflectedLight.indirectDiffuse+=returned.directDiffuse;
      reflectedLight.indirectSpecular+=returned.directSpecular;
    }
  #endif
  reflectedLight.indirectDiffuse*=(1.-cover.x)*(1.-cover.y);
  reflectedLight.indirectSpecular*=(1.-spec.x)*(1.-spec.y);
`;
