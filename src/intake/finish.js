import {tablet} from './inscriptions.js';
import * as T from 'three';
import {S,H,Z} from './works.js';
import {clearPane} from '../light/civic.js';

// Cosine-integrated light, divided by pi. The four independently traced
// relay directions carry *indirect* light only. The running sun, shadows,
// reflections and atmospheric extinction are supplied by civicLight.
const vertex=/*glsl*/`
attribute vec3 patina;
attribute vec4 archDiffuse;
attribute vec4 archFill;
uniform vec3 uSkylight, uFlux;
uniform float uYardSun, uNight;
uniform vec4 uBeamBlend;
centroid varying vec3 cisLight;
centroid varying vec3 cisTop;
vec3 cisternBounce(){
  vec4 d=archDiffuse*archDiffuse;
  vec2 f=archFill.rg*archFill.rg;
  vec3 tint=vec3(1.+(archFill.b-.5)/.76,1.,1.+(archFill.a-.5)/.76);
  tint=clamp(tint,vec3(.47),vec3(1.68));
  tint/=dot(tint,vec3(.28,.592,.128));
  float x=dot(uBeamBlend,vec4(d.yzw,f.x)*vec4(.137,.22,.24,.21));
  vec3 sun=uFlux*(x*uYardSun);
  vec3 day=uSkylight*(d.x*1.08);
  vec3 lamp=vec3(1.326,.937,.631)*f.y*.56*(.147+.853*uNight);
  return day*mix(vec3(1.),tint,.52)+sun*tint+lamp;
}
`;
const fragment=/*glsl*/`
centroid varying vec3 cisLight;
centroid varying vec3 cisTop;
vec3 irradianceAt(){return cisLight;}
`;

// The same measured film is used on the lower courses and on old
// hardware. Height above the relevant free surface sets its extent.
// The extra scan is shared with the public works, not a color LUT.
const wearVertex=/*glsl*/`
centroid varying vec4 workLevel;
void surveyPatina(){
  vec2 rs=vec2(position.x,2560.-position.y);
  vec2 up=vec2(-rs.x,rs.y)/length(rs);
  workLevel=vec4(2560.*atan(rs.x,rs.y)-(${S}.),2560.-length(rs)-${H},
                 position.z-(${Z}.),abs(dot(normal.xy,up)));
}
`;
const wearFS=/*glsl*/`
uniform sampler2D cisMineral;
centroid varying vec4 workLevel;
float capillarity(inout vec3 tint,vec2 st,float metallicity){
  vec3 part=workLevel.xyz;
  vec2 zone=abs(part.xz);
  bool shore=part.z< -37.;
  bool indoors=max(zone.x/13.77,zone.y/11.905)<1.;
  bool cistern=max(zone.x/6.598,zone.y/7.247)<1.;
  float h=part.y+(shore?2.619:(cistern?-.224:.0));
  float upright=1.-smoothstep(.5,.91,workLevel.w);
  vec3 moss=texture2D(cisMineral,st*1.47).rgb;
  vec3 wash=texture2D(cisMineral,st*vec2(.396,.961)+vec2(.13,.26)).rgb;
  float bloom=clamp((moss.g-.051)*8.,.0,1.);
  float density=clamp((wash.g-.049)*8.,.0,1.);
  float spray=1.-smoothstep(.027,.36,h+.204*(.46-bloom));
  float growth=shore?.83:cistern?.37:indoors?.068:.181;
  float deposit=upright*spray*growth;
  float streak=1.-smoothstep(.13,1.03,length(zone-vec2(14.437,10.915)));
  float crust=deposit*(.287+.713*density);
  #if CIS_WEAR == 2
    // Darkening and a loss of gloss on exposed bronze. The contacted
    // crown of each handrail is left bright.
    float outside=indoors?.056:.124;
    float smudge=(.061+outside)*smoothstep(.386,.962,bloom)*(.46+.54*density);
    float tarnish=clamp(crust+smudge+streak*.071,0.,.826);
    vec3 oxide=metallicity>.604?vec3(.58,.772,.721):vec3(.626,.581,.446);
    tint*=mix(vec3(1.),oxide,tarnish*(.61+upright*.66));
    return (.106*tarnish+.017*(bloom-.4));
  #else
    float old=(1.-float(indoors)*.83)*(.085+.213*streak);
    tint*=1.+.15*(density-.51)+.056*(bloom-.53)-old*(.24+.76*bloom);
    tint*=mix(vec3(1.),vec3(.347,.452,.328),crust);
    tint=mix(tint,moss*vec3(.725,.794,.817),crust*.776);
    float line=1.-smoothstep(.013,.057,abs(h-.201-.026*density));
    tint+=line*upright*growth*vec3(.052,.044,.027);
    return .027*(density-.492)-.096*deposit;
  #endif
}
`;

