import * as T from 'three'
import {toSHZ,groundQuat,Y} from '../base/space.js'
import {decodeGrove} from '../grove/decode.js'
import {woodlands} from '../grove/material.js'
import {streetDepth} from '../grove/shade.js'
import {localSunGLSL} from '../forest/ground.js'

export const PEARS=Object.freeze([
  {height:5.6,radius:3.06,trunk:.2},
  {height:4.4,radius:2.10,trunk:.12},
  {height:4.4,radius:1.92,trunk:.11},
  {height:4.4,radius:2.28,trunk:.136}
].map(p=>Object.freeze(p)))

const prefix='/pear/'
const lensScale=[.56,.78,1,1.32]
const smooth=t=>t*t*(3-2*t)

async function image(loader,name,compact,srgb){
  const texture=await loader.loadAsync(prefix+(compact?'compact/':'')+name)
  texture.flipY=false
  if(srgb)texture.colorSpace=T.SRGBColorSpace
  texture.name='Amberfall • '+name
  texture.anisotropy=compact?1:4
  return texture
}

function batch(geometry,material,capacity,level,depth){
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  const caster=level<0
  mesh.name=(caster?'Amberfall depth ':'Amberfall ')+geometry.name
  mesh.count=0
  mesh.frustumCulled=caster
  mesh.matrixAutoUpdate=false
  if(!caster){
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow=mesh.castShadow=level<2
    mesh.customDepthMaterial=depth
  }
  return mesh
}

function emit(tree,lod,fade){
  const mesh=tree.family.layers[lod]
  const n=mesh.count++
  mesh.instanceMatrix.array.set(tree.matrix,16*n)
  // Reserve a separate tint interval for the middle-size fruiting shoots.
  // The shader removes the offset before evaluating bark and foliage.
  mesh.instanceColor.setXYZ(n,fade,tree.tint+(lod===1?4:0),tree.shade)
  if(lod===2&&tree.close)mesh.castShadow=mesh.receiveShadow=true
}

function choose(tree,d){
  for(let i=0;i<3;i++){
    const threshold=i===0?tree.near:i===1?tree.mid:tree.far
    if(d>threshold*1.16)continue
    const f=d<threshold*.84?0:smooth((d/threshold-.84)/.32)
    if(f<.9999)emit(tree,i,1.-f)
    if(i<2&&f>.0001)emit(tree,i+1,-f)
    return i<2||f<.9999
  }
  return false
}

/**
 * World coordinates at the soil surface are already bent. Angle is a yaw in
 * radians around the local vertical, height is the target live crown in metres.
 */
