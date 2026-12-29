import * as T from 'three'
import {rng,TAU,mix,toXYZ} from '../base/space.js'

// The prevailing wind runs toward the lower gardens. A heavy cone usually
// stops beneath its source. The same gust carries a spent petal well past
// the crown. Narrow, sheltered paving bands collect the longest drifts.
const wx=.886,wz=.464
const seed=4342122
const gutters={road:2.068,strand:1.143,lane:.163,court:.407,soil:.14,trail:.161}
const kinds=['pear','pine','plane','willow']
const slip=[.57,.12,.33,.4]
const capacity=[1.63,1.18,1.43,1.46]
const batch=[1.14,.762,.19,.373]
const size=[.009,.016,.074,.075,.096,.091,.093,.058,.078,.079]
export const stride=20

function falloff(tree,i,x,z){
  const a=x-tree.x,b=z-tree.z
  const d=(a*wx+b*wz)/tree.r-slip[i]
  const w=(a*wz-b*wx)/tree.r
  const pressure=d*d/capacity[i]+w*w
  if(pressure>3.68)return 0
  return tree.phase*Math.exp(-pressure)
}

export function drifts(district){
  const sites=[]
  const {set,ways}=district
  const trees=set.trees.map((p,i)=>{
    const random=rng(seed+i)
    return {...p,id:i,type:kinds.indexOf(p.kind),phase:.34+random()**1.6}
  }).filter(p=>p.type>=0)
  const mark=(path,tree,rand,t,edge,depth,amount,spread,width,n,turf=false)=>{
    const point=turf?new T.Vector3(t,0,edge):path.sample(t,edge*(1-2*depth/path.width))
    const x=point.x,z=point.z
    const center=toXYZ(x,point.y,z)
    if(set.measure(x,z,.08,set.houses)<0)return
    let radius=n===1?.41:1.57
    radius=Math.max(radius,spread*2+.29,width*2+.23)
    const source=tree.type
    const chance=rand()
    const yaw=rand(0,TAU)
    const cone=source===1&&Math.hypot(x-tree.x,z-tree.z)<tree.r*1.17&&chance<(turf?.205:.114)
    const twig=source!==0&&rand()<(source===1?.31:.189)
    sites.push({x,z,center,radius,seed:Math.floor(rand()*2147483647),path,tree,source,t,edge,depth,spread,width,
      turf,amount,n,cone,twig,yaw,max:cone?17.7:twig?11.1:[8.9,6.6,13.8,8.8][source]})
  }

  for(const path of ways.patches){
    const {style,width,length,a,b,c,d,title}=path
    if(!(style in gutters)||title==='The Lido'||title==='Bathers Walk'||width>14)continue
    const trail=style==='trail'||style==='soil'
    const near=trees.filter(p=>{
      const m=p.r*2.97
      return p.x>=a-m&&p.x<=b+m&&p.z>=c-m&&p.z<=d+m
    })
    if(!near.length)continue
    const stride=trail?.913:1.054
    const random=rng(seed+Math.floor((a+448)*1518+b*73+11711*c+30017*d))
    const strongest=[0,0,0,0],source=[null,null,null,null]
    for(const side of [-1,1]){
      for(let s=random()*stride;s<length;s+=stride*random(.48,1.56)){
        const t=s/length
        const wide=style==='road'||style==='strand'
        const band=wide&&random()<.42?gutters[style]:wide?.195:gutters[style]
        const depth=band+random(-.046,.116)
        const {x,z}=path.sample(t,side*(1-2*depth/width))
        const lee=side*(wx*mix(path.row0[2],path.row1[2],t)+wz*mix(path.row0[3],path.row1[3],t))*2/width
        strongest.fill(0)
        for(const tree of near){
          const i=tree.type
          const held=falloff(tree,i,x,z)
          if(held>strongest[i]){strongest[i]=held;source[i]=tree}
        }
        for(let i=0;i<4;i++){
          const probability=strongest[i]*batch[i]*(trail?1.29:.96)*(1+lee*.41)
          if(random()>probability)continue
          const amount=.43+random()**2*(.74+strongest[i])
          const parked=wide||random()<.77
          const lateral=parked?random(.029,.113):random(.092,.337)
          const landing=parked?depth:Math.min(width*.399,depth+random(.04,.54))
          const spread=random(.076,.452)*(parked?1:1.38)
          const n=Math.ceil([123,49,3,11][i]*amount*random(.41,1.18))
          mark(path,source[i],random,t,side,landing,amount,spread,lateral,n)
        }
      }
    }
  }

  // A little material passes the raised edge and settles among the cut
  // grass, always in the lee of the same surveyed canopy.
  for(const tree of trees){
    const random=rng(seed+tree.id*37293),i=tree.type
    const count=random()*(i===0?2.9:i===1?3:1.3)
    for(let j=0;j<count;j++){
      const angle=random(-1.01,1.92),reach=tree.r*random(.28,1.28)
      const x=tree.x+Math.cos(angle)*reach,z=tree.z+Math.sin(angle)*reach
      const length=random(.119,.47)
      const n=Math.ceil([46,31,2,9][i]*random(.38,1.37))
      mark(null,tree,random,x,z,0,.64,length,length*.36,n,true)
    }
  }
  return sites
}

