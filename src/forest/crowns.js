import * as T from 'three'
import {crownMaterial,crownShell} from '../grove/canopy.js'
import {crownDepth} from '../grove/shade.js'
import {reliefShadow} from '../land/relief.js'

// Give individual crowns the same lighting, texture, covered area, viewing
// angle interpolation and depth test as the last level of the street grove.
function crowning({grove,rig,clouds,shadows,bands,survey}){
  const m=crownMaterial(grove,rig.uniforms,clouds,shadows,true)
  m.name='Woodland • crowns'
  m.defines.SURVEY_TREE=1
  m.uniforms.uCanopyBands=bands
  m.uniforms.uHorizon={value:survey.horizon}
  const anchor='vec3 base=instanceMatrix[3].xyz;'
  const end='vec4 mvPosition=viewMatrix*vec4(vP,1.);'
  if(!m.vertexShader.includes(anchor)||!m.vertexShader.includes(end))throw Error('Incompatible grove shader')
  m.vertexShader=/*glsl*/`
    uniform vec4 uCanopyBands;
    ${reliefShadow}
  `+m.vertexShader
    .replace(anchor,anchor+/*glsl*/`
      float distanceToEye=distance(cameraPosition,base+B*.53);
      if(distanceToEye<uCanopyBands.x||distanceToEye>uCanopyBands.w){
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
    `)
    .replace(end,/*glsl*/`
      float enter=smoothstep(uCanopyBands.x,uCanopyBands.y,distanceToEye);
      vec2 band=mix(uCanopyBands.zz,uCanopyBands.ww,vec2(.31,.69)+.31*instanceColor.x);
      float exitWood=smoothstep(band.x,band.y,distanceToEye);
      vLights.x=enter<.99999?-enter:1.-exitWood;
      vec2 sz=vec2(atan(base.x,2560.-base.y)/(2.*PI),base.z/20480.)+.5;
      float openSky=solarAccess(sz,up,light);
      vLights.w*=mix(1.,openSky,smoothstep(uCanopyBands.y,uCanopyBands.z,distanceToEye));
      ${end}
    `)
  return m
}

export function crownLayers(options){
  const surface=crowning(options)
  const shape=crownShell(true)
  const depth=options.shadows?.scene?crownDepth(options.grove):null
  const group=new T.Group()
  group.name='Woodland • trees'
  function batch(count,bounds){
    const mesh=new T.InstancedMesh(shape,surface,count)
    mesh.name='Woodland • crowns'
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
    mesh.matrixAutoUpdate=false
    mesh.boundingSphere=bounds
    group.add(mesh)
    let shade=null
    if(depth){
      shade=new T.InstancedMesh(shape,depth,0)
      shade.name='Woodland • silhouette'
      shade.matrixAutoUpdate=false
      shade.instanceMatrix=mesh.instanceMatrix
      shade.instanceColor=mesh.instanceColor
      shade.count=count
      shade.boundingSphere=bounds
      options.shadows.scene.add(shade)
    }
    return {mesh,shade,dispose(){
      for(const m of [shade,mesh])if(m){
        m.removeFromParent()
        m.dispose()
      }
    }}
  }
  return {group,batch,shadow:depth?.uniforms,dispose(){
    group.clear()
    depth?.dispose()
    surface.dispose()
    shape.dispose()
  }}
}
