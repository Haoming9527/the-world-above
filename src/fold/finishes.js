import {grateGLSL} from '../ways/pickets.js';
import {coat} from './form.js';
import {weaveGLSL,shadeOak} from './weave.js';

// The steel sample has about 52% mean reflectance. Multipliers below are
// linear. The pale enamel returns light to the soffit of the two ribs.
export const paint={
  red:coat(0x934733,1.63,1.11,.18,.0,.021),
  under:coat(0x692d21,1.34,1.23,.18,.0,.021),
  chalk:coat(0xe8ddc8,1.69,1.27,.064,.0,.047),
  edge:coat(0xd0ccbc,1.65,1.02,.33,.0,.042),
  grey:coat(0x625f52,1.42,1.31,.21,.0,.032),
  steel:coat(0xbbb6a9,1.83,.82,.82,.0,.079),
  base:coat(0x343731,1.21,1.49,.38,.0,.088),
  brass:coat(0xc59460,1.78,.94,.73,.0,.071),
  cap:coat(0xe4b888,1.72,.791,.85,.0,.094),
  grip:coat(0xb58d65,1.37,.986,.812,-1.,.077),
  polished:coat(0xd5a775,1.57,.871,.86,-1.,.063),
  weather:coat(0x9d7150,1.459,1.148,.69,-1.,.102),
  opal:coat(0xf2dda7,1.57,1.158,.05,.754),
  drip:coat(0x3d3a31,1.43,1.37,.49,.0,.035),
  neoprene:coat(0x201f1b,1.31,1.89,.001,.0,.057),
  light:coat(0xe7e1ce,1.71,1.14,.032,3.53),
  fluted:coat(0x716956,1.29,1.48,.39,.0,.202),
};

const warm='vec3(1.,.659,.365)';
const vary=/*glsl*/`
attribute vec4 millFinish;
varying vec4 vMill;
`;
function customize(source,label,style,apply){
  const m=source.clone();
  m.name=label;
  m.vertexColors=true;
  m.customProgramCacheKey=()=>'north-works-v2-'+style;
  m.onBeforeCompile=sh=>{
    sh.vertexShader=vary+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvMill=millFinish;');
    sh.fragmentShader='varying vec4 vMill;uniform float uWet;\n'+sh.fragmentShader;
    const after=(id,code)=>{
      const include='#include <'+id+'>';
      sh.fragmentShader=sh.fragmentShader.replace(include,include+'\n'+code);
    };
    apply(after,sh);
  };
  return m;
}

export function metal(m){
  const mat=customize(m.steel,'Spindle · annealed panels','rolled',after=>{
    after('roughnessmap_fragment',`
      roughnessFactor=clamp(roughnessFactor*vMill.x,.167,.92)*(1.-uWet*.206);
      float tarnish=.0;
      if(vMill.z< -1.5){
        vec2 dim=.5*abs(vMapUv);
        float shank=abs(length(dim-vec2(.34,.083))-.0134);
        vec2 d=dim-vec2(.31,.132);
        float recess=length(max(d,vec2(0.)))+min(max(d.x,d.y),0.);
        float held=max(exp(-156.*shank),exp(-78.*abs(recess)));
        float salt=smoothstep(.273,.58,roughnessFactor);
        tarnish=.052+.17*salt+held*(.156+.43*salt);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.043,.097,.075),tarnish);
        diffuseColor.rgb*=1.-.529*held;
        roughnessFactor=mix(roughnessFactor,.746,tarnish);
      } else if(vMill.z<-.5){
        // Sweat and rain along the rolled edge. Abrasion keeps the crown
        // bright. Copper salts collect at the joints under the sleeves.
        float run=.5*vMapUv.x;
        float d=abs(fract(run*.125+.5)-.5)*8.;
        float bleed=1.-smoothstep(.017,.113,d);
        float mottled=smoothstep(.212,.566,roughnessFactor);
        float retained=.044+(.267+.276*bleed)*mottled;
        tarnish=clamp(bleed*(.13+.46*mottled)+retained,.0,.811);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.057,.106,.078),tarnish);
        roughnessFactor=mix(roughnessFactor,.624,tarnish);
      }
    `);
    after('metalnessmap_fragment','metalnessFactor=vMill.y*(1.-tarnish);');
    after('emissivemap_fragment',`
      totalEmissiveRadiance+=${warm}*(max(0.,vMill.z)*(.025+.975*uNight)+vMill.w*diffuseColor.rgb*uNight);
    `);
  });
  mat.normalScale.setScalar(.48);
  return mat;
}

const wear=/*glsl*/`
float bridgeLine(float d,float width,float pixel){
  float e=max(.00024,.55*pixel);
  return (1.-smoothstep(width-e,width+e,d))*min(1.,1.69*width/e);
}
`;