const matrix=new T.Matrix4(),scale=new T.Vector3(),col=new T.Color()
const shift=()=>new T.Vector3()
export function assemble(site,support){
  const {x,z,seed,source,path,turf}=site
  const rand=rng(seed),near=support.local(x,z)
  const place=shift(),occ=[]
  const rows=new Float32Array((site.n+2)*stride)
  let n=0
  // Use a narrow central density peak and a sparser diffuse fringe.
  const tail=()=>rand(-1,1)*rand()*(rand()<.126?2.8:1.12)
  function add(id,d,w,yaw,factor,tone){
    const r=size[id]*factor
    if(turf){
      place.set(x+d*wx-w*wz,0,z+d*wz+w*wx)
    }else{
      const t=site.t+d/path.length
      const depth=site.depth+w
      if(depth<=.012||depth>=path.width-.015)return
      if(path.water&&Math.abs(depth-path.water.setback)<r+.011+path.water.slot*.5)return
      const e=site.edge*(1-2*depth/path.width)
      path.sample(t,e,place)
    }
    const s=place.x,q=place.z
    if(!Number.isFinite(s+q)||Math.hypot(s-x,q-z)>site.radius-.094)return
    let separation=id<2?r*.46:id<4?.002:r*(id===4?.242:id===7?.26:.683)
    if(id===0&&occ.length>14)separation=.0029
    for(let i=0;i<occ.length;i+=3){
      const dx=s-occ[i],dz=q-occ[i+1],sum=separation+occ[i+2]
      if(dx*dx+dz*dz<sum*sum)return
    }
    const plane=support.fit(s,q,r,turf,near)
    if(!plane)return
    if(id<2||id>3)occ.push(s,q,separation)
    const elongated=id===0||id===5||id===6||id===7
    scale.set(factor,factor*rand(elongated?.73:.9,elongated?1.31:1.11),factor*rand(elongated?.76:.91,elongated?1.17:1.072))
    matrix.makeRotationY(yaw).scale(scale).premultiply(plane)
    const fold=(yaw*19.91)%1
    const form=id===0&&fold<.43?(fold<.25?10:11):id
    if(!support.rest(matrix,form))return
    matrix.toArray(rows,n)
    col.setRGB(tone,rand(.891,1.109)*tone,rand(.832,1.081)*tone)
    if(id<2){
      col.g=.81*tone+.19*col.g;col.b=.79*tone+.21*col.b
      col.multiplyScalar(.896)
    }
    if(id===0&&rand()<.114){col.g*=.898;col.b*=.761}
    col.toArray(rows,n+16)
    rows[n+19]=form
    n+=stride
  }
  if(site.cone){
    add(rand()<.544?8:9,.056,.059,site.yaw,rand(.802,1.129),rand(.69,1.17))
  }
  if(site.twig)add(4,rand(-.32,.29),rand(-.06,.25),rand(0,TAU),rand(.54,1.19),rand(.631,1.16))
  const lean=site.yaw*.24-.99
  for(let i=0;i<site.n;i++){
    const spill=rand()<.117
    const d=site.spread*tail()*(spill?2.5:1)
    const w=site.width*tail()+(spill?rand()**2*.838:0)
    if(source===0){
      const id=rand()<.0062?1:0
      add(id,d,w,rand(0,TAU),rand(.75,1.096),rand(.56,.982))
    }else if(source===1){
      add(rand()<.721?2:3,d,w,rand()<.536?rand(0,TAU):lean+rand(-.62,.62),rand(.72,1.201),rand(.49,1.34))
    }else if(source===2){
      add(rand()<.42?5:6,d,w,rand(0,TAU),rand(.534,1.029),rand(.477,1.142))
    }else{
      add(7,d,w,rand(0,TAU),rand(.59,1.13),rand(.67,1.14))
    }
  }
  return n===rows.length?rows:rows.slice(0,n)
}
