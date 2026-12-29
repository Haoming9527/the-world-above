import * as T from 'three'
import {swatch,illuminate} from '../intake/finish.js'
import {coated} from '../flowers/paint.js'
import {clearPane} from '../light/civic.js'
import {BALL} from './measure.js'
import {machine} from './forge.js'
import {albedo} from './albedo.js'

// Thin, long streaks start at the upper seams of the weathering steel.
// A splash zone at the foot of the plates holds moisture for longer.
function rainscreen(field){
  const mat=coated(field('corten',{normalScale:.67}),'Weathering steel')
  const setup=mat.onBeforeCompile
  const q=machine.p
  mat.customProgramCacheKey=()=> 'pendulum-shell-1'
  mat.onBeforeCompile=s=>{
    setup(s)
    s.uniforms.minuteSalt={value:field.texture('moss')}
    s.vertexShader='centroid varying vec3 ironFace;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        ironFace=position-vec3(${q.x},${q.y},${q.z});`)
    s.fragmentShader='centroid varying vec3 ironFace;\nuniform sampler2D minuteSalt;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float h=ironFace.y+.052*ironFace.x;
        vec2 section=vec2(.721*ironFace.x+.208*ironFace.z,.049*h);
        vec3 salt=texture2D(minuteSalt,section).rgb;
        float foot=1.-smoothstep(.44,1.37,h+salt.g*.52);
        float stain=clamp((salt.g-.026)*5.96,.0,1.);
        diffuseColor.rgb*=mix(vec3(1.22,.959,.817),vec3(.59,.624,.685),stain);
        diffuseColor.rgb=mix(diffuseColor.rgb,salt*vec3(.69,.54,.49),foot*(.52+.32*stain));
      `)
  }
  return mat
}

function pineBed(loader,compact){
  const index=compact?1:0
  const source=id=>{
    const t=loader.load('/plummet/pine'+index+id+'.webp')
    if(id==='c')t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.repeat.set(.5,.5)
    t.anisotropy=compact?2:4
    t.updateMatrix()
    return t
  }
  const m=coated(new T.MeshStandardMaterial({map:source('c'),normalMap:source('n'),
    normalScale:new T.Vector2(.68,.68),roughnessMap:source('r')}),'Pine duff')
  m.userData.albedo=albedo[index]
  return m
}

// Reduced front-surface reflection on the preservation glass. Retain the
// characteristic bright grazing reflection and live surroundings.
export function preservationGlass(mat){
  const key=mat.customProgramCacheKey(),before=mat.onBeforeCompile
  mat.customProgramCacheKey=()=>key+'-low-iron'
  mat.onBeforeCompile=(s,r)=>{
    before.call(mat,s,r)
    s.fragmentShader=s.fragmentShader
      .replace('float F=.059+.941*pow(1.-ci,5.);','float F=.011+.989*pow(1.-ci,5.36);')
      .replace('float dyed=.017+.035*(1.-ci);','float dyed=.008+.031*(1.-ci);')
  }
}
export function surfaces(app){
  const {surface,loader,compact,field}=app.depot
  const plate=loader.load('/plummet/'+(compact?'compact':'dial')+'.webp')
  plate.colorSpace=T.SRGBColorSpace
  plate.anisotropy=compact?4:8
  const print=coated(new T.MeshStandardMaterial({map:plate}),'Engraved bronze')
  print.userData.albedo=[.295,.209,.095]
  const plain=coated(new T.MeshStandardMaterial(),'Paint and inlay')
  const iron=coated(surface('steel',{normalScale:.166}),'Worked metal')
  const wood=coated(surface('oak',{normalScale:.65}),'Rain silvered oak')
  const stone=coated(surface('concrete',{normalScale:.64}),'Cast stone')
  const flag=coated(field('limestone',{normalScale:.56}),'Limestone')
  const trail=coated(field('trail',{normalScale:.68}),'Aggregate')
  const bark=coated(field('bank',{normalScale:.77}),'Mulch')
  const bed=pineBed(loader,compact)
  const oxide=rainscreen(field)
  const glass=coated(clearPane(),'Laminated shelter')
  const lamp=coated(new T.MeshStandardMaterial({emissive:0xffbe75,emissiveIntensity:13.5}),'Opal porcelain')
  lamp.userData.lantern=.065
  lamp.userData.bakePower=42
  const metal=(color,r=.73,m=.15,k=1.54)=>swatch(iron,color,r,m,k)
  const solid=(color,r=.59,m=0,k=1)=>swatch(plain,color,r,m,k)
  return {
    solid,metal,
    bronze:metal(0xaf7641,.78,.72),gold:metal(0xf6c478,.63,.73),
    dark:metal(0x242a29,.91,.36),warm:metal(0x514239,.91,.61),
    worn:metal(0xd5ad74,.67,.82),nickel:metal(0xbcc2bb,.54,.88),
    rail:metal(0xe2ddd1,.441,.89),oil:metal(0x45433e,.69,.72),
    oxide:swatch(oxide,0xf2dcc6,.91),split:swatch(oxide,0xba9892,.97),
    slate:swatch(flag,0x776f67,.96),ash:swatch(flag,0xb7afa0,.94),
    sand:swatch(flag,0xe7dbc3,.91),seal:swatch(stone,0x373936,.97),
    cast:swatch(stone,0xe3dbcb,.91),basalt:swatch(stone,0x726e65,.94),
    aggregate:swatch(trail,0xbeb7a6,.98),earth:swatch(bark,0x9f9387,.98),
    soil:swatch(bed,0xd9d2c2,.99),wood:swatch(wood,0xa8876e,.88),
    rubber:solid(0x1a1a17,.92),paint:solid(0x344a44,.55),
    bone:solid(0xe7daba,.63),mark:solid(0xc35433,.51),
    patina:metal(0x4d5f56,.95,.36),cord:solid(0x625548,.91),
    glint:solid(0xffbf54,.138,.965),black:solid(0x111510,.89),
    edge:solid(0x557067,.21,.37),light:swatch(lamp,0xffdfbb,.39),
    pane:swatch(glass,0xc6e4dc,.051),letter:swatch(print,0xffffff,.52,.36),
    scale:swatch(print,0xffffff,.608,.14)
  }
}

export async function readTransport(loader){
  const source=await loader.loadAsync('/plummet/indirect.webp')
  const im=source.image,w=im.width,h=im.height
  if(w!==1024||h%8)throw Error('Malformed plummet light table')
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(im,0,0)
  const pixels=ctx.getImageData(0,0,w,h).data
  canvas.width=canvas.height=0
  source.dispose()
  return pixels
}
export function prepareTransport(kit,table){
  const count=kit.parts.reduce((n,{mesh})=>n+mesh.geometry.attributes.position.count,0)
  if(table&&table.length!==Math.ceil(count/1024)*1024*32)throw Error('Regenerate The Falling Minute transport')
  illuminate(kit,table)
  const {archDiffuse:sky,archFill:bulbs}=kit.parts.find(p=>p.level===3).mesh.geometry.attributes
  const frames={}
  for(const [key,n] of Object.entries(kit.probes)){
    const average=attribute=>{
      const a=new T.Vector4(0,0,0,0),b=new T.Vector4()
      for(let j=0;j<6;j++)a.addScaledVector(b.fromBufferAttribute(attribute,n+j),j===0?.34:j===5?.08:.145)
      return a
    }
    frames[key]=[average(sky),average(bulbs)]
  }
  return frames
}

// Local lighting for the moving carriage and sphere. The fixed receiver
// table supplies the six-direction irradiance at each surveyed station.
export function travelling(source,weights){
  const raw=source.clone()
  raw.roughness=raw.metalness=1
  const m=coated(raw,source.name+' • moving')
  const setup=m.onBeforeCompile
  const key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-slide-2'
  m.onBeforeCompile=s=>{
    setup(s)
    s.uniforms.archDiffuse=weights[0]
    s.uniforms.archFill=weights[1]
    s.vertexShader=s.vertexShader
      .replace('attribute vec4 archDiffuse,archFill;','uniform vec4 archDiffuse,archFill;')
      .replace('swiftIrradiance=houseLight();',`
        vec3 N=normalize(mat3(modelMatrix)*normal);
        swiftIrradiance=houseLight()*(.93+.45*N.y+.053*N.x);`)
  }
  return m
}
export function movingWeights(frames,lo='foot'){
  const u=[{value:frames[lo][0].clone()},{value:frames[lo][1].clone()}]
  return {u,at(h){
    const f=T.MathUtils.clamp((h-BALL.landing)/2,0,7)
    const i=Math.min(6,Math.floor(f))
    for(let n=0;n<2;n++)u[n].value.lerpVectors(frames['e'+i][n],frames['e'+(i+1)][n],f-i)
  }}
}

// The lane probe is centred on the viewer. The two metre enclosure can
// be much closer to the sphere than to that probe. Evaluate each visible
// narrow strip in the reflection direction, widening it by roughness
// and distance. Only the reflected radiance is added. Diffuse illumination
// already includes the same opal diffusers in the transport solve.
export function localLines(material,source){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-minute-lights-1'
  const axis=machine.mat.elements
  material.onBeforeCompile=(s,r)=>{
    before.call(material,s,r)
    s.uniforms.uMinuteLight={get value(){return source.emissiveIntensity}}
    s.fragmentShader=`
      uniform float uMinuteLight;
      float lineLobe(vec3 localPoint,vec3 R,vec2 centre,vec2 lightAxis,float width,float spread){
        vec2 delta=centre-localPoint.xz;
        float t=dot(R.xz,delta)/max(dot(R.xz,R.xz),.0001);
        vec2 crossBeam=R.xz*t-delta;
        float y=localPoint.y+t*R.y;
        float dy=y-clamp(y,.69,16.396);
        float cosAngle=max(0.,dot(-R.xz,lightAxis));
        float h=cosAngle*width*.5;
        float rough=.001+spread*max(0.,t);
        float d2=dot(crossBeam,crossBeam)+dy*dy;
        float w2=h*h+rough*rough;
        // Analytic integral of a narrow linear emitter over a GGX-like
        // lobe. At grazing angles its projected width approaches zero.
        return step(.001,t)*h*inversesqrt(w2)*pow(w2/(w2+d2),1.5);
      }
      vec3 minuteLines(vec3 p,vec3 ray,float roughness){
        mat3 basis=mat3(${axis[0]},${axis[1]},0.,${axis[4]},${axis[5]},0.,0.,0.,1.);
        vec3 P=(p-vec3(${machine.p.x},${machine.p.y},${machine.p.z}))*basis;
        vec3 R=ray*basis;
        float s=roughness*roughness+.007;
        float l=lineLobe(P,R,vec2(-1.897,-.768),vec2(.742,.670),.053,s);
        l+=lineLobe(P,R,vec2(.940,-.768),vec2(-.742,.670),.053,s);
        l+=lineLobe(P,R,vec2(-.183,1.096),vec2(0.,-1.),.024,s);
        l+=lineLobe(P,R,vec2(.738,.917),vec2(0.,-1.),.017,s);
        return vec3(1.,.514,.178)*(uMinuteLight*l);
      }
    `+s.fragmentShader.replace('radiance=reflected;',`
      radiance=reflected;
      if(material.roughness<.163)radiance+=minuteLines(place,ray,material.roughness);
    `)
  }
}