export function timber(m){
  const mat=customize(m.oak,'Spindle · oil and salt','planks',(after,sh)=>{
    sh.fragmentShader=wear+grateGLSL+weaveGLSL+shadeOak+sh.fragmentShader;
    after('color_fragment',`
      vec2 grid=vMill.xy; // (station, transverse)
      float side=abs(grid.y);
      vec2 px=fwidth(grid);
      float seal=grating(grid.x,.125,.0041,px.x);
      float centre=bridgeLine(side,.0027,px.y);
      float detail=1.-smoothstep(.018,.103,px.x);
      float edge=(1.-smoothstep(2.3,2.806,side))*.48+.52;
      // Four countersunk fixings hold down each half-board. Brown wash
      // collects just beyond the collar, particularly at the drainage edge.
      vec2 hole=vec2(abs(fract(grid.x*8.+.5)-.5)*.125-.033,
                     min(abs(side-.076),abs(side-2.682)));
      float radial=length(hole);
      float pin=bridgeLine(radial,.0056,max(px.x,px.y))*detail;
      float collar=exp(-81.*radial)*detail;
      float salt=smoothstep(2.13,2.69,side)*edge;
      float path=smoothstep(.14,.87,side)*(1.-smoothstep(1.24,2.51,side));
      vec3 oil=diffuseColor.rgb;
      float avail=clamp((.395-oil.r)*2.3,.0,1.);
      float faded=.453+.321*salt*(.64+.36*avail);
      float lint=dot(oil,vec3(.299,.587,.114));
      oil=mix(oil,vec3(.956,.959,.985)*lint,faded);
      oil*=edge*(1.+path*.073)*(1.-.237*collar);
      float caulk=max(seal,centre);
      diffuseColor.rgb=mix(oil,vec3(.101,.081,.059)*oil,caulk*.86);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.218,.183,.123),pin);
      diffuseColor.rgb*=1.-uWet*(.157+.195*salt);
    `);
    after('roughnessmap_fragment',`
      roughnessFactor=mix(clamp(roughnessFactor*1.389-.077*path+.14*caulk,.591,.958),.391,pin);
      roughnessFactor*=1.-uWet*(.28+.34*salt);
    `);
    after('metalnessmap_fragment','metalnessFactor=.627*pin;');
    after('aomap_fragment',`
      vec3 deckNormal=(vec4(nonPerturbedNormal,0.)*viewMatrix).xyz;
      float access=netTransmission(grid,groundUp(place),deckNormal,normalize(uAperture-place));
      reflectedLight.directDiffuse*=access;
      reflectedLight.directSpecular*=access;
    `);
    after('normal_fragment_maps',`
      // Narrow eased arrises on each side of the caulking.
      float dist=(fract(grid.x*8.+.5)-.5)*.125;
      float lip=bridgeLine(abs(abs(dist)-.00271),.00068,px.x)*sign(dist);
      vec3 edgeDir=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz);
      normal=normalize(normal+edgeDir*(.269*lip*detail));
    `);
    after('emissivemap_fragment',`
      // Shielded linear fittings point inwards from the two handrails.
      // The cross-deck falloff is the integral along the emitting strip.
      vec2 reach=(2.808-vec2(grid.y,-grid.y))/1.173;
      vec2 energy=1./(1.+reach*reach);
      float cone=dot(energy,vec2(1.));
      float bracket=grating(grid.x,2.,.129,max(px.x,.118+.39*(2.82-side)));
      float endFade=smoothstep(-1.35,1.35,min(grid.x,200.-grid.x));
      float pool=.671*endFade*cone*(1.-.835*bracket);
      totalEmissiveRadiance+=${warm}*diffuseColor.rgb*uNight*pool;
    `);
  });
  mat.normalScale.setScalar(1.461);
  return mat;
}

export function hardware(m){
  const mat=(hex,roughness,metalness)=>{
    const f=m.steel.clone();
    f.color.setHex(hex).multiplyScalar(1.69);
    f.roughness=roughness;f.metalness=metalness;
    return f;
  };
  return {
    graphite:mat(0x403d35,1.31,.43),black:mat(0x1b1d1a,1.86,.09),
    brick:mat(0x934733,1.11,.18),oxide:mat(0x662c1e,1.26,.24),
    pale:mat(0xe8ddc8,1.27,.064),nickel:mat(0xb7b4a7,.91,.788),
    bronze:mat(0xb78154,.861,.764),rope:mat(0x7c786b,1.254,.713),
    zinc:mat(0x989789,1.18,.638),flange:mat(0x6c6758,1.22,.392)
  };
}

