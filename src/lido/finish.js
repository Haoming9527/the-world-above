import * as T from 'three';
import {swatch} from '../intake/finish.js';
import {clearPane} from '../light/civic.js';
import {H} from './site.js';

// The civic rig supplies beam weights, sky color, cloud transmission and
// lamp dimming. These are eight independent radiance fields at the vertex.
export const bounce=/*glsl*/`
attribute vec3 patina;
attribute vec4 archDiffuse;
attribute vec4 archFill;
uniform vec3 uSkylight,uFlux;
uniform float uYardSun,uNight;
uniform vec4 uBeamBlend;
centroid varying vec3 lidoLight;
vec3 reflectedLightAt(){
  vec4 d=archDiffuse*archDiffuse;
  vec2 f=archFill.rg*archFill.rg;
  vec3 tint=vec3(1.+(archFill.b-.5)/.76,1.,1.+(archFill.a-.5)/.76);
  tint=clamp(tint,vec3(.47),vec3(1.68));
  tint/=dot(tint,vec3(.28,.592,.128));
  float x=dot(uBeamBlend,vec4(d.yzw,f.x)*vec4(.137,.22,.24,.21));
  vec3 sun=uFlux*(x*uYardSun);
  vec3 day=uSkylight*(d.x*1.08);
  float interior=step(23.59,position.z)*step(position.z,27.12)*step(2.831,abs(position.x-142.91))*
    step(abs(position.x-142.91),12.239);
  float minimum=mix(.128,.544,interior);
  vec3 lamp=vec3(1.326,.937,.631)*f.y*.56*mix(minimum,1.,uNight);
  return day*mix(vec3(1.),tint,.52)+sun*tint+lamp;
}`;

export const pattern=/*glsl*/`
// Eight inlaid petals of the municipal sun. Each square is a discrete
// tessera. Collapse the cuts into the base enamel below one pixel.
vec3 ribbon(vec2 p,float filterSize){
  float fade=smoothstep(.024,.147,filterSize);
  vec2 a=mix((floor(p/.054)+.5)*.054,p,fade)/vec2(10.8,14.4);
  float radius=length(a);
  float fold=cos(8.*atan(a.y,a.x)+.16*sin(6.28*radius));
  float lobe=radius-.046*fold;
  vec3 deep=vec3(.038,.159,.219);
  vec3 green=vec3(.088,.352,.381);
  vec3 blue=vec3(.279,.637,.651);
  vec3 land=vec3(.713,.848,.813);
  vec3 tile=mix(blue,land,.275+.35*radius+.064*fold);
  if(lobe<.474)tile=mix(blue,land,.43);
  if(lobe<.319)tile=mix(blue,green,.29);
  if(lobe<.196)tile=mix(green,deep,.28);
  if(radius>.826)tile=mix(blue,land,.65);
  if(radius>.951)tile=land;
  if(abs(lobe-.276)<.016||abs(lobe-.477)<.009||abs(radius-.878)<.017)tile=green;
  if(abs(lobe-.301)<.006||abs(lobe-.462)<.005||abs(radius-.796)<.004)tile=land;
  if(abs(lobe-.18)<.011||abs(radius-.915)<.007||abs(radius-.835)<.005)tile=deep;
  return mix(tile,mix(tile,blue,.53),fade);
}
`;
const common=/*glsl*/`
centroid varying vec3 lidoLight;
centroid varying vec3 lidoFinish;
centroid varying vec2 lidoLevel;
`;
const soil=/*glsl*/`
uniform sampler2D lidoFilm;
float movement(inout vec3 color,vec2 uv,float metal){
  vec2 h=lidoLevel;
  float marks=texture2D(lidoFilm,uv*1.136).g;
  float wet=texture2D(lidoFilm,uv*vec2(.611,1.255)+vec2(.127,.191)).r;
  float a=clamp((marks-.052)*7.,0.,1.);
  float b=clamp((wet-.045)*9.,0.,1.);
  float streak=.051*(b-.61)+.062*(a-.412);
  float deposit=(1.-smoothstep(.065,.45,h.x+.321*(a-.47)))*(.19+.81*b);
  float upright=1.-smoothstep(.6,.97,h.y);
  float waterline=(1.-smoothstep(.003,.033,abs(h.x+.033+.014*(b-.5))))*upright;
  color*=1.+streak-.047*(1.-b);
  color*=mix(vec3(1.),vec3(.639,.752,.656),deposit*(.35+.65*upright));
  color+=vec3(.105,.097,.081)*waterline*(.174+.62*metal);
  return .65*streak-.11*deposit+.074*waterline;
}`;

