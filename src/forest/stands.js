import * as T from 'three'
import {toXYZ} from '../base/space.js'
import {airGLSL} from '../land/haze.js'
import {relief} from '../land/survey.js'
import {reliefShadow} from '../land/relief.js'
import {coverage,cloudsFor,sampleLeaves} from '../grove/material.js'
import {DX,DZ,NX,NZ} from './plan.js'

// Each occupied plot is one instanced patch. Its proportions follow the
// bounding volume of the trees it replaces. The side views and overhead
// view use a common projection of the sun onto the slope of the cylinder.
const projected=/*glsl*/`
varying vec3 vP;
varying vec4 vViews;
varying vec2 vCap;
varying vec4 vWeight;
varying vec4 vAppearance;
varying vec4 vSideSun;
varying vec4 vCapSun;
varying vec3 vHaze,vTrans;
`

const vertex=/*glsl*/`
uniform vec4 uCanopyBands;
attribute vec4 centreData;
attribute vec4 shapeData;

vec2 columnUV(float j,float row,vec2 st){
  if(mod(j,6.)>=3.)st.x=1.-st.x;
  return (vec2(mod(j,3.),row)+vec2(st.x,1.-st.y))*vec2(.25,.0625);
}
vec2 drive(float j,vec2 light){
  if(mod(j,6.)<3.)return light;
  vec2 axis=vec2(sin(j*PI/3.),cos(j*PI/3.));
  return reflect(light,axis);
}
void main(){
  vec2 sz=centreData.xy;
  float height=centreData.z;
  float datum=highPoint(sz);
  vec3 base=conform(sz,datum);
  vec3 up=groundUp(base),east=vec3(up.y,-up.x,0.);
  vec3 delta=cameraPosition-base-up*height*.55;
  float distanceToEye=length(delta);
  // The sector bounds are deliberately loose for aerial viewing. Cull
  // distant roots against a smaller sphere before evaluating transport.
  // The top projection rotates a unit square inside a unit circle.
  // A patch may also climb 0.78 m for each horizontal metre of slope.
  float bound=1.32*max(shapeData.x,shapeData.y)+1.11*height+1.;
  vec4 clip=projectionMatrix*viewMatrix*vec4(base,1.);
  vec2 cone=abs(vec2(projectionMatrix[0][0],projectionMatrix[1][1]))+
            abs(projectionMatrix[2].xy)+1.;
  if(distanceToEye<uCanopyBands.z || any(greaterThan(abs(clip.xy),vec2(clip.w)+bound*cone))){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec3 eye=delta/distanceToEye;
  vec2 bearing=vec2(dot(eye,east),eye.z);
  bearing=length(bearing)<1.e-5?vec2(0.,1.):normalize(bearing);
  float row=floor(shapeData.z);
  bool single=row>=12.;
  float narrow=.57*step(7.,row);
  float incidence=dot(up,eye);
  // Expose the top of a broad copse earlier than a lone tree. Across a
  // grouped slope the incidence includes the fall of the ground. A single
  // tree always keeps the local gravity axis and its own aspect.
  float elevation;
  if(single)elevation=smoothstep(.31,.815,incidence);
  else{
    incidence+=(datum-highPoint(sz+bearing*18.))*.041;
    elevation=smoothstep(.202+.216*narrow,.616+.199*narrow,incidence);
  }
  float yaw=single?shapeData.y:fract(centreData.w*41.739)*2.*PI;
  mat2 turn=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw));
  vec2 oriented=turn*bearing;
  float phase=atan(oriented.x,oriented.y)*3./PI;
  float sector=floor(phase);
  float share=single?smoothstep(.32,.68,fract(phase)):smoothstep(.27,.73,fract(phase));
  float primary=share>.5?sector+1.:sector;
  float second=share>.5?sector:sector+1.;
  vec2 st=position.xy;
  vViews=vec4(columnUV(primary,row,st),columnUV(second,row,st));
  vec2 span=single?shapeData.xx:shapeData.xy;
  float width=length(span*bearing.yx);
  if(row<12.)width*=1.+.28*abs(bearing.x*bearing.y);
  vec2 axis=vec2(bearing.y,-bearing.x);
  // Allow the corners of the rotated projection to clear the side view.
  vec2 top=mat2(bearing.y,bearing.x,-bearing.x,bearing.y)*(st-.5);
  top*=abs(bearing.x)+abs(bearing.y);
  vec2 xz=top*vec2(1.,-1.);
  vCap=turn*xz;
  vec2 offset=mix(axis*((st.x-.5)*width),xz*span,elevation);
  float arch=(st.y-.5)*(.393+.41*narrow)*(1.-clamp(incidence,0.,1.));
  float climb=mix((st.y-.06)/.88,.695+arch,elevation);
  // Relax very local cliffs toward the root. Tilt on long slopes is
  // preserved even at the join between the quay grid and the global DEM.
  if(single){
    climb=mix((st.y-.06)/.88,.55,elevation);
    vP=base+east*offset.x+vec3(0.,0.,offset.y)+up*(climb*height-.018);
  }else{
    float slope=highPoint(sz+offset)-datum;
    float edge=datum+clamp(slope,-.78*length(offset),.78*length(offset));
    vP=conform(sz+offset,edge+climb*height);
  }
  vec3 light=dirLight(base);
  float altitude=dot(up,light);
  vec2 local=vec2(dot(east,light),light.z);
  local=turn*local/max(.08,length(local));
  vSideSun=vec4(drive(primary,local),drive(second,local));
  vWeight=vec4(min(share,1.-share),elevation,smoothstep(.265,1.,altitude),row);
  // This angular term is constant across one stand.
  float e=clamp(dot(up,eye),0.,1.),mu=dot(light,eye);
  float toward=(1.-smoothstep(.38,.87,e))*(.197+.63*e+.335*max(0.,mu));
  float grazing=.17*e-.15*max(0.,-mu);
  float side=mix(grazing,toward,smoothstep(.0,.37,vWeight.z));
  vCapSun=vec4(local,e,side);
  float openSky=solarAccess(projectSurvey(sz),up,light)*cloudVisibility(base+up*height*.69,uAperture,uTime);
  vec2 band=mix(uCanopyBands.zz,uCanopyBands.ww,vec2(.31,.69)+.31*centreData.w);
  vAppearance=vec4(-smoothstep(band.x,band.y,distanceToEye),
                     (fract(shapeData.z)-.5)*2.12,shapeData.w,openSky);
  vHaze=lightThroughAir(vec3(0.),vP);
  vTrans=lightThroughAir(vec3(1.),vP)-vHaze;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  #include <logdepthbuf_vertex>
}
`

