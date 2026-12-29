import {Quaternion,Vector3,Matrix4} from 'three'
import {TAU,WATER,Y,groundQuat,toXYZ,mix,rng,smooth} from '../base/space.js'
import {GROVE} from '../grove/index.js'
import {streetAt} from '../ways/survey.js'
import {room} from './grade.js'
import {populateShelf} from '../land/riverpark.js'
import {channelGardens} from './gardens.js'
import {ladders} from './deposits.js'

function outside(app,s,z,r,reservation=room){
  if(reservation(s,z)<r+.16)return false
  const {land,ways,ward}=app
  const lost=(x,y,margin)=>(
    streetAt(ways.roads.map,x,y,margin)>=0||
    (land.city.parcel?.clearance(x,y)??100)<margin||
    ward.access.floor(x,y,Infinity,true)!=null)
  if(lost(s,z,Math.min(.78,r+.08)))return false
  if(r>.67){
    for(let i=0;i<12;i++){
      const a=i*TAU/12
      if(lost(s+r*Math.cos(a),z+r*Math.sin(a),.1))return false
    }
  }
  const a=Math.floor((s-r)/8),b=Math.floor((s+r)/8)
  const c=Math.floor((z-r)/8),d=Math.floor((z+r)/8)
  for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
    const bin=app.barriers.grid.get(i*65536+j)
    if(!bin)continue
    for(const p of bin){
      const x=s-p.x,y=z-p.z
      if(p.r!=null){
        if(x*x+y*y<(p.r+r)**2)return false
      }else if(Math.abs(x*p.c-y*p.s)<p.a+r&&Math.abs(y*p.c+x*p.s)<p.b+r)return false
    }
  }
  return true
}

function locate(run,t,d){
  let left=0,right=run.length-1
  while(right-left>1){
    const i=(left+right)>>1
    if(run[i].arc>t)right=i
    else left=i
  }
  const a=run[left],b=run[right],u=(t-a.arc)/(b.arc-a.arc)
  return [mix(a.s,b.s,u)-d*mix(a.tz,b.tz,u),mix(a.z,b.z,u)+d*mix(a.tx,b.tx,u)]
}

function spacing(){
  const grid=new Map()
  return (s,z,r)=>{
    const x=Math.floor(s),y=Math.floor(z)
    for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
      const bin=grid.get(i*65536+j)
      if(!bin)continue
      for(const p of bin)if((s-p.s)**2+(z-p.z)**2<(r+p.r)**2)return false
    }
    const k=x*65536+y
    let bin=grid.get(k)
    if(!bin)grid.set(k,bin=[])
    bin.push({s,z,r})
    return true
  }
}

const up=new Vector3(),pos=new Vector3(),q=new Quaternion(),spin=new Quaternion(),m=new Matrix4()
function root(id,s,h,z,width,rise,length,angle,dx,dz,tone,seed){
  const p=toXYZ(s,h,z)
  const normal=up.set(-dx,1,-dz).normalize()
  groundQuat(s,q)
  q.multiply(spin.setFromUnitVectors(Y,normal))
  q.multiply(spin.setFromAxisAngle(Y,angle))
  m.compose(p,q,pos.set(width,rise,length))
  return {id,s,h,z,p,size:Math.max(width,rise,length),matrix:new Float32Array(m.elements),tone,seed}
}