function coat(mat,id,film=null){
  mat.vertexColors=true;
  mat.name=id;mat.color.set(0xffffff);
  mat.roughness=mat.metalness=1;
  mat.userData.transport=true;
  const finish=!film?0:mat.userData.surface==='steel'?2:1;
  mat.customProgramCacheKey=()=> 'intake-daylight-v6-'+finish;
  mat.onBeforeCompile=s=>{
    if(finish){
      s.uniforms.cisMineral={value:film};
      s.vertexShader=wearVertex+s.vertexShader.replace('#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nsurveyPatina();');
      s.fragmentShader='#define CIS_WEAR '+finish+'\n'+wearFS+s.fragmentShader;
    }
    s.vertexShader=vertex+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncisTop=patina;cisLight=cisternBounce();');
    s.fragmentShader=fragment+s.fragmentShader
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*cisTop.r+grain,.034,1.);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=cisTop.g;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=cisTop.b;\nfloat grain='+(finish?'capillarity(diffuseColor.rgb,vMapUv,cisTop.g)':'0.')+';');
  };
  return mat;
}

const tint=new T.Color();
export function swatch(mat,color,roughness,metalness=0,gain=1){
  const c=tint.set(color).multiplyScalar(gain).toArray();
  const surface=[Math.round(255*roughness),Math.round(255*metalness)];
  return {mat,rgb:c,surface};
}
export function palette(app){
  const {surface,field}=app.depot;
  const film=field.texture('moss');
  const brick=coat(field('brick',{normalScale:.82}),'Ironspot brick',film);
  const stone=coat(field('limestone',{normalScale:.76}),'Pale bedded limestone',film);
  const paving=coat(field('paving',{normalScale:.77}),'Setts',film);
  const concrete=coat(surface('concrete',{normalScale:.61}),'Cast and bush-hammered',film);
  const metal=coat(surface('steel',{normalScale:.26}),'Iron and bronze',film);
  const wood=coat(surface('oak',{normalScale:.82}),'Oil finish',film);
  const scree=coat(field('bank',{normalScale:.73}),'Mineral bed');
  const lamp=coat(new T.MeshStandardMaterial({emissive:0xffc67d,emissiveIntensity:10.38}),'Opal shade');
  lamp.userData.lantern=.147;lamp.userData.bakePower=31.6;
  const label=coat(new T.MeshStandardMaterial({map:tablet(app.depot.compact)}),'Enamel plates');
  label.userData.albedo=[.081,.108,.091];
  const lit=coat(clearPane(0xf7f9ef),'Cylinder glass');
  const iron=(c,r=.58,m=.175,y=1.53)=>swatch(metal,c,r,m,y);
  return {
    brick:swatch(brick,0xf4f0e1,.92),stock:swatch(brick,0xdeac9a,.9),
    pale:swatch(stone,0xe1dcce,.91),ivory:swatch(stone,0xfff9ed,.87),cream:swatch(stone,0xf3ead7,.93),
    rose:swatch(stone,0xca8162,.95),cut:swatch(stone,0xa78f80,.9),
    blue:swatch(stone,0x738283,.86),dark:swatch(stone,0x555a53,.95),
    stone:swatch(paving,0xeeeada,.93),path:swatch(paving,0xada08c,.91),warm:swatch(paving,0xd8b297,.92),
    cement:swatch(concrete,0xede8dc,.96),sill:swatch(concrete,0xafa795,.83),
    jet:swatch(concrete,0x544d43,.93),plinth:swatch(concrete,0x737471,.92),
    mud:swatch(scree,0xcfb9a1,.95),
    brass:iron(0xe8b36a,.54,.79,1.52),lustre:iron(0xffd790,.39,.89,1.6),
    bronze:iron(0x976037,.67,.71),patina:iron(0x406356,.82,.29),
    zinc:iron(0xb5af9f,.76,.83),silver:iron(0xd6d7cd,.41,.86),
    steel:iron(0x49463d,.73,.63),iron:iron(0x292e2a,.82,.46),
    slate:iron(0x586862,.93,.38),shadow:iron(0x171817,.94,.19),
    green:iron(0x23554b,.57,.17),green2:iron(0x173c38,.63,.21),
    teal:iron(0x50766b,.63,.19),red:iron(0xa43e24,.54,.17),
    creamPaint:iron(0xf4e7ca,.67,.067),ochre:iron(0xd48b30,.66,.15),
    rubber:iron(0x1c1b19,.98,0),white:iron(0xf8f4db,.86,.01),
    oak:swatch(wood,0xc29874,.76),weathered:swatch(wood,0x918172,.95),
    letter:swatch(label,0xffffff,.563,.093),glass:swatch(lit,0xcedad3,.048,.016),lamp:swatch(lamp,0xffedcc,.34),
  };
}