const fragment=/*glsl*/`
uniform sampler2D uStands;
uniform sampler2D uIrradiance;
uniform sampler2D canopy,canopyFinish,canopyDrive;
uniform bool uLeafAA;
vec4 sampleWood(vec2 st,vec2 sun,float level) {
  if(vWeight.w>11.5){
    vec2 uv=vec2(st.x,2.*st.y-1.5);
    vec4 paint=textureLod(canopy,uv,level);
    vec4 finish=textureLod(canopyFinish,uv,level);
    vec4 drive=textureLod(canopyDrive,uv,level);
    drive.w=(drive.w*255.-64.)/191.;
    vec4 phase=max(vec4(sun.x,-sun.x,sun.y,-sun.y),vec4(0.));
    float sky=max(0.,(finish.w*255.-64.)/191.);
    float facing=dot(phase,drive)/max(.0001,dot(phase,vec4(1.)));
    float light=mix(max(0.,facing),sky,vWeight.z);
    float y=(.94-fract(uv.y*8.))/.88;
    float reach=smoothstep(.19,.99,mix(y,1.,vWeight.y));
    float openLeaf=mix(.57,1.36,smoothstep(.47,.71,finish.b));
    float openness=mix(.91,(.70+.26*reach+.59*sky)*mix(1.,openLeaf,.48),smoothstep(.05,.31,y+vWeight.y));
    float gain=1.+vCapSun.w*(1.-.67*vWeight.y);
    float e=vCapSun.z;
    vec3 ambient=uSkylight*(.81+.065*e)*openness;
    vec3 direct=uFlux*light*vAppearance.w*mix(.88,1.,reach)*gain/hPi;
    // Match the projected crown’s interpolated height gradient. A
    // side view has two rows of vertices, both exposed in the cap.
    float shoulder=mix(.06+.88*y,1.,.91*vWeight.y);
    return vec4(paint.rgb*(ambient+direct)*paint.a*mix(.46,1.02,shoulder),paint.a);
  }
  // The common projection above uses a row pitch of 1/16. The joined
  // atlas has twelve rows, both nursery plates have eight.
  st.y*=4./3.;
  vec4 colour=textureLod(uStands,st,level);
  vec4 light=textureLod(uIrradiance,st,level);
  float horizon=max(0.,light.r+dot(light.gb-.5,sun));
  float drive=mix(horizon,(light.a*255.-64.)/191.,vWeight.z);
  // The same grazing-light response as the crown tier. The zenith-facing
  // shoulder sees more open sky than the shaded skirt. The atlas already
  // contains attenuation by the neighbouring crowns.
  float e=vCapSun.z;
  float shoulder=smoothstep(.542,.83,e);
  float openLeaf=clamp((light.a*255.-64.)/191.,0.,1.);
  float side=vCapSun.w*(1.-.33*smoothstep(.367,.573,e));
  vec3 diffuse=uSkylight*(.79+.05*e)*(1.+shoulder*(.12+.41*openLeaf));
  vec3 incident=uFlux*(drive*vAppearance.w/hPi)*(.93+side+.195*shoulder);
  // Seen obliquely, the top of the stand still has crowns in front
  // of it. Account for shade until each tree also shows its cap.
  float overlapCap=vWeight.y*(1.-smoothstep(.394,.691,e));
  diffuse*=1.-.095*overlapCap;
  incident*=1.-.38*overlapCap;
  return vec4(colour.rgb*(diffuse+incident)*colour.a,colour.a);
}
void main(){
  #include <logdepthbuf_fragment>
  float footprint=length(fwidth(vViews.xy)*vec2(512.,2048.));
  float level=clamp(log2(max(.5,footprint))-.24,0.,4.9);
  if(vWeight.w>11.5)level=clamp(log2(max(.5,1.125*footprint)*mix(.56,1.,smoothstep(5.33,16.,footprint))),0.,4.9);
  if(vAppearance.x>=-.0001)discard;
  // The fine crown and an isolated tree share their coverage. Make the
  // matching silhouette opaque before the individual crown gives up any
  // more samples, preventing a dip in density at the handoff.
  float reveal=overlap(uLeafAA&&vWeight.w>11.5?vAppearance.x*1.91:vAppearance.x,uLeafAA);
  vec4 colour=vec4(0.);
  if(vWeight.y<.99999){
    colour=sampleWood(vViews.xy,vSideSun.xy,level);
    if(vWeight.x>.0001)colour=mix(colour,sampleWood(vViews.zw,vSideSun.zw,level),vWeight.x);
  }
  if(vWeight.y>.00001){
    vec2 coord=(vec2(3.,vWeight.w)+.5+vCap)*vec2(.25,.0625);
    vec4 upper=vec4(0.);
    if(max(abs(vCap.x),abs(vCap.y))<.491)upper=sampleWood(coord,vCapSun.xy,level);
    colour=mix(colour,upper,vWeight.y);
  }
  float edge=mix(.37,.235,smoothstep(1.,4.,level));
  if(vWeight.w>11.5)edge=mix(.478,.265,smoothstep(1.,10.,1.125*footprint));
  if(uLeafAA){
    reveal*=smoothstep(max(.046,edge-.203),edge+.236,colour.a);
    if(reveal<.075)discard;
  }else if(colour.a<edge)discard;
  float age=vAppearance.y;
  vec3 tint=vec3(1.+.18*age,1.+.039*age,1.-.16*age)*vAppearance.z;
  if(vWeight.w>11.5){
    float willow=step(15.5,vWeight.w)*(1.-step(17.5,vWeight.w));
    tint*=mix(vec3(1.01,.974,.904),vec3(.90,.924,1.02),willow);
    tint*=1.+.235*age*(.69+.31*willow);
    if(abs(vWeight.w-16.)<.5)tint*=vec3(.83,.97,1.14);
  }
  gl_FragColor=vec4(colour.rgb*tint/colour.a*vTrans+vHaze,reveal);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function makeStands({plan,irradiance,stands,rig,survey,clouds,bands,grove}){
  const material=new T.ShaderMaterial({
    name:'Distant woodland • measured canopy',
    uniforms:{
      ...rig.uniforms,...clouds?.shadowUniforms,uCanopyBands:bands,
      canopy:{value:grove.canopy},canopyDrive:{value:grove.canopyDrive},canopyFinish:{value:grove.canopyFinish},
      uDEM:{value:survey.land.map},uPort:{value:survey.quay.map},
      uHorizon:{value:survey.horizon},uStands:{value:stands},uIrradiance:{value:irradiance}
    },
    defines:{SURVEY_TREE:1},side:T.DoubleSide,
    vertexShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      ${airGLSL}
      ${relief}
      ${reliefShadow}
      ${cloudsFor(clouds)}
      ${projected}
      ${vertex}
    `,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${airGLSL}
      ${coverage}
      ${projected}
      ${fragment}
    `
  })
  sampleLeaves(material)
  const group=new T.Group()
  group.name='Distant woodland • ©swisstopo'
  for(const {tx,tz,block,data} of plan.tiles){
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3))
    g.setIndex([0,1,2,0,2,3])
    const input=new T.InstancedInterleavedBuffer(data,8)
    g.setAttribute('centreData',new T.InterleavedBufferAttribute(input,4,0))
    g.setAttribute('shapeData',new T.InterleavedBufferAttribute(input,4,4))
    g.instanceCount=data.length/8
    const mid=toXYZ((tx+.5*block-NX/2)*DX,200,(tz+.5*block-NZ/2)*DZ)
    g.boundingSphere=new T.Sphere(mid,Math.hypot(DX,DZ)*block*.5+360)
    const mesh=new T.Mesh(g,material)
    mesh.matrixAutoUpdate=false
    mesh.name='Woodland • '+tx+','+tz
    group.add(mesh)
  }
  return {group,dispose(){
    for(const mesh of group.children)mesh.geometry.dispose()
    group.clear()
    material.dispose()
  }}
}
