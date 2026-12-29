import * as T from 'three'
import {rng} from '../base/space.js'
import {add,box,cyl,group,peg,quad,turn,wire} from '../base/form.js'
import {patch,PI,TAU,label,dye,crop,stamp,cell,flat,crown} from './common.js'
import {deck} from './structure.js'

function blendSeam(g,n){
  const a=g.attributes.normal,b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<a.count;i+=n+1){
    b.fromBufferAttribute(a,i)
    c.fromBufferAttribute(a,i+n)
    b.add(c).normalize()
    a.setXYZ(i,b.x,b.y,b.z)
    a.setXYZ(i+n,b.x,b.y,b.z)
  }
  return g
}

export function leaf(b,m,p,r,angle){
  const g=patch(4,6,(u,v)=>{
    const width=(.016+.984*Math.pow(Math.sin(PI*v),.71))*r
    const x=(2*u-1)*width*.234
    const y=.19*r*v-.48*r*v*v+.052*r*Math.sin(PI*u)*Math.sin(PI*v)
    const z=v*r
    return [x,y,z,...cell('leaf',u,v)]
  },true)
  const mesh=add(b,dye(g),m.food,p)
  mesh.rotation.y=angle
  return mesh
}

// The lathe stations are measured from the lowest points of the calyx. The
// turn of the neck and five uneven lobes are different on every fruit.
const bosc=[
  [.001,.006],[.017,0],[.028,.004],[.036,.014],[.0395,.028],[.038,.042],
  [.031,.057],[.022,.072],[.017,.088],[.013,.095],[.008,.099],[.001,.096]
]
const citrus=[
  [.001,.002],[.012,0],[.026,.004],[.034,.011],[.038,.021],[.0395,.035],
  [.038,.047],[.031,.058],[.021,.065],[.011,.067],[.003,.066],[.001,.065]
]
export function produce(parent,m,x,y,z,pear,random,lush=false,scale=1){
  const n=15,profile=pear?bosc:citrus
  const b=group(parent,pear?'Storage pear':'Mandarin',[x,y,z],random(0,TAU))
  const phase=random(0,TAU),curve=pear?random(-.017,.016):0
  const body=patch(n,profile.length-1,(u,v,i,j)=>{
    const [r0,h]=profile[j],a=TAU*u
    const r=r0*(1+(.012+.086*(v-.55)**2)*Math.sin(5*a+phase)+.014*Math.cos(2*a))
    const wave=.00084*Math.cos(5*a+phase)*Math.sin(PI*v)**2
    return [r*Math.sin(a)+curve*v*v,h+wave,r*Math.cos(a),u,v]
  })
  const tint=new T.Color().setRGB(random(.80,1.14),random(.81,1.10),random(.71,1.13))
  crop(add(b,blendSeam(body,n),m.food),pear?'pear':'citrus',(x,y,z)=>{
    return tint.clone().multiplyScalar(.935+3.78*(x+z*.35)+y)
  })
  if(pear){
    const lean=random(-.006,.006)
    const a=[curve,.095,0],p=[curve-.003+lean,.113,.003],q=[curve+.004+2.2*lean,random(.119,.132),.008]
    peg(b,m.dark,a,p,.0021,5,.0018)
    peg(b,m.fumed,p,q,.0018,5,.00158)
    if(lush)leaf(b,m,p,.047,random(0,TAU))
  }else{
    cyl(b,m.dark,[0,.0664,0],.006,.0026,6,.0032)
    if(lush)leaf(b,m,[0,.068,0],.052,random(0,TAU))
  }
  // The fruit came off different trees on different days. Each has its own
  // balance, with the vertical support solved again after tipping.
  b.rotation.order='YXZ'
  b.rotation.x=pear?random(-.152,.157):random(-.792,.693)
  b.rotation.z=pear?random(-.167,.155):random(-.520,.583)
  b.scale.setScalar(scale)
  const pos=body.attributes.position
  let bottom=Infinity
  const q=new T.Vector3()
  for(let i=0;i<pos.count;i++)bottom=Math.min(bottom,q.fromBufferAttribute(pos,i).applyQuaternion(b.quaternion).y)
  q.set(0,pear?.031:.034,0).applyQuaternion(b.quaternion)
  b.position.set(x-q.x*scale,y-bottom*scale,z-q.z*scale)
  return b
}

