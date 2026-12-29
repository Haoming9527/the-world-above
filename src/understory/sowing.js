import {TAU,smooth} from '../base/space.js'

// One drill every 166.7 mm. Seed in the local direction of travel and
// then clip to the nursery cell. The same row may cross hundreds of cells.
// A half-open boundary avoids double sowing. Neighbouring cells enumerate
// identical seeds, including the few that fall outside their ideal row.
export function seedCell(s,z,stepS,stepZ,plan,detail,compact,station){
  const [a,b,code]=plan
  const cross=s*a+z*b,along=z*a-s*b
  const ds=(Math.abs(a)*stepS+Math.abs(b)*stepZ)*.5
  const dt=(Math.abs(b)*stepS+Math.abs(a)*stepZ)*.5
  // In the wider swath a spray stands in for three of the drills.
  const rows=detail?6:2
  const stations=detail?(compact?9:13):(compact?2:2.72)
  const lo=Math.floor((along-dt-.21)*stations),hi=Math.ceil((along+dt+.21)*stations)
  const span=code>=192?24:18
  const rand=()=>{
    state=(state+0x6d2b79f5)|0
    let x=Math.imul(state^(state>>>16),0x7feb352d)
    x=Math.imul(x^(x>>>15),0x846ca68b)
    return ((x^(x>>>16))>>>0)/4294967296
  }
  let state,plants=0
  for(let k=Math.floor((cross-ds-.30)*rows);k<=Math.ceil((cross+ds+.30)*rows);k++){
    for(let j=lo;j<=hi;j++){
      state=(Math.imul(k,0x85ebca6b)^Math.imul(j,0x9e3779b9)^Math.imul(code,0x4665154f))|0
      const u=(j+rand()*.92)/stations
      const track=(k+.242+(rand()-.5)*(detail?.373:.341))/rows
      const pass=Math.abs(track-span*Math.round(track/span))
      const tyre=Math.abs(pass-.836)
      if(tyre<(detail?.171:.262))continue
      const v=track-.139*Math.sin(u*.031+code)-.062*Math.sin(u*.119)
      const x=v*a-u*b,y=v*b+u*a
      if(x<s-stepS*.5||x>=s+stepS*.5||y<z-stepZ*.5||y>=z+stepZ*.5)continue
      const confidence=rand()
      const tilt=detail?TAU*rand():Math.atan2(b,a)+(rand()-.5)*.92
      const width=detail?.891+.248*rand():.64*(.951+.23*rand())
      // Lean and displaced seed suppress growth at the shoulders.
      const rise=(.92+.154*rand())*(.74+.26*smooth(.16,.416,tyre))
      const colour=.008+.984*rand()
      const panel=Math.floor(rand()*8)
      if(station(x,y,confidence,tilt,width,rise,colour,panel))plants++
    }
  }
  return plants
}

// At oblique angles a fraction of the far sprays are visible through
// gaps between the nearer ears. Keep those groups on the same roots.
export const remoteFactor=1.57

