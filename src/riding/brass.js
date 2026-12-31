import {Matrix3,Matrix4,Vector3} from 'three';
import {joints} from '../civic/articulation.js';
import {smooth} from '../base/space.js';
import {spindle,paddle,stroke} from './bell.js';
import {tubeHardware} from './alloy.js';

// The fleet's brass swatch also covers plated parts. Restore a conducting
// surface on the wiped dome before Three evaluates either lighting lobe.
// Normal-incidence reflectance from Querry's Cu70Zn30 optical constants
// at 620, 550 and 450 nm. The swatch's linear red before occlusion is .58.
const polishedDome=/*glsl*/`
  #ifdef CYCLE_MIRROR
    if(all(equal(finishTile,vec2(2.,2.)))&&onBell(vWorkshop.xyz)){
      vec3 q=vWorkshop.xyz-bellCentre;
      // The underside, rolled edge and recessed screw retain their oxide.
      float polish=smoothstep(.008,.015,q.y)*smoothstep(.0035,.0074,length(q.xz));
      polish*=uWear*(1.-smoothstep(1.4,3.8,length(vViewPosition)));
      vec3 alloy=vec3(.871,.789,.434)*min(1.03,diffuseColor.r/.58);
      diffuseColor.rgb=mix(diffuseColor.rgb,alloy,polish);
      metalnessFactor=mix(metalnessFactor,1.,polish);
      roughnessFactor*=1.-.27*polish;
    }
  #endif
  #include <lights_physical_fragment>
`;