export function bins(parent,m,stack=[]){
  const stand=group(parent,'Seed garden fruit')
  const rand=rng(946522)
  for(const [x,type] of [[2.105,'tag'],[2.621,'press']]){
    const w=.464,d=.395,angle=.145
    const pear=type==='tag'
    const boxOrigin=[x,deck+Math.sin(angle)*d/2,.372]
    const b=group(stand,pear?'Pear crate':'Citrus crate',boxOrigin)
    b.rotation.x=angle
    box(b,m.oak,[0,.009,0],[w,.018,d],.002,{swap:'x'})
    for(const side of [-1,1]){
      const q=side*(w/2-.008)
      box(b,m.oak,[q,.060,0],[.016,.084,d],.001,{swap:'z'})
      box(b,m.fumed,[0,.049,side*(d/2-.006)],[w-.032,.062,.012],.001,{swap:'x'})
      for(const t of [-1,1]){
        box(b,m.fumed,[side*.207,.062,t*.171],[.012,.087,.021])
        cyl(b,m.copper,[side*.205,.049,t*.198],.004,.0028,8,.004,[PI/2,0,0])
      }
    }
    // Matching wedges carry the raising edge, leaving daylight underneath.
    const high=Math.sin(angle)*(d-.023)
    box(stand,m.dark,[x,deck+high/2,.199],[.387,high,.029])
    box(b,m.oil,[0,.061,d/2+.003],[.163,.078,.006])
    label(b,m,type,[0,.061,d/2+.0065],[.154,.073])
    // Four staggered rows sit against the lip in shallow fitted recesses.
    for(let j=0;j<4;j++)for(let i=0;i<5;i++){
      const s=rand(.886,.978)
      const xx=(i-2)*.081+(j%2-.5)*.005+rand(-.0011,.0012)
      const zz=(j-1.5)*.084+.006+rand(-.0015,.0015)
      const lush=pear?i===4&&j===1||i===0&&j===3:j===2&&i===2
      produce(b,m,xx,.018,zz,pear,rand,lush,s)
    }
    if(!pear){
      // The upper layer bridges the gaps. Settle against the actual peel
      // triangles in the offline packing check, then retain those poses.
      let top=0
      for(const [i,j] of [[1,1],[3,0],[2,2],[0,2]]){
        const s=rand(.959,1.002)
        const item=produce(b,m,(i-1.5)*.081,.060,(j-1)*.084+.006,false,rand,i===1,s)
        item.userData.neighbors=[j*5+i,j*5+i+1,j*5+i+5,j*5+i+6]
        item.userData.guess=item.position.toArray()
        if(stack[top])item.position.fromArray(stack[top])
        top++
      }
    }
  }
  return stand
}

export function bun(parent,m,p,angle=0,scale=1,toast=false){
  const root=group(parent,'Rye roll',p,angle)
  const points=[[.004,0],[.031,0],[.041,.004],[.046,.019],[.044,.036],[.034,.052],[.017,.061],[.0001,.063]]
  const n=16
  const bread=patch(n,points.length-1,(u,v,i,j)=>{
    const [r,h]=points[j],a=u*TAU
    const ripple=1+.044*Math.sin(4*a+v+angle)+.051*Math.cos(3*a-1.77*v)
    const x=r*ripple*Math.sin(a)*1.22,z=r*Math.cos(a)
    const crest=toast?.005:.012
    const radius=[.470,.490,.478,.433,.362,.250,.126,.0003][j]
    const tx=.50+radius*Math.sin(a),tz=.50+radius*Math.cos(a)
    const score=Math.pow(Math.abs(Math.cos(3*PI*tx+Math.sin(TAU*tz)*.173)),19)*Math.pow(Math.sin(PI*.584*v),5)
    return [x,h-crest*.41*score+.0014*Math.cos(3*a+angle)*Math.sin(PI*v),z,...cell('bun',tx,tz)]
  })
  const tint=new T.Color().setRGB(1.04,1.02-.09*Math.cos(angle),.98)
  dye(add(root,blendSeam(bread,n),m.food),(x,y)=>tint.clone().multiplyScalar(.54+y*8.8))
  root.scale.setScalar(scale)
  return root
}

