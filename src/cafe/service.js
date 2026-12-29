import * as T from 'three'
import {rng} from '../base/space.js'
import {add,box,cyl,group,peg,quad,turn,wire} from '../base/form.js'
import {PI,TAU,crown,label,patch,dye,crop,cell,stamp} from './common.js'
import {bun,preserve,produce} from './harvest.js'
import {deck} from './structure.js'
import {height} from './terrace.js'

const milk=0xe4d6b8,celadon=0x86a195,indigo=0x39494d
const vec=(x,y,z)=>new T.Vector3(x,y,z)

export function plate(parent,m,p,r=.104,n=38){
  const model=group(parent,'Plate',p)
  const rim=turn(model,m.glaze,[0,0,0],[
    [.0001,.003],[.040,.003],[.042,0],[.046,0],[.048,.003],
    [.081,.007],[.097,.015],[.102,.018],[.104,.0215],[.102,.0234],
    [.095,.019],[.082,.012],[.072,.009],[.042,.009],[.0001,.009]
  ],n)
  dye(rim,(x,y,z)=>y>.0216?indigo:milk)
  model.scale.set(r/.104,1,r/.104)
  return model
}

export function cup(parent,m,p,yaw=0,clr=milk,full=true,size=1){
  const root=group(parent,'Tea cup',p,yaw)
  const mug=turn(root,m.glaze,[0,0,0],[
    [.0001,.002],[.026,0],[.030,.002],[.036,.009],[.041,.032],[.044,.069],
    [.044,.074],[.042,.0754],[.040,.0735],[.038,.034],[.033,.012],[.0001,.007]
  ],30)
  dye(mug,(x,y,z)=>y>.0741?indigo:clr)
  const handle=wire(root,m.glaze,[
    [.040,.057,0],[.058,.059,0],[.066,.053,0],[.063,.033,0],[.049,.021,0],[.038,.021,0]
  ],.0048,6,13)
  dye(handle,clr)
  if(full){
    const drink=turn(root,m.pots,[0,0,0],[
      [.0404,.0645],[.038,.063],[.033,.0628],[.020,.0628],[.0001,.0628]
    ],30)
    dye(drink,(x,y,z)=>new T.Color(0x813f12).multiplyScalar(1.32-14*Math.hypot(x,z)))
    drink.name='Tea'
  }
  root.scale.setScalar(size)
  return root
}

function conserve(parent,m,x,y,z,fruit=true){
  const root=group(parent,fruit?'Pear butter':'Curds',[x,y,z])
  const bowl=turn(root,m.glaze,[0,0,0],[
    [.002,.002],[.028,0],[.037,.008],[.041,.028],[.042,.036],[.039,.037],
    [.036,.017],[.028,.005],[.0001,.005]
  ],21)
  dye(bowl,fruit?celadon:milk)
  const spread=patch(19,5,(u,v)=>{
    const a=TAU*u
    const r=.037-.0368*v
    const h=.026+.009*Math.sin(v*1.71)+.0026*Math.sin(a*3+v*11)*Math.sin(PI*v)+.0015*Math.cos(a+3)*v
    const x=r*Math.sin(a),z=r*Math.cos(a)
    return [x,h,z,...cell(fruit?'jam':'curd',.5+x*12,.5+z*12)]
  })
  const coat=fruit?m.food:m.pots
  dye(add(root,spread,coat),fruit?0xffffff:0xefe2c3)
  return root
}

function egg(parent,m,p){
  const root=group(parent,'Soft egg',p)
  const cup=turn(root,m.glaze,[0,0,0],[
    [.001,0],[.026,0],[.027,.003],[.011,.012],[.009,.022],[.024,.034],[.026,.051],[.024,.052],[.022,.042],[.011,.031]
  ],22)
  dye(cup,milk)
  const shell=turn(root,m.food,[0,.031,0],[
    [.003,0],[.018,.007],[.022,.015],[.023,.027],[.019,.043],[.012,.054],[.005,.058],[.0001,.059]
  ],21)
  crop(shell,'china',0xf4dbbd,true)
  return root
}