const metalSalts=/*glsl*/`
// Green runoff below the returns, more persistent along the seams of
// the hammered shell. The bronze on the dry terrace stays unaffected.
float runoff(inout vec3 base){
  float r=dot(lidoCentre,lidoCentre);
  float level=lidoLevel.x;
  if(r>.402||r<.010||level>.832)return 0.;
  float theta=atan(lidoCentre.y,lidoCentre.x);
  vec2 arc=vec2(theta*.64,level*.92);
  vec2 tint=texture2D(lidoFilm,arc).rg;
  vec2 wipe=texture2D(lidoFilm,arc*vec2(4.31,1.56)+vec2(.11,.26)).rg;
  float grain=clamp((tint.x+.66*wipe.y-.087)*5.,0.,1.);
  float wash=.5-.5*cos(8.*theta+.13*(grain-.41));
  float wet=(.14+.86*pow(wash,6.))*(1.-smoothstep(.614,.82,level));
  float drip=wet*clamp((tint.y+wipe.x-.134)*5.,.0,1.);
  base*=1.+(.116*grain-.089)+vec3(-.14,-.035,.025)*drip;
  base=mix(base,vec3(.051,.162,.117),drip*.293);
  base+=vec3(.122,.14,.096)*smoothstep(.409,.725,drip)*grain*grain;
  return .127*drip+.036*grain;
}`;
export function coat(mat,name,film=false,type='plain'){
  mat.name=name;mat.vertexColors=true;
  mat.color.set(0xffffff);mat.roughness=mat.metalness=1;
  mat.userData.transport=true;
  mat.customProgramCacheKey=()=> 'east-lido-3-'+type+'-'+Number(!!film);
  mat.onBeforeCompile=shader=>{
    const tile=type==='tile',pool=type==='pool',alloy=type==='alloy';
    const centre=alloy?'centroid varying vec2 lidoCentre;\n':'';
    if(film)shader.uniforms.lidoFilm={value:film};
    shader.vertexShader=centre+bounce+common.replace('centroid varying vec3 lidoLight;','')+
      shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lidoFinish=patina;lidoLight=reflectedLightAt();
      vec2 vertical=vec2(-position.x,2560.-position.y);
      ${alloy?'lidoCentre=vec2(2560.*atan(position.x,vertical.y)-143.,position.z-4.);':''}
      lidoLevel=vec2(2560.-length(vertical)-${H},abs(dot(normal.xy,normalize(vertical))));
    `);
    shader.fragmentShader=centre+common+'vec3 irradianceAt(){return lidoLight;}\n'+
      (film?soil:'')+(alloy?metalSalts:'')+(pool?pattern:'')+'\n'+
      shader.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          diffuseColor.rgb*=lidoFinish.b;
          float dirt=${film?'movement(diffuseColor.rgb,vMapUv,lidoFinish.g)':'0.'};
          ${alloy?'dirt+=runoff(diffuseColor.rgb);':''}
          ${pool?'diffuseColor.rgb*=ribbon(vMapUv*vec2(.864,-.864),length(fwidth(vMapUv*.864)));':''}
        `)
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          ${tile||pool?`
            // Pale hydraulic pointing retains more roughness than glaze.
            float join=smoothstep(.50,.899,roughnessFactor);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.413,.376,.31),join*.54);
          `:''}
          roughnessFactor=clamp(roughnessFactor*lidoFinish.r+dirt,.048,1.);
        `)
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=lidoFinish.g;');
  };
  return mat;
}
export function palette(app){
  const {surface,field,loader}=app.depot;
  const map=t=>{
    const m=loader.load('/lido/faience-'+t+'.webp');
    if(t==='r')m.format=T.RGFormat;
    m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.setScalar(1/1.728);
    m.anisotropy=t==='c'?8:4;
    if(t==='c')m.colorSpace=T.SRGBColorSpace;
    m.updateMatrix();
    return m;
  };
  const film=field.texture('moss');
  const path=name=>{
    const t=loader.load('/lido/'+name+'.webp');
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/1.264);
    if(name==='pebbles')t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=8;t.updateMatrix();return t;
  };
  const gravel=coat(new T.MeshStandardMaterial({map:path('pebbles'),normalMap:path('pebbles-n'),normalScale:new T.Vector2(.712,.712)}),'Diamond walk',film);
  gravel.userData.albedo=[.372,.372,.372];
  const ceramic=new T.MeshStandardMaterial({map:map('c'),normalMap:map('n'),roughnessMap:map('r'),normalScale:new T.Vector2(.716,.716)});
  ceramic.userData.albedo=[.714,.714,.714];
  const bottom=ceramic.clone();
  bottom.userData.albedo=[.275,.464,.475];
  const tile=coat(ceramic,'Crackle glaze',film,'tile');
  const wet=coat(bottom,'Tessellated springs',false,'pool');
  const lime=coat(surface('plaster',{normalScale:.84}),'Aged limewash',film);
  const ashlar=coat(field('limestone',{normalScale:.64}),'Travertine',film);
  const stone=coat(surface('terrazzo',{normalScale:.65}),'Exposed aggregate',film);
  const metal=coat(surface('steel',{normalScale:.31}),'Patinated fittings',film,'alloy');
  const grit=coat(field('bank',{normalScale:.754}),'Root and gravel',film);
  const wood=coat(surface('oak',{normalScale:.79}),'Salted teak',film);
  const cloth=coat(surface('linen',{normalScale:.87}),'Sunbrella');
  cloth.side=T.DoubleSide;
  const glass=coat(clearPane(0xd2f2ed),'Glazing');
  const lamp=coat(new T.MeshStandardMaterial({emissive:0xffc580,emissiveIntensity:9.872}),'Opal fret');
  lamp.userData.lantern=.128;lamp.userData.bakePower=30.1;
  const iron=(c,r=.61,m=.17,y=1.56)=>swatch(metal,c,r,m,y);
  return {
    carpet:swatch(gravel,0xfaf1dc,.861),pool:swatch(wet,0xffffff,.95),sea:swatch(tile,0x569e99,.89),jade:swatch(tile,0x316d67,.95),
    lagoon:swatch(tile,0x398886,.9),cobalt:swatch(tile,0x224554,.94),lemon:swatch(tile,0xe9b255,.91),
    ice:swatch(tile,0xf1f4df,.93),red:swatch(tile,0xb45330,.95),
    ivory:swatch(lime,0xf5f0e3,.97),oyster:swatch(lime,0xd6c8b5,.95),rust:swatch(lime,0xcd7758,.92),
    travertine:swatch(ashlar,0xece8de,.93),pale:swatch(ashlar,0xfffcf6,.94),earth:swatch(ashlar,0x625646,.97),
    caramel:swatch(ashlar,0xda9c78,.87),slate:swatch(ashlar,0x485d5d,.95),
    coral:swatch(stone,0xde8c68,.931),pearl:swatch(stone,0xf8f6eb,.95),shell:swatch(stone,0xdfcbb2,.94),dark:swatch(stone,0x454642,.92),
    brass:iron(0xedbc75,.61,.83),polished:iron(0xffdb91,.37,.87),
    etched:iron(0xb88458,.7,.632),bronze:iron(0x7c5735,.711,.73),
    oxide:iron(0x658775,.82,.291),patina:iron(0x416958,.86,.321),
    green:iron(0x265341),green2:iron(0x183f37),mint:iron(0x699882),buff:iron(0xe8daba),
    ochre:iron(0xd49341),enamel:iron(0xb8522e),shadow:iron(0x191b19,.84,.11),rubber:iron(0x332d27,.98,.0),
    zinc:iron(0xadada5,.55,.78),silver:iron(0xeaebdf,.398,.91),
    root:swatch(grit,0xc6ab8f,.987),mulch:swatch(grit,0x736856,.974),
    teak:swatch(wood,0xbc966f,.82),walnut:swatch(wood,0x705039,.88),weathered:swatch(wood,0x9a9583,.95),
    painted:swatch(wood,0x328e86,.69,0,1.27),straw:swatch(wood,0xd8af76,.94),
    unbleached:swatch(cloth,0xf8f2d7,.97),salmon:swatch(cloth,0xae442e,.94),
    stripe:swatch(cloth,0x226f67,.99),sun:swatch(cloth,0xe8af58,.96),shadowBlue:swatch(cloth,0x283e4b,.98),
    pane:swatch(glass,0xeaf5ed,.051),lamp:swatch(lamp,0xffe5b5,.51)
  };
}

export async function lightTable(depot){
  const t=await depot.loader.loadAsync('/lido/radiance.webp'),{width,height}=t.image;
  if(height%8)throw Error('Damaged Lido radiance table');
  const cv=document.createElement('canvas');
  cv.width=width;cv.height=height;
  const ctx=cv.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(t.image,0,0);
  const data=ctx.getImageData(0,0,width,height).data;
  cv.width=0;cv.height=0;t.dispose();
  return data;
}
