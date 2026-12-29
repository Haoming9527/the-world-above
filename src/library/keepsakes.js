import * as T from 'three'
import {add,box,cyl,group,ring,turn} from '../base/form.js'
import {dye,stamp,tau,patch} from './finishes.js'

function vessel(parent,m,profile,base,name,stroke=()=>null){
  const item=turn(parent,m.pottery,[0,0,0],profile,44)
  const geo=dye(item.geometry,base)
  const {position,color}=geo.attributes
  const iron=new T.Color(0xad7047)
  for(let i=0;i<position.count;i++){
    const j=i%profile.length
    const a=Math.floor(i/profile.length)*tau/44
    const [r,y]=profile[j]
    const ease=Math.min(1,y/.032)
    const radial=1+ease*.007*Math.sin(2*a+11*y)+.003*Math.sin(3*a-35*y)
    const offset=ease*(.00081*Math.cos(a+24*y)+.00046*Math.cos(a*3+12*y))
    position.setXYZ(i,r*Math.sin(a)*radial+.002*y,y+offset,r*Math.cos(a)*radial)
    const tint=new T.Color(stroke(j,y,a)??base)
    if(j<5)tint.lerp(iron,j<4 ? .84 : .23)
    if(y>.011)tint.multiplyScalar(1+.044*Math.cos(3*a+72*y))
    color.setXYZ(i,tint.r,tint.g,tint.b)
  }
  geo.computeVertexNormals()
  // Use a continuous highlight on the wall where the texture wraps.
  const normals=geo.attributes.normal
  for(let j=0;j<profile.length;j++){
    const k=44*profile.length+j
    const n=new T.Vector3().fromBufferAttribute(normals,j)
      .add(new T.Vector3().fromBufferAttribute(normals,k)).normalize()
    normals.setXYZ(j,n.x,n.y,n.z)
    normals.setXYZ(k,n.x,n.y,n.z)
  }
  item.name=name
  return item
}

function vases(parent,m,upper){
  const tall=group(parent,'Quarry vase',[-.553,upper,.164],.47)
  vessel(tall,m,[
    [.0001,.003],[.039,.003],[.041,0],[.046,0],[.047,.007],
    [.061,.016],[.073,.034],[.078,.052],[.079,.069],[.077,.087],
    [.074,.106],[.069,.115],[.061,.128],[.058,.131],[.055,.133],
    [.034,.159],[.026,.174],[.024,.182],[.023,.206],[.0235,.216],
    [.025,.224],[.0245,.225],[.021,.2253],[.020,.219],[.019,.183],
    [.026,.155],[.051,.131],[.071,.093],[.073,.06],[.068,.041],
    [.044,.012],[.0001,.012]
  ],0xeee5d2,'Ash bottle',(j,y,a)=>{
    if(j===11||j===13)return 0x6a766d
    if(j>19&&j<24)return 0xaf8663
    if(j===8&&Math.sin(5*a)>.64)return 0x9ba591
  })
  const squat=group(parent,'Seed jar',[-.364,upper,.184],-.16)
  vessel(squat,m,[
    [.0001,.003],[.036,.003],[.037,0],[.042,0],[.042,.006],
    [.053,.009],[.063,.015],[.071,.028],[.074,.056],[.073,.076],
    [.069,.091],[.064,.101],[.057,.108],[.043,.112],[.039,.116],
    [.039,.122],[.035,.122],[.034,.116],[.035,.109],[.045,.104],
    [.061,.092],[.069,.073],[.069,.041],[.061,.022],[.044,.012],[.0001,.01]
  ],0x385650,'Celadon',(j)=>j===15?0xa37543:null)
  turn(squat,m.fumed,[0,.119,0],[[.031,-.003],[.034,-.002],[.034,.003],[.044,.004],
    [.044,.008],[.041,.010],[.006,.012],[.006,.017],[.010,.02],[.009,.023],[.0001,.024]],28)
}

