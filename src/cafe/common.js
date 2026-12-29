import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {add,quad,box,turn,material,luminary} from '../base/form.js'
import {rects} from './press.js'

export const PI=Math.PI, TAU=2*PI, V=(...p)=>new T.Vector3(...p)
export const flat=[-PI/2,0,0]
export function palette({loader,surface,compact,field},m){
  const map=(id,isColor=true,repeat=null)=>{
    const t=loader.load((id.startsWith('/')?id:'/cafe/'+id)+'.webp')
    t.colorSpace=isColor?T.SRGBColorSpace:T.NoColorSpace
    t.anisotropy=compact?4:8
    if(repeat){
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.repeat.setScalar(1/repeat)
      t.updateMatrix()
    }
    t.name=id
    return t
  }
  const name=(mat,label,albedo,power)=>{
    mat.name=label
    if(albedo)mat.userData.albedo=albedo
    if(power)mat.userData.bakePower=power
    return mat
  }
  const conductivity=map('copper-rm',false,.541)
  const copper=name(material(0xffffff,1,1,{
    map:map('copper',true,.541),normalMap:map('copper-n',false,.541),
    roughnessMap:conductivity,metalnessMap:conductivity
  }),'Planished copper',[.505,.165,.073])
  const kiln=name(material(0xffffff,.272,0,{
    map:map('kiln',true,.728),normalMap:map('kiln-n',false,.728)
  }),'Green slip',[.054,.139,.115])
  const cloth=name(surface('linen',{map:map('awning',true,1)}),'Cotton duck',[.648,.381,.192])
  // Stable woven pitch independent of the weight and length of each run.
  cloth.normalMap=cloth.normalMap.clone()
  cloth.roughnessMap=cloth.roughnessMap.clone()
  for(const t of [cloth.normalMap,cloth.roughnessMap]){
    t.repeat.set(.94/.2707,2.60/.2713)
    t.updateMatrix()
  }
  const print=name(material(0xffffff,.596,0,{map:map(compact?'signs-small':'signs')}),
    'Screen ink',[.372,.322,.203])
  const food=name(material(0xffffff,.629,0,{map:map('harvest'),normalMap:map('harvest-n',false),vertexColors:true}),
    'Harvest',[.542,.308,.121])
  const pots=name(material(0xffffff,.241,0,{vertexColors:true}),'Slipware')
  // Reuse the room potter's iron-speckled ash slip on outdoor tableware.
  const glaze=name(material(0xffffff,.262,0,{
    map:map('/library/ash',true,.2816),normalMap:map('/library/relief',false,.2816),
    vertexColors:true
  }),'Ash glaze',[.927,.901,.888])
  const glow=name(luminary(0xffca89,3.4,0xeee0c2),'Tea house pendant',null,16)
  const glass=name(material(0xe1f3ef,.068,.97,{
    side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.076
  }),'Shop glass')
  glass.forceSinglePass=true
  glass.userData.civicGlass=true
  // A thin uncoated pane reflects from front and back interfaces. The
  // batched transparent mesh overlays these two paths in one final draw.
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float cafeF=0.040+0.96*pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),5.);
      diffuseColor.a=2.*cafeF/(1.+cafeF);
      #include <opaque_fragment>`)
  }
  glass.customProgramCacheKey=()=> 'cafe-two-interfaces'
  const stone=name(material(0xffffff,.402,0,{
    map:map('sand',true,1.10),normalMap:map('sand-n',false,1.10)
  }),'Honed casting',[.578,.518,.389])
  const linen=name(surface('linen',{vertexColors:true}),'Worn tea towel')
  return {...m,copper,kiln,cloth,print,food,pots,glaze,glow,glass,stone,linen}
}

export function dye(item,color=0xffffff){
  const g=item.geometry||item
  const p=g.attributes.position
  const value=new T.Color()
  const a=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++)value.set(typeof color==='function'?color(p.getX(i),p.getY(i),p.getZ(i),i):color).toArray(a,3*i)
  g.setAttribute('color',new T.BufferAttribute(a,3))
  return item
}