const jamColors=[0x91370e,0x632329,0xb95613]
export function preserve(parent,m,p,taste,yaw=0,scale=1,close=true){
  const j=group(parent,'Preserve '+taste,p,yaw)
  const n=close?20:12,r=.039
  const body=turn(j,m.pots,[0,0,0],[
    [.031,0],[.036,.002],[r,.007],[r,.076],[.037,.081],[.031,.085],[.031,.091]
  ],n)
  const tint=new T.Color(jamColors[taste])
  dye(body,(x,y,z)=>tint.clone().multiplyScalar(1.15+z*3.7+Math.sin(y*33)*.38))
  crown(j,m.copper,[0,.088,0],[[.034,0],[.035,.0005],[.035,.010],[.033,.012],[.0001,.012]],n,taste*.168)
  if(close){
    const rim=turn(j,m.glass,[0,0,0],[
      [.032,0],[.039,.004],[.040,.011],[.040,.076],[.039,.081],[.033,.086],[.033,.091]
    ],n)
    rim.name='Clear returnable'
    cyl(j,m.brass,[0,.090,0],.0356,.0028,n)
  }
  const radius=close?.0404:.0397
  const sticker=patch(close?12:7,1,(u,v)=>{
    const phi=(u-.5)*2.43
    return [radius*Math.sin(phi),.019+.050*v,radius*Math.cos(phi),...stamp('label'+taste,u,v)]
  })
  add(j,sticker,m.print)
  j.scale.setScalar(scale)
  return j
}

export function bakery(parent,m){
  const cabinet=group(parent,'Warm case',[-2.716,deck,.193])
  const w=1.425,d=.562
  const rand=rng(418710)
  box(cabinet,m.fumed,[0,.024,0],[w,.048,d],.004,{swap:'x'})
  box(cabinet,m.copper,[0,.048,0],[w+.004,.009,d+.004],.001)
  box(cabinet,m.oak,[0,.103,-.114],[w-.061,.101,.263],.004,{swap:'x'})
  box(cabinet,m.fumed,[0,.159,-.114],[w-.043,.013,.272],.0017,{swap:'x'})
  const a=.119/.562,delta=Math.atan(a),height=.461
  for(const side of [-1,1]){
    const x=side*(w/2-.011)
    box(cabinet,m.oil,[x,height,0],[.022,.017,d/Math.cos(delta)],.001,{rot:[delta,0,0]})
    for(const end of [-1,1]){
      const z=end*(d*.5-.011),h=height-z*a
      box(cabinet,m.champagne,[x,(h+.0525)/2,z],[.021,h-.0525,.021],.001)
      box(cabinet,m.brass,[x,.079,z],[.024,.060,.024])
    }
    const wing=patch(1,1,(u,v)=>{
      const z=(u-.5)*d
      return [x,.0525+v*(height-z*a-.0525),z]
    })
    add(cabinet,wing,m.glass)
    box(cabinet,m.oil,[0,height-side*.119/2,side*(d/2-.007)],[w-.034,.014,.014])
  }
  quad(cabinet,m.glass,[0,.227,.274],[w-.029,.349])
  quad(cabinet,m.glass,[0,height,0],[w-.013,d/Math.cos(delta)],[delta-PI/2,0,0])
  box(cabinet,m.glow,[0,.399,.265],[w-.061,.006,.006])
  for(const side of [-1,1]){
    quad(cabinet,m.glass,[side*.345,.287,-.264+side*.004],[.705,.468])
    box(cabinet,m.brass,[side*.039,.24,-.276],[.013,.114,.024])
    box(cabinet,m.steel,[side*.334,.060,.137],[.648,.015,.214],.0026)
    const paper=box(cabinet,m.white,[side*.334,.0682,.137],[.629,.0014,.203])
    paper.name='Liner'
    const f=paper.geometry.attributes.chartFace
    for(let i=0;i<f.count;i++)f.setX(i,f.getX(i)===2?4:0)
    paper.geometry.userData.lmTop=[.629,.203,.0007]
  }
  // A warm row of rye rolls, a small batch of preserves above it.
  for(let j=0;j<2;j++)for(let i=0;i<10;i++){
    if((i===2||i===8)&&j===1)continue
    bun(cabinet,m,[(i-4.5)*.126,.0689,.092+.092*j],rand(-.31,.36),rand(.904,.991))
  }
  for(let i=0;i<9;i++){
    const x=(i-4)*.135
    preserve(cabinet,m,[x,.1655,-.065],Math.floor(i/3),rand(-.223,.319),1.059)
  }
  return cabinet
}
