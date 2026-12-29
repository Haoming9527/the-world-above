/** Check conservative crossings against the actual planting and collision code. */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera} from 'three'
import {toSHZ} from '../../src/base/space.js'
import {Barriers,Player,BODY} from '../../src/controls/physics.js'
import {localWorld} from '../../src/controls/walk.js'
import {GROVE} from '../../src/grove/index.js'
import {readPlan,plot,NX,NZ,DX,DZ} from '../../src/forest/plan.js'
import {nearby} from '../../src/forest/stream.js'
import {border} from '../../src/forest/nursery.js'
import {survey} from '../tracks/survey.mjs'

const file=process.argv[2]
if(!file)throw Error('Pass the crossing ledger written by margin_check.py --ledger')
const ledger=JSON.parse(await readFile(file,'utf8'))
const source=process.argv[3]??new URL('../../public/forest/plots.bin',import.meta.url)
const roots=readPlan(gunzipSync(await readFile(source)))
const world=survey(),query=nearby(roots)
const physical=localWorld(world),player=new Player(new PerspectiveCamera(),new Barriers())
let tested=0,bodies=0,shrubs=0,hMin=Infinity,maxSlope=0,narrowest=null
let leastWidth=Infinity,trips=0,maxSide=0
assert(ledger.length>1000)
for(const gate of ledger){
  const [[s,z],[endS,endZ]]=gate.passage
  const ds=endS-s,dz=endZ-z
  const at=v=>[s+ds*v,z+dz*v]
  const h=world.height(s,z)
  const length=Math.hypot(ds*(1.-h/2560.),dz)
  assert(length>8.94&&length<9.05)
  // Walk down the centre line. The horizontal collision test uses the
  // game's actual clearance circle. Slope includes every crossed cell.
  let low=h,high=h,previous=h
  for(let j=0;j<=36;j++){
    const [x,y]=at(j/36)
    assert.equal(query(x,y,.272),0)
    const level=world.height(x,y)
    const slope=Math.abs(level-previous)*36/length
    previous=level
    maxSlope=Math.max(maxSlope,slope)
    low=Math.min(low,level)
    high=Math.max(high,level)
    tested++
  }
  hMin=Math.min(hMin,low)
  const scale=1.-(high+2.)/2560.
  const gx=ds*scale
  const inverse=1./(gx*gx+dz*dz)
  let gap=Infinity
  function reserve(x,y,radius){
    const dx=(x-s)*scale,dy=y-z
    const k=Math.min(1.,Math.max(.0,(dx*gx+dy*dz)*inverse))
    const width=2.*(Math.hypot(dx-k*gx,dy-k*dz)-radius)
    gap=Math.min(gap,width)
  }
  const probe={add(name,point,q,extent){
    if(name!=='shrub')return
    const {x,z}=toSHZ(point)
    reserve(x,z,GROVE.shrub.radius*Math.max(extent.x,extent.z)+.12)
    shrubs++
  }}
  player.barriers=new Barriers()
  query(...at(.5),17,(name,x,y,radius,height)=>{
    reserve(x,y,radius)
    const floor=world.height(x,y)
    player.barriers.post(x,y,radius,floor-.25,floor+height*.65)
    bodies++
    const id=Math.floor(y/DZ+NZ*.5)*NX+Math.floor(x/DX+NX*.5)
    const p=plot(id,roots[id])
    assert(Math.hypot(p.s-x,p.z-y)<.00001)
    border(p,world,probe,3)
    border(p,world,probe,0)
  })
  if(gap<leastWidth){leastWidth=gap;narrowest=gate.passage}
  assert(gap>1.10,'Block at '+gate.passage+' width '+gap)
  for(const run of [false,true]){
    const [u,v]=at(run?1:0)
    const k=run?1:-1
    player.pose([u,world.height(u,v),v],Math.atan2(k*gx,k*dz),0)
    for(let i=0;i<210;i++){
      player.tick(1/30,{x:0,z:-1,run},physical,true)
      const dx=(player.p.x-u)*scale,dy=player.p.z-v
      const departure=Math.abs(dx*dz-dy*gx)*Math.sqrt(inverse)
      maxSide=Math.max(maxSide,departure)
      if((dx*gx+dy*dz)*inverse*(-k)>.991){trips++;break}
    }
  }
}
assert(hMin>-.2&&maxSlope<.55)
assert.equal(trips,2*ledger.length)
assert(maxSide+BODY<.5*leastWidth)
console.log(JSON.stringify({hedges:ledger.length,tested,bodies,shrubs,hMin,trips,maxSide,
  maxSlope,minWidth:leastWidth,narrowest},null,2))