// The street probe omits the bicycle and rider. Intersect the same
// specular ray with their closest shapes in the steering frame. Distances
// below are in metres, measured on the posed bike before lean and camber.
export const closeBrass=/*glsl*/`
#define CYCLE_MIRROR
uniform mat3 uWorldToBars;
uniform mat4 uFrameToBars;
uniform vec3 uRingMotion,uStrikerTip,uBasket;
uniform vec3 uLeftKnee,uRightKnee;
const vec3 bellCentre=vec3(${spindle.toArray().join(',')});
bool onBell(vec3 p){
  vec3 q=p-bellCentre;
  return q.y>.005&&q.y<.029&&dot(q.xz,q.xz)<.028*.028;
}
vec4 capsule(vec3 p,vec3 v,vec3 a,vec3 b,float radius,float spread){
  vec3 d=b-a,e=a-p;
  vec3 q=d-v*dot(v,d);
  float t=clamp(-dot(q,e)/max(1.e-8,dot(q,q)),0.,1.);
  vec3 toHit=e+d*t;
  float along=dot(v,toHit);
  vec3 offset=v*along-toHit;
  float r=length(offset);
  float width=.00048+abs(along)*spread;
  // Filter both edges. A distant wire much thinner than the lobe
  // obscures only a fraction of the street, even on its centreline.
  float cover=smoothstep(-width,width,radius-r)-smoothstep(-width,width,-radius-r);
  vec3 n=(offset-v*sqrt(max(0.,radius*radius-r*r)))/max(r,radius);
  return vec4(n,cover*smoothstep(0.,radius,along));
}
float localHit(vec3 p,vec3 v,vec3 a,vec3 b,float radius,float spread){
  return capsule(p,v,a,b,radius,spread).w;
}
vec3 inBars(vec3 p){
  return (uFrameToBars*vec4(p,1.)).xyz;
}
// Elbows and head stay with the rider as the hands turn. A grazing ray
// from the tilted meter can see the shaded chin through the cover glare.
vec4 riderSurface(vec3 p,vec3 v,float spread,out vec3 n){
  n=vec3(0.);
  if(uRingMotion.x<=0.)return vec4(0.);
  float blur=spread+.036;
  vec4 head=capsule(p,v,inBars(vec3(0.,1.645,.56)),inBars(vec3(0.,1.742,.56)),.103,blur);
  float neck=localHit(p,v,inBars(vec3(0.,1.495,.679)),inBars(vec3(0.,1.59,.583)),.079,blur);
  vec4 shoulder=capsule(p,v,inBars(vec3(-.147,1.443,.719)),inBars(vec3(.147,1.443,.719)),.112,blur);
  vec4 jacket=capsule(p,v,inBars(vec3(0.,1.158,.868)),inBars(vec3(0.,1.432,.716)),.163,blur);
  float hair=smoothstep(-.14,.36,head.y);
  vec3 face=mix(vec3(.196,.114,.079),vec3(.047,.034,.023),hair);
  vec3 colour=mix(vec3(.124,.173,.135),face,head.a);
  n=mix(mix(jacket.xyz,shoulder.xyz,shoulder.a),head.xyz,head.a);
  float cover=max(max(head.a,neck),max(shoulder.a,jacket.a));
  if(v.y<.12&&p.y>.98&&v.z>.04){
    // Below the shirt the two trouser legs alternately mask the road.
    vec4 left=capsule(p,v,inBars(vec3(-.112,1.045,.846)),inBars(uLeftKnee),.083,blur);
    vec4 right=capsule(p,v,inBars(vec3(.112,1.045,.846)),inBars(uRightKnee),.083,blur);
    vec4 leg=left.a>right.a?left:right;
    colour=mix(colour,vec3(.078,.116,.163),leg.a);
    n=mix(n,leg.xyz,leg.a);
    cover=max(cover,leg.a);
  }
  return vec4(colour,1.)*(cover*uRingMotion.x);
}
vec4 riderReflection(vec3 p,vec3 v,float spread){
  vec3 n;
  return riderSurface(p,v,spread,n)*vec4(uSkylight,1.);
}
// The mesh has a warmer leather palm, open fingertips and light crochet
// over the knuckles. Include the same key on the facing side of the mitt.
vec4 gloveReflection(vec3 p,vec3 v,vec3 key,float side,float spread){
  float reach=side<0.?uRingMotion.y:0.;
  vec3 palm=vec3(.252*side,1.099,.258)+reach*vec3(.008,.004,-.009);
  vec3 wrist=vec3(.233*side,1.142,.346)+reach*vec3(.004,.006,-.012);
  vec3 elbow=inBars(vec3(.239*side,1.151,.61));
  vec4 cloth=capsule(p,v,wrist,elbow,.059,spread);
  vec4 sleeve=capsule(p,v,elbow,inBars(vec3(.169*side,1.429,.731)),.072,spread);
  if(sleeve.a>cloth.a)cloth=sleeve;
  vec4 mitt=capsule(p,v,palm,wrist,.037,spread);
  vec3 finger=side<0.?mix(vec3(-.203,1.083,.248),uStrikerTip+vec3(-.002,-.001,.014),reach):
    vec3(.224,1.072,.268);
  vec4 pad=capsule(p,v,palm+vec3(-.026*side,-.017,.025),finger,.013,spread);
  float cover=max(cloth.a,max(mitt.a,pad.a));
  vec3 n=mix(mix(cloth.xyz,mitt.xyz,mitt.a),pad.xyz,pad.a);
  vec3 hide=mix(vec3(.184,.094,.055),vec3(.528,.421,.318),smoothstep(-.08,.76,n.y));
  vec3 albedo=mix(mix(vec3(.148,.226,.174),hide,mitt.a),vec3(.421,.218,.132),pad.a);
  vec3 light=uSkylight*(.59+.32*n.y);
  light+=key*(.123*max(0.,dot(n,uWorldToBars*uLocalKey)));
  cover*=uRingMotion.x;
  return vec4(albedo*light*cover,cover);
}
// Intersect the top rail, carrying handle and oak deck at their fork
// offsets. A ray between the open rails continues to the lane probe.
vec4 carrierReflection(vec3 p,vec3 v,vec3 key,float spread){
  if(uBasket.x<.5||v.y>=0.||v.z>=0.)return vec4(0.);
  p.yz-=uBasket.yz;
  vec2 deck=p.xz+v.xz*((.771-p.y)/v.y);
  float width=.0005+abs(p.y-.771)*spread;
  vec2 edge=vec2(.152,.1085)-abs(deck-vec2(0.,-.092));
  float wood=smoothstep(-width,width,min(edge.x,edge.y))*step(.771,p.y);
  vec3 oak=vec3(.46,.293,.154)*(uSkylight+.18*key*max(0.,(uWorldToBars*uLocalKey).y));
  vec4 result=vec4(oak*wood,wood);
  float front=localHit(p,v,vec3(-.155,.974,-.233),vec3(.155,.974,-.233),.0055,spread);
  float back=localHit(p,v,vec3(-.155,.974,.049),vec3(.155,.974,.049),.0055,spread);
  float x=.1935*sign(p.x);
  float side=localHit(p,v,vec3(x,.974,-.196),vec3(x,.974,.011),.0055,spread);
  float bail=localHit(p,v,vec3(-.069,.991,-.237),vec3(.069,.991,-.237),.010,spread);
  result=mix(result,vec4(uSkylight*.045,1.),max(max(front,back),side));
  return mix(result,vec4(uSkylight*vec3(.237,.105,.046),1.),bail);
}
float readerHit(vec3 p,vec3 v,float spread){
  if(uBasket.x<.5)return localHit(p,v,vec3(-.012,1.067,.181),vec3(.012,1.067,.181),.015,spread);
  // Cast against the inclined box rather than a spherical stand-in that
  // swallows part of the straight bar below the back edge of the LCD.
  const mat2 tilt=mat2(.808,-.589,.589,.808);
  p-=vec3(0.,1.084,.196);
  p.yz=tilt*p.yz;v.yz=tilt*v.yz;
  vec3 extent=vec3(.038,.013,.036);
  vec3 inv=1./max(abs(v),vec3(.00001));
  vec3 near=(-p*(2.*step(0.,v)-1.)-extent)*inv,far=near+2.*extent*inv;
  float start=max(max(near.x,near.y),near.z);
  float width=.00055+abs(start)*spread;
  float d=min(min(far.x,far.y),far.z)-max(start,0.);
  return smoothstep(-width,width,d);
}
vec3 reflectBars(vec3 background,vec3 reflectedRay,vec3 key,float roughness){
  vec3 p=vWorkshop.xyz;
  if(!onBell(p))return background;
  vec3 v=normalize(uWorldToBars*reflectedRay);
  float spread=.019+roughness*roughness*1.27;
  // Composite from far to near. In particular the finger presses the
  // back of the button and cannot erase the silhouette of its front.
  vec4 hit=carrierReflection(p,v,key,spread);
  if(uRingMotion.x>0.){
    // The polished shell resolves the sunward cheek, jacket and knees.
    vec3 n;
    vec4 rider=riderSurface(p,v,spread,n);
    rider.rgb*=uSkylight*(.68+.29*n.y)+key*(.227*max(0.,dot(n,uWorldToBars*uLocalKey)));
    hit+=rider*(1.-hit.a);
    vec4 hand=gloveReflection(p,v,key,v.x<0.?-1.:1.,spread);
    hit=hand+hit*(1.-hand.a);
  }
  vec3 result=hit.rgb+background*(1.-hit.a);
  float bezel=readerHit(p,v,spread);
  result=mix(result,uSkylight*vec3(.026,.04,.035),bezel);
  vec3 elbow=vec3(-.158,1.067,.175);
  vec4 bar=capsule(p,v,vec3(0.,1.056,.164),elbow,.0117,spread);
  vec4 bend=capsule(p,v,elbow,vec3(-.218,1.083,.223),.0117,spread);
  if(bend.a>bar.a)bar=bend;
  if(bar.a>0.){
    // Only rays that reach the handlebar need a second, broader bounce.
    vec3 barNormal=transpose(uWorldToBars)*bar.xyz;
    vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 steel=sampleLane(point,barNormal,reflect(reflectedRay,barNormal),.36);
    result=mix(result,steel*vec3(.51,.49,.44),bar.a);
  }
  float grip=localHit(p,v,vec3(-.212,1.082,.218),vec3(-.304,1.103,.319),.017,spread);
  result=mix(result,uSkylight*vec3(.053,.034,.021),grip*(1.-hit.a));
  vec3 axle=vec3(-.167,1.092,.190)+uRingMotion.z*vec3(-.0024,0.,-.004);
  float striker=localHit(p,v,axle,uStrikerTip,.0032,spread);
  float button=localHit(p,v,uStrikerTip,uStrikerTip,.0102,spread);
  return mix(result,uSkylight*vec3(.033,.04,.038),max(striker,button));
}
${tubeHardware}
// The broad base and narrow topcoat see the same silhouettes, with less
// contrast through the satin undercoat. Return premultiplied radiance.
vec4 tubeReflection(vec2 tile,vec3 reflectedRay,vec3 key,float roughness){
  vec3 p=vWorkshop.xyz;
  bool frame=vWorkshop.w<.5;
  bool bar=!frame&&vWorkshop.w<1.5&&p.y>1.026&&abs(p.x)>.023;
  if(tile.y!=3.||tile.x>1.||p.z<.088||p.z>.536||
    (!bar&&!(frame&&abs(p.x)<.055&&p.y>.406)))return vec4(0.);
  if(frame)p=inBars(p);
  vec3 v=normalize(uWorldToBars*reflectedRay);
  bool brushed=abs(vWorkshop.w-1.25)<.05;
  float spread=brushed?.023+.97*roughness*roughness:.032+.26*roughness*roughness;
  float meter=readerHit(p,v,spread);
  float bell=localHit(p,v,vec3(-.133,1.098,.167),vec3(-.133,1.105,.167),.023,spread);
  float headset=localHit(p,v,vec3(0.,.931,.237),vec3(0.,1.024,.271),.022,spread);
  if(frame){
    headset=max(headset,localHit(p,v,vec3(-.198,1.08,.194),vec3(.198,1.08,.194),.012,spread));
    meter=max(meter,localHit(p,v,vec3(0.,1.024,.271),vec3(0.,1.056,.164),.017,spread));
  }
  float metal=max(bell,headset);
  vec3 light=uSkylight*mix(vec3(.174,.164,.151),vec3(.48,.265,.066),bell)*metal;
  vec4 hit=mix(vec4(light,metal),vec4(uSkylight*vec3(.026,.038,.033),1.),meter);
  if(brushed){
    vec4 controls=handleReflection(p,v,spread);
    hit=controls+hit*(1.-controls.a);
  }
  if(bar)hit+=carrierReflection(p,v,key,spread)*(1.-hit.a);
  if(uRingMotion.x>0.){
    vec4 hand=gloveReflection(p,v,key,v.x<0.?-1.:1.,spread);
    hit+=hand*(1.-hit.a);
    hit+=riderReflection(p,v,spread)*(1.-hit.a);
  }
  return hit;
}
`;

