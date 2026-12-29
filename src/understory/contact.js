import {Vector3} from 'three'
import {R,C,L,wrap,toXYZ} from '../base/space.js'

// A bank can meet the water at a height discontinuity. A root placed only
// from the survey can be above the adaptive terrain when its triangles
// change. A small grid follows the exact spacing of the active draw calls.
// Entries are patches per circuit, with sixteen facets per patch.
// Include a wide drill at the end of the 148 m Ultra range, the
// slope allowance at 164 m elevation and the entire 8 m group.
const N=16384,side=372,half=side/2
const ux=N/C,uz=N/L
export function contactGrid(parts,read,stride){
  const table=new Uint16Array(side*side)
  const p=new Vector3(),origin=[0,0,0]
  let revision=-1,offsetX=0,offsetZ=0
  function refresh(s,z,version){
    offsetX=Math.floor(s*ux)-half
    offsetZ=Math.floor(z*uz)-half
    table.fill(0)
    for(const {tile,g} of parts)for(let k=0;k<g.instanceCount;k++){
      const n=tile.getZ(k)*N
      const x=wrap((tile.getX(k)-.5)*N+n*.5-offsetX-half,N)+half-n*.5
      const y=(tile.getY(k)-.5)*N-offsetZ
      if(x>=side||x+n<=0||y>=side||y+n<=0)continue
      const left=Math.max(0,x),right=Math.min(side,x+n)
      const end=Math.min(side,y+n)
      for(let j=Math.max(0,y);j<end;j++){
        table.fill(N/n,j*side+left,j*side+right)
      }
    }
    revision=version
  }
  function fit(bed,eye,version){
    if(!parts||!bed.footprint||bed.revision===version)return
    bed.revision=version
    if(revision!==version)refresh(eye.x,eye.z,version)
    const f=bed.footprint
    const l=wrap(f[0]-offsetX,N),r=wrap(f[1]-offsetX,N)
    const t=f[2]-offsetZ,b=f[3]-offsetZ
    if(l<0||r>=side||t<0||b>=side)return
    let density=table[t*side+l]
    for(let j=t;j<=b&&density;j++)for(let i=l;i<=r;i++){
      if(table[j*side+i]!==density){density=0;break}
    }
    if(density&&bed.density===density)return
    bed.density=density
    for(const row of bed.rows)for(let i=0;i<row.length;i+=stride){
      const s=R*Math.atan2(row[i],R-row[i+1]),z=row[i+2]
      const res=density||table[wrap(Math.floor(s*ux)-offsetX,N)+(Math.floor(z*uz)-offsetZ)*side]
      if(!res)continue
      read(s,z,origin,16*res)
      toXYZ(s,origin[0]-.0055,z,p)
      row[i]=p.x
      row[i+1]=p.y
      row[i+8]=origin[1]
      row[i+9]=origin[2]
    }
  }
  function watch(bed,s,z,width,depth){
    bed.footprint=[Math.floor(s*ux),Math.floor((s+width)*ux),Math.floor(z*uz),Math.floor((z+depth)*uz)]
    bed.density=0
  }
  return {fit,watch}
}