function tea(parent,m,y){
  const g=group(parent,'Barley tea',[1.111,y,.168])
  const saucer=turn(g,m.fumed,[0,0,0],[
    [.0001,.001],[.048,.001],[.049,0],[.053,0],[.055,.002],
    [.071,.007],[.072,.009],[.069,.011],[.061,.008],[.052,.006],
    [.039,.006],[.032,.006],[.025,.006],[.0001,.006]
  ],40)
  const {position,uv}=saucer.geometry.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,.63+position.getX(i),.17+position.getZ(i))
  const cup=group(g,'Tea bowl',[0,.006,0])
  vessel(cup,m,[
    [.0001,.003],[.024,.003],[.026,0],[.029,0],[.030,.004],[.035,.009],
    [.039,.018],[.041,.025],[.043,.042],[.043,.060],[.042,.069],
    [.043,.076],[.042,.077],[.040,.077],[.039,.075],[.039,.060],
    [.039,.041],[.037,.025],[.031,.013],[.026,.008],[.0001,.008]
  ],0xd5c8ad,'Iron slip',(j,y,a)=>{
    if(j>10&&j<15)return 0x675539
    if(j===8||j===9)return 0x607671
    if(j===7&&Math.cos(a*9)>.32)return 0x82928a
  })
  turn(cup,m.tea,[0,0,0],[[.0394,.0444],[.0389,.0435],[.037,.043],[.028,.043],
    [.021,.043],[.013,.043],[.0001,.043]],40)
  for(let j=0;j<6;j++){
    const a=1+j*.087
    const r=.0369-(j%2)*.0012
    ring(cup,m.tea,[r*Math.cos(a),.04308,r*Math.sin(a)],.0005+j*.000049,.00016,[Math.PI/2,0,0],9)
  }
}

function instrument(parent,m,y){
  const mount=group(parent,'Pressure gauge from Quay Works No. 6',[.309,y,.162],-.089)
  box(mount,m.fumed,[0,.014,0],[.238,.028,.12],.004,{swap:'x',u:.745})
  box(mount,m.champagne,[0,.0295,0],[.135,.003,.064],.0012)
  for(const x of [-.055,.055]){
    cyl(mount,m.oil,[x,.032,0],.006,.003,6)
    cyl(mount,m.brass,[x,.034,0],.003,.002,10)
  }
  const z=.003, yc=.139
  cyl(mount,m.oil,[0,.048,z],.026,.034,6)
  cyl(mount,m.brass,[0,.045,z],.027,.009,18)
  const g=group(mount,'Gauge case',[0,yc,z])
  g.rotation.x=-.102
  const axial=(material,z,r,d,n=44)=>cyl(g,material,[0,0,z],r,d,n,r,[Math.PI/2,0,0])
  axial(m.oil,-.003,.086,.064)
  axial(m.champagne,.023,.090,.010)
  axial(m.oil,.029,.081,.004)
  ring(g,m.champagne,[0,0,.033],.084,.006,[0,0,0],48)
  ring(g,m.brass,[0,0,.033],.078,.0015,[0,0,0],48)
  // Sample the dial in rings so contact beneath the hub cannot darken
  // the entire instrument face through interpolation across long triangles.
  const dial=patch(48,11,(u,v)=>{
    const radius=.001+.076*v
    const x=radius*Math.cos(u*tau),y=radius*Math.sin(u*tau)
    return [x,y,0,...stamp([1544,1257,442,442],.5+x/.154,.5+y/.154)]
  },true)
  add(g,dial,m.dial,[0,0,.0313],null,'Porcelain scale')
  // The inactive needle is resting against the pin at zero head.
  const needle=group(g,'Counterweight',[0,0,.033])
  needle.rotation.z=Math.PI*.75
  box(needle,m.oil,[0,.0245,0],[.0027,.076,.0011],.00045)
  cyl(needle,m.oil,[0,-.0125,0],.0045,.001,18,.0045,[Math.PI/2,0,0])
  cyl(needle,m.brass,[-.003,.058,0],.00148,.002,14,.00148,[Math.PI/2,0,0])
  axial(m.oil,.033,.007,.003,28)
  axial(m.brass,.035,.004,.002,24)
  box(g,m.oil,[0,0,.03603],[.006,.00072,.0002],0,{rot:[0,0,.33]})
  for(let i=0;i<3;i++){
    const a=i*tau/3
    const px=Math.sin(a)*.072, py=Math.cos(a)*.072
    cyl(g,m.brass,[px,py,.032],.0019,.001,12,.0019,[Math.PI/2,0,0])
    box(g,m.oil,[px,py,.03255],[.0029,.00046,.00018],0,{rot:[0,0,1.9*a+.7]})
  }
}

export function keepsakes(parent,m,lower,upper,ledge){
  instrument(parent,m,lower)
  vases(parent,m,upper)
  tea(parent,m,ledge)
}