function knife(parent,m,p,angle=0){
  const setting=group(parent,'Pressed linen',p,angle)
  const fabric=patch(12,9,(u,v,i,j)=>{
    const h=.0021+.0008*Math.sin(14*v+2*u)
    return [(u-.5)*.055+.0012*Math.cos(v*4),.0031+Math.abs(u-.5)**4*h*11,-(v-.5)*.209,u*.055,v*.209]
  })
  dye(add(setting,fabric,m.linen),(x,y,z,i)=>[2,10].includes(i%13)?0x335e61:0xe2d9c6)
  dye(box(setting,m.linen,[0,.001535,0],[.053,.00307,.208]),0xdbcdb4)
  const leaf=group(setting,'Butter knife',[0,.00317,0])
  box(leaf,m.fumed,[0,.0055,.041],[.015,.011,.099],.004)
  for(const z of [.009,.067])cyl(leaf,m.brass,[0,.0114,z],.002,.001,8)
  const steel=patch(3,7,(u,v)=>{
    const edge=u*.010*Math.sin(v*PI)**.5
    return [(u-.50)*.011+edge,.0064*(1-v)+.00023*v,-v*.088-.009]
  })
  add(leaf,steel,m.steel)
  box(leaf,m.champagne,[0,.006,-.006],[.016,.010,.011],.002)
  return setting
}

function bread(parent,m,p,yaw,scale=1){
  const dish=plate(parent,m,p,.102)
  dish.rotation.y=yaw
  bun(dish,m,[.003,.009,0],-.18,scale)
  return dish
}

function openRoll(parent,m,p){
  const plateWithToast=plate(parent,m,p,.105,32)
  plateWithToast.rotation.y=.871
  for(const sign of [-1,1]){
    const half=group(plateWithToast,'Cut face',[sign*.038,.009,0],sign*.073)
    half.scale.z=1.271
    const crust=turn(half,m.food,[0,0,0],[
      [.012,0],[.023,.002],[.031,.008],[.036,.017],[.036,.027],[.034,.028]
    ],30)
    crop(crust,'bun',0xf9ddbd,true)
    const crumb=turn(half,m.food,[0,0,0],[[.034,.028],[.027,.0288],[.0001,.029]],23)
    crop(crumb,'toast',0xffffff,true)
    if(sign<0){
      dye(box(half,m.pots,[.001,.032,0],[.022,.007,.021],.0022,{rot:[0,-.348,0]}),0xf6cd79)
    }else{
      const marmalade=patch(24,5,(u,v)=>{
        const a=TAU*u
        const r=(.025+.003*Math.sin(3*a+.71)+.0036*Math.cos(7*a))*(1-v*.987)
        const x=r*Math.sin(a),z=r*Math.cos(a)
        const swirl=Math.sin(6*a+11*v)*Math.sin(v*PI)
        return [x,.028+.0055*Math.sin(v*2.18)+.0013*swirl,z,...cell('jam',.5+x*15,.5+z*15)]
      })
      dye(add(half,marmalade,m.food),0xe79062)
    }
  }
  // Flakes left inside the rim when the top was lifted off the roll.
  const rand=rng(15)
  for(let i=0;i<15;i++){
    const r=rand(.00066,.00216)
    const z=rand(-.005,.005)+(i<9?-.060:.061)
    dye(cyl(plateWithToast,m.pots,[rand(-.021,.031),.009+r*.46,z],r,r*.92,5,r*.45),i%3?0xa36237:0xc9a073)
  }
}

function ticket(parent,m,p,yaw,kind='ticket'){
  const b=group(parent,'Boat ticket',p,yaw)
  const g=patch(7,5,(u,v)=>{
    const x=(u-.5)*.078,y=(v-.5)*.121
    const h=.0004+.0066*Math.max(0,1-8*(u+.55*v))**2+.0022*v**8
    return [x,h,-y,...stamp(kind,u,v)]
  })
  add(b,g,m.print)
}

