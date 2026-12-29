import * as T from 'three'
import { box, cylinder, decal, group, lathe, mesh, patch, rod, roundPath, slab, tube } from './parts.js'

const SOURCE_X = -.36
const SOURCE_Z = .323
export const SOURCE_Y = 1.145
export const HIT_Y = .725
const tau = Math.PI * 2

function counter(parent,m) {
  const shape=roundPath(new T.Shape(),-1.046,-.646,2.693,.631,.006)
  const aperture=roundPath(new T.Path(),SOURCE_X-.246,-.538,.492,.396,.026)
  shape.holes.push(aperture)
  slab(parent,m.stone,shape,.882,.028,.002).name='Honed aggregate counter with through cutout'
}

/** Coved transitions on a deep drawn bowl. The perimeter pinches into a waste opening. */
function basin(parent,m) {
  const g=group(parent,[SOURCE_X,0,.34],null,'Brushed sink')
  // Width, depth, corner radius, elevation. Keep width-depth differences
  // below the waste collar in the final row to avoid requiring poles.
  const profile=[
    [.504,.408,.031,.8820], [.496,.400,.027,.8814],
    [.493,.397,.026,.8801], [.492,.396,.026,.8785],
    [.488,.392,.027,.751],  [.487,.391,.027,.743],
    [.483,.387,.028,.736],  [.472,.376,.029,.730],
    [.453,.357,.030,.726],  [.436,.340,.034,.725],
    [.421,.326,.035,.724],  [.215,.181,.066,.720],
    [.101,.101,.050,.717],  [.091,.091,.045,.717],
    [.085,.085,.042,.714]
  ]
  // Eight samples per corner, explicit long straight sections.
  const section=patch(36,profile.length-1,(u,v,i,j) => {
    const [w,d,r,y]=profile[j]
    const corner=Math.floor(i/9)%4, t=(corner+(i%9)/8)*Math.PI/2
    const x=(corner===1 || corner===2?-1:1)*(w/2-r) + r*Math.cos(t)
    const z=(corner>=2?-1:1)*(d/2-r) + r*Math.sin(t)
    return [x,y,z,x+z*.16,z+(y-.718)]
  }, { reverse:true,round:true })
  mesh(g,m.steel,section).name='Sink interior'
  // The rear wall contains a discreet overflow port.
  box(g,m.graphite,[.056,.007,.002],[.121,.855,-.196],.00075)
  box(g,m.chrome,[.058,.002,.003],[.121,.858,-.196],.0009)
  const waste = group(g,[0,.717,0],null,'Waste basket')
  lathe(waste,m.chrome,[[.048,.0001],[.046,.00085],[.043,.0012],[.040,.0003],[.038,-.001],[.036,-.005]],null,48)
  cylinder(waste,m.graphite,.038,.002,[0,-.006,0],36)
  for (let i=0;i<18;i++) {
    const a=tau*i/18
    box(waste,m.steel,[.0052,.003,.019],[.028*Math.sin(a),-.003,.028*Math.cos(a)],.0005,'y',
      undefined,undefined,[0,a,0])
  }
  lathe(waste,m.chrome,[[.022,-.004],[.022,.005],[.020,.007],[.016,.008],[.001,.008]],null,36)
  cylinder(waste,m.steel,.003,.001,[0,.0078,0],12)
}

