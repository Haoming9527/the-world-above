import {Vector3,Vector4,HalfFloatType} from 'three';
import {HOME,SUN_RADIUS} from '../base/space.js';
import {limb} from '../base/beam.js';

// Radial scale, exponent and integrated fraction of the incident light
// for the central and extended scatter in sensor coordinates.
export const lobes=[[.013,1.71,.033],[.044,1.56,.017]];

// Pupil diameter, edge and area in mm, mm and mm². The far-field
// coefficient for one straight edge is b*lambda/(4*pi²*area). Divide
// by the area of the brightness profile for the transverse convolution.
export function stopProfile(stop,angle,diameter){
  const b=diameter*Math.sin(Math.PI/7),area=7*diameter*diameter*Math.sin(2*Math.PI/7)/8;
  const profile=1-limb/3;
  // Match the central peak of the disc convolved with each lobe to
  // first order in radius². For a close emitter this becomes a wide
  // kernel of finite radiance instead of an increasing point singularity.
  const variance=angle*angle*(15-7*limb)/(10*(3-limb));
  return stop.set(Math.hypot(angle,.00057/b),b/(4*Math.PI**3*area*profile),
    lobes[0][0]**2+lobes[0][1]*variance,lobes[1][0]**2+lobes[1][1]*variance);
}

// Perspective projection of a sphere. Its silhouette shifts away from
// the optical axis as the eye approaches. Find the two tangents per axis,
// then intersect that interval with the gate. When the disc is small,
// align the lattice with real 2x2 cells for exact partial obscuration.
export function coverageWindow(field,x,y,z,r,f,width,height){
  const projection=z*z-r*r;
  if(projection<=0)return false;
  const at=f*z/projection;
  const k=f*r/projection;
  const hx=width*.5+x*at,hy=height*.5+y*at;
  const dx=k*Math.sqrt(projection+x*x)+2.5;
  const dy=k*Math.sqrt(projection+y*y)+2.5;
  if(hx+dx<=0||hx-dx>=width||hy+dy<=0||hy-dy>=height)return false;
  const x0=Math.max(0,hx-dx),x1=Math.min(width,hx+dx);
  const y0=Math.max(0,hy-dy),y1=Math.min(height,hy+dy);
  const sx=Math.max(2,(x1-x0)/16),sy=Math.max(2,(y1-y0)/16);
  const xMid=.5*(x0+x1),yMid=.5*(y0+y1);
  field.set(sx===2?Math.round(xMid):xMid,sy===2?Math.round(yMid):yMid,sx,sy);
  return true;
}

// A finite aperture is the one light in this world capable of reaching
// the upper half of a 16F channel. Integrate its *visible* radiance after
// glass, clouds and foreground occlusion. The ordinary image pyramid
// already receives the first 105 units. This pass accounts for the
// missing tail in angular units, independently of the render resolution.
const incident=/*glsl*/`
  uniform sampler2D uPlate;
  uniform sampler2D uClouds;
  uniform bool uMerged;
  uniform vec4 uField;
  uniform float uFocal;
  void main(){
    vec2 size=vec2(textureSize(uPlate,0));
    vec3 total=vec3(0.);
    // At normal viewing distances each bilinear tap integrates a
    // complete 2x2 block. Omit samples beyond the physical gate.
    for(int i=0;i<16;i++)for(int j=0;j<16;j++){
      vec2 site=uField.xy+(vec2(i,j)-7.5)*uField.zw;
      // A bilinear read on the edge clamps to one pixel. Integrate
      // only the part of that cell covered by this finite sensor.
      vec2 coverage=clamp((size*.5-abs(site-size*.5))/uField.zw+.5,0.,1.);
      if(coverage.x*coverage.y<=0.)continue;
      vec2 offset=(site-.5*size)/uFocal;
      float cosine=inversesqrt(1.+dot(offset,offset));
      vec2 p=site/size;
      vec3 sampleL=textureLod(uPlate,p,0.).rgb;
      if(!uMerged)sampleL*=1.-textureLod(uClouds,p,0.).a;
      float peak=max(sampleL.r,max(sampleL.g,sampleL.b));
      float solid=cosine*cosine*cosine*coverage.x*coverage.y;
      total+=sampleL*(solid*max(0.,1.-105./max(peak,1.)));
    }
    vec3 flux=total*(uField.z*uField.w/(uFocal*uFocal));
    // Very near the active head the sensor can subtend over a steradian.
    // Store a shared binary scale to preserve that integral on RGBA16F.
    float scale=max(max(flux.r,flux.g),flux.b)>60000.?8.:1.;
    gl_FragColor=vec4(flux/scale,scale);
  }`;

