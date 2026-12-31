import {ShaderChunk} from 'three';
import {smooth} from '../base/space.js';

// Keep the wear in bind space. Dirt follows the tyre as it turns,
// while the bag rails and saddle retain their own contact marks.
const chart=/*glsl*/`
  vWorkshop=vec4(position,skinIndex.x);
  if(all(equal(floor(4.*uv),vec2(0.,2.)))){
    // The basket and luggage rack use two different widths of oak.
    // Cut neighbouring boards from adjacent strips of the wood chart.
    float u=.5+position.x*(position.z>.5?5.9:2.96);
    vMapUv.x=mix(vMapUv.x,(12.+232.*u)/1024.,.91*uWear);
    vRoughnessMapUv.x=vMetalnessMapUv.x=vNormalMapUv.x=vMapUv.x;
  }
`;

const finish=/*glsl*/`
  if(uWear>0.){
    vec3 p=vWorkshop.xyz;
    float x=abs(p.x);
    int joint=int(vWorkshop.w+.5);
    int tile=int(floor(vMapUv.x*4.))+4*(3-int(floor(vMapUv.y*4.)));
    vec3 stain=diffuseColor.rgb;
    float rough=roughnessFactor;
    float metal=metalnessFactor;
    // Use the existing etched finish as small-scale surface variation.
    // The mirrored lookup is continuous even across atlas chart seams.
    vec2 track=p.xz*vec2(4.6,3.67)+p.y*vec2(1.03,4.22);
    vec2 gritUV=(vec2(780.,12.)+232.*abs(fract(track)*2.-1.))/1024.;
    float grit=clamp((texture2D(map,gritUV).r-.562)*4.8,-1.,1.);
    if(tile==0){
      // Enamel is protected by a harder clear coat. The sprayed colour
      // remains visible in the shadow of awnings and transit decks.
      stain*=vec3(1.19,1.31,1.25);
      rough*=.65+.042*grit;
    }else if(tile==3){
      float polish=0.;
      if(joint==8&&p.y>.87){
        // Matched polished hollows on the suspended hide, plus chafe
        // on the nose where the rider steps across the frame.
        vec2 pad=(vec2(x,p.z)-vec2(.052,.887))/vec2(.046,.064);
        float seat=1.-smoothstep(.08,1.43,dot(pad,pad)+.16*grit);
        float nose=(1.-smoothstep(.734,.84,p.z))*smoothstep(.007,.023,x);
        polish=max(seat,nose*.8);
        float rolled=smoothstep(.36,.5,abs((vMapUv.x*1024.-780.)/232.-.5));
        stain*=1.+.17*rolled+.11*grit;
        // Wax collects at the edge of each flush brass stud.
        vec2 h=vec2(x,p.z);
        float ring=min(min(distance(h,vec2(.014,.7382)),distance(h,vec2(.0907,.8875))),
          min(distance(h,vec2(.0863,.9311)),distance(h,vec2(.0534,.9540))));
        stain*=.52+.48*smoothstep(.0038,.0095,ring);
      }else if(p.y>.96){
        // Leather washers are compressed most at the palm. The wire
        // basket's separate carrying bail receives less pressure.
        float palm=1.-smoothstep(.007,.052,abs(x-.263+.004*grit));
        float bail=(1.-smoothstep(.023,.07,x))*step(p.z,0.);
        polish=max(bail*.64,palm)*(.32+.68*smoothstep(1.081,1.101,p.y));
        stain*=1.+grit*.175;
      }
      stain*=mix(vec3(1.),vec3(.62,.54,.48),polish);
      rough=rough*(1.-.54*polish)+.073*grit;
    }else if(tile==4){
      bool cargo=p.z>.5;
      float width=cargo?.045:.061;
      float board=round(p.x/width);
      float edge=smoothstep(width*.36,width*.49,abs(p.x-board*width));
      float ends=smoothstep(.76,.996,abs(p.z-(cargo?1.209:-.092))/(cargo?.223:.109));
      float cord=abs(x-mix(.027,.068,smoothstep(1.14,1.34,p.z)));
      float rub=cargo?1.-smoothstep(.001,.008,cord+.001*grit):0.;
      // Bleached board ends and dark, rubbed tracks under the bungees.
      float grain=clamp(stain.r/max(.08,vColor.r)-.51,-.29,.29);
      float tone=.948+.57*grain+.079*grit+.095*board+.21*edge-.43*rub;
      stain*=mix(vec3(1.,.87,.72),vec3(1.21,1.12,.97),ends)*tone;
      rough+=.099*ends+.066*grit-.136*rub;
    }else if(joint==2||joint==3){
      float r=length(p.yz-vec2(.35,joint==2?0.:1.14));
      if((tile==2||tile==8)&&r>.313){
        // The dry contact stripe picks up pale paving dust, while the
        // last few mm of the shoulder retain the darker factory skin.
        float stripe=1.-smoothstep(.004,.014,x+.0018*grit);
        float deposit=.014+.173*stripe+.039*(1.-smoothstep(.318,.324,r));
        stain=mix(stain,vec3(.164,.124,.083),deposit*(1.+.35*grit));
        rough+=.064*stripe-.04*grit;
      }else if(tile==1&&r>.284){
        float lip=smoothstep(.302,.311,r);
        stain=mix(stain*(.92+lip*.24),vec3(.136,.105,.081),(.036+.023*grit)*(1.-lip));
        rough*=.96-.41*lip+.11*grit;
        metal+=.107*lip;
      }
    }else if(joint>=17){
      // Uneven chain lubricant darkens the roller seats, with a narrow
      // wet highlight on the pin ends and the stamped steel edges.
      float film=.5+.43*abs(fract(float(joint)*.065)*2.-1.);
      float roller=1.-smoothstep(.0024,.0037,x);
      stain*=1.-film*(.13+.15*roller);
      rough*=.66-.24*film+.089*roller;
      metal+=.085;
    }else if(tile==1&&p.y>1.){
      // A sleeve polishes the exposed crown between each clamp and
      // the stem. Water and dust gather against the collars.
      float band=max(1.-smoothstep(.018,.046,x),smoothstep(.165,.202,x));
      stain*=1.-.23*band+.064*grit;
      rough*=.693+.29*band+.089*grit;
    }
    if(tile==1&&p.y<1.){
      // The anodised rim and cranks still reflect through the oxide.
      // Lift only the darkened alloy, leaving the bare steel distinct.
      float dark=1.-smoothstep(.044,.21,stain.r);
      stain+=vec3(.063,.072,.075)*dark;
      rough*=1.-.2*dark;
    }
    float k=uWear*(1.-smoothstep(3.8,7.5,length(vViewPosition)));
    diffuseColor.rgb=mix(diffuseColor.rgb,stain,k);
    roughnessFactor=mix(roughnessFactor,clamp(rough,.119,1.),k);
    metalnessFactor=mix(metalnessFactor,min(1.,metal),k);
  }
`;