// Unmortared toe and finer lag gravel occur in fans. Keep stones that
// could trip a walker below the walking limit, or give them real volume
// in the player's collision map. Centres cut into the underlying silt.
function toe(app,run,stones,exclude,space,random){
  const floor=app.land.height
  const limit=run.at(-1).arc
  for(let u=4;u<limit;u+=random(1.44,4.29)){
    const phase=Math.sin(u*.0743+.16)+.63*Math.sin(u*.257)+.43*Math.sin(u*.1301+1)
    const active=smooth(-1.23,1.31,phase)
    if(random()>.29+.67*active)continue
    const major=random()>.62-.48*active
    const scale=major?random(.41,1.08):random(.13,.34)
    const r=major?random(.86,3.54):random(.47,2.21)
    const axis=major?random(-.23,.83):random(.32,2.42)
    const count=random(13,59)*(.8+.41*active)
    for(let i=0;i<count;i++){
      const f=i/count
      const body=scale*(1-f)**2
      const size=i===0?scale:Math.max(.042,body*random(.39,.93),random(.046,.204))
      const along=u+(i?random(-1,1)*r:0)
      const d=axis+(i?random(-.59,.61)*r*(.43+.86*f):0)
      const [s,z]=locate(run,along,d)
      const h=floor(s,z)
      if(h<WATER-size*.34||h>-.88||h> -2.01&&size>.33)continue
      const dx=(floor(s+.19,z)-floor(s-.19,z))/.38
      const dz=(floor(s,z+.19)-floor(s,z-.19))/.38
      if(dx*dx+dz*dz>1.28||!outside(app,s,z,size*.62)||!space(s,z,size*.335))continue
      const id=Math.floor(random(0,8))
      const scaleY=size*random(.82,1.11)
      const centre=h+size*random(-.044,.034)
      const rock=root(id,s,centre,z,size*random(.85,1.08),scaleY,size*random(.88,1.05),random(0,TAU),
        dx*.73,dz*.73,random(.76,1.36),random())
      stones.push(rock)
      if(size>.21)exclude.push({s,z,r:size*.375})
      
    }
  }
}

// In exposed bends a second cast of much larger, tightly touching stones
// keys the finer bank into the riverbed. Old repairs are discontinuous.
const repairs=[
  [[53,5.1],[68,3.8],[112,11],[155,4.2],[168,5.8],[204,13.5],[222,6],[248,3.1],[277,9],[297,4]],
  [[51,7],[70,8],[111,7.3],[146,11.2],[195,3.8],[209,12.6],[229,5],[274,10],[302,4.2],[350,9.7],[393,5.1]]
]
function armour(app,run,side,stones,exclude,space,random){
  const floor=app.land.height
  for(const [u,r] of repairs[side]){
    const strength=random(.73,1.15)
    for(let i=0;i<r*31;i++){
      const f=i/(r*31)
      const t=random(-1,1)
      const size=Math.min(1.29,strength*random(.51,1.17)*(1.18-.98*f)*(1-.28*t*t))
      const d=random(-.61,1.82)*(.97-.42*t*t)+.24*Math.sin(t*r*.83)
      const [s,z]=locate(run,u+t*r,d)
      const h=floor(s,z)
      if(h<WATER-size*.131||h> -1.924||!outside(app,s,z,size*.72))continue
      const dx=(floor(s+.21,z)-floor(s-.21,z))/.42
      const dz=(floor(s,z+.21)-floor(s,z-.21))/.42
      if(dx*dx+dz*dz>.89||!space(s,z,size*.337))continue
      const id=Math.floor(random(0,8))
      const centre=h+size*random(.012,.089)
      stones.push(root(id,s,centre,z,size*random(.92,1.15),size*random(1.01,1.28),size*random(.87,1.1),
        random(0,TAU),dx*.81,dz*.81,random(.89,1.39),random()))
      exclude.push({s,z,r:size*.427})
    }
  }
}

// All leaf bases, including those at the outside of a spreading fan, pass
// beneath the true surface. Test each bilinear patch over the root square.
function seat(floor,s,z,r){
  const x=s-r,y=z-r,b=s+r,d=z+r
  let low=Math.min(floor(x,y),floor(x,d),floor(b,y),floor(b,d))
  const i=Math.ceil(x),j=Math.ceil(y)
  if(i<b)low=Math.min(low,floor(i,y),floor(i,d))
  if(j<d)low=Math.min(low,floor(x,j),floor(b,j))
  if(i<b&&j<d)low=Math.min(low,floor(i,j))
  return low
}

