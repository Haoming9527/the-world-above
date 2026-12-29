import {plate,dial} from './labels.js'
import {deck,floorFrame,H,S,Z,directions,half} from './forge.js'

const x=2.448,z=-8.368,height=1.156,tilt=.352
export const consoleFrame=floorFrame(x,height,z)
export const faceTilt=tilt
export const pivot=[-.393,-.079,-.092]
export const dialXY=[-.192,.021]
export const trigger=deck(x+pivot[0],height+.048,z-.154)
export const green=[.195,-.136,-.052]

function lamp(k){
  const p=k.p
  k.set(...green,-half,0,0,()=>{
    k.turn(p.bronze,0,0,0,[[.031,-.028],[.031,.001],[.028,.006],[.022,.006],
      [.022,-.008]],20)
    k.pin(p.edge,0,0,0,.022,.007)
  })
}
export function consoleStand(k){
  const p=k.p
  // The viewing recess is flush. Its western edge butts the full-width
  // approach. The switch stays within reach from the low landing.
  k.app.ward.access.rect(S+1.66,S+3.31,Z-9.77,Z-7.28,H,'The Falling Minute','tile',8)
  for(let i=0;i<3;i++){
    for(let j=0;j<2;j++){
      k.rim(i===0?p.slate:p.ash,1.935+i*.55,-.042,-9.1475+j*1.245,.546,.084,1.24,.006,
        {tone:k.rng(.926,1.032),u:i*.4})
    }
  }
  k.frame(x,0,z,0,()=>{
    k.port(0,-.048,1.011,.523,1.452)
    k.rim(p.basalt,0,.063,0,.7,.142,.434,.014)
    k.rim(p.oxide,0,.154,0,.41,.064,.33,.009)
    k.rim(p.dark,0,.57,0,.221,.78,.188,.008)
    for(const s of directions){
      k.line(p.oxide,[s*.14,.144,0],[s*.242,1.247,.122],.077,.126)
      k.box(p.bronze,s*.114,.523,-.011,.019,.664,.127)
      for(const d of directions)k.pin(p.bronze,s*.171,.19,.117*d,.019,.017,{seg:6})
    }
    k.rim(p.paint,0,1,.084,.67,.201,.178,.022)
    k.set(0,height,0,tilt,0,0,()=>{
      k.rim(p.oxide,0,0,.084,.984,.462,.177,.031)
      k.rim(p.patina,0,0,-.015,.931,.425,.044,.016)
      k.rim(p.bronze,0,.229,-.011,.995,.036,.241,.007)
      k.rim(p.oil,0,.207,-.097,.773,.011,.046,.003)
      k.box(p.light,0,.199,-.099,.686,.006,.036,{faces:32,step:.082})
      plate(k,'call',.195,.03,-.054,.467,{bronze:false,nails:42,r:.0054})
      plate(k,'reset',-.394,.031,-.054,.055,{bronze:false,nails:32,r:.0032})
      dial(k,...dialXY,-.052,.276)
      k.grid(p.pane,36,1,(u,v)=>{
        const t=u*2*Math.PI
        return [[dialXY[0]+v*.133*Math.sin(t),dialXY[1]+v*.133*Math.cos(t),-.076],[0,0,-1],[u,v]]
      },{flip:true})
      k.ring(p.worn,...dialXY,-.076,.135,.0039,{seg:48,cross:5})
      lamp(k)
      k.rim(p.oil,pivot[0],pivot[1],-.072,.103,.105,.067,.011)
      k.rod(p.bronze,[pivot[0]-.057,pivot[1],pivot[2]],[pivot[0]+.057,pivot[1],pivot[2]],.025,{seg:18})
      k.probe('switch',-.197,.018,-.131)
    })
  })
  k.aim('switch',x-.129,z-1.263,.166,7.287,6.1)
  k.aim('call',x-.24,z-1.291,x-.084,height,z-.077)
  k.aim('lever',x-.022,z-.966,x,height,z-.056)
}
export function arm(k){
  const p=k.p
  k.rod(p.dark,[0,0,0],[0,.143,-.061],.013,{seg:12})
  k.rod(p.nickel,[-.034,0,0],[.034,0,0],.032,{seg:14})
  k.rod(p.bronze,[-.043,.139,-.059],[.043,.139,-.059],.013,{seg:14})
  for(const a of directions){
    k.set(0,.139,-.059,0,0,half*a,()=>{
      k.turn(p.gold,0,0,0,[[.018,0],[.019,.029],[.021,.032],[.019,.046],[.015,.049],[0,.051]],16)
      k.pin(p.mark,0,.029,0,.0201,.004,{seg:16})
    })
  }
}
export function second(k){
  const p=k.p
  k.box(p.paint,0,.028,0,.0051,.154,.002)
  k.box(p.mark,0,.098,0,.0037,.038,.0027)
  k.rod(p.paint,[0,0,-.001],[0,0,.003],.0112,{seg:16})
  k.rod(p.bronze,[0,0,-.005],[0,0,.009],.007,{seg:16})
  k.ring(p.paint,0,-.036,-.001,.011,.002,{seg:17,cross:5})
}
