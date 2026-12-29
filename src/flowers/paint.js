import * as T from 'three'
import {clearPane} from '../light/civic.js'
import {swatch,illuminate} from '../intake/finish.js'
import {S,Z,H,point} from './site.js'

// Each baked receiver stores cosine-integrated sky, four independent sun
// bounces, local emission and a red/blue tint around neutral green.
// Only the indirect terms are baked. Sun visibility remains live, including
// the pattern thrown by the rolling shade, trusses and individual sash bars.
export function coated(material,name){
  const m=material
  m.name=name
  m.vertexColors=true
  m.color.set(0xffffff)
  m.roughness=m.metalness=1
  m.userData.transport=true
  const opal=name==='Letterpress'
  m.customProgramCacheKey=()=> 'swift-house-5-'+Number(opal)
  m.onBeforeCompile=s=>{
    s.vertexShader=`
      attribute vec3 patina;
      attribute vec4 archDiffuse,archFill;
      uniform vec3 uSkylight,uFlux;
      uniform float uNight,uYardSun;
      uniform vec4 uBeamBlend;
      centroid varying vec3 swiftIrradiance,swiftFinish;
      vec3 houseLight(){
        vec4 daylight=archDiffuse*archDiffuse;
        vec2 lamps=archFill.rg*archFill.rg;
        vec3 tint=vec3(1.+(archFill.b-.5)/.76,1.,1.+(archFill.a-.5)/.76);
        tint=clamp(tint,vec3(.45),vec3(1.7));
        tint/=dot(tint,vec3(.28,.592,.128));
        float c=dot(uBeamBlend,vec4(daylight.yzw,lamps.r)*vec4(.137,.22,.24,.21));
        vec3 sky=uSkylight*daylight.x*1.03;
        vec3 reflected=uFlux*(uYardSun*c);
        vec3 bulb=lamps.g*vec3(1.316,.948,.644)*(.05+.51*uNight);
        return sky*mix(vec3(1.),tint,.64)+reflected*tint+bulb;
      }
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      swiftIrradiance=houseLight();
      swiftFinish=patina;
      ${opal?`
        swiftIrradiance+=vec3(1.,.881,.678)*(1.-swiftFinish.z)*(.015+.505*uNight);
        swiftFinish.z=1.;`:''}
    `)
    s.fragmentShader=`
      centroid varying vec3 swiftIrradiance,swiftFinish;
      vec3 irradianceAt(){return swiftIrradiance;}
    `+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor*swiftFinish.x,.045,1.);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor*=swiftFinish.y;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=swiftFinish.z;`)
  }
  return m
}
// Tie salt and oxide bloom to a damp course, the two returning gutters
// and the vertical reach of splash on the lower ironwork. The mineral
// film is shared with the works across the river footpath.
function weathering(material,moss,iron){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-splash-'+Number(iron)
  material.onBeforeCompile=shader=>{
    before(shader)
    shader.uniforms.swiftSalt={value:moss}
    const st='centroid varying vec3 swiftSite;\n'
    shader.vertexShader=st+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      swiftSite=position-vec3(${S},${H}+position.x*position.x/5120.,${Z});`)
    shader.fragmentShader=st+'uniform sampler2D swiftSalt;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 damp=texture2D(swiftSalt,vMapUv*vec2(.68,1.12)+swiftSite.xz*.15).rgb;
        float spot=clamp((damp.g-.031)*9.,0.,1.);
        float drain=1.-smoothstep(.15,.716,length(abs(swiftSite.xz)-vec2(10.95,9.947)));
        float splash=1.-smoothstep(.018,.366,swiftSite.y-.123*(spot-.5));
        ${iron?`
        float zinc=step(.43,swiftFinish.y);
        float oxide=spot*(.043+.27*drain+.28*splash+.256*zinc);
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.511,.657,.554),vec3(.732,.794,.763),zinc),oxide);
        `:`
        float accretion=(.09+.43*spot)*(splash+drain*.48);
        diffuseColor.rgb*=1.-.094*spot;
        diffuseColor.rgb=mix(diffuseColor.rgb,damp*.628,min(.696,accretion));
        `}
      `)
  }
}
function ripples(m){
  const setup=m.onBeforeCompile
  const at=point(-6.12-.612,.8505,-8.691+.05)
  m.customProgramCacheKey=()=> 'swift-trickle-1'
  m.onBeforeCompile=s=>{
    setup(s)
    const atLine='centroid varying vec2 fromTap;\n'
    s.vertexShader=atLine+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fromTap=position.xz-vec2(${at.x},${at.z});`)
    s.fragmentShader=atLine+s.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(swiftFinish.x<.119&&swiftFinish.y>.201){
          float d=length(fromTap);
          float a=sin(119.*d-uTime*8.72)-.311*cos(183.*d-uTime*12.09);
          float w=.165*exp(-8.41*d)*a;
          vec2 slope=fromTap*w/max(d,.001);
          normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
          diffuseColor.rgb+=vec3(.316,.46,.452)*exp(-119.*d)*(.661+.249*a);
        }
      `)
  }
}
export function paints(depot){
  const {surface,field,loader}=depot
  const brick=coated(field('brick',{normalScale:.84}),'Fired brick')
  const paving=coated(field('paving',{normalScale:.7}),'Apron')
  const stone=coated(field('limestone',{normalScale:.75}),'Limestone')
  const sandy=coated(field('bank',{normalScale:.75}),'Beds')
  const wood=coated(surface('oak',{normalScale:.72}),'Pine slats')
  const steel=coated(surface('steel',{normalScale:.3}),'Painted iron')
  const plain=coated(new T.MeshStandardMaterial(),'Enamel')
  const glass=coated(clearPane(0xa4b1ae),'Horticultural glazing')
  const lamp=coated(new T.MeshStandardMaterial({emissive:0xffc481,emissiveIntensity:10.2}),'Milk glass')
  lamp.userData.lantern=.092
  lamp.userData.bakePower=38
  const salt=field.texture('moss')
  weathering(steel,salt,true)
  weathering(brick,salt,false)
  ripples(plain)
  const map=loader.load('/flowers/press.webp')
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=depot.compact?4:8
  const printed=coated(new T.MeshStandardMaterial({map}),'Letterpress')
  printed.userData.albedo=[.2,.177,.127]
  const metal=(c,r=.81,m=.12,k=1.48)=>swatch(steel,c,r,m,k)
  const mineral=(c,r=.91)=>swatch(stone,c,r)
  const paint=(c,r=.59,m=0)=>swatch(plain,c,r,m)
  return {
    metal,mineral,paint,
    wall:swatch(brick,0xf5ece7,.94),red:swatch(brick,0xd2a596,.92),
    band:swatch(brick,0xa38375,.89),shell:mineral(0xfffaf3),stone:mineral(0xd8d4c9),
    sill:mineral(0xbbafa4),lintel:mineral(0xd4c6ae),
    grey:mineral(0x90887b),trim:mineral(0x687472),tile:mineral(0xb7b7ab,.7),
    floor:mineral(0x939389,.75),edge:mineral(0x83634f,.8),
    court:swatch(paving,0xf3ebe2,.9),darkSetts:swatch(paving,0xb8b4a4,.97),
    bed:swatch(sandy,0x917255,.88),
    soot:metal(0x232928,.89,.31),oxide:metal(0x773822,.8,.27),dross:metal(0x693525,.96,.19),
    copper:metal(0x446c62,.91,.3),cream:metal(0xeadebe,.81,.04),
    pale:metal(0xfbedd3,.78,.058),teal:metal(0x4d756d),green:metal(0x22504b),
    pine:metal(0x173b38),iron:metal(0x38423d,.84,.22),
    bell:metal(0xa47942,.53,.78),brass:metal(0xe1b166,.61,.86,1.6),
    zinc:metal(0xa5a8a0,.71,.71),silver:metal(0xc9c9b9,.58,.78),
    pewter:metal(0x69716d,.86,.57),
    slat:swatch(wood,0xf9e7cc,.91),oak:swatch(wood,0xd8bc9e,.94),
    walnut:swatch(wood,0x866248,.95),aged:swatch(wood,0x988573,.99),
    shadow:paint(0x27251d,.88),rubber:paint(0x271e19,.89),
    enamel:paint(0xe9dec5,.46),brassFace:paint(0xc18940,.36,.79),
    clear:swatch(glass,0xc4d7cc,.06),chalk:swatch(glass,0xaac3b5,.144),
    lit:swatch(lamp,0xffefc8,.31),print:swatch(printed,0xffffff,.59,.052),
    ink:swatch(printed,0xffffff,.81),map
  }
}
export async function loadLight(depot){
  const p=await depot.loader.loadAsync('/flowers/daylight.webp')
  const im=p.image,w=im.width,h=im.height
  if(h%8||w!==1024)throw Error('Invalid Swift House daylight table')
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const b=c.getContext('2d',{willReadFrequently:true})
  b.drawImage(im,0,0)
  const data=b.getImageData(0,0,w,h).data
  c.width=0;c.height=0;p.dispose()
  return data
}
export function applyLight(k,table){
  if(table){
    const n=k.parts.reduce((s,p)=>s+p.mesh.geometry.attributes.position.count,0)
    if(table.length!==Math.ceil(n/1024)*1024*32)throw Error('Rebuild the Swift House light table')
    return illuminate(k,table)
  }
  // Optional unbaked daylight for the authoring fixture.
  illuminate(k)
  for(const {mesh} of k.parts){
    const {position:p,normal:n,archDiffuse:a,archFill:b}=mesh.geometry.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)-S,z=p.getZ(i)-Z
      const indoor=Math.min(15.3-Math.abs(x),9.55-Math.abs(z),9.5-p.getY(i))>0
      a.setXYZW(i,(.66+.26*n.getY(i))*(indoor?.71:1),.24,.26,.29)
      b.setXYZW(i,.23,indoor?.26:.05,.53,.47)
    }
  }
}
