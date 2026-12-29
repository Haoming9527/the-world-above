import * as T from 'three'
import { box, group, mesh, cylinder, rod, patch, printUV, roundPath, decal, slab } from './parts.js'

const BASE = .092
const TOP = .882
const FRONT = .616
const OVEN_X = -1.350

/** Drawers have a rolled grip over the exposed end grain of a thin face. */
function grip(parent, m, x, y, width) {
  // Architectural section, from room side up and over the lip into the groove.
  const ys = [-.0032,-.0019,-.00062,0,-.00035,-.001,-.001,.0006,.004,.0165]
  const zs = [.61605,.61592,.61541,.6138,.6125,.611,.602,.598,.596,.596]
  const geo = patch(1, ys.length - 1, (u,v,i,j) => [
    (u-.5)*width,ys[j],zs[j],u*width,ys[j]
  ])
  mesh(parent,m.steel,geo,[x,y,0])
}

/** Front spans [left,right], minus a 3 mm clearance joint. */
function front(parent,m, left, right, low, high, mat = m.oak, grain = 'x') {
  const x=(left+right)/2, w=right-left-.003
  const base=low+.0015, lip=high-.019
  const h=lip-base
  const p = box(parent,mat,[w,h,.021],[x,base+h/2,.6055],.00135,grain)
  p.name = 'Oak drawer'
  // Block the sightline into the closed carcass behind the channel.
  const innerW = parent.userData.dynamic ? w-.02 : w
  box(parent,m.dark,[innerW,.022,.007],[x,lip+.008,.591],.0007,'x')
  grip(parent,m,x,lip+.002,w-.002)
  return p
}

function shell(parent,m) {
  const plinth = box(parent,m.dark,[3.239,BASE,.524],[0,BASE/2,.264],.0014,'x')
  plinth.name = 'Recessed toe board'
  box(parent,m.graphite,[3.204,.006,.521],[0,.004,.267])
  box(parent,m.ash,[3.299,.016,.586],[0,BASE+.008,.295],.001,'x')
  // A common backboard and partitions enclose the movable cutlery drawer.
  box(parent,m.oak,[3.27,TOP-BASE,.016],[0,(BASE+TOP)/2,.011])
  const bays=[-1.64,-1.055,-.65,-.07,.53,1.03,1.64]
  for (const x of bays) {
    const tall = x <= -1.05
    const y = tall ? 2.476 : TOP
    const edge = x===bays[0] || x===bays.at(-1)
    box(parent,m.oak,[.018,y-BASE,.59],[x,(BASE+y)/2,.297],.001,'y',[x,1.23])
    if (edge) {
      box(parent,m.oak,[.018,y-BASE,.024],[x,(BASE+y)/2,.603],.001)
    }
  }
  // Internal inserts stop below the bottom of the sink and the opening drawer.
  const floors = [.881,.682,.697,.881,.881]
  const cuts=[-1.05,-.65,-.07,.53,1.03,1.63]
  for (let i=0; i<5; i++) {
    const w=cuts[i+1]-cuts[i]-.018
    box(parent,m.dark,[w,floors[i]-BASE-.024,.548],[cuts[i]+w/2+.009,(floors[i]+BASE+.016)/2,.3])
  }
  front(parent,m,-1.048,-.65,BASE,TOP)
  front(parent,m,-.65,-.07,BASE,TOP)
  front(parent,m,-.07,.53,BASE,.398)
  front(parent,m,-.07,.53,.398,.709)
  front(parent,m,.53,1.03,BASE,TOP,m.oak,'y')
  front(parent,m,1.03,1.629,BASE,.406)
  front(parent,m,1.03,1.629,.406,.708)
  front(parent,m,1.03,1.629,.708,TOP)
  // An appliance beside food storage is ventilated through the recessed plinth.
  box(parent,m.graphite,[.436,.046,.003],[.775,.048,.528])
  for (let i=0;i<6;i++) {
    box(parent,m.steel,[.422,.0018,.003],[.775,.031+i*.0067,.531])
  }
  // Raised zinc edging shields the outer toe from mops.
  for (const x of [-1.604,1.604]) {
    box(parent,m.steel,[.031,.09,.0015],[x,.046,.527])
  }
}

