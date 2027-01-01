import {coatTread} from './rubber.js';
import {serviceAge} from '../cycles/service.js';
import {cycleCentroids} from '../civic/spokes.js';

// Positions stay in the original bicycle frame. The same contact paths
// are visible on both the player's close model and passing road bikes.
export const service=/*glsl*/`
  uniform float uServiceAge;
  void cargoWear(vec3 p,float grit,inout vec3 stain,inout float rough){
    // Interpolate the two traces left by the 8 mm cords. A load can
    // deflect them outwards, so the wax wears through beside the cord.
    float x=abs(p.x);
    float top=smoothstep(.760,.762,p.y);
    float path=.026+.026*(1.-smoothstep(.962,1.054,p.z))+
      .033*smoothstep(1.146,1.321,p.z)+.023*smoothstep(1.317,1.368,p.z);
    float d=x-path+.0014*grit;
    float end=1.-smoothstep(1.338,1.371,p.z);
    float load=top*end*(.66+.51*uServiceAge);
    float track=load*(1.-smoothstep(.003,.012,abs(d)));
    float chafe=load*(1.-smoothstep(.001,.0048,abs(d-.009-.004*uServiceAge)));
    stain*=1.-vec3(.44,.51,.56)*track+vec3(.21,.32,.41)*chafe;
    rough+=.11*chafe-.076*track;
  }
  void mudguardWear(vec3 p,float u,float grit,inout vec3 stain,inout float rough){
    bool rear=p.z>1.;
    float end=(244.-1024.*u)/232.*(rear?1.29:1.08);
    float x=abs(p.x);
    float lip=smoothstep(.016,.03,x+.0022*grit);
    float spray=1.-smoothstep(.045,.41,end+.058*grit);
    // Water pools behind the rear reflector's 43 x 63 mm gasket and
    // runs down from the two corners. The front guard has no reflector.
    float edge=abs(end-.186)-.0315;
    float rim=rear?1.-smoothstep(.001,.013,max(edge,x-.0215)+.003*grit):0.;
    float trail=rear?1.-smoothstep(.001,.008,abs(x-.021+.013*(end-.16)+.002*grit)):0.;
    trail*=smoothstep(.006,.046,end)*(1.-smoothstep(.132,.17,end));
    float spot=smoothstep(.026,.265,grit);
    float sediment=spray*((.081+.31*lip)*(.48+1.61*spot)+.25*trail+.26*spot);
    sediment=clamp((.69+.62*uServiceAge)*sediment,0.,.66);
    stain=mix(stain,vec3(.202,.11,.064),sediment);
    stain*=1.-.48*rim-.19*trail-.21*spot*spray;
    rough+=.39*sediment+.14*rim;
  }
  void casingWear(float r,float grit,inout vec3 stain,inout float rough){
    // A line of dust settles just above the rim. The raised 4 mm tape
    // shelters a darker narrow channel on its inside edge.
    float bead=1.-smoothstep(.001,.004,abs(r-.318+.0007*grit));
    float recess=1.-smoothstep(.00045,.0021,abs(r-.324+.00024*grit));
    float amount=.65+.46*uServiceAge;
    float deposit=.26*bead*amount*clamp(.76+.71*grit,0.,1.);
    stain=mix(stain,vec3(.17,.116,.068),deposit)*(1.-.39*recess*amount);
    rough+=.15*deposit+.077*recess;
  }
`;

const traffic=/*glsl*/`
  {
    vec3 p=vWorkshop.xyz;
    vec2 tile=floor(vMapUv*4.);
    bool wood=all(equal(tile,vec2(0.,2.)));
    int joint=int(vWorkshop.w+.5);
    bool guard=all(equal(tile,vec2(0.,3.)))&&abs(p.x)<.032&&p.y<.57&&
      ((joint==11&&p.z>.29)||(joint==0&&p.z>1.42));
    if(guard||wood){
      float d=length(vViewPosition);
      float strength=1.-smoothstep(3.8,7.5,d);
      vec2 t=guard?vec2(p.x*2.65+.25,p.y*.91+.02*p.z):p.xz*vec2(4.6,3.67);
      vec2 uvGrit=(vec2(780.,12.)+232.*abs(fract(t)*2.-1.))/1024.;
      float grit=clamp((textureLod(map,uvGrit,clamp(d*.61,0.,3.)).r-.562)*4.8,-1.,1.);
      vec3 stain=diffuseColor.rgb;
      float rough=roughnessFactor;
      if(guard)mudguardWear(p,vMapUv.x,grit,stain,rough);
      else{
        float board=round(p.x/(p.z>.5?.045:.061));
        float grain=clamp(sampledDiffuseColor.r-.51,-.29,.29);
        stain*=vec3(.82,.71,.59)*(1.+1.46*grain+.087*board+.09*grit);
        if(p.z>.5)cargoWear(p,grit,stain,rough);
        rough+=.074+.079*grit;
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,stain,strength);
      roughnessFactor=mix(roughnessFactor,clamp(rough,.16,1.),strength);
    }else if(vCasing.x>.314&&vCasing.x<.327){
      float grit=clamp((sampledDiffuseColor.r-.80)*8.,-1.,1.);
      casingWear(vCasing.x,grit,diffuseColor.rgb,roughnessFactor);
    }
  }
`;