// The varnish has its own narrower reflection lobe. Reuse the plaza
// probe and the current geometric horizon instead of a fixed edge tint.
const varnish=/*glsl*/`
  // A rear carrier stay can span a single sample. Resolve its broad
  // range of normals against a wider probe lobe than the frame tubes.
  float wireWidth=smoothstep(.11,.56,geometryRoughness);
  if(uWear>0.&&(all(equal(finishTile,vec2(0.,3.)))||all(equal(finishTile,vec2(1.,3.))))){
    float ndv=clamp(dot(geometryViewDir,geometryNormal),0.,1.);
    float coat=.051+.949*pow(1.-ndv,5.);
    float share=uWear*(1.-smoothstep(3.8,7.5,length(vViewPosition)));
    vec3 image=sampleLane(place,wNor,ray,mix(.097,.58,wireWidth));
    outgoingLight=mix(outgoingLight,image,coat*share*(1.-.58*wireWidth));
  }
`;

export function roadFinish(material,hasProbe){
  const wear={value:1};
  const key=material.customProgramCacheKey(),before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-patina-3-'+Number(hasProbe);
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uWear=wear;
    const head='uniform float uWear;\nvarying vec4 vWorkshop;\n';
    shader.vertexShader=head+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\n'+chart);
    shader.fragmentShader=head+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+finish);
    if(hasProbe)shader.fragmentShader=shader.fragmentShader
      .replace('#include <opaque_fragment>',varnish+'#include <opaque_fragment>');
    // At an MSAA silhouette the pixel centre can miss the tube. Sample
    // its normal inside the covered portion to avoid grazing-angle sparks.
    for(const stage of ['vertex','fragment']){
      const key='normal_pars_'+stage;
      shader[stage+'Shader']=shader[stage+'Shader'].replace('#include <'+key+'>',
        ShaderChunk[key].replace('varying vec3 vNormal;','centroid varying vec3 vNormal;'));
    }
  };
  let pickup;
  return function update(state){
    // Ease in inspection detail as a previously instanced bike rolls
    // out of a rack. Already claimed bicycles retain it on remount.
    pickup??=state.riding;
    if(pickup){
      wear.value=state.riding?smooth(0,.63,state.mountBlend??1):1;
      if(wear.value===1)pickup=false;
    }
  };
}
