import {carded} from '../surfaces/carded.js';
import * as T from 'three'
import {material} from '../base/form.js'
import {ashGlaze} from '../surfaces/tableware.js'

export const V=(x,y,z)=>new T.Vector3(x,y,z)
export const tau=Math.PI*2
export const stamp=(rect,u,v)=>[(rect[0]+u*rect[2])/2048,1-(rect[1]+(1-v)*rect[3])/2048]

export function dye(geo,color=0xffffff){
  const count=geo.attributes.position.count
  const data=new Float32Array(count*3)
  const base=new T.Color(color)
  for(let i=0;i<count;i++)base.toArray(data,3*i)
  geo.setAttribute('color',new T.BufferAttribute(data,3))
  return geo
}

export function patch(nx,ny,fn,reverse=false){
  const pos=[],uv=[],tri=[]
  for(let y=0;y<=ny;y++){
    for(let x=0;x<=nx;x++){
      const [a,b,c,s,t]=fn(x/nx,y/ny,x,y)
      pos.push(a,b,c)
      uv.push(s??x/nx,t??y/ny)
      if(!x||!y)continue
      const d=y*(nx+1)+x
      const c0=d-1,b0=d-nx-1,a0=b0-1
      if(reverse)tri.push(a0,c0,b0,b0,c0,d)
      else tri.push(a0,b0,c0,b0,d,c0)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  return geo
}

export function finishes({surface,loader,compact},m){
  function map(name,color){
    const tex=loader.load('/library/'+name+'.webp')
    tex.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace
    tex.anisotropy=compact?4:8
    tex.name=name
    return tex
  }
  const printed=material(0xffffff,.686,0,{map:map(compact?'pocket':'press',true)})
  printed.name='River Editions'
  printed.userData.albedo=[.322,.278,.213]
  const boards=material(0xffffff,.72,0,{vertexColors:true})
  boards.name='Library cloth'
  const wool=surface('weave',{color:new T.Color().setRGB(2.195,2.23,2.28),vertexColors:true})
  wool.name='Pale herringbone wool'
  const ticking=map('saffron',true)
  ticking.wrapS=ticking.wrapT=T.RepeatWrapping
  ticking.repeat.set(1/.453,1/.444)
  ticking.updateMatrix()
  const linen=surface('linen',{vertexColors:true,map:ticking})
  linen.userData.albedo=[.418823,.151150,.077747]
  linen.name='Cushion ticking'
  carded(wool,loader,compact,'wool',[.48,.451,.404],.71)
  carded(linen,loader,compact,'tick',[.31,.191,.148],.65)
  const pottery=material(0xffffff,.239,0,{vertexColors:true,...ashGlaze(loader,compact)})
  pottery.userData.albedo=[.927,.901,.888]
  const tea=material(0x6c381d,.089,.04)
  tea.name='Infusion'
  const dial=printed.clone()
  dial.name='Fired enamel'
  dial.roughness=.173
  pottery.name='Slipware'
  return {...m,printed,boards,wool,linen,pottery,tea,dial}
}