// During authoring an absent table can be bypassed explicitly. Shipping
// builds use the same eight channels at every graphics tier.
export async function loadTable(depot){
  const p=await depot.loader.loadAsync('/intake/radiance.webp');
  const cv=document.createElement('canvas'),image=p.image;
  const cols=cv.width=image.width,rows=cv.height=image.height;
  if(rows%8)throw Error('Corrupt intake light table');
  const g=cv.getContext('2d',{willReadFrequently:true});
  g.drawImage(image,0,0);
  const source=g.getImageData(0,0,cols,rows).data;
  cv.width=0;cv.height=0;p.dispose();
  return source;
}

export function illuminate(kit,table=null){
  let start=0;
  const count=kit.parts.reduce((s,p)=>s+p.mesh.geometry.attributes.position.count,0);
  if(table&&(table.length<count*32||table.length>=(count+1024)*32)){
    console.warn('Intake light table out of date');
    table=null;
  }
  const block=table?.length/32;
  for(const {mesh} of kit.parts){
    const g=mesh.geometry;
    const {normal:n,position:a}=g.attributes;
    const sky=new Uint8Array(n.count*4),returnLight=new Uint8Array(sky.length);
    for(let i=0;i<n.count;i++){
      const j=i*4;
      if(table){
        const row=(start+i)*4,stride=4*block;
        for(let k=0;k<4;k++){
          sky[j+k]=table[row+k*stride];
          returnLight[j+k]=table[row+(k+4)*stride];
        }
      }else{
        const x=a.getX(i)-S,z=a.getZ(i)-Z,h=a.getY(i);
        const indoor=Math.min(14-Math.abs(x),12.5-Math.abs(z),11.5-h)>.04;
        sky[j]=Math.floor((172+65*n.getY(i))*(indoor?.381:1));
        sky[j+1]=sky[j+2]=sky[j+3]=indoor?49:75;
        returnLight[j]=sky[j+1];returnLight[j+1]=indoor?38:14;
        returnLight[j+2]=132;returnLight[j+3]=123;
      }
    }
    g.setAttribute('archDiffuse',new T.Uint8BufferAttribute(sky,4,true));
    g.setAttribute('archFill',new T.Uint8BufferAttribute(returnLight,4,true));
    start+=n.count;
  }
}
