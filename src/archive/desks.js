import * as T from 'three'
import {desktop} from './writing.js'
import {bag} from './satchel.js'
import {add,box,cyl,group,peg,turn,scaleUV} from '../base/form.js'
import {PI,sides,tint,patch} from './craft.js'

export const crown=.769
export const seats=[
  [-5.126,.45,-2.672,3.158],[-4.168,.45,-2.581,3.063],
  [-5.101,.45,-4.757,.067],[-3.160,.45,-4.792,-.086],
  [3.601,.45,-2.401,3.064],[4.677,.45,-2.275,3.339],
  [4.682,.45,-4.373,-.025]
]
export const tables=[[-4.183,-3.707,2.990,1.230],[4.146,-3.347,2.216,1.144]]

// A pressed back in two pieces with a slight spring. The glides sit squarely
// on the floor, independently of leg rake or the angle of the seat.
function chair(parent,m,pose,n){
  const [x,y,z,angle]=pose
  const g=group(parent,'Reader '+(n+1),[x,0,z],angle)
  for(const s of sides){
    for(const t of sides){
      const x=s*.176,z=t*.172
      const low=[s*.201,.013,t*(t<0?.209:.187)]
      peg(g,m.fumed,low,[x,.405,z],.016,10,.022)
      cyl(g,m.charcoal,[low[0],.007,low[2]],.0164,.014,10)
      cyl(g,m.brass,[low[0],.021,low[2]],.0168,.015,10)
    }
    box(g,m.fumed,[s*.168,.377,0],[.032,.058,.325],0,{swap:'z'})
    box(g,m.fumed,[0,.377,s*.168],[.324,.058,.031],0,{swap:'x'})
    // Both ends of this rung disappear into sockets. Receivers partway
    // along the shaft keep their illumination independent of those sockets.
    const post=peg(g,m.fumed,[s*.176,.405,-.172],[s*.173,.778,-.231],.021,10,.017)
    const length=Math.hypot(.003,.373,.059)
    post.geometry=scaleUV(new T.CylinderGeometry(.017,.021,length,10,5),.1194,length)
    post.geometry.clearGroups()
  }
  const seat=[ [.001,.393],[.194,.393],[.225,.406],[.227,.416],[.221,.423],[.001,.423] ]
  const base=turn(g,m.fumed,[0,0,0],seat,26)
  base.scale.z=.945
  const dish=turn(g,m.mat,[0,0,0],[
    [.001,.423],[.194,.423],[.207,.430],[.207,.442],[.199,.45],[.187,.454],
    [.126,.452],[.055,y],[.001,y]
  ],27)
  dish.scale.z=.946
  dish.geometry.userData.lmTop=[.415,.415,.4543,1.94]
  function back(u,v,t){
    const a=(u-.5)*1.204,r=.362+t*.018
    const x=Math.sin(a)*r
    const y=.619+v*(.176+.033*Math.cos(3.69*a))-.008*Math.sin(2.74*a)
    return [x,y,.104-Math.cos(a)*r-.041*(v-.5),v*.22,u*.435]
  }
  if(n===1)bag(g,m,back)
  for(const t of [0,1]){
    add(g,patch(15,4,(u,v)=>back(u,v,t),t===1),m.fumed)
    add(g,patch(15,1,(u,v)=>back(u,t,v),t===0),m.fumed)
    add(g,patch(1,4,(u,v)=>back(t,v,u),t===0),m.fumed)
  }
  for(const s of sides){
    const x=s*.173
    cyl(g,m.brass,[x,.721,-.217],.007,.022,10,.007,[PI/2,0,0])
  }
}

function tableLamp(parent,m,x,h,r){
  const g=group(parent,'Study lamp',[x,crown,0])
  turn(g,m.brass,[0,0,0],[
    [.002,0],[.088,0],[.09,.004],[.088,.011],[.065,.017],[.026,.019],
    [.023,.027],[.019,.031],[.019,.048],[.012,.052]
  ],20)
  cyl(g,m.brass,[0,h*.5+.012,0],.0092,h-.046,14)
  cyl(g,m.iron,[0,.038,0],.0201,.014,14)
  cyl(g,m.brass,[0,h-.068,0],.019,.063,16)
  const shape=[
    [r*.974,-.003],[r,.003],[r,.011],[r*.941,.019],[r*.385,.133],
    [r*.363,.145],[r*.23,.151],[r*.22,.16],[.012,.162]
  ]
  turn(g,m.lamp,[0,h,0],shape,32)
  turn(g,m.reader,[0,h,0],[
    [.0001,-.024],[r*.45,-.02],[r*.619,-.008],[r*.819,.001],[r*.976,.008]
  ],28)
  cyl(g,m.brass,[0,h+.006,0],r*1.005,.006,32)
  cyl(g,m.brass,[0,h+.167,0],.033,.018,20,.021)
  cyl(g,m.brass,[0,h+.18,0],.013,.016,14,.012)
  cyl(g,m.brass,[r*.41,h-.081,0],.001,.126,6)
  turn(g,m.brass,[r*.41,h-.160,0],[[.002,0],[.007,.004],[.006,.012],[.002,.019]],8)
}

