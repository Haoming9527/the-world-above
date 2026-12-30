import * as T from 'three'
import {airGLSL} from '../land/haze.js'
import {cloudsFor,coverage,streetGLSL,sampleLeaves} from './material.js'

// Three azimuths and a zenith projection. Each level-2 surface
// follows the low frequencies of its source tree's view-dependent depth.
export function crownShell(distant=false){
  const nx=distant?1:6,ny=distant?1:8
  const points=[],indices=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const p=points.length/3
    points.push(i/nx,j/ny,0)
    if(i&&j)indices.push(p-nx-2,p-nx-1,p,p,p-1,p-nx-2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(indices)
  g.name=distant?'Horizon':'Crown shell'
  return g
}

const crown=/*glsl*/`
uniform sampler2D canopy;
uniform bool uLeafAA;
uniform sampler2D canopyFinish;
uniform sampler2D canopyDrive;
varying vec4 vLightA;
varying vec4 vLightB;
varying vec4 vLightC;
varying vec4 vCap;
varying vec2 vBearing;
varying float vZenith;
varying vec3 vP;
varying vec3 vX;
varying vec3 vZ;
varying vec2 vST;
varying vec2 vSecondary;
varying vec3 vMix;
varying vec4 vLights;
varying vec3 vHabit;
`

const vertex=/*glsl*/`
vec4 irradianceWeights(float col,vec2 light,vec2 bearing){
  if(col<2.5){
    vec2 d=vec2(sin(col*PI/3.),cos(col*PI/3.));
    if(dot(bearing,d)<0.)light=reflect(light,d);
  }
  vec4 v=max(vec4(light.x,-light.x,light.y,-light.y),0.);
  return v/max(.0001,dot(v,vec4(1.)));
}
vec2 coord(float col,float row,vec2 st){
  return (vec2(col,row)+vec2(st.x,1.-st.y))*vec2(.25,.125);
}
vec2 rotateTree(float col,float row,vec2 st){
  if(mod(col,6.)>=3.)st.x=1.-st.x;
  return coord(mod(col,3.),row,st);
}
void main(){
  vec3 A=instanceMatrix[0].xyz,B=instanceMatrix[1].xyz,C=instanceMatrix[2].xyz;
  vec3 base=instanceMatrix[3].xyz;
  vec3 east=normalize(A),up=normalize(B),north=normalize(C);
  vec3 eye=normalize(cameraPosition-base-B*.53);
  vec2 bearing=vec2(dot(east,eye),dot(north,eye));
  bearing=length(bearing)<1.e-6?vec2(0.,1.):normalize(bearing);
  #ifdef STREET_TREE
    float elevation=smoothstep(.50,.841,dot(up,eye));
  #else
    float elevation=smoothstep(.31,.815,dot(up,eye));
  #endif
  float row=floor(instanceColor.y);
  vec2 st=position.xy;
  vec3 point;

  float phase=atan(bearing.x,bearing.y)*(3./PI);
  float sector=floor(phase);
  vec3 horizontal=east*bearing.y-north*bearing.x;
  vec3 facing=north*bearing.y+east*bearing.x;
  vec2 uvTop=.5+mat2(bearing.y,bearing.x,-bearing.x,bearing.y)*(st-.5);
  float lateral=length(vec2(length(A)*bearing.y,length(C)*bearing.x));
  vec3 sidePoint=B*((st.y-.06)/.88)+horizontal*((st.x-.5)*1.4*lateral);
  vec3 capPoint=B*.55+A*((uvTop.x-.5)*1.4)-C*((uvTop.y-.5)*1.4);
  point=base+mix(sidePoint,capPoint,elevation);
  vX=horizontal;
  vZ=normalize(mix(facing,up,elevation));
  // A horizon tree interpolates two bearings and a top view. Reorder
  // the first two so most of the arc needs just one texture sample set.
  float weight=smoothstep(.32,.68,fract(phase));
  float first=weight>.5?sector+1.:sector;
  float second=weight>.5?sector:sector+1.;
  float colA=mod(first,3.);
  float colB=mod(second,3.);
  vST=rotateTree(first,row,st);
  vSecondary=rotateTree(second,row,st);
  vMix=vec3(min(weight,1.-weight),mod(first,6.)<3.?1.:-1.,mod(second,6.)<3.?1.:-1.);
  vCap=vec4(coord(3.,row,uvTop),(row+.5)*.125,elevation);
  vBearing=bearing;
  #ifndef DISTANT_CROWN
    // Sample the signed depth of this tree from the same views as its
    // fine coverage. Relax parallax before the two-triangle tier takes
    // over. Hold the stem at its fixed ground reference.
    vec2 a=coord(colA,row,vec2(.5)),b=coord(colB,row,vec2(.5));
    float zA=textureLod(canopyFinish,mix(a,vST,.92),2.78).b;
    float zB=textureLod(canopyFinish,mix(b,vSecondary,.92),2.78).b;
    float relief=mix(zA,zB,vMix.x);
    vec2 zenithUV=coord(3.,row,clamp(uvTop,vec2(.042),vec2(.958)));
    float zC=textureLod(canopyFinish,zenithUV,2.78).b;
    float offset=mix(relief,zC,elevation)-.5;
    float drape=smoothstep(.08,.52,st.y+elevation)*(1.-smoothstep(84.,157.,distance(cameraPosition,base)));
    point+=vZ*(1.4*lateral*offset*drape);
  #endif
  vec3 light=dirLight(base);
  vec2 alongGround=vec2(dot(east,light),dot(north,light));
  vZenith=smoothstep(.265,1.,dot(up,light));
  vLightA=irradianceWeights(colA,alongGround,bearing);
  vLightB=irradianceWeights(colB,alongGround,bearing);
  vLightC=irradianceWeights(3.,alongGround,bearing);
  vP=(modelMatrix*vec4(point,1.)).xyz;
  // Evaluate occlusion at the exposed edge, shoulder and skirt, using
  // the same solar projection as the near tree. The original shoot bake
  // already contains the tree's own shadow.
  vec3 rim=mix(base+B*.665,point,.54);
  float span=length(B)*mix(.23,.45,smoothstep(.05,.69,st.y+elevation));
  vec3 outwardNormal=normalize(light+up*.07);
  float visibility=shadowVisibility(rim+light*span,outwardNormal);
  float tint=(fract(instanceColor.y)-.5)*2.12;
  vec3 commonTangent=vec3(up.y,-up.x,0.);
  float willow=step(4.,row)*(1.-step(6.,row));
  vec2 growth=fract(base.xz*vec2(.03824,.06841)+base.zx*vec2(.1018,-.1327))*2.-1.;
  vec3 tilt=commonTangent*growth.x+vec3(0.,0.,growth.y);
  float lean=dot(tilt,vX);
  float variation=smoothstep(117.,254.,distance(cameraPosition,base));
  float side=variation*(1.-elevation);
  #ifdef STREET_TREE
    side*=.21;
  #endif
  vHabit=vec3(st.x*2.-1.,side*lean,side*tint);
  // Allow uneven growth toward a light gap. The extra displacement
  // vanishes at the root and remains inside the survey clearance.
  float lift=clamp((st.y-.06)/.88,0.,1.);
  vP+=tilt*side*min(.071*length(B),.72)*lift*mix(.49,1.,willow);
  vLights=vec4(instanceColor.x,tint,instanceColor.z,
               cloudVisibility(base+B*.65,uAperture,uTime)*visibility);
  #ifdef STREET_TREE
    vLights.z*=mix(.31,1.108,min(1.,st.y+.91*elevation));
  #else
    // The forest plate already carries sky transfer and self-shadow on
    // its growing tips. Reserve the extra shelter for the lower branch.
    vLights.z*=mix(.46,1.02,min(1.,st.y+.91*elevation));
  #endif
  vec4 mvPosition=viewMatrix*vec4(vP,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <logdepthbuf_vertex>
}
`

const fragment=/*glsl*/`
vec4 bough(sampler2D mapField,vec2 st){
  vec2 dx=dFdx(st),dy=dFdy(st);
  float size=length((abs(dx)+abs(dy))*vec2(textureSize(canopy,0)));
  // Preserve separate gaps between shoots, returning to the full
  // filter width once a pixel covers several twigs.
  #ifdef STREET_TREE
    float f=.339+.661*smoothstep(6.,18.,size);
  #else
    float f=.56+.44*smoothstep(6.,18.,size);
  #endif
  return textureGrad(mapField,st,dx*f,dy*f);
}
float transfer(vec2 st,vec4 weights,float zenith){
  vec4 coefficients=bough(canopyDrive,st);
  coefficients.w=(coefficients.w*255.-64.)/191.;
  return mix(max(0.,dot(weights,coefficients)),(zenith*255.-64.)/191.,vZenith);
}
void main(){
  #include <logdepthbuf_fragment>
  float footprint=length(fwidth(vST)*vec2(textureSize(canopy,0)));
  float row=floor(vST.y*8.);
  float willow=step(4.,row)*(1.-step(6.,row));
  float height=(.94-fract(vST.y*8.))/.88;
  float growth=clamp(height*(1.-height),0.,.25);
  float windward=clamp(vHabit.x*1.64,-1.,1.);
  // Deeper skirts on sheltered branches. h - a h(1-h) is
  // monotonic for the entire range, with base and tip fixed.
  float asymmetry=.46*vHabit.z+.59*vHabit.y*windward;
  float fall=growth*asymmetry*mix(.286,.713,willow);
  vec2 drift=vec2(0.,fall*.11);
  vec2 primary=vST+drift;
  vec2 secondaryView=vSecondary+drift;
  vec4 pigment=bough(canopy,primary);
  vec4 finish=bough(canopyFinish,primary);
  vec2 slope=finish.rg*2.-1.;
  float exposure=transfer(primary,vLightA,finish.a);
  vec3 Y=cross(vZ,vX);
  slope.x*=vMix.y;
  if(vMix.x>.00001){
    vec4 second=bough(canopy,secondaryView);
    vec4 secondary=bough(canopyFinish,secondaryView);
    vec2 detail=(secondary.rg*2.-1.)*vec2(vMix.z,1.);
    float exposureB=transfer(secondaryView,vLightB,secondary.a);
    float alpha=mix(pigment.a,second.a,vMix.x);
    float w=second.a*vMix.x/max(.001,alpha);
    slope=mix(slope,detail,w);
    exposure=mix(exposure,exposureB,w);
    finish=mix(finish,secondary,w);
    pigment=vec4(mix(pigment.rgb,second.rgb,w),alpha);
  }
  if(vCap.w>.00001){
    vec2 center=vec2(.875,vCap.z);
    vec2 offset=vCap.xy-center;
    vec2 guard=vec2(.123,.0615);
    bool outside=any(greaterThan(abs(offset),guard));
    vec2 coordTop=center+clamp(offset,-guard,guard);
    vec4 top=bough(canopy,coordTop);
    vec4 upper=bough(canopyFinish,coordTop);
    vec2 detail=mat2(vBearing.y,-vBearing.x,vBearing.x,vBearing.y)*(upper.rg*2.-1.);
    float exposureC=transfer(coordTop,vLightC,upper.a);
    if(outside)top.a=0.;
    float alpha=mix(pigment.a,top.a,vCap.w);
    float w=top.a*vCap.w/max(.001,alpha);
    slope=mix(slope,detail,w);
    exposure=mix(exposure,exposureC,w);
    finish=mix(finish,upper,w);
    pigment=vec4(mix(pigment.rgb,top.rgb,w),alpha);
  }
  float coverage=mix(.478,.265,smoothstep(1.,10.,footprint));
  float sampleArea=smoothstep(coverage-.29,coverage+.32,pigment.a);
  if(uLeafAA){
    if(sampleArea<.075)discard;
  }else{
    if(pigment.a<coverage)discard;
    sampleArea=1.;
  }
  sampleArea*=overlap(vLights.x,uLeafAA);
  vec3 normalG=normalize(vX*slope.x+Y*slope.y+vZ*sqrt(max(.05,1.-dot(slope,slope))));
  vec3 up=groundUp(vP),light=dirLight(vP);
  float age=vLights.y;
  vec3 albedo=pigment.rgb*vec3(1.+.18*age,1.+.039*age,1.-.16*age);
  float cosI=dot(normalG,light);
  vec3 sunSide=vec3(max(0.,cosI))+.71*vec3(.72,.82,.48)*max(0.,-cosI);
  float direct=vLights.w*smoothstep(-.05,.04,dot(up,light));
  vec3 eye=normalize(cameraPosition-vP);
  float e=clamp(dot(up,eye),0.,1.);
  float openness=.81+.065*e;
  // The upper envelope becomes visible before a high-angle view has
  // crossed into the zenith tile. Return the missing projected area.
  float mu=dot(eye,light);
  float side=(1.-smoothstep(.38,.87,e))*(.197+.63*e+.335*max(0.,mu));
  float grazing=.17*e-.15*max(0.,-mu);
  float gain=1.+mix(grazing,side,smoothstep(.23,.57,dot(light,up)));
  float skyRay=clamp((finish.a*255.-64.)/191.,0.,1.);
  float roof=vCap.w;
  #ifndef STREET_TREE
    // As the tree reveals the top projection it no longer needs
    // the full side view compensation for sunlit upper foliage.
    gain=mix(gain,1.,.67*roof);
  #endif
  float skyHeight=smoothstep(.19,.99,mix(height,1.,roof));
  // A patch of sunlit upper foliage can also see the bright zenith
  // while a skirt of hanging shoots screens the concave volume behind.
  float openLeaf=mix(.57,1.36,smoothstep(.47,.71,finish.b));
  float varied=1.+.235*age;
  albedo*=mix(vec3(1.01,.974,.904),vec3(.90,.924,1.02),willow);
  albedo*=mix(1.,varied,.69+.31*willow);
  float mass=smoothstep(.05,.31,height+roof);
  #ifdef STREET_TREE
    openness*=mix(.946,openLeaf*(.53+.40*skyHeight+1.06*skyRay),mass);
    float plume=1.-smoothstep(.5,.97,pigment.a);
    direct*=(.74+.45*skyHeight)*(1.+.35*plume*skyHeight);
  #else
    // Thin ends already carry the unoccluded solar integral. Coverage
    // controls area only. Use the zenith coefficient for the diffuse sky
    // and a broad distribution of side light through the canopy.
    openness*=mix(.91,(.70+.26*skyHeight+.59*skyRay)*mix(1.,openLeaf,.48),mass);
    direct*=mix(.88,1.,skyHeight);
  #endif
  if(row>=4.&&row<5.){
    albedo*=vec3(.83,.97,1.14);
  }
  vec3 sun=direct*uFlux*exposure*(.93+.15*sunSide)*gain/hPi;
  vec3 colour=albedo*(uSkylight*openness+sun);
  gl_FragColor=vec4(lightThroughAir(colour*vLights.z,vP),sampleArea);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function crownMaterial(maps,uniforms,clouds,shadows,distant=false){
  return sampleLeaves(new T.ShaderMaterial({
    name:distant?'Grove • distant canopy':'Grove • crown',
    defines:distant?{DISTANT_CROWN:1,SURVEY_TREE:1}:{SURVEY_TREE:1},
    uniforms:{
      ...uniforms,...clouds?.shadowUniforms,...shadows?.uniforms,
      canopy:{value:maps.canopy},canopyFinish:{value:maps.canopyFinish},
      canopyDrive:{value:maps.canopyDrive}
    },
    side:T.DoubleSide,
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      ${airGLSL}
      ${cloudsFor(clouds)}
      ${streetGLSL(shadows)}
      ${crown}
      ${vertex}
    `,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${airGLSL}
      ${coverage}
      ${crown}
      ${fragment}
    `
  }))
}