function marsh(app,run,reeds,exclude,space,random){
  const floor=app.land.height
  for(let u=4;u<run.at(-1).arc;u+=random(.86,3.46)){
    const moisture=Math.sin(u*.0743+.16)+.64*Math.sin(u*.228-1.09)
    if(random()>.34+.51*smooth(-1.32,.78,-moisture))continue
    const radius=random(.93,4.21)
    const depth=random(-.49,1.03)
    const stand=random(.75,1.3)
    const count=random(8.7,22)*radius
    const dormant=random()*.51
    for(let i=0;i<count;i++){
      const a=random(0,TAU)
      const amount=Math.sqrt(random())
      const t=u+Math.sin(a)*radius*amount
      const d=depth+Math.cos(a)*amount*random(.6,1.68)
      const [s,z]=locate(run,t,d)
      const h=floor(s,z)
      if(h<WATER-.23||h> -1.71)continue
      const tall=stand*random(.7,1.17)*(1-.33*amount)
      const habit=random()<dormant?2:random()<.41?1:0
      const width=random(.84,1.18)*Math.sqrt(tall)
      if(!outside(app,s,z,.49*width)||!space(s,z,.119*width))continue
      const low=seat(floor,s,z,.106*width)
      if(low<h-.157)continue
      const reed=root(8+habit,s,low,z,width,tall,width,random(0,TAU),0,0,random(.78,1.15),random())
      reeds.push(reed)
      exclude.push({s,z,r:.173*width})
    }
  }
}

// Tussock sedges follow shallow abandoned rills upslope. Narrow spaces
// between them are left for the continuously seeded meadow layer.
function margin(app,run,reeds,exclude,space,random){
  const floor=app.land.height
  for(let u=5;u<run.at(-1).arc;u+=random(1.59,5.12)){
    const radius=random(1.37,4.72),span=random(.38,1.07)
    const distance=random(2.16,7.26)
    const count=random(2.7,6.8)*radius*span
    const pigment=random(.99,1.34)
    for(let i=0;i<count;i++){
      const along=random(-1,1)
      const t=u+along*radius
      const d=distance+span*(random(-1.72,1.72)*(1-.62*along*along)+.87*Math.sin(.84*t))
      const rootWidth=random(.67,1.19)
      const clump=random(3,11)
      for(let j=0;j<clump;j++){
        const radius=.197*Math.sqrt(j)*rootWidth
        const a=j*2.39996+random(-.26,.26)
        const [s,z]=locate(run,t+radius*Math.cos(a),d+radius*Math.sin(a))
        const h=floor(s,z)
        if(h< -2.27||h>-.02)continue
        const width=rootWidth*random(.64,1.05)*(1-.21*j/clump)
        if(!outside(app,s,z,.63*width)||!space(s,z,.207*width))continue
        const low=seat(floor,s,z,.11*width)
        if(h-low>.123)continue
        const rise=width*random(.69,1.18)
        reeds.push(root(11,s,low,z,width,rise,width,random(0,TAU),0,0,pigment*random(.75,1.14),random()))
        exclude.push({s,z,r:.21*width})
      }
    }
  }
}

