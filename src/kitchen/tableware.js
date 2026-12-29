import * as T from 'three'
import { box, cylinder, decal, group, lathe, mesh, patch, printUV, rod, tube } from './parts.js'

const TAU=2*Math.PI
const indigo=0x455a66, ivory=0xf1e8da, honey=0xb87046

function kettle(parent,m) {
  // Enamel over steel, a folded black rim, bent-wire bail with beech grip.
  const green=0x375b4b
  const k=group(parent,[1.115,.91613,.327],[0,-.338,0],'Tea kettle')
  const base=[
    [0,.001],[.071,.001],[.075,0],[.078,0],[.082,.002],[.087,.008],[.09,.017],
    [.09,.069],[.089,.078],[.086,.084],[.081,.087],[.076,.089],[.074,.092],
    [.074,.096],[.073,.100],[.069,.103],[.062,.104],[.061,.106],[.060,.110],[.059,.111]
  ]
  lathe(k,m.ceramic,base,null,44,green)
  lathe(k,m.graphite,[[.059,.108],[.061,.109],[.061,.112],[.059,.113],[.055,.113]],null,36)
  lathe(k,m.ceramic,[[.055,.110],[.057,.113],[.054,.118],[.045,.120],[.014,.121],[0,.121]],null,32,green)
  lathe(k,m.dark,[[.009,.121],[.009,.127],[.019,.129],[.020,.131],[.020,.140],[.018,.141],[0,.141]],null,24)
  const spout=patch(22,12,(u,v)=>{
    const angle=u*TAU, s=Math.sin(angle), c=Math.cos(angle)
    const r=.0105+.0195*(1-v)**1.85
    const x=.061+.09*v, y=.050+.075*v-.013*Math.sin(v*Math.PI)
    return [x-r*.59*s,y+r*s*(1-v*.58),r*c]
  },{reverse:true,round:true})
  mesh(k,m.ceramic,spout,null,green)
  const rim=patch(22,1,(u,v)=>{
    const t=TAU*u, r=.0105-v*.0015
    return [.151-r*.59*Math.sin(t),.125+r*.42*Math.sin(t),r*Math.cos(t)]
  },{reverse:true,round:true})
  mesh(k,m.graphite,rim)
  const interior=patch(22,1,(u,v)=>{
    const t=TAU*u
    return [.151-v*.038-.00531*Math.sin(t),.125-v*.04+.00378*Math.sin(t),.009*Math.cos(t)]
  },{reverse:true,round:true})
  mesh(k,m.graphite,interior)
  for(const side of [-1,1]) {
    box(k,m.ceramic,[.004,.026,.015],[side*.069,.106,0],.0014,'y',null,green)
    cylinder(k,m.chrome,.005,.014,[side*.073,.112,0],16,undefined,[0,0,Math.PI/2])
    cylinder(k,m.graphite,.008,.005,[side*.076,.112,0],16,undefined,[0,0,Math.PI/2])
    tube(k,m.graphite,[[side*.076,.112,0],[side*.080,.147,-.009],[side*.077,.181,-.019],
      [side*.065,.193,-.023],[side*.04,.195,-.024]],.0048,22,12)
  }
  rod(k,m.ash,[-.044,.195,-.024],[.044,.195,-.024],.009,18)
}

function jarLabel(parent,m,r,y,index) {
  const rect=[8+339*(index%6),937+Math.floor(index/6)*174,331,166]
  const label=patch(9,1,(u,v)=>{
    const a=(u-.5)*1.68
    return [Math.sin(a)*(r+.00105),y+(v-.5)*r*.85,Math.cos(a)*(r+.00105),...printUV(rect,u,v)]
  })
  // Set motion-independent shape to match each jar wall.
  mesh(parent,m.label,label).castShadow=false
}

function canister(parent,m,x,z,h,r,color,index,turn) {
  const g=group(parent,[x,0,z],[0,turn,0],'Glazed storage jar')
  lathe(g,m.ceramic,[
    [0,.003],[r-.006,.001],[r-.004,0],[r,.004],[r,h-.032],[r-.002,h-.025],
    [r-.006,h-.021],[r-.006,h-.014],[r-.008,h-.012],[0,h-.012]
  ],null,24,color)
  cylinder(g,m.dark,r-.007,.006,[0,h-.012,0],24)
  lathe(g,m.ash,[[r-.003,h-.011],[r-.001,h-.009],[r-.001,h-.002],[r-.004,h],[0,h]],null,24)
  jarLabel(g,m,r,(h-.028)*.5,index)
}