function table(parent,m,index){
  const [x,z,w,d]=tables[index]
  const g=group(parent,'Reading table '+(index+1),[x,0,z])
  for(const s of sides){
    const xx=s*(w*.5-.161)
    for(const t of sides){
      const zz=t*(d*.5-.164)
      box(g,m.fumed,[xx,.363,zz],[.094,.708,.092],.0035)
      box(g,m.iron,[xx,.038,zz],[.098,.076,.096],.002)
      box(g,m.brass,[xx,.076,zz],[.098,.005,.096])
    }
    box(g,m.fumed,[xx,.657,0],[.092,.125,d-.318],.003,{swap:'z'})
    box(g,m.dark,[xx,.173,0],[.089,.075,d-.319],.003,{swap:'z'})
    box(g,m.fumed,[0,.706,s*(d*.5-.106)],[w-.161,.031,.054],.002,{swap:'x'})
  }
  box(g,m.iron,[0,.67,0],[w-.327,.098,.141],.002)
  // A recessed rail between two oak leaves carries the brass power contacts.
  const centre=box(g,m.fumed,[0,crown-.0245,0],[w,.049,.083],0,{swap:'x',v:.561})
  centre.geometry.userData.lmScale=2.05
  for(const s of sides){
    const z=s*(d+.098)*.25
    const top=box(g,m.oak,[0,crown-.0245,z],[w,.049,(d-.098)/2],.0028,{swap:'x',u:.151*index+s*.271,v:.476*index+s*.443})
    top.name='Writing edge'
    desktop(g,top,x,tables[index][1],index===0&&s>0?'notebook':
      index===1&&s<0?'drawing':'plain')
    box(g,m.fumed,[0,.729,s*(d*.5+.0005)],[w-.043,.006,.002])
    box(g,m.brass,[0,crown-.0245,s*.04525],[w,.049,.0075])
    const u=s*.667
    box(g,m.charcoal,[u,crown+.001,.001],[.164,.002,.058])
    for(let i=0;i<6;i++)box(g,m.brass,[u-.052+i*.021,crown+.0024,0],[.004,.0008,.036])
  }
  if(index===0){
    tableLamp(g,m,-.999,.384,.186)
    tableLamp(g,m,.952,.387,.188)
  }else tableLamp(g,m,.071,.481,.224)
}

export function desks(room,m,blocks){
  const root=group(room,'Reading desks')
  for(let i=0;i<tables.length;i++){
    table(root,m,i)
    blocks.push(tables[i].slice())
  }
  seats.forEach((pose,i)=>{
    chair(root,m,pose,i)
    blocks.push([pose[0],pose[2],.467,.511,pose[3]])
    if(i===1){
      const [x,,z,a]=pose
      blocks.push([x+.145*Math.cos(a)-.279*Math.sin(a),
        z-.145*Math.sin(a)-.279*Math.cos(a),.377,.168,a])
    }
  })
}

function ceiling(x){
  if(Math.abs(x)<2.4935)return 3.698+.386*(1-(x/2.4935)**2)
  return 3.698+.386*(1-((Math.abs(x)-4.84075)/2.34725)**2)
}
function globe(parent,m,x,z,y,r){
  const g=group(parent,'Counterweighted fitting',[x,0,z])
  const height=ceiling(x)
  cyl(g,m.iron,[0,height-.009,0],.111,.058,20,.118)
  cyl(g,m.brass,[0,height-.048,0],.071,.023,16,.099)
  cyl(g,m.charcoal,[0,(height+y)*.5,0],.008,height-y,9)
  cyl(g,m.brass,[0,y+r*.836,0],.024,.117,14)
  const lamp=turn(g,m.globe,[0,y,0],[
    [.002,-.848],[.315,-.801],[.645,-.656],[.862,-.461],
    [.986,-.193],[1,.084],[.89,.386],[.633,.631],[.485,.705]
  ],24)
  const {uv,position}=lamp.geometry.attributes
  for(let i=0;i<uv.count;i++)uv.setY(i,(position.getY(i)+.848)/1.553)
  lamp.scale.setScalar(r)
  const cap=turn(g,m.iron,[0,y,0],[
    [.79,.469],[.872,.472],[.874,.535],[.714,.544],[.528,.702],
    [.425,.726],[.429,.818],[.172,.854],[.132,.912],[.018,.938]
  ],24)
  cap.scale.setScalar(r)
  cyl(g,m.brass,[0,y+r*.503,0],r*.883,.006,24)
}
export function lamps(room,m){
  const lights=group(room,'Hall fittings')
  // The two reading tables, the display and the former service aisle use
  // different suspension lengths. Each rose follows the masonry above it.
  globe(lights,m,-4.576,-3.791,2.807,.218)
  globe(lights,m,4.023,-3.202,2.937,.249)
  globe(lights,m,-.703,-6.434,2.891,.254)
  globe(lights,m,4.426,-7.386,3.087,.19)
  globe(lights,m,-5.077,-7.084,2.979,.191)
}
