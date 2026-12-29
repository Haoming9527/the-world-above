import {rectangle,clearance} from '../understory/habitat.js'

// A centreline rectangle misses the outside mitre at some path bends.
// Match the actual outer edge so a blade's displaced foot cannot come
// up through the gravel. Leave the adjoining grass intact.
export function pathMargins(district){
  const records=[]
  for(const p of district.ways.patches){
    if(Array.isArray(p.footprint)||p.title==='Bathers Walk'||p.title==='The Lido')continue
    const base=rectangle(p.footprint)
    for(const [i,j] of [[0,3],[1,2]]){
      const [x,z]=p.corners[i],[b,d]=p.corners[j]
      const beyond=Math.max(clearance(base,x,z),clearance(base,b,d))
      if(beyond<.012)continue
      const dx=b-x,dz=d-z
      records.push({s:(x+b)*.5,z:(z+d)*.5,width:.19,
        depth:Math.hypot(dx,dz)+.17,angle:Math.atan2(dx,dz),pad:0})
    }
  }
  return records
}