function mug(parent,m,x,z,h,r,color,angle) {
  const g=group(parent,[x,0,z],[0,angle,0],'Tea mug')
  const cup=lathe(g,m.ceramic,[[0,.004],[r*.65,.004],[r*.69,0],[r*.78,0],[r*.82,.005],
    [r,.015],[r,h-.003],[r-.001,h],[r-.003,h],[r-.004,h-.003],[r-.005,.012],[0,.009]],null,24,color)
  // The glaze thins over the foot and drinking edge, revealing the clay.
  const col=cup.geometry.attributes.color
  const pos=cup.geometry.attributes.position
  const base=new T.Color(color), clay=new T.Color(0x98603c)
  for(let i=0;i<pos.count;i++) {
    const y=pos.getY(i)
    const weight = y < .001 ? .63 : y > h-.0005 ? .27 : 0
    const tint=base.clone().lerp(clay,weight)
    col.setXYZ(i,tint.r,tint.g,tint.b)
  }
  tube(g,m.ceramic,[[r*.96,h*.77,0],[r+.019,h*.81,0],[r+.031,h*.68,0],[r+.024,h*.4,0],
    [r*.95,h*.25,0]],.0045,10,8,color)
}

function shelf(parent,m) {
  const g=group(parent,[0,1.517,0],null,'Reading and preserves')
  canister(g,m,-.950,.119,.223,.059,indigo,0,-.146)
  canister(g,m,-.814,.122,.184,.055,indigo,4,.282)
  canister(g,m,-.666,.136,.127,.049,honey,2,-.213)
  const books=group(g,[-.413,0,.118],[0,.029,0],'Orchard library')
  let left=-.120
  const hues=[0xb16746,0xd1b588,0x567064,0xd7ceb6,0x46473d,0x98543c]
  hues.forEach((color,i)=>{
    const w=[.026,.032,.028,.045,.038,.026][i]
    const h=[.212,.225,.204,.258,.248,.201][i]
    const d=[.156,.164,.167,.172,.160,.149][i]
    const book=group(books,[left+w*.5,0,(i%3)*.005],[0,Math.sin(i)*.014,0],'Worn volume')
    box(book,m.matte,[w-.002,h-.003,d-.003],[0,h*.5,0],0,'x',null,0xd9ccb0)
    for (const side of [-1,1]) box(book,m.matte,[.0015,h,d],[side*(w-.0015)*.5,h*.5,0],0,'x',null,color)
    box(book,m.matte,[w,h,.004],[0,h*.5,d*.5],.0014,'x',null,color)
    decal(book,m.label,[8+675*(i%3),1290+Math.floor(i/3)*114,667,106],h-.002,w-.002,
      [0,h*.5,d*.5+.00221],[0,0,-Math.PI/2])
    left+=w+.0021
  })
  // A bookend supports the row without implying a hidden anchor.
  box(g,m.graphite,[.002,.123,.104],[-.5362,.0615,.104])
  box(g,m.graphite,[.059,.002,.104],[-.5649,.001,.104])
  mug(g,m,-.179,.155,.086,.043,honey,-.635)
  mug(g,m,-.057,.101,.100,.042,ivory,.345)
  for(let i=0;i<3;i++) {
    const bowl=lathe(g,m.ceramic,[[0,.004],[.038,.004],[.041,0],[.046,0],[.048,.007],
      [.071,.022],[.084,.043],[.090,.062],[.090,.067],[.087,.068],[.085,.064],
      [.081,.044],[.064,.022],[.047,.011],[0,.010]], [.160+i*.002,.02303*i,.125],34,
      [0xc4c2ae,0x566963,ivory][i])
    bowl.name='Nested rice bowl'
  }
  canister(g,m,.496,.112,.197,.058,0x677681,3,.115)
  canister(g,m,.631,.142,.167,.05,0x566878,6,-.413)
  canister(g,m,.789,.116,.189,.058,0xe8dcc4,1,-.129)
}