export const strayGLSL=/*glsl*/`
  uniform vec4 uChief;
  uniform vec4 uStop;
  uniform sampler2D uIncident;
  // Normalised two-dimensional Moffat kernels per steradian. A sharp
  // central wing and a much weaker extended veil, both camera-space.
  float wing(float r2,float a2,float b){
    return (b-1.)/(3.14159265*a2)*pow(1.+r2/a2,-b);
  }
  // Far-field edge integral for a seven-sided stop. Across each
  // streak the finite source broadens the narrow slit diffraction
  // pattern into a chord of the limb-darkened collector.
  vec3 edgeSpread(vec2 delta,float r2){
    // The blade normal changes slightly along a curved edge. Its
    // angular width broadens the transverse profile away from centre.
    float radius=sqrt(uStop.x*uStop.x+.000841*r2);
    float sum=0.;
    vec2 edge=vec2(.979855,.199709);
    for(int j=0;j<7;j++){
      float y=dot(delta,edge)/radius;
      float x=max(0.,1.-y*y);
      sum+=${(2*(1-limb)).toFixed(6)}*sqrt(x)+${(.5*limb*Math.PI).toFixed(8)}*x;
      edge=mat2(.623489802,.781831482,-.781831482,.623489802)*edge;
    }
    return vec3(.000610,.000545,.000462)*(sum*uStop.y/(radius*(r2+radius*radius)));
  }
  vec3 strayLight(vec2 uv){
    if(uChief.w==0.)return vec3(0.);
    vec2 delta=(uv-uChief.xy)*uChief.zw;
    float r2=dot(delta,delta);
    if(r2>.36)return vec3(0.);
    vec4 incidentLight=texelFetch(uIncident,ivec2(0),0);
    vec3 flux=incidentLight.rgb*incidentLight.a;
    float lobe=${lobes[0][2]}*wing(r2,uStop.z,${lobes[0][1]})+${lobes[1][2]}*wing(r2,uStop.w,${lobes[1][1]});
    return flux*(lobe+edgeSpread(delta,r2))*(1.-smoothstep(.16,.36,r2));
  }`;

export function strayTransport({renderer,camera,rig,screenPass,hdrTarget,uniforms}){
  const optical=hdrTarget(renderer,1,1,0,false);
  optical.texture.name='Light at the entrance pupil';
  const v={
    uPlate:{value:null},uClouds:uniforms.uClouds,uMerged:{value:false},
    uField:{value:new Vector4()},uFocal:{value:0}
  };
  const pass=screenPass(v,incident);
  const chief=new Vector4(0,0,0,0),stop=new Vector4();
  Object.assign(uniforms,{uChief:{value:chief},uStop:{value:stop},uIncident:{value:optical.texture}});
  const zero=new Vector3(0,HOME+1.6,0),relative=new Vector3();
  function render(focus){
    chief.w=0;
    if(optical.texture.type!==HalfFloatType||rig.uniforms.uFlux.value.r<=.0001)return;
    const head=rig.uniforms.uAperture.value;
    relative.copy(head).applyMatrix4(camera.matrixWorldInverse);
    const d=relative.length(),radius=SUN_RADIUS*head.distanceTo(zero);
    if(-relative.z<=radius||d<=radius)return;
    const cosine=-relative.z/d;
    const {x,y,z}=relative;
    relative.applyMatrix4(camera.projectionMatrix);
    const centreX=.5*(1+relative.x),centreY=.5*(1+relative.y);
    const developed=uniforms.uUseFilm.value;
    const plate=developed?uniforms.uResolved.value:
      focus?uniforms.uOpticalFrame.value:uniforms.uFrame.value;
    const {width,height}=plate.image;
    const f=.5*height*camera.projectionMatrix.elements[5];
    if(!coverageWindow(v.uField.value,x,y,-z,radius,f,width,height))return;
    chief.set(centreX,centreY,width/f,height/f);
    stopProfile(stop,radius/(d*cosine),focus?.pupil??camera.getFocalLength()/8);
    v.uPlate.value=plate;
    v.uMerged.value=developed||!!focus;
    v.uFocal.value=f;
    pass.draw(renderer,optical);
  }
  return {render,optical};
}
