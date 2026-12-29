import {box,cyl,group,peg,turn} from '../base/form.js'
import {crown,label,PI,TAU} from './common.js'

export const height=.738
export const seats=[
  [-4.36,.45,2.82,1.50],[-2.94,.45,2.82,-1.49],[-3.65,.45,2.11,.03],
  [3.14,.45,2.95,1.59],[4.50,.45,2.95,-1.45]
]
export const tables=[[-3.65,2.82,.420],[3.82,2.95,.375]]
const daily=[1.667,1.692,.736,.657,-.224]

function sign(parent,m){
  const b=group(parent,'Chalk board',[daily[0],0,daily[1]],daily[4])
  const angle=.2386,l=1.132
  const z=l*Math.sin(angle)
  for(const side of [-1,1]){
    const plane=group(b,'A-frame',[0,.009,z*side],side<0?PI:0)
    plane.rotation.order='YXZ'
    plane.rotation.x=-angle
    for(const x of [-.32,.32]){
      box(plane,m.fumed,[x,.577,0],[.044,1.154,.041],.0024)
      box(plane,m.copper,[x,.033,.0005],[.048,.072,.044])
    }
    box(plane,m.dark,[0,.640,0],[.598,.834,.017])
    for(const y of [.218,1.052]){
      box(plane,m.oak,[0,y,.002],[.60,.052,.040],.002,{swap:'x'})
    }
    if(side>0){
      label(plane,m,'board',[0,.636,.0092],[.58,.77])
      box(plane,m.fumed,[0,.208,.031],[.65,.027,.069],.002,{swap:'x'})
      box(plane,m.enamel,[-.184,.2265,.051],[.058,.010,.011],.002)
    }
  }
  for(const x of [-.346,.346]){
    cyl(b,m.brass,[x,1.101,0],.019,.034,14,.019,[0,0,PI/2])
    box(b,m.oil,[x,.458,0],[.004,.015,.331])
    cyl(b,m.brass,[x,.458,0],.013,.009,10,.013,[0,0,PI/2])
  }
}

function table(parent,m,x,z,r){
  const t=group(parent,'Breakfast table',[x,0,z])
  // A cast central foot leaves the scooped knee space free.
  turn(t,m.metal,[0,0,0],[
    [.185,0],[.243,0],[.244,.012],[.237,.022],
    [.129,.04],[.075,.066],[.054,.110],[.051,.142],
    [.045,.164],[.043,.574],[.058,.61],[.095,.657],[.210,.676],[.21,.688]
  ],24)
  for(const y of [.157,.568])cyl(t,m.copper,[0,y,0],.051,.018,20)
  cyl(t,m.dark,[0,.695,0],r-.041,.014,36)
  const top=crown(t,m.oak,[0,0,0],[
    [.0001,.702],[r-.005,.702],[r,.707],[r,.733],[r-.005,height],[.0001,height]
  ],70,x)
  top.name='Polished crown'
  turn(t,m.copper,[0,0,0],[[r,.709],[r+.0018,.710],[r+.0018,.723],[r,.724]],70)
  return t
}

function stool(parent,m,pose,index){
  const [x,y,z,angle]=pose
  const a=group(parent,'Seat '+(index+1),[x,0,z],angle)
  const legs=[]
  for(let i=0;i<4;i++){
    const t=i*TAU/4+PI/4,c=Math.cos(t),s=Math.sin(t)
    const bottom=[c*.181,.013,s*.181],top=[c*.108,y-.038,s*.108]
    peg(a,m.fumed,bottom,top,.017,10,.024)
    cyl(a,m.metal,[c*.181,.008,s*.181],.018,.016,10)
    legs.push([c*.151,.169,s*.151])
  }
  for(let i=0;i<4;i++){
    peg(a,m.fumed,legs[i],legs[(i+1)%4],.010,8)
  }
  cyl(a,m.dark,[0,.406,0],.149,.021,24)
  // A gentle dish in the joinery is just 1.2 mm deep in the centre.
  crown(a,m.oak,[0,0,0],[
    [.0001,.415],[.157,.415],[.172,.421],[.175,.43],[.175,.446],
    [.168,y],[.135,y+.0012],[.0001,y]
  ],32,.415*index)
}

export function terrace(room,m,blocks){
  const root=group(room,'Apron')
  const family=tables.map(([x,z,r])=>{
    blocks.push([x,z,2*r-.036,2*r-.036])
    return table(root,m,x,z,r)
  })
  let n=0
  for(const pose of seats){
    stool(root,m,pose,n++)
    blocks.push([pose[0],pose[2],.349,.349,pose[3]])
  }
  sign(root,m)
  blocks.push(daily.slice())
  return family
}