function magnet(parent,m,x,y,z,r,color) {
  cylinder(parent,m.graphite,r*.88,.004,[x,y,z+.002],20,undefined,[Math.PI/2,0,0])
  cylinder(parent,m.ceramic,r,.006,[x,y,z+.006],24,color,[Math.PI/2,0,0])
  cylinder(parent,m.ceramic,r*.89,.001,[x,y,z+.009],24,color,[Math.PI/2,0,0])
}

function paper(parent,m,rect,w,h,x,y,angle,reach) {
  const sheet=patch(6,14,(u,v) => {
    const a=w*(u-.5), b=h*(v-.5)
    const curl=Math.max(0,.55-v-.42*(1-u))**2*.038
    return [a,b,curl+.00036*Math.sin(13*v+2*u), ...printUV(rect,u,v)]
  })
  mesh(parent,m.label,sheet,[x,y,FRONT+reach],undefined,[0,0,angle])
  return FRONT+reach
}

function tower(parent,m) {
  const x=OVEN_X
  box(parent,m.ash,[.567,2.34,.565],[x,1.275,.299])
  box(parent,m.oak,[.6,.021,.614],[x,2.466,.308],.001,'x')
  front(parent,m,-1.629,-1.06,BASE,.459)
  front(parent,m,-1.629,-1.06,.459,.845,m.oak,'y')
  // Pantry door above a recessed steam oven.
  box(parent,m.oak,[.566,1.114,.023],[x,1.898,.6045],.0018,'y',[.451,1.4])
  box(parent,m.dark,[.566,.884,.018],[x,1.799,.577],.001,'y')
  for (let i=0;i<2;i++) {
    const px=x+.211
    const h=1.413+.232*i
    cylinder(parent,m.graphite,.006,.018,[px,h,.624],16,undefined,[Math.PI/2,0,0])
  }
  rod(parent,m.steel,[x+.211,1.396,.634],[x+.211,1.666,.634],.0078,18)
  // Harvest note and an old autumn fair print.
  const a=paper(parent,m,[1040,8,480,668],.132,.184,x-.04,1.584,-.058,.00084)
  magnet(parent,m,x-.06,1.662,a,.010,0xa9553c)
  const b=paper(parent,m,[1528,8,512,386],.157,.118,x-.133,1.769,.110,.00089)
  magnet(parent,m,x-.153,1.815,b,.0093,0x45645d)
  box(parent,m.graphite,[.57,.486,.029],[x,1.091,.599],.003)
  box(parent,m.steel,[.563,.088,.011],[x,1.285,.618],.002,'y')
  for (const side of [-1,1]) {
    const k=x+side*.214
    cylinder(parent,m.graphite,.0305,.003,[k,1.286,.625],28,undefined,[Math.PI/2,0,0])
    cylinder(parent,m.steel,.027,.019,[k,1.286,.635],40,undefined,[Math.PI/2,0,0])
    cylinder(parent,m.chrome,.025,.0015,[k,1.286,.645],40,undefined,[Math.PI/2,0,0])
    const tilt = side===-1 ? .35 : -.85
    box(parent,m.graphite,[.002,.011,.001],[k-.019*Math.sin(tilt),1.286+.019*Math.cos(tilt),.646],
      0,'x',null,undefined,[0,0,tilt])
  }
  box(parent,m.black,[.335,.063,.005],[x,1.286,.626],.00225)
  decal(parent,m.screen,[8,787,920,140],.322,.049,[x,1.286,.6288])
  box(parent,m.black,[.563,.364,.012],[x,1.049,.620],.003)
  box(parent,m.graphite,[.445,.234,.001],[x,1.035,.626],.0004)
  box(parent,m.black,[.433,.222,.001],[x,1.035,.627],.0004)
  // Folded flush handle with knuckle recess and catchlight.
  box(parent,m.steel,[.522,.005,.021],[x,1.212,.631],.001,'y')
  box(parent,m.steel,[.523,.022,.005],[x,1.203,.642],.0016,'y')
  box(parent,m.graphite,[.519,.005,.007],[x,.861,.621])
  for (let j=0;j<4;j++) box(parent,m.steel,[.454,.0013,.005],[x,1.23+.0028*j,.614])
}