function cloth(parent,m){
  // A damp towel folds over the polished edge. A 14 mm bend prevents the
  // front ridges penetrating the rounded counter lip at full drape.
  const b=group(parent,'Striped towel',[1.634,deck,.600])
  const top=(u,v,i,j,reverse=false)=>{
    const x=(u-.5)*.266
    let y,z,t
    const ripple=Math.sin(13*u+1.66)+.43*Math.cos(22*u)+.40*Math.sin(7*u+9*v)
    if(j<=8){
      const s=j/8
      z=-.461*(1-s)
      y=Math.max(.00173,.005+.0029*ripple+.001*Math.sin(22*s+7*u))
      t=.461*s
    }else if(j<=12){
      const s=(j-8)/4,angle=PI*s/2
      const d=Math.max(.01073,.014+.003*ripple)
      y=-.009+d*Math.cos(angle)
      z=d*Math.sin(angle)
      t=.461+s*.022
    }else{
      const s=(j-12)/8
      z=.014+(.003+.008*s)*ripple+.014*Math.sin(PI*s)
      y=-.009-s*(.296+.014*ripple-.024*u)-.016*Math.sin(PI*u*s)
      t=.483+.296*s
    }
    if(reverse){
      const a=PI*.5*Math.min(1,Math.max(0,(j-8)/4))
      y-=.00165*Math.cos(a)
      z-=.00165*Math.sin(a)
    }
    return [x+.012*Math.sin(v*6),y,z,x,t]
  }
  const paint=(x,y,z,i)=>{
    const n=Math.min((i%33),32-i%33)
    if(n===3||n===6)return 0x243f43
    if(n===4)return 0x30494d
    if(n===0)return 0xb29e7d
    return 0xf3e4cd
  }
  for(const back of [false,true]){
    const geo=patch(32,20,(u,v,i,j)=>top(u,v,i,j,back),!back)
    add(b,dye(geo,paint),m.linen)
  }
  for(const x of [0,32]){
    const g=patch(1,20,(u,v,i,j)=>top(x/32,v,x,j,!!i),!!x)
    add(b,dye(g,0xd1bda4),m.linen)
  }
  const hem=patch(32,1,(u,v,i,j)=>top(u,1,i,20,!!j),true)
  add(b,dye(hem,paint),m.linen)
}

function tray(parent,m){
  const t=group(parent,'House tray',[-.089,deck,.202],-.124)
  box(t,m.fumed,[0,.011,0],[.579,.022,.369],.006,{swap:'x'})
  for(const side of [-1,1]){
    box(t,m.oak,[0,.026,side*.18],[.563,.018,.009],.0026,{swap:'x'})
    box(t,m.fumed,[side*.285,.030,0],[.009,.028,.365],.003,{swap:'z'})
  }
  bread(t,m,[-.116,.022,.007],.368,1.18)
  conserve(t,m,.051,.022,-.042)
  egg(t,m,[.056,.022,.072])
  cup(t,m,[.186,.022,.021],.382,celadon)
  knife(t,m,[-.24,.022,.009],.043)
}

function family(table,m){
  const b=group(table,'Family board',[0,height,0])
  openRoll(b,m,[-.206,0,.073])
  bread(b,m,[.212,0,.079],-1.33,.939)
  bread(b,m,[.002,0,-.195],.47,1.15)
  cup(b,m,[-.247,0,-.114],2.30,milk)
  cup(b,m,[.249,0,-.097],.633,celadon)
  cup(b,m,[-.149,0,-.211],1.988,0x9b573d,true,.881)
  conserve(b,m,-.042,0,.041)
  conserve(b,m,.057,0,.027,false)
  egg(b,m,[.022,0,.174])
  egg(b,m,[-.060,0,.167])
  egg(b,m,[.128,0,-.079])
  knife(b,m,[-.187,0,.222],-1.747)
  knife(b,m,[.199,0,.238],1.623)
  knife(b,m,[.033,0,-.329],1.517)
  preserve(b,m,[-.148,0,.31],0,.285)
  ticket(b,m,[.012,0,.302],-.367)
}

function later(table,m){
  const b=group(table,'Late breakfast',[0,height,0])
  cup(b,m,[.168,0,.024],-.349,indigo,false)
  cup(b,m,[-.129,0,-.043],-2.83,celadon)
  preserve(b,m,[.029,0,-.078],1,.161)
  const rand=rng(11021)
  produce(b,m,-.055,0,.173,true,rand,true)
}

function returns(parent,m){
  const jars=group(parent,'Rinsed jars',[5.31,.876,.371])
  for(const [x,z] of [[-.177,.009],[-.071,.023],[.142,-.009]]){
    const jar=turn(jars,m.glass,[x,0,z],[
      [.001,.003],[.034,0],[.039,.006],[.040,.074],[.034,.085],[.032,.089],
      [.035,.092],[.034,.096],[.029,.096],[.029,.093]
    ],16)
    jar.name='Return'
    turn(jars,m.steel,[x,.090,z],[[.033,.0],[.034,.001],[.034,.003],[.033,.004]],16)
    cyl(jars,m.copper,[x,.098,z],.035,.008,18)
  }
}

export function firstService(room,m,tables){
  const b=group(room,'First service')
  family(tables[0],m)
  later(tables[1],m)
  tray(b,m)
  cloth(b,m)
  returns(b,m)
  preserve(b,m,[-1.29,deck,.363],0,-.27,1.09)
  preserve(b,m,[-1.426,deck,.324],2,.18,1.09)
  cup(b,m,[.613,deck,.224],-.588,milk,false)
  return b
}