// Informal groups leave sight lines and places to reach the exposed mud.
// Young attendants usually grow beside a much larger pioneer.
function copses(app,run,side,trees,exclude,random){
  const floor=app.land.height
  function plant(id,t,d,size){
    const [s,z]=locate(run,t,d)
    const h=floor(s,z)
    const tree=id!=='shrub'
    if(h<(tree?-1.56:-1.91))return
    const r=GROVE[id].radius*size
    for(let i=trees.length-1;i>=0;i--){
      const p=trees[i]
      if(p.t<t-18||p.t>t+18)continue
      const spacing=tree&&p.id!=='shrub'?.56:.265
      if((s-p.s)**2+(z-p.z)**2<((p.r+r)*spacing)**2)return
    }
    if(!outside(app,s,z,r))return
    const theta=random(0,TAU)
    // Trunk flares spread to 3.13 trunk radii, with their ends .47
    // radii below the origin. Test the contour below the lowest root,
    // keeping the trunk upright on the steep side of the terrace.
    const rootSize=tree?GROVE[id].trunk*size:.062*size
    const foot=tree?3.28*rootSize:.17*size
    let bottom=h
    for(let j=0;j<24;j++){
      const a=j*TAU/24
      bottom=Math.min(bottom,floor(s+Math.cos(a)*foot,z+Math.sin(a)*foot))
    }
    const seatY=tree?Math.min(h-.082*size,bottom+.193*rootSize):Math.min(h-.115*size,bottom)
    app.woods.plant(id,s,z,{h:seatY,size,theta,shade:random(.87,1.04)})
    trees.push({s,z,t,d,h,size,id,r,seatY,rootSize,foot})
    if(!tree)exclude.push({s,z,r:.49*r})
  }
  for(let u=9;u<run.at(-1).arc;u+=random(13.1,27.6)){
    if(random()<.118)continue
    const w=random(1.8,7.8)
    const plane=random()<.29
    const along=random(-1,1)
    const distance=random(4.5,10.38)
    const size=random(.42,.815)
    plant(plane?'plane':'willow',u,distance,size)
    const young=random()>.51?1:random()>.38?2:0
    for(let i=0;i<young;i++){
      const t=u+Math.sign(along)*random(2.9,8.27)
      plant(i||!plane?'willow':'plane',t,random(4.12,8.11),random(.218,.446))
    }
    const count=random(8.1,25.72)
    for(let i=0;i<count;i++){
      const cluster=along*w*.73
      const site=i%5===0?random(-w,w):cluster+random(-2.83,2.83)
      const at=i%4===0?distance+random(-4.12,2.3):distance+random(-2.61,.34)
      plant('shrub',u+site,Math.min(11.65,at),random(.315,1.05))
    }
  }
  const headlands=[
    [[55,7.1,.66],[94,6.43,.53],[151,8.19,.82],[182,5.8,.416],[215,8.22,.815],
      [233,4.72,.621],[258,9.5,.836],[277,7.1,.474],[299,6.28,.601]],
    [[49,8.12,.69],[63,5.41,.46],[110,6.25,.69],[125,7.54,.91],[147,9.36,.64],
      [194,5.94,.54],[217,8.12,.828],[232,6.19,.52],[274,8.17,.677],[317,4.86,.67],
      [349,7.17,.79],[395,6.14,.954],[414,9.73,.598]]
  ]
  const seed=rng(157+side*784)
  for(const [u,d,size] of headlands[side]){
    plant(seed()<.46?'plane':'willow',u,d,size)
    const q=seed()<.42?-1:1
    for(let i=0;i<3;i++){
      const along=q*seed(1.56,7.14)
      plant(seed()<.36?'plane':'willow',u+along,Math.min(10.7,d+seed(-2.7,2.61)),seed(.226,.448))
    }
    const width=seed(1.35,4.25),root=d+seed(-2.41,1.13)
    for(let i=0;i<22;i++){
      const t=seed(-1,1)
      const y=root+seed(-1.34,1.71)+.58*t
      plant('shrub',u+width*t,y,seed(.43,1.074)*(1-.161*t*t))
    }
  }
}

export function habitat(app){
  const {lines}=app.land.survey.quay.riparian
  const stones=[],reeds=[],trees=[],exclude=[]
  const space=spacing()
  for(let i=0;i<lines.length;i++){
    const {run}=lines[i]
    armour(app,run,i,stones,exclude,space,rng(334+i*333))
    toe(app,run,stones,exclude,space,rng(43+i*371))
    marsh(app,run,reeds,exclude,space,rng(161+i*197))
    margin(app,run,reeds,exclude,space,rng(533+i*333))
    copses(app,run,i,trees,exclude,rng(905+i*171))
  }
  for(const {s,z,size,h} of stones){
    if(size>.55&&h> -2.252)app.barriers.post(s,z,size*.338,h-.4,h+size*.35)
  }
  const shelf=populateShelf(app,{stones,reeds,trees,exclude},{root,seat,outside,spacing})
  const gardens=channelGardens(app,{root,spacing,outside})
  // The coping overhangs bare ground. Its turf edge is 0.28 m inland,
  // with a little more wear at each access ladder.
  const coping=[[-215,-332.31,108,-331.8],...ladders.map(s=>[s-.52,-332.96,s+.52,-332])]
  return {stones,reeds,trees,exclude,shelf,gardens,coping}
}