function tile(parent,m) {
  box(parent,m.ivory,[2.699,.935,.011],[.30,1.3755,.007])
  const g = new T.PlaneGeometry(2.699,.935)
  g.userData.lmPlane=[2.699,.935]
  const { uv }=g.attributes
  for (let i=0;i<uv.count;i++) uv.setY(i,uv.getY(i)*.693)
  mesh(parent,m.glaze,g,[.30,1.3755,.01263]).name='Ash-glazed tilework'
  box(parent,m.steel,[.004,.934,.003],[1.648,1.376,.013],.0007)
  box(parent,m.ivory,[2.695,.004,.005],[.30,.9115,.0145],.0018)
}

function hanging(parent,m) {
  // Recirculation through a washable metal cassette below the overhead storage.
  const lo=1.833,hi=2.474
  box(parent,m.dark,[2.694,hi-lo,.309],[.301,(lo+hi)/2,.172],.002,'x')
  const edges = [-1.047,-.563,-.072,.419,.91,1.276,1.649]
  for (let i=0;i+1<edges.length;i++) {
    const x=(edges[i]+edges[i+1])/2
    box(parent,m.ivory,[edges[i+1]-edges[i]-.0035,hi-lo-.003,.022],[x,(lo+hi)/2,.339],.002)
  }
  box(parent,m.oak,[2.695,.016,.307],[.3,lo-.008,.172],.001,'x')
  for (const x of [-1.035,1.637]) {
    box(parent,m.oak,[.025,.655,.329],[x,2.146,.176],.0015)
  }
  const hood=group(parent,[1.276,1.737,0],null,'Carbon return hood')
  box(hood,m.steel,[.734,.078,.343],[0,.041,.186],.003,'y')
  box(hood,m.graphite,[.733,.023,.437],[0,-.0075,.2335],.002,'x')
  box(hood,m.ash,[.730,.025,.015],[0,-.007,.452],.0018,'x')
  box(hood,m.graphite,[.613,.006,.273],[0,-.021,.197],.002)
  for(let i=0;i<36;i++) {
    box(hood,m.steel,[.603,.002,.0023],[0,-.024,.066+i*.00744])
  }
  for(const x of [-.163,.163]) box(hood,m.steel,[.008,.004,.276],[x,-.026,.196])
  decal(hood,m.label,[1528,564,512,154],.103,.031,[0,.042,.358])
  box(hood,m.strip,[.601,.004,.015],[0,-.021,.396],.001)
  const shelf=group(parent,[-.068,1.49,0],null,'Keepsake shelf')
  box(shelf,m.oak,[1.95,.027,.216],[0,.0135,.123],.002,'x',[.234,.6])
  box(shelf,m.dark,[1.839,.006,.019],[0,-.002,.166],.0015,'x')
  box(shelf,m.strip,[1.806,.003,.012],[0,-.0063,.166],.001)
  for (const x of [-.918,-.403,.445,.918]) {
    box(shelf,m.graphite,[.015,.107,.005],[x,-.050,.016],.001)
    box(shelf,m.graphite,[.015,.006,.113],[x,-.003,.071],.001)
    for (const y of [-.024,-.084]) {
      cylinder(shelf,m.steel,.0035,.002,[x,y,.0195],12,undefined,[Math.PI/2,0,0])
    }
  }
}