export function patch(nx,ny,fn,flip=false){
  const p=[],uv=[],tri=[]
  for(let y=0;y<=ny;y++){
    for(let x=0;x<=nx;x++){
      const [a,b,c,s,t]=fn(x/nx,y/ny,x,y)
      p.push(a,b,c)
      uv.push(s??x/nx,t??y/ny)
      if(!x||!y)continue
      const d=y*(nx+1)+x
      const c0=d-1,b0=d-nx-1,a0=b0-1
      if(flip)tri.push(a0,c0,b0,b0,c0,d)
      else tri.push(a0,b0,c0,b0,d,c0)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(tri)
  g.computeVertexNormals()
  return g
}

export function stamp(id,u,v){
  const [x,y,w,h]=rects[id]
  return [(x+u*w)/2048,1-(y+(1-v)*h)/2048]
}

export function label(parent,m,id,pos,[w,h],rot,frame=0){
  if(frame)box(parent,m.dark,[pos[0],pos[1],pos[2]-.0095],[w+frame,h+frame,.018],.002)
  const face=quad(parent,m.print,pos,[w,h],rot,false,id)
  const uv=face.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,...stamp(id,uv.getX(i),uv.getY(i)))
  return face
}

export function disk(parent,m,id,pos,r,rot=[0,0,0],hub=.00005,steps=40,layers=6){
  const g=patch(steps,layers,(u,v)=>{
    const a=TAU*u,d=hub+(r-hub)*v,x=Math.cos(a)*d,y=Math.sin(a)*d
    return [x,y,0,...stamp(id,.5+x/(2*r),.5+y/(2*r))]
  },true)
  return add(parent,g,m.print,pos,rot,id)
}

// Cells are padded and completely separate in the food atlas.
export const skins=['pear','citrus','bun','toast','leaf','jam','china','curd','tea']
export function cell(id,u,v){
  const i=skins.indexOf(id)
  return [(298*(i%3)+6+286*u)/896,1-(298*Math.floor(i/3)+6+286*(1-v))/896]
}
export function crop(item,id,color=0xffffff,plane=false){
  const g=item.geometry,p=g.attributes.position,uv=g.attributes.uv
  let bounds
  if(plane){
    g.computeBoundingBox()
    bounds=g.boundingBox
  }
  for(let i=0;i<uv.count;i++){
    const x=plane?(p.getX(i)-bounds.min.x)/(bounds.max.x-bounds.min.x):uv.getX(i)
    const y=plane?(p.getZ(i)-bounds.min.z)/(bounds.max.z-bounds.min.z):uv.getY(i)
    uv.setXY(i,...cell(id,x,y))
  }
  return dye(item,color)
}

// Circular surfaces used for seats, tables and dishes. The grain runs
// continuously across the centre, where ordinary lathe UVs would pinch.
export function crown(parent,mat,p,profile,n=28,offset=0){
  const mesh=turn(parent,mat,p,profile,n)
  const {position,uv}=mesh.geometry.attributes
  const radius=Math.max(...profile.map(v=>v[0]))
  for(let i=0;i<position.count;i++){
    uv.setXY(i,position.getX(i)+offset+radius,position.getZ(i)+radius)
  }
  if(radius>.22){
    const high=Math.max(...profile.map(v=>v[1]))
    const ids=new Uint8Array(position.count)
    for(let i=0;i<position.count;i++)if(position.getY(i)>high-.0001)ids[i]=4
    mesh.geometry.setAttribute('chartFace',new T.BufferAttribute(ids,1))
    mesh.geometry.userData.lmTop=[2*radius,2*radius,high]
  }
  return mesh
}

export function glassMerge(root,m){
  root.updateMatrixWorld(true)
  const inv=root.matrixWorld.clone().invert(),list=[]
  root.traverse(o=>{if(o.material===m.glass)list.push(o)})
  const g=mergeGeometries(list.map(o=>{
    const geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    const local=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)
    o.removeFromParent()
    return geometry.applyMatrix4(local)
  }))
  g.computeBoundingSphere()
  const mesh=add(root,g,m.glass,null,null,'Single glazing')
  mesh.userData.skipBake=true
  return mesh
}
