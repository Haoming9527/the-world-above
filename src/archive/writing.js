// Keep the cut edges of a rounded board. Replace only the flat top by a
// finer group of charts concentrated under narrow contact footprints.
// At street bake density a pencil is much narrower than a single light texel.
import {add} from '../base/form.js'
import {patch} from './craft.js'

export const journal=[-3.206,-3.371,.118]
export const spectacle=[-4.032,-3.418,.234]
export const saucer=[-3.652,-3.376,-.57]
export const pencilPose=[-2.935,-3.424,-.336]

export function desktop(g,top,tableX,tableZ,detail){
  const {position:p,normal:n,uv}=top.geometry.attributes
  const source=top.geometry.index.array,ix=[]
  for(let i=0;i<source.length;i+=3){
    if(n.getY(source[i])>.9999&&n.getY(source[i+1])>.9999&&n.getY(source[i+2])>.9999)continue
    ix.push(source[i],source[i+1],source[i+2])
  }
  top.geometry.setIndex(ix)
  const station=[]
  for(let i=0;i<n.count;i++){
    if(n.getY(i)>.9999)station.push(i)
  }
  const x0=p.getX(station[0])+tableX,x1=p.getX(station[1])+tableX
  const z0=p.getZ(station[0])+top.position.z+tableZ,z1=p.getZ(station[2])+top.position.z+tableZ
  const u0=uv.getX(station[0]),v0=uv.getY(station[0])
  const du=(uv.getX(station[2])-u0)/(z1-z0),dv=(uv.getY(station[1])-v0)/(x1-x0)
  const Y=top.position.y+p.getY(station[0])
  function section(left,right,back=z0,front=z1,scale=1.8){
    const xMid=(left+right)/2,zMid=(back+front)/2
    const geo=patch(1,1,(u,v)=>{
      const x=left+u*(right-left),z=front-v*(front-back)
      return [x-xMid,0,z-zMid,u0+(z-z0)*du,v0+(x-x0)*dv]
    })
    geo.userData.lmTop=[right-left,front-back,0,scale]
    add(g,geo,top.material,[xMid-tableX,Y,zMid-tableZ],null,'Oak writing surface')
  }
  if(detail==='plain'){section(x0,x1);return}
  if(detail==='drawing'){
    section(x0,3.139)
    section(3.139,3.963,z0,z1,3.82)
    section(3.963,4.217,z0,z1,8.01)
    section(4.217,x1)
    return
  }
  const left=spectacle[0]-.162,right=pencilPose[0]+.135
  const back=journal[1]-.193,front=journal[1]+.225
  section(x0,left)
  section(right,x1)
  section(left,right,z0,back)
  section(left,right,front,z1)
  section(left,-3.892,back,front,9)
  section(-3.892,-2.991,back,front,5.4)
  section(-2.991,right,back,front,11)
}