export function buildCabinets(parent,m) {
  const c = group(parent,null,null,'Kitchen fittings')
  shell(c,m)
  tower(c,m)
  tile(c,m)
  hanging(c,m)
}

export function buildRange(parent,m) {
  const g=group(parent,[1.255,.91,.337],null,'Twin induction plate')
  const outline=roundPath(new T.Shape(),-.304,-.228,.608,.456,.019)
  slab(g,m.black,outline,0,.006,.0015)
  // Keep the front inset below the two rounded corners.
  decal(g,m.enamel,[8,8,1024,768],.587,.44,[0,.00612,0],[-Math.PI/2,0,0])
}

function cutlery(parent,m) {
  const g=group(parent,[.23,.748,.333],null,'Beech cutlery tray')
  box(g,m.ash,[.496,.009,.473],[0,.0045,0],.0012,'z')
  for (let i=0;i<6;i++) {
    box(g,m.ash,[.006,.044,.284],[(i-2.5)*.096,.031,.09],.001,'y',[.156*i,.256])
  }
  for(const z of [-.054,.232]) box(g,m.ash,[.483,.044,.006],[0,.031,z],.001,'x')
  for (let i=0; i<5; i++) {
    const a=(i-2)*.096
    const p=group(g,[a,.009,.09],[0,.05*Math.cos(i*2),0])
    if (i===1 || i===3) {
      // Pressed spoon bowl. The bowl and handle share the raised neck.
      const bowl = patch(20,5,(u,v) => {
        const angle = 2*Math.PI*u
        const f=.001 + .999*v
        return [Math.sin(angle)*.022*f,.001+.0085*f*f,-.063+Math.cos(angle)*.032*f]
      }, {reverse:true, round:true})
      mesh(p,m.chrome,bowl)
      box(p,m.steel,[.012,.004,.127],[0,.006,.030],.0019,'y',null,undefined,[.059,0,0])
    } else if(i===2) {
      box(p,m.dark,[.019,.014,.119],[0,.008,.047],.004,'z')
      for(let j=0;j<3;j++) cylinder(p,m.chrome,.002,.001,[0,.015,.009+j*.038],12)
      box(p,m.steel,[.022,.003,.102],[.006,.006,-.062],.0013)
    } else {
      for(const dx of [-.011,.011]) {
        rod(p,m.oak,[dx*.74,.012,-.114],[dx,.013,.115],.004,8)
        rod(p,m.graphite,[dx,.013,.115],[dx,.013,.093],.0044,8)
      }
      box(p,m.ash,[.05,.006,.011],[0,.012,-.046],.0015,'x')
      box(p,m.ash,[.05,.006,.011],[0,.012,.078],.0015,'x')
    }
  }
  // A folded cloth under the frequent-use tools.
  box(g,m.matte,[.222,.014,.115],[.12,.016,-.159],.006,'x',null,0xbea890,[0,.05,0])
}

export function buildDrawer(parent,m) {
  const d=group(parent,null,null,'Cutlery drawer')
  d.userData.dynamic=true
  const frontPanel=front(d,m,-.07,.53,.709,TOP)
  frontPanel.name='Cutlery face'
  for (const x of [-.044,.504]) {
    box(parent,m.graphite,[.01,.018,.519],[x+Math.sign(x-.23)*.011,.731,.32],.001)
    box(d,m.steel,[.0116,.011,.496],[x,.729,.331],.002)
    box(d,m.oak,[.0116,.106,.513],[x,.789,.3385],.0013,'z')
    // End grain of the tray seats against the front.
    for (let k=0;k<4;k++) {
      box(d,m.dark,[.005,.01,.013],[x-Math.sign(x-.23)*.006,.748+.024*k,.575])
    }
  }
  box(d,m.ash,[.539,.012,.513],[.23,.742,.3385],.0009,'x')
  box(d,m.oak,[.539,.096,.014],[.23,.790,.091],.0012,'x')
  cutlery(d,m)
  d.traverse(o=>{o.userData.dynamic=true})
  return d
}