function faucet(parent,m) {
  const g=group(parent,[SOURCE_X,.91,.097],null,'Gooseneck mixer')
  cylinder(g,m.graphite,.030,.002,[0,.001,0],32)
  lathe(g,m.steel,[[.030,.002],[.030,.007],[.029,.0085],[.0185,.009],[.0185,.112],
    [.017,.113],[.014,.114],[.014,.116]],null,32)
  cylinder(g,m.graphite,.014,.002,[0,.116,0],24)
  const arch=[[0,.116,0],[0,.216,0]]
  for(let k=0;k<=14;k++) {
    const angle=Math.PI*k/14
    arch.push([0,.293+.113*Math.sin(angle),.113*(1-Math.cos(angle))])
  }
  arch.push([0,.2669,.226])
  tube(g,m.chrome,arch,.0118,42,18)
  cylinder(g,m.graphite,.0117,.004,[0,.2669,.226],24)
  lathe(g,m.steel,[[.009,.235],[.0128,.236],[.0133,.238],[.0133,.264],[.0125,.266],[.011,.266]], [0,0,.226],32)
  cylinder(g,m.graphite,.009,.002,[0,.236,.226],24)
  cylinder(g,m.chrome,.007,.001,[0,.235,.226],20)
  cylinder(g,m.steel,.018,.045,[.018,.078,0],30,undefined,[0,0,Math.PI/2])
  cylinder(g,m.graphite,.016,.004,[.041,.078,0],24,undefined,[0,0,Math.PI/2])
  const lever=group(g,[.054,.078,0],null,'Mixer control')
  cylinder(lever,m.chrome,.018,.022,[0,0,0],30,undefined,[0,0,Math.PI/2])
  rod(lever,m.steel,[0,.015,0],[0,.098,.014],.0052,14)
  cylinder(lever,m.ceramic,.002,.0008,[.011,.006,.002],10,0xb96c4b,[0,0,Math.PI/2])
  cylinder(lever,m.ceramic,.002,.0008,[.011,-.006,.002],10,0x4f6571,[0,0,Math.PI/2])
  lever.traverse(o=>{o.userData.dynamic=true})
  return lever
}

function display(parent,m) {
  const g=group(parent,[-.086,1.239,.013],null,'Closed-loop filter monitor')
  box(g,m.steel,[.262,.061,.009],[0,0,.0045],.004)
  box(g,m.black,[.246,.048,.002],[0,0,.009],.0009)
  decal(g,m.screen,[936,787,920,140],.236,.036,[0,0,.0103])
  cylinder(g,m.ceramic,.0018,.001,[.127,.002,.009],12,0x9fb5a8,[Math.PI/2,0,0])
}

/** Dishware rests in a rack over the slope of a porcelain draining tray. */
function drainer(parent,m) {
  const g=group(parent,[-.846,.91,.341],[0,-.023,0],'Draining dishes')
  box(g,m.ceramic,[.337,.012,.388],[0,.006,0],.004,'y',null,0xaeb5ad)
  for(const side of [-1,1]) {
    box(g,m.ceramic,[.331,.01,.004],[0,.013,.189*side],.0016,'y',null,0x919c95)
    rod(g,m.steel,[-.133,.024,.136*side],[.133,.024,.136*side],.0035)
    rod(g,m.steel,[-.119,.024,.039*side],[.119,.024,.039*side],.0035)
    for(const x of [-.119,.119]) cylinder(g,m.graphite,.006,.012,[x,.018,.136*side],10)
  }
  for(const x of [-.119,.119]) rod(g,m.steel,[x,.024,-.136],[x,.024,.136],.0035)
  for(let i=0;i<13;i++) {
    box(g,m.ceramic,[.29,.0025,.005],[-.004,.013,.026*(i-6)],.001,'x',null,0xb3bab1)
  }
  for (let i=0; i<7; i++) {
    const x=-.129+i*.042
    tube(g,m.chrome,[[x,.024,-.137],[x+.017,.115,-.096],[x+.019,.124,-.083],
      [x+.019,.124,.083],[x+.017,.115,.096],[x,.024,.137]],.0025,24,8)
  }
  // Sit each lip on the two rails at z = ±39 mm. Lean each plate onto
  // its own formed wire. Contact depends on the rounded triangular profiles.
  const supports=[
    [.115,-.02745,.12903],[.115,.01455,.12903],
    [.102,.05388,.11551],[.081,.09131,.09242]
  ]
  for (let i=0;i<supports.length;i++) {
    const [r,x,height]=supports[i]
    const plate=lathe(g,m.ceramic,[[0,.004],[.035,.004],[.038,0],[.041,0],[.043,.005],[r*.72,.009],
      [r-.004,.021],[r,.023],[r,.026],[r-.004,.027],[r*.7,.015],[0,.011]],
      [x,height,0],26,[0xece6d9,0xe6e1d6,0x4a605d,0xd2c6b5][i],[0,0,1.375])
    plate.name='Draining stoneware'
  }
}

export function buildWash(parent,m) {
  counter(parent,m)
  basin(parent,m)
  display(parent,m)
  drainer(parent,m)
  const lever=faucet(parent,m)
  const tap = new T.Vector3(SOURCE_X,1.18,SOURCE_Z)
  return { lever, tap }
}
