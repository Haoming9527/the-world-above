import {box,cyl,group,peg,quad,turn,wire} from '../base/form.js'
import {disk,dye,label,PI,TAU,flat,crown} from './common.js'
import {deck} from './structure.js'

const face=[PI/2,0,0]
const neutral=0xe7dfce
function gauge(b,m){
  const g=group(b,'Brew thermometer',[0,.390,.058])
  cyl(g,m.oil,[0,0,.012],.069,.059,32,.069,face)
  cyl(g,m.copper,[0,0,.041],.073,.018,36,.073,face)
  const rim=turn(g,m.brass,[0,0,.047],[
    [.072,0],[.073,.005],[.070,.010],[.064,.010],[.062,.003]
  ],36)
  rim.rotation.x=PI/2
  disk(g,m,'dial',[0,0,.0508],.064,[0,0,0],.001,42,6)
  const needle=group(g,'92 °C',[0,0,.052])
  needle.rotation.z=-(145+249*92/120)*PI/180-PI/2
  box(needle,m.metal,[0,.020,0],[.0026,.067,.00115])
  cyl(needle,m.oil,[0,-.0107,0],.003,.0012,10,.003,face)
  cyl(g,m.brass,[0,0,.0535],.0057,.004,18,.0057,face)
  box(g,m.oil,[0,0,.0556],[.005,.0007,.0002],0,{rot:[0,0,.646]})
  cyl(g,m.glass,[0,0,.056],.063,.001,32,.063,face)
}

function valve(parent,m,s){
  const v=group(parent,'Draw tap',[s*.071,.242,.044])
  // Double gland behind the handle. The sealing stem is vertical.
  cyl(v,m.brass,[0,0,.017],.029,.047,22,.029,face)
  cyl(v,m.steel,[0,0,.054],.020,.039,8,.020,face)
  cyl(v,m.champagne,[0,0,.082],.015,.047,16,.015,face)
  turn(v,m.brass,[0,0,.103],[
    [.009,-.055],[.012,-.054],[.012,-.04],[.009,-.035],
    [.014,-.022],[.019,-.016],[.019,.015],[.013,.022],[.012,.037]
  ],21)
  cyl(v,m.oil,[0,-.046,.103],.0124,.0016,20)
  cyl(v,m.steel,[0,.027,.103],.018,.012,6)
  cyl(v,m.metal,[0,-.055,.103],.008,.002,12)
  cyl(v,m.oil,[0,.046,.103],.008,.026,10)
  const handle=group(v,'Lever',[0,.055,.103])
  handle.rotation.z=-s*.672
  cyl(handle,m.brass,[0,.023,0],.007,.063,12)
  turn(handle,m.fumed,[0,.048,0],[
    [.008,0],[.014,.006],[.013,.026],[.018,.065],[.017,.073],[.012,.078]
  ],21)
  dye(cyl(handle,m.pots,[0,.126,0],.012,.003,14),s<0?0xd2cab1:0x9e462d)
}