function countertop(parent,m) {
  const soap=group(parent,[-.551,.91,.072],[0,-.54,0],'Refillable soap')
  lathe(soap,m.ceramic,[[0,.002],[.026,0],[.029,.003],[.029,.117],[.025,.124],[.011,.13],[.011,.137],
    [0,.137]],null,24,0x64412c)
  cylinder(soap,m.steel,.013,.014,[0,.142,0],18)
  cylinder(soap,m.graphite,.0045,.017,[0,.155,0],12)
  box(soap,m.graphite,[.043,.006,.011],[.013,.164,0],.002)
  cylinder(soap,m.graphite,.0028,.008,[.031,.159,0],12)
  jarLabel(soap,m,.029,.071,8)
  const oil=group(parent,[.479,.91,.087],[0,-.293,0],'Pressed oil')
  lathe(oil,m.ceramic,[[0,.003],[.032,0],[.037,.003],[.037,.164],[.035,.174],[.014,.196],
    [.013,.201],[.013,.229],[.015,.230],[.015,.235],[.011,.236],[0,.236]],null,28,0x575639)
  cylinder(oil,m.ash,.011,.021,[0,.242,0],18)
  jarLabel(oil,m,.037,.075,7)
  for(let i=0;i<2;i++) {
    const h=i ? .115 : .163
    const grinder=group(parent,[.747+.105*i,.91,.092+.023*i])
    lathe(grinder,i?m.ash:m.dark,[[0,0],[.029,0],[.031,.004],[.031,.014],
      [.028,.017],[.017,h-.046],[.026,h-.042],[.026,h-.034],[.022,h-.032],
      [.022,h-.029],[.03,h-.027],[.031,h-.012],[.028,h-.006],[.014,h-.004],
      [0,h-.004]],null,20)
    cylinder(grinder,m.chrome,.005,.006,[0,h-.002,0],12)
  }
}

function towel(parent,m) {
  const x=-.349,y=.792,z=.636
  for(const dx of [-.178,.178]) {
    cylinder(parent,m.steel,.009,.019,[x+dx,y,z-.011],16,undefined,[Math.PI/2,0,0])
  }
  rod(parent,m.chrome,[x-.185,y,z],[x+.185,y,z],.0056,16)
  const bands=64, rows=46, colors=[]
  const geo=patch(bands,rows,(u,v,i,j)=>{
    const hem=Math.min(i,bands-i)
    const navy=(hem>=3 && hem<=5) || hem===8 || (j>rows-6 && j<rows-3)
    const rust=hem===10 || j===rows-7
    const dye=navy?0x4b6977:rust?0xad795b:0xf1f0e9
    colors.push(...new T.Color(dye).toArray())
    const phi=12*u+Math.sin(3*u+2*v)
    const wrinkles=.55*Math.cos(1.46*phi+v)+.38*Math.sin(2.75*phi-v*2)+.12*Math.cos(5.67*phi+v*9)
    const U=u-.5
    const width=.248*U+.004*Math.sin(7*u+v*3)
    let X=width, Y, Z
    if (j<14) {
      const f=1-j/14
      Y=-.195*f+.011*U*f
      Z=-.0075+.004*wrinkles*f
      X+=.013*f
    } else if(j<20) {
      const angle=(j-14)*Math.PI/6
      Y=.0074*Math.sin(angle)
      Z=-.0074*Math.cos(angle)
    } else {
      const f=(j-20)/(rows-20)
      const ripples=.044*U+.013*Math.sin(6*u+f*2)+.004*Math.sin(22*u+4*f)
      Y=(-.327+ripples)*f+.001*Math.sin(2*phi+f*21)*f
      Z=.0074+(.0109*wrinkles-.0046)*Math.min(1,f*6)+.001*Math.sin(f*12+u)
      // Keep a layer of air between the two hanging faces of linen.
      Z=Math.max(Z,-.0024-.008*T.MathUtils.smoothstep(f,.62,.76))
      X+=f*(.010*Math.sin(2*u-2.1*f)-.008)+.004*f*wrinkles
    }
    const clothY=j<14 ? .195*j/14 : j<20 ? .195+(j-14)*.0039 : .2184+.327*(j-20)/(rows-20)
    return [X,Y,Z,.24*u,clothY]
  },{reverse:true})
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const cloth=mesh(parent,m.linen,geo,[x,y,z])
  cloth.name='Hand towel'
}

export function dressKitchen(parent,m) {
  shelf(parent,m)
  countertop(parent,m)
  kettle(parent,m)
  towel(parent,m)
}