export function brassReflection(material){
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-polished-bell-1';
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',polishedDome);
  };
  const toWorld=new Matrix4(),axis=new Vector3(0,1,0);
  const uWorldToBars={value:new Matrix3()},uFrameToBars={value:new Matrix4()},uRingMotion={value:new Vector3()};
  const uStrikerTip={value:new Vector3(...paddle)},uBasket={value:new Vector3(Number(!!material.userData.cycleBasket),0,0)};
  const uLeftKnee={value:new Vector3()},uRightKnee={value:new Vector3()},planted=new Vector3(-.205,.597,.837);
  const before=material.onBeforeRender;
  material.onBeforeRender=function(renderer,scene,camera,geometry,object,group){
    before.call(this,renderer,scene,camera,geometry,object,group);
    const steer=object.skeleton.bones[joints.steer].matrixWorld;
    const fork=object.skeleton.bones[joints.fork].matrixWorld;
    toWorld.multiplyMatrices(object.matrixWorld,steer);
    uWorldToBars.value.setFromMatrix4(toWorld).invert();
    uFrameToBars.value.copy(steer).invert();
    // Caster compensation slides the basket along the steering axis.
    uBasket.value.y=fork.elements[13]-steer.elements[13];
    uBasket.value.z=fork.elements[14]-steer.elements[14];
  };
  return {
    uniforms:{uWorldToBars,uFrameToBars,uRingMotion,uStrikerTip,uBasket,uLeftKnee,uRightKnee},
    update(state,signal){
      const angle=signal?.turn??0;
      uStrikerTip.value.fromArray(paddle).sub(spindle).applyAxisAngle(axis,angle).add(spindle);
      uRingMotion.value.set(state.riding?smooth(.76,.98,state.mountBlend??1):0,
        signal?.reach??0,-angle/stroke);
      if(!state.riding)return;
      // First two harmonics of the fitted knee path, sampled at twelve
      // crank angles. Coasting holds the phase and stopping plants one foot.
      const a=state.crank??0,c=Math.cos(a),s=Math.sin(a);
      const x=.018*c+.005*s,y=.096*c-.062*s,z=.059*s-.082*c,h=.765-.043*s*c;
      uRightKnee.value.set(.192+x,h+y,.557+z);
      uLeftKnee.value.set(-.192+x,h-y,.557-z).lerp(planted,state.rest??0);
    }
  };
}