// The lenses, screws and mudflaps are small enough to share the existing
// colour chart. Work in the original part coordinates so the prism array
// and the rolled lower edge stay fixed when a wheel or carrier moves.
const ends=/*glsl*/`
  float returnCone=0.;
  {
    vec3 p=vWorkshop.xyz;
    vec2 tile=floor(vMapUv*4.);
    float x=abs(p.x);
    float pixel=max(.00011,.5*(length(dFdx(p))+length(dFdy(p))));
    bool tail=p.y>.722&&p.y<.758&&p.z>1.454;
    bool passive=p.y>.368&&p.y<.44&&p.z>1.502;
    if(all(equal(tile,vec2(1.,0.)))&&abs(vWorkshop.w)<.1&&(tail||passive)){
      // On the lower guard the reflector follows the tangent at 1.43
      // radians. The carrier light has a horizontal, powered aperture.
      vec2 q=vec2(p.x,tail?p.y-.742:dot(p.yz-vec2(.35,1.14),vec2(.990105,-.140332)));
      vec2 halfSize=tail?vec2(.049,.0115):vec2(.018,.0255);
      vec2 edge=abs(q)-halfSize+.005;
      float gap=.005-length(max(edge,0.))-min(0.,max(edge.x,edge.y));
      float seal=1.-smoothstep(.0011-pixel*.38,.0022+pixel*.38,gap);
      float lip=1.-smoothstep(.0003,.0011+.5*pixel,abs(gap-.0027));
      // Moulded corner cubes behind a smooth transparent cover. Fade
      // below the Nyquist limit, preserving the broad dark sealing bed.
      vec2 st=q/(tail?.0038:.0045);
      vec3 prism=fract(vec3(st.x,.5*st.x+.8660254*st.y,.5*st.x-.8660254*st.y));
      float grain=1.-smoothstep(.00084,.0028,pixel);
      vec3 web=abs(prism-.5);
      float divider=smoothstep(.362,.49,max(max(web.x,web.y),web.z));
      float facet=step(prism.x,prism.y)*.37+step(prism.z,prism.x)*.26-.31;
      float cut=grain*(facet-.35*divider+.19);
      // Opposing arrays of mould inserts meet on a narrow horizontal
      // parting line. The two banks catch the sky at different angles.
      float join=1.-smoothstep(.00046,.0011+pixel*.62,abs(q.y));
      float bank=smoothstep(-pixel,pixel,q.y);
      float flank=smoothstep(.006,.016,abs(q.x-.23*q.y));
      // Two isolated light sources share a fluted guide and one cover.
      float pool=1.-smoothstep(.001,.018,abs(abs(p.x)-.021));
      float field=tail?.72+.53*pool:1.19-.38*flank-.32*join-.19*bank;
      float dust=.24*lip+.13*smoothstep(.65,1.,-q.y/halfSize.y);
      diffuseColor.rgb*=vec3(1.08,.71,.69)*max(.16,field+cut)*(1.-.69*seal-dust);
      roughnessFactor=mix(.226+.068*lip+.051*dust,.55,seal);
      metalnessFactor=.022;
      normal=normalize(mix(normal,nonPerturbedNormal,.83-.42*seal));
      // Keep the upper lamp's night drive. The lower unit can only
      // return incident light towards its source, including in shadow.
      if(tail)totalEmissiveRadiance*=(.92+.24*pool+.48*cut)*(1.-.87*seal);
      #if NUM_DIR_LIGHTS > 0
        float alignment=max(0.,dot(normalize(vViewPosition),directionalLights[0].direction));
        returnCone=pow(alignment,185.)*(1.-seal)*(tail?.86:6.4);
      #endif
    }else if(all(equal(tile,vec2(2.,3.)))&&x<.031&&p.y<.223&&
        ((abs(vWorkshop.w-11.)<.05&&p.z>.252)||(abs(vWorkshop.w)<.05&&p.z>1.394))){
      vec2 strip=(vMapUv*1024.-vec2(524.,780.))/232.;
      float tip=1.-strip.y;
      float shoulder=min(strip.x,1.-strip.x);
      float bead=1.-smoothstep(.006,.024+.41*pixel/.086,abs(tip-.059));
      float edge=1.-smoothstep(.012,.079,shoulder);
      float dust=clamp((sampledDiffuseColor.r-.77)*4.,-.7,.7);
      float tide=1.-smoothstep(.04,.246,tip+.116*dust);
      float ridge=1.-smoothstep(.0009,.0024+pixel,abs(x-.017));
      float film=(.058+.214*tide+.087*ridge)*(.53+.57*uServiceAge)*(1.+dust);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.229,.163,.119),film);
      diffuseColor.rgb*=1.-.42*bead+.37*edge+.09*dust;
      roughnessFactor=clamp(.68+.14*tide+.063*dust-.129*edge,.45,.98);
    }
  }
`;

export function guardFinish(shader){
  shader.fragmentShader=coatTread(shader.fragmentShader)
    .replace('#include <lights_physical_fragment>',ends+'#include <lights_physical_fragment>')
    .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.directDiffuse*=1.+returnCone;');
}

// The two near LODs already share their skin, tyre and atlas uniforms.
// Keep the far material on its original shader, including for depth.
export function trafficFinish(vehicle,index){
  const {levels}=vehicle.body.children[0];
  const original=levels[0].object.children[0].material;
  const key=original.customProgramCacheKey(),before=original.onBeforeCompile;
  const material=original.clone();
  material.customProgramCacheKey=()=>key+'-service-2';
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uServiceAge={value:serviceAge[index]};
    const head='centroid varying vec4 vWorkshop;\n';
    shader.vertexShader=head+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvWorkshop=vec4(position,skinIndex.x);');
    shader.fragmentShader=head+service+shader.fragmentShader.replace('#include <normal_fragment_begin>',
      traffic+'#include <normal_fragment_begin>');
    guardFinish(shader);
    cycleCentroids(shader);
  };
  for(let i=0;i<2;i++)levels[i].object.children[0].material=material;
  return material;
}