function hotTank(b,m){
  const tank=group(b,'Thermosiphon',[0,0,-.074])
  const shell=turn(tank,m.copper,[0,0,0],[
    [.046,.058],[.053,.065],[.075,.075],[.134,.080],
    [.148,.096],[.151,.124],[.151,.452],[.149,.467],[.142,.479],
    [.130,.484],[.128,.499]
  ],40)
  shell.name='Tea urn'
  for(const y of [.118,.442,.477]){
    cyl(tank,m.champagne,[0,y,0],y>.45?.148:.154,.012,38)
  }
  // Steam-tight shallow domed lid, vent and timber finial.
  turn(tank,m.copper,[0,.483,0],[
    [.128,0],[.141,.003],[.145,.012],[.136,.016],[.120,.024],
    [.092,.039],[.065,.045],[.032,.047],[.004,.051]
  ],40)
  cyl(tank,m.brass,[0,.537,0],.022,.018,20)
  turn(tank,m.dark,[0,.545,0],[
    [.012,0],[.013,.010],[.028,.019],[.030,.029],[.025,.035],[.0001,.039]
  ],18)
  cyl(tank,m.brass,[.085,.526,0],.006,.016,10)
  cyl(tank,m.brass,[.085,.535,0],.010,.004,10)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    cyl(tank,m.oil,[.133*Math.sin(a),.5,.133*Math.cos(a)],.0048,.005,6)
  }
  // Side grips take the load of the chamber through threaded ferrules.
  for(const s of [-1,1]){
    const x=s*.198
    for(const z of [-.051,.051]){
      peg(tank,m.brass,[.136*s,.371,z],[x,.371,z],.012,13)
      cyl(tank,m.steel,[x,.371,z],.017,.028,16,.017,face)
    }
    cyl(tank,m.copper,[x,.371,.066],.013,.003,16,.013,face)
    cyl(tank,m.oil,[x,.371,.068],.006,.003,6,.006,face)
    box(tank,m.dark,[x,.371,.0696],[.008,.001,.0008],0,{rot:[0,0,s*.318]})
    cyl(tank,m.fumed,[x,.371,0],.016,.087,18,.016,face)
  }
  turn(tank,m.metal,[0,.038,0],[
    [.141,.0],[.141,.011],[.127,.017],[.091,.025],[.059,.036],[.059,.055]
  ],28)
  for(const s of [-1,1]){
    const x=s*.205
    cyl(tank,m.oil,[x,.054,-.093],.033,.018,14)
    wire(tank,m.copper,[
      [x,.054,-.093],[x,.156,-.093],[x-.016*s,.195,-.093],[.115*s,.203,-.089]
    ],.013,7,13)
    cyl(tank,m.steel,[x,.083,-.093],.019,.026,6)
  }
}

export function teaUrn(parent,m){
  const b=group(parent,'Recovered heat urn',[1.147,deck,.266])
  const w=.571,d=.514
  box(b,m.dark,[0,.019,0],[w,.038,d],.006,{swap:'x'})
  box(b,m.steel,[0,.041,0],[w-.012,.008,d-.011],.002)
  for(const s of [-1,1]){
    box(b,m.oak,[s*.268,.052,.019],[.021,.043,.459],.0035,{swap:'z'})
    valve(b,m,s)
  }
  hotTank(b,m)
  gauge(b,m)
  // The removable catch pan slides between two folded metal rails.
  box(b,m.metal,[0,.0495,.164],[.414,.009,.157],.003)
  for(let i=0;i<27;i++){
    box(b,m.steel,[(i-13)*.01465,.055,.164],[.009,.003,.138])
  }
  for(const z of [.093,.235])box(b,m.steel,[0,.055,z],[.411,.007,.004])
  box(b,m.copper,[0,.022,.258],[.220,.031,.006])
  for(let i=0;i<4;i++)cyl(b,m.brass,[(i-1.5)*.046,.022,.262],.003,.004,8,.003,face)
  // Mark the valve controls with fired dots and the mechanical scale above.
  box(b,m.brass,[0,.161,.077],[.123,.042,.006],.002)
  label(b,m,'maker',[0,.161,.08045],[.105,.0415])
  return b
}

export function payment(parent,m){
  const b=group(parent,'Counter tab',[-.862,deck,.420],.186)
  box(b,m.oil,[0,.008,-.025],[.164,.016,.148],.005)
  cyl(b,m.brass,[0,.078,-.016],.017,.126,16)
  cyl(b,m.fumed,[0,.139,-.016],.022,.112,14,.022,[0,0,PI*.5])
  const pad=group(b,'Tab reader',[0,.15,.019])
  pad.rotation.x=-.53
  box(pad,m.copper,[0,0,0],[.135,.253,.038],.012)
  box(pad,m.oil,[0,0,.019],[.130,.248,.011],.005)
  label(pad,m,'till',[0,0,.0248],[.104,.227])
  quad(pad,m.glass,[0,0,.0256],[.120,.239])
  // Ready light and a tactile marker along the lower brass lip.
  box(pad,m.glow,[0,-.119,.024],[.027,.002,.002])
  for(const x of [-.047,-.041,-.035])cyl(pad,m.brass,[x,-.119,.024],.0016,.003,6,.0016,face)
  return b
}
