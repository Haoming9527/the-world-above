import * as T from 'three'
import {toXYZ,toSHZ,upAt} from '../../src/base/space.js'

// Cast just either side of each joint in the actual rendered surfaces.
// Sample beyond the central strips to include both stone trim channels.
export function seams(app){
  const {ward,flowers,district}=app
  if(!district?.ways?.root)throw Error('The public path network has not loaded')
  const records=[]
  const ray=new T.Raycaster()
  const lanes=[
    ['east',-14,-91.5,1,0],
    ['west',-63,-91.5,-1,0],
    ['north',-38.5,-110,0,-1],
    ['south',-38.5,-73,0,1]
  ]
  for(const [side,s,z,X,Z] of lanes){
    let count=0,ground=0,rise=0,join=0
    for(const a of [-1.976,-1.907,-1.841,-1.666,-1.5,-.873,-.5,0,.5,.873,1.5,1.666,1.841,1.907,1.976]){
      let last=0
      for(const sign of [-1,1]){
        const x=s+a*Z+.002*sign*X,t=z+a*X+.002*sign*Z
        const loc=ward.access.floor(x,t,.045)
        if(!loc)throw Error('No walking support at '+[side,a,sign])
        const y=loc.h
        const root=sign<0?flowers.group:district.ways.root
        ray.set(toXYZ(x,.447,t),upAt(x).negate())
        const hit=ray.intersectObject(root,true)[0]
        if(!hit)throw Error('Path geometry missing at '+[side,a,sign])
        const h=toSHZ(hit.point).y
        if(sign>0)join=Math.max(join,Math.abs(last-h))
        ground=Math.max(ground,Math.abs(y-h))
        rise=Math.max(rise,Math.abs(h-.045))
        last=h;count++
      }
    }
    const result={side,count,ground,rise,join}
    if(Math.max(ground,rise,join)>.00049)throw Error('Excessive seam error '+JSON.stringify(result))
    records.push(result)
  }
  return records
}