export async function createPears(assets,rig,{
  quality=assets?.compact?0:2,clouds,shadows
}={}){
  const {loader=new T.TextureLoader(),compact=false}=assets??{}
  const raw=new T.FileLoader(loader.manager).setResponseType('arraybuffer')
  const [meshes,wood,woodFinish,sprigs,sprigFinish]=await Promise.all([
    raw.loadAsync(prefix+'amberfall.bin').then(decodeGrove),
    image(loader,'orchard.webp',compact,true),image(loader,'orchard-nr.jpg',compact,false),
    image(loader,'spurs.webp',compact,true),image(loader,'spurs-nr.webp',compact,false)
  ])
  const maps={wood,woodFinish,sprigs,sprigFinish}
  const {surface,depth}=woodlands(maps,rig.uniforms,clouds,shadows)
  surface.name='Amberfall • bark, buds and cups'
  // A finer bark scale than the avenue plane trees. Petals transmit a much
  // broader spectrum than leaf tissue, including in the early backlight.
  surface.fragmentShader=surface.fragmentShader
    .replace('vec2(1.1,2.2)','vec2(.679,1.063)')
    .replace('vec3(.71,.82,.49)','mix(vec3(.71,.82,.49),vec3(.68,.67,.62),smoothstep(.18,.5,albedo.b))')
    .replace('float age=vCondition.x;',/*glsl*/`
      bool spur=vCondition.x>2.;
      float age=vCondition.x-(spur?4.:0.);
    `)
    .replace('float opening=mix(.14,1.,smoothstep(.16,.86,ao));',/*glsl*/`
      float opening=mix(.14,1.,smoothstep(.16,.86,ao));
      // Atlas rows 588–999 hold sprays of several flowering branches.
      // Their mean normal overstates light along a branch and misses
      // upright flowers in the same cluster when the sun is overhead.
      bool spray=vMap.y>588./1280.&&vMap.y<1000./1280.;
      if(tissue&&(spur||spray)){
        // World width per pixel in a plane normal to the sight line.
        // Beyond one small spray, more distance cannot average out any
        // further curls or self-shadows within it.
        float width=length(cross(dp,eye));
        float average=min(.72,width/(width+.08));
        float weight=smoothstep(.009,.042,width);
        // Directional transmission fitted against the detailed crowns.
        // The distinction between sky and sun preserves deep shade.
        float s=clamp(dot(light,up),0.,1.),m=s*s;
        float elevation=m*(.244+.756*m*m*m*m*m);
        float side=.786-.365*average;
        float top=2.09-1.02*average;
        float area=spray?mix(side,top,elevation):mix(.764,1.022,m);
        response=mix(response,min(vec3(1.),area*response),weight);
        ao*=mix(1.,spray?.948-.395*average:.90,weight);
      }
    `)
    .replace('bole(quadrant,vStem,stemDx,stemDy,span,up,n,albedo,finish);',/*glsl*/`
      vec3 baseNormal=n;
      bole(quadrant,vStem,stemDx,stemDy,span,up,n,albedo,finish);
      if(vMap.y>.012){
        // Young cork opens into lighter lenticels just above the graft scar.
        vec3 scion,coating;
        bole(vec2(0.,1.),vStem,stemDx,stemDy,vec2(.31,.39),up,baseNormal,scion,coating);
        float age=.854*smoothstep(.016,.85,vMap.y);
        albedo=mix(albedo,scion*vec3(1.17,1.15,1.13),age);
        finish=mix(finish,coating,age);
        n=normalize(mix(n,baseNormal,age));
      }
    `)
    .replace('finish=textureGrad(woodFinish,st,.490625*dx,.490625*dy).rgb;',/*glsl*/`
      finish=textureGrad(woodFinish,st,.490625*dx,.490625*dy).rgb;
      float extent=distance(cameraPosition,vWorld);
      if(extent<4.7&&quadrant.y<.5){
        // A second, finer bark sample preserves broken cork, relief and lichen
        // mottling across the first few metres of a trunk inspection.
        float amount=1.-smoothstep(1.7,4.7,extent);
        vec2 detail=(quadrant+.009375+.98125*fract(p*3.817+vec2(.16,.439)))*.5;
        vec3 fleck=textureGrad(wood,detail,1.873*dx,1.873*dy).rgb;
        vec2 rough=textureGrad(woodFinish,detail,1.873*dx,1.873*dy).rg;
        colour*=mix(vec3(1.),clamp(.63+3.94*fleck,vec3(.57),vec3(1.43)),amount);
        finish.xy=clamp(finish.xy+.52*amount*(rough-.5),vec2(.06),vec2(.94));
        float height=dot(vStem,groundUp(vWorld));
        float heel=1.-smoothstep(.039,.352,height);
        float moisture=heel*amount*(.55+.45*smoothstep(.031,.112,fleck.g));
        colour*=mix(vec3(1.),vec3(.27,.55,.189),moisture);
        finish.b-=.126*moisture;
        if(vMap.y < -2.5 && vMap.x >= 0.){
          // This is the cambial roll. Stretch the narrow bark fissures
          // across the rim in the direction of new callus growth. The
          // squeezed young cork is paler over the exposed upper edge.
          vec2 scale=vec2(1.486,.224);
          vec2 lip=.0046875+.490625*fract(p*scale+vec2(.308,.273));
          vec3 skin=textureGrad(wood,lip,.490625*dx*scale,.490625*dy*scale).rgb;
          vec2 fold=textureGrad(woodFinish,lip,.490625*dx*scale,.490625*dy*scale).xy;
          float outer=smoothstep(-4.146,-4.012,p.y)*(1.-smoothstep(-3.826,-3.692,p.y));
          float channel=clamp(.365+5.12*skin.g,.42,1.36);
          colour*=mix(vec3(1.),vec3(channel)*(1.+.27*outer),amount);
          finish.xy=clamp(finish.xy+vec2(.729,.262)*amount*(fold-.5),vec2(.04),vec2(.96));
        }
      }
    `)
  if(shadows?.uniforms){
    // The municipal tile is about 19 cm per texel. Keep distant building
    // blockers, and let the live comparison map resolve the narrow scions.
    surface.fragmentShader=surface.fragmentShader
      .replace('varying vec3 vWorld;',localSunGLSL+'\nvarying vec3 vWorld;')
      .replace('float direct=min(street,getShadowMask())',/*glsl*/`
        float dist=length(vWorld-cameraPosition);
        if(dist<12.6&&receiveShadow)street=mix(remoteSun(vWorld),street,smoothstep(8.,12.6,dist));
        float direct=min(street,getShadowMask())`)
  }
  const street=shadows?.scene?streetDepth(maps,rig.uniforms):null
  const group=new T.Group()
  group.name='School orchard • Amberfall 38'
  const families=PEARS.map((spec,i)=>{
    const geometry=[0,1,2].map(level=>meshes.get('pear'+i+'-'+level))
    const bounds=new T.Box3()
    for(const g of geometry){
      g.computeBoundingBox()
      bounds.union(g.boundingBox)
    }
    const sphere=bounds.getBoundingSphere(new T.Sphere())
    sphere.radius+=.152
    return {spec,geometry,sphere,count:0,layers:[],caster:null}
  })
  const rows=[]
  const stats={total:0,visible:0,submitted:0,draws:0,triangles:0,lod:[0,0,0],street:0}
  const projection=new T.Matrix4(),previous=new T.Matrix4()
  const frustum=new T.Frustum(),eye=new T.Vector3()
  let dirty=false,changed=true,disposed=false
  function add(position,angle=0,height=5.6,variant=0,shade=1){
    const family=families[variant]
    if(!family)throw Error('Unknown pear variant '+variant)
    if(!Number.isFinite(height)||height<=0)throw Error('Invalid pear height')
    const rotation=groundQuat(toSHZ(position).x)
    rotation.multiply(new T.Quaternion().setFromAxisAngle(Y,angle))
    const m=new T.Matrix4().compose(position,rotation,new T.Vector3().setScalar(height/family.spec.height))
    const bounds=family.sphere.clone().applyMatrix4(m)
    const size=height/family.spec.height
    const tint=.63*Math.sin(position.x*532.31+position.y*1245.2+position.z*309.38)
    rows.push({family,matrix:new Float32Array(m.elements),tint,shade,bounds,close:false,
      near:(variant?8.3:14.)*size,mid:(variant?34.:45.)*size,far:486.+86.*(size-.85)})
    family.count++
    stats.total=rows.length
    dirty=true
  }
  function clear(){
    for(const family of families){
      for(const mesh of family.layers){
        mesh.removeFromParent()
        mesh.dispose()
      }
      family.layers.length=0
      if(family.caster){
        family.caster.removeFromParent()
        family.caster.dispose()
        family.caster=null
      }
    }
    stats.visible=stats.submitted=stats.draws=stats.triangles=stats.street=0
    stats.lod.fill(0)
    changed=true
  }
  function commit(){
    if(!dirty)return
    clear()
    for(const family of families){
      const {geometry,count}=family
      if(!count)continue
      family.layers=geometry.map((g,i)=>batch(g,surface,count,i,depth))
      group.add(...family.layers)
      if(street){
        const caster=batch(geometry[2],street,count,-1)
        family.caster=caster
        for(const tree of rows)if(tree.family===family){
          caster.instanceMatrix.array.set(tree.matrix,16*caster.count++)
        }
        caster.instanceMatrix.needsUpdate=true
        caster.computeBoundingSphere()
        shadows.scene.add(caster)
        stats.street+=caster.count
      }
    }
    if(street)shadows.dirty()
    dirty=false
  }
  function reset(){
    clear()
    rows.length=stats.total=0
    for(const family of families)family.count=0
    if(street)shadows.dirty()
    dirty=false
  }
  function setQuality(n){
    quality=T.MathUtils.clamp(Math.round(n),0,3)
    changed=true
  }
  function update(camera){
    if(dirty)commit()
    camera.updateWorldMatrix(true,false)
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    if(!changed&&projection.equals(previous))return stats
    changed=false
    previous.copy(projection)
    frustum.setFromProjectionMatrix(projection,camera.coordinateSystem,camera.reversedDepth)
    eye.setFromMatrixPosition(camera.matrixWorld)
    const lens=T.MathUtils.clamp(camera.projectionMatrix.elements[5]*.554,.72,1.92)*lensScale[quality]
    stats.visible=stats.draws=stats.triangles=stats.submitted=0
    stats.lod.fill(0)
    for(const family of families){
      for(const mesh of family.layers)mesh.count=0
      const low=family.layers[2]
      if(low)low.castShadow=low.receiveShadow=false
    }
    for(const tree of rows){
      const d=eye.distanceTo(tree.bounds.center)
      if(d>tree.far*lens*1.16)continue
      // Keep close casters just behind the camera. Foliage shadows can fall
      // across the path even when the trunk itself is outside the view.
      tree.close=d<=22+tree.bounds.radius
      if(!tree.close&&!frustum.intersectsSphere(tree.bounds))continue
      if(choose(tree,d/lens))stats.visible++
    }
    for(const family of families)for(let i=0;i<family.layers.length;i++){
      const mesh=family.layers[i]
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
      stats.lod[i]+=mesh.count
      stats.submitted+=mesh.count
      stats.draws++
      stats.triangles+=mesh.count*mesh.geometry.index.count/3
    }
    return stats
  }
  function dispose(){
    if(disposed)return
    disposed=true
    reset()
    group.removeFromParent()
    for(const geometry of meshes.values())geometry.dispose()
    for(const t of Object.values(maps)){
      t.dispose()
      if(compact)t.image.close?.()
    }
    surface.dispose()
    depth.dispose()
    street?.dispose()
  }
  setQuality(quality)
  return {group,add,commit,update,setQuality,reset,dispose,stats}
}
