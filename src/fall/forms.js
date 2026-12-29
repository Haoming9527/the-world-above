import {seats} from './seats.js'
import * as T from 'three'
import {rng,TAU,mix} from '../base/space.js'

// These templates are authored in millimetres and converted once before
// upload. Orient the measured supporting face under the mass centre.
function seat(g,normal){
  const up=new T.Vector3(0,1,0)
  const q=new T.Quaternion().setFromUnitVectors(up.clone().fromArray(normal).normalize(),up)
  g.applyQuaternion(q)
  g.computeBoundingBox()
  g.translate(0,-g.boundingBox.min.y,0)
}

function piece(){
  const p=[],pigment=[],triangles=[],uv=[],paint=new T.Color()
  function vertex(x,y,z,c,a=1,u=0,v=0){
    p.push(x,y,z);uv.push(u,v)
    paint.set(c)
    pigment.push(paint.r*a,paint.g*a,paint.b*a)
    return p.length/3-1
  }
  function strip(a,b,wrap=false){
    for(let i=0;i<a.length-(wrap?0:1);i++){
      const j=(i+1)%a.length
      triangles.push(a[i],b[i],a[j],a[j],b[i],b[j])
    }
  }
  function cap(a,k){
    for(let i=0;i<a.length;i++)triangles.push(a[i],a[(i+1)%a.length],k)
  }
  function finish(){
    for(let k=0;k<p.length;k++)p[k]*=.001
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geometry.setAttribute('dye',new T.Float32BufferAttribute(pigment,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(triangles)
    geometry.computeVertexNormals();geometry.computeBoundingSphere()
    return geometry
  }
  return {vertex,strip,cap,finish}
}

function rind(m,rows,colour,n,rand,caps=true){
  const x=new T.Vector3(),z=new T.Vector3(0,0,1),along=new T.Vector3()
  let prev
  for(let j=0;j<rows.length;j++){
    const [a,b,c,r,tone=1]=rows[j]
    const start=rows[Math.max(0,j-1)],end=rows[Math.min(j+1,rows.length-1)]
    along.set(end[0]-start[0],end[1]-start[1],end[2]-start[2]).normalize()
    x.crossVectors(z,along).normalize()
    z.crossVectors(along,x).normalize()
    const ring=[]
    for(let k=0;k<n;k++){
      const t=k*TAU/n,s=r*Math.sin(t),d=r*Math.cos(t)
      const energy=tone*(k%3===1?.78:1)*rand(.77,1.18)
      ring.push(m.vertex(a+x.x*s+z.x*d,b+x.y*s+z.y*d,c+x.z*s+z.z*d,
        colour,energy,k/n,j/(rows.length-1)))
    }
    if(prev)m.strip(prev,ring,true)
    if(caps&&(!prev||j===rows.length-1)){
      const tip=m.vertex(a,b,c,0xbb9055,tone)
      m.cap(!prev?ring:ring.slice().reverse(),tip)
    }
    prev=ring
  }
}

// The old spurs abort as short branchlets. The broken ends show the
// paler inner wood, while the narrow collar still has its rough bark.
function stick(compact){
  const m=piece(),rand=rng(56312)
  const n=compact?4:7
  rind(m,[[-90,1,-5,3.1],[-79,1.7,-4,3],[-47,4,0,2.9],[-40,4.5,1.3,3.15],
    [-37,4,2,2.47],[-6,3,5,2.46],[18,1,4,1.94],[48,0,5,1.8],[72,1,4,1.55],[86,2,3,1.47]],
    0x60462f,n,rand)
  rind(m,[[-40,4,1,2.1],[-36,6,-2,2],[-12,4,-14,1.42],[12,2,-25,.86],[17,2,-31,.77]],0x765335,n,rand)
  rind(m,[[14,1,4,1.33],[18,2,8,1.31],[41,2,24,1.1]],0x674633,n,rand)
  rind(m,[[-74,1,-3,1.26],[-71,2,-.2,1.41],[-69,2,1.3,.48]],0x483529,n,rand)
  return m.finish()
}

// Paired fascicles, including the short sleeve left at abscission.
function needles(compact,split){
  const m=piece(),rand=rng(53301+split)
  const n=compact?4:7
  for(const s of [-1,1]){
    let old
    for(let i=0;i<=n;i++){
      const t=i/n,x=-62+t*128
      const bow=split?16:6.17
      const z=s*(.37+bow*t*t)+Math.sin(t*2.94)*2.75-2.1
      const y=Math.sin(t*Math.PI)*(s<0?1.5:3.32)+.16
      const w=(.53+.19*Math.sin(t*3.1))*(1-.931*t**5)
      const tone=rand(.87,1.11)*(.88+.284*t)
      const row=[m.vertex(x,y,z-w,0x805229,tone,0,t),
        m.vertex(x,y+w*.61,z,0x996438,tone,.5,t),
        m.vertex(x,y,z+w,0x89522e,tone,1,t)]
      if(old)m.strip(old,row)
      old=row
    }
  }
  rind(m,[[-72,0,-2.34,.92],[-68,.07,-2.26,.89],[-60,.17,-1.86,.94]],0x674b32,4,rand)
  return m.finish()
}

// Pear corollas separate at the narrow claw. Very occasionally the
// complete blossom comes off at the calyx and lands face up.

function petal(compact,mode){
  const whole=mode===1,rolled=mode===2,split=mode===3
  const m=piece(),rand=rng(whole?1389:8863+mode*3913)
  const lobes=whole?5:1
  for(let leaf=0;leaf<lobes;leaf++){
    const k=TAU*leaf/lobes+rand(-.114,.114),c=Math.cos(k),s=Math.sin(k)
    const length=whole?rand(11.48,14.13):rolled?12.02:split?10.9:13.02
    const rise=whole?rand(1.35,4.72):rolled?2.14:split?2.52:.61
    const nx=compact?5:7,nz=compact?2:4
    let prev
    for(let i=0;i<=nx;i++){
      const t=i/nx,row=[]
      const span=.235+(whole?5.16:split?4.42:4.79)*Math.pow(Math.sin(Math.PI*t**1.26),.53)
      for(let j=0;j<=nz;j++){
        const q=2*j/nz-1,w=q*(1-.68*Math.abs(q))
        // The narrow claw and pale pressure crease survive the fall.
        // One blade rolls into a flute, one buckles across a torn margin.
        const tear=split&&j===nz&&i>3&&i<6?.51:1
        const taper=rolled?.964-.284*(q+.18)**2:1
        const x=t*length-(whole?-.57:5.89)-.241*t**7*(1-q*q)+.28*q
          +(split?-.89*(1-Math.abs(q))*t*t:0)+rand(-.106,.11)
        const z=q*span*taper*tear+.38*Math.sin(t*2.71)+.23*t*t+rand(-.117,.124)
        const cup=.16+(rolled?2.46:split?1.32:.46)*Math.sin(t*2.86)
        const fold=rolled?1.15*q*Math.sin(t*3.02):split?1.33*q*t:0
        const ridge=(j===nz/2?.18:-.02)*Math.sin(t*2.83)
        const y=(whole?.59*(1-t):0)+q*q*cup+rise*t**3+.92*w*t+fold+ridge
          +rand(-.139,.139)-.31*Math.sin(t*3)
        const stressed=split&&j===nz&&i>2
        const tone=(.826+.126*t+.089*(1-q*q))*rand(.884,1.061)
        const pigment=i===0?0xd5a975:stressed?0xbb885e:rolled?0xf2dcd8:0xfff6ec
        row.push(m.vertex(x*c-z*s,y,x*s+z*c,pigment,tone,t,q))
      }
      if(prev)m.strip(prev,row)
      prev=row
    }
  }
  if(whole){
    rind(m,[[-2,.45,0,1],[-.3,.63,0,2],[1.63,.45,0,1.34]],0x8b7940,6,rand)
    if(!compact)for(let i=0;i<11;i++){
      const k=TAU*i/11
      const x=2.52*Math.cos(k),z=2.52*Math.sin(k)
      rind(m,[[x*.3,1,z*.3,.27],[x,rand(1.96,3.4),z,.33]],0x7c4c29,3,rand)
    }
  }
  return m.finish()
}

function willow(compact){
  const m=piece()
  let prev
  for(let i=0;i<=10;i++){
    const t=i*.1,x=t*96-48
    const y=1.43*Math.sin(t*Math.PI)+4.8*t**4-1.7*t
    const z=6*Math.sin(t*2.9)-2
    const w=.14+6.1*Math.pow(Math.sin(t*Math.PI),.88)
    const row=[]
    const n=compact?2:4
    for(let j=0;j<=n;j++){
      const q=j*2/n-1
      row.push(m.vertex(x,y+q*q*w*.42+q*w*(t-.43),z+w*q,q===0?0xbb9964:0x8d773e,.76+.24*t,t,q))
    }
    if(prev)m.strip(prev,row)
    prev=row
  }
  rind(m,[[-54,-.32,.3,.67],[-46,.13,-1.82,.44]],0x684732,4,rng(41189))
  return m.finish()
}

// A folded palmate blade. Veins branch along the raised ribs where
// the desiccating lamina starts to buckle. Gaps are broken margins.
function plane(compact,abraded){
  const m=piece(),rand=rng(65439+abraded)
  const radius=[38,31,46,43,49,43,61,56,62,49,74,68,98,83,95,104,96,114]
  const n=compact?1:2,div=compact?5:8
  const ring=[]
  for(let k=-17*n;k<=17*n;k++){
    const t=k/n,j=Math.abs(t)
    const v=Math.floor(j),d=j-v
    const a=t*.1251
    const len=mix(radius[17-v],radius[Math.max(0,16-v)],d)*rand(.901,1.06)
    const worn=abraded&&t>6&&t<12
    const ridge=v===0||v===5||v===11
    const radius0=(worn?.48:1)*len
    ring.push({a,radius0,t,ridge:ridge&&d===0,fibre:ridge&&d===0?1.23:rand(.77,1.17)})
  }
  let prev
  for(let i=0;i<=div;i++){
    const row=[],r=i/div
    for(const spoke of ring){
      const {a,radius0,t,ridge,fibre}=spoke
      const span=(.008+r*.992)*(radius0*r*r+(1-r*r)*mix(88,36,Math.abs(t)/17))
      const raw=Math.sin(a)*span
      const z=raw*(1.-(abraded?.26:.13)*(raw/59)**2)
      const x=Math.cos(a)*span-38
      const curl=(abraded?.0065:.0038)*raw*raw
      const y=curl+.0015*x*x+3*Math.sin(x*.074)+3.8*Math.sin(.93*t+.5)*r
        +r*rand(-1.65,1.95)+(ridge?.66:-.17)-.035*raw
      const tone=(1-.36*r**4)*fibre*rand(.86,1.12)
      row.push(m.vertex(x,y,z,ridge?0xb4986a:abraded?0x79543c:0x896746,tone,(x+38)/114,raw/114))
    }
    if(prev)m.strip(prev,row)
    prev=row
  }
  rind(m,[[-82,1,-6,1.56],[-76,1.65,-6,1.25],[-61,3.15,-4,1.19],
    [-43,4.5,-.28,1.33],[-36,2.32,0,1.26]],0x85603f,compact?4:7,rand)
  return m.finish()
}

function cone(compact,open){
  const m=piece(),rand=rng(open?4773:3166)
  const n=compact?8:12,count=open?46:59
  const points=Array.from({length:n},(_,i)=>{
    const ch=TAU*i/n,c=Math.cos(ch),s=Math.sin(ch)
    const d=.55+.45/(Math.abs(c)+Math.abs(s))
    return [d*c,d*s]
  })
  rind(m,[[-48,0,0,3.4],[-38,0,0,5.2],[-30,0,0,11],[-8,0,0,12],[23,0,0,9],[35,0,0,5],[43,0,0,1.6]],0x3a2417,10,rand)
  for(let i=0;i<count;i++){
    const t=(i+.55)/(count+.46)
    const a=i*2.39996323+rand(-.046,.046)
    const c=Math.cos(a),s=Math.sin(a)
    const reach=Math.sqrt(Math.max(0,1-(2*t-1)**2))
    // Dehiscence fans the thin, cupped scales away from the dark axis.
    // The two seed basins have long since emptied on the older cones.
    const broken=open&&(i===22||i===7||i===12||i===32)
    const r=rand(.93,1.041)*(open?43:34)*reach*(1.116-.309*t)+4
    const start=(t-.47)*61
    const x=109*t-52+rand(-1.72,1.72)
    const tip=rand(.913,1.09)*(open?10.92:10.51)*(reach+.219)
    const length=rand(.91,1.16)*(open?5.23:7.28)*(reach+.197)
    const centre=rand(.614,1.11)
    const hue=open?0x663220:0x6b422d
    const spot=rand()>.48?0xb4a48c:0x907460
    let prev
    const bands=compact?
      [[.07,.39,.23,.29,hue],[.64,.84,.54,.62,hue],[.87,1,.78,.84,hue],
        [.952,.99,.92,1.06,0x965125],[1,.24,.382,1.23,spot]]:
      [[.072,.39,.21,.24,hue],[.377,.721,.26,.31,0x42211a],[.637,.857,.41,.64,0x58311b],
        [.76,.926,.46,.813,0x925024],[.861,.981,.681,1.06,0x7a371c],[.926,1.,.937,1.23,0xb27849],
        [.958,.803,.816,1.02,0x966d49],[1,.273,.322,1.09,spot],[1.014,.174,.181,1.32,spot]]
    for(let k=0;k<bands.length;k++){
      const [depth,width,thick,shade,dye]=bands[k]
      const row=[]
      for(const [u,v] of points){
        const edge=u*tip*width
        const cap=v*length*thick
        const q=r*depth-cap*(t-.49)*.81-edge*edge/(r*1.93)+rand(-.59,.54)
        const h=mix(start,x,depth)+cap+.215*Math.abs(edge)-.038*edge+rand(-.45,.39)
        const tone=shade*centre*rand(.649,1.279)*(.85+.262*v)
        row.push(m.vertex(h,q*c-edge*s,q*s+edge*c,dye,tone,u,k/bands.length))
      }
      if(prev)m.strip(row,prev,true)
      else m.cap(row.slice().reverse(),m.vertex(start,0,0,0x342319,.32))
      prev=row
      if(broken&&depth>.55)break
    }
    const q=r*(broken?.71:1.03)+rand(.18,1.46)
    m.cap(prev,m.vertex(broken?mix(start,x,.68):x+.2,q*c,q*s,spot,rand(.48,1.16),0,1))
  }
  return m.finish()
}

export const species=[
  // Draw distance and size of the little contact penumbra in millimetres.
  ['petal',petal,0,7.3,10,8,.66],
  ['corolla',petal,1,8.9,21,21,.68],
  ['needle',needles,0,6.6,78,14,.9],
  ['split',needles,1,6.6,79,26,.91],
  ['stick',stick,0,11.1,108,49,.92],
  ['bract',plane,0,13.8,105,75,.89],
  ['curl',plane,1,13.8,105,75,.89],
  ['willow',willow,0,8.8,63,18,.86],
  ['cone',cone,0,17.7,110,95,.98],
  ['open',cone,1,17.7,110,95,.98],
  ['flute',petal,2,7.3,10,9,.63],
  ['torn',petal,3,7.3,10,9,.69]
]

export function specimens(compact=false,unseated=false){
  return species.map(([name,build,option,reach,width,depth,contact],i)=>{
    const form=build(compact,option)
    if(!unseated)seat(form,seats[compact?1:0][i])
    return {name,form,reach,width:width*.001,depth:depth*.001,contact}
  })
}
