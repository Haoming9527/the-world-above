import * as T from 'three'
import {add,group} from '../base/form.js'
import {patch,dye,V,tau} from './finishes.js'
import {LEDGE} from './structure.js'

const {PI,sin,cos,abs,max,min,exp,sqrt,hypot}=Math
const smooth=T.MathUtils.smoothstep
const bell=x=>exp(-x*x)
const centerX=-.172,centerZ=.368
const a=1.048,b=.29,r=.043

/** Distribute samples near the four pattern corners without adding edge loops in the middle. */
function stations(half,count){
  const u=[-half,-half+.006,-half+.016,-half+.030]
  for(let i=0;i<=count;i++)u.push((half-r)*(2*i/count-1))
  return [...u,half-.030,half-.016,half-.006,half]
}
function seamOrder(nx,ny){
  const ids=[]
  for(let i=0;i<nx;i++)ids.push([i,ny])
  for(let j=ny;j>0;j--)ids.push([nx,j])
  for(let i=nx;i>0;i--)ids.push([i,0])
  for(let j=0;j<ny;j++)ids.push([0,j])
  return ids
}
function rounded(u,v){
  const x=max(0,abs(u)-a+r)/r, z=max(0,abs(v)-b+r)/r
  const du=r*x*(1-sqrt(1-.5*z*z)), dv=r*z*(1-sqrt(1-.5*x*x))
  return [u-Math.sign(u)*du+centerX,v-Math.sign(v)*dv+centerZ]
}
function flange(parent,name,m,points,radius,color){
  const n=points.length
  const lengths=[0]
  for(let i=1;i<=n;i++)lengths.push(lengths[i-1]+points[i-1].distanceTo(points[i%n]))
  // Parallel-transport seam normals around the flattened pattern.
  const edge=points.map((p,i)=>{
    const t=points[(i+1)%n].clone().sub(points[(i+n-1)%n]).normalize()
    const normal=name==='Welt'?V(0,1,0):V(0,0,1)
    const x=t.clone().cross(normal).normalize()
    const y=x.clone().cross(t)
    return {p,x,y}
  })
  const seam=patch(n,6,(u,v,i)=>{
    const {p,x,y}=edge[i%n]
    const q=p.clone().addScaledVector(x,radius*cos(tau*v)).addScaledVector(y,radius*sin(tau*v))
    return [...q.toArray(),lengths[i],tau*radius*v]
  })
  add(parent,dye(seam,color),m,null,null,name)
}

export function seatHeight(x,z){
  const d=max(0,min(a-abs(x-centerX),b-abs(z-centerZ)))
  const crown=.0115*(1-exp(-d/.058))
  const low=.011*bell((x+.69)/.27)*bell((z-.39)/.15)
    +.0058*bell((x-.31)/.34)*bell((z-.354)/.16)
  const bolster=.006*bell((z-.152)/.079)
  const pillow=.0068*bell((x+.917)/.221)*bell((z-.333)/.094)
  const tuck=.0011*(sin(57*x+3.8*sin(7*x)-12*z)+.72*sin(91*x+19*z))*exp(-d/.043)
  return LEDGE+.111+crown-low-bolster-pillow+tuck
}

function pad(parent,m){
  const g=group(parent,'Compressed wool pad')
  const xs=stations(a,87), zs=stations(b,17)
  const nx=xs.length-1,nz=zs.length-1
  const point=(i,j)=>rounded(xs[i],zs[j])
  const cap=(top)=>patch(nx,nz,(u,v,i,j)=>{
    const [x,z]=point(i,j)
    return [x,top?seatHeight(x,z):LEDGE,z,x,-z]
  },top)
  const top=add(g,dye(cap(true)),m.wool,null,null,'Sitting surface')
  add(g,dye(cap(false)),m.wool,null,null,'Pad base')
  const path=seamOrder(nx,nz).map(([i,j])=>point(i,j))
  const count=path.length
  const lengths=[0]
  for(let k=1;k<=count;k++){
    const [x,z]=path[k%count],[x0,z0]=path[k-1]
    lengths.push(lengths[k-1]+hypot(x-x0,z-z0))
  }
  const section=[[0,0],[.016,.008],[.056,.014],[.11,.017],
    [.226,.0195],[.51,.0216],[.731,.021],[.855,.0195],
    [.907,.018],[.966,.013],[.995,.006],[1,0]]
  const outs=path.map(([x,z],i)=>{
    const [u,v]=path[(i+1)%count], [l,h]=path[(i+count-1)%count]
    const norm=hypot(u-l,v-h)
    return [-(v-h)/norm,(u-l)/norm]
  })
  const side=(i,f,dist)=>{
    const [x,z]=path[i%count],[dx,dz]=outs[i%count]
    const s=lengths[i]
    const squeeze=(.00131*sin(68*s+3*f+2*sin(24*s))+.00092*cos(111*s-2.6*f))
      *sin(PI*f)*(.37+.63*bell((f-.70)/.31))
    const width=dist+squeeze
    return [x+dx*width,LEDGE+f*(seatHeight(x,z)-LEDGE),z+dz*width]
  }
  const trim=patch(count,section.length-1,(u,v,i,j)=>[
    ...side(i,...section[j]),lengths[i],section[j][0]*.11
  ])
  add(g,dye(trim),m.wool,null,null,'Boxing')
  for(const row of [3,8]){
    const edge=path.map((p,i)=>V(...side(i,...section[row])))
    flange(g,'Welt',m.wool,edge,.00127,0xbdb6a8)
  }
  return top
}

/**
 * Orthographic support map made from the final triangles. Bilinear samples
 * would cut diagonally across the corrugations near the stitched corners.
 */
function support(mesh,axis){
  const isSeat=axis===1
  const n=32,bin=Array.from({length:n*n},()=>[])
  const {position}=mesh.geometry.attributes
  const {index}=mesh.geometry
  mesh.geometry.computeBoundingBox()
  const {min:lo,max:hi}=mesh.geometry.boundingBox
  const minor=isSeat?2:1
  const f=(x,a)=>Math.max(0,Math.min(n-1,Math.floor(n*(x-lo.getComponent(a))/(hi.getComponent(a)-lo.getComponent(a)))))
  for(let i=0;i<index.count;i+=3){
    const pts=[0,1,2].map(k=>{
      const j=index.getX(i+k)
      return [position.getX(j),position.getComponent(j,minor),position.getComponent(j,axis)]
    })
    const xs=pts.map(v=>f(v[0],0)),ys=pts.map(v=>f(v[1],minor))
    const [[a,b,c],[d,e,g],[h,l,m]]=pts
    const det=(e-l)*(a-h)+(h-d)*(b-l)
    if(abs(det)<1e-12)continue
    const test=(x,y)=>{
      const s=((e-l)*(x-h)+(h-d)*(y-l))/det
      const t=((l-b)*(x-h)+(a-h)*(y-l))/det
      if(s>=-1e-7&&t>=-1e-7&&s+t<=1.0000001)return c*s+g*t+(1-s-t)*m
      return -Infinity
    }
    for(let u=min(...xs);u<=max(...xs);u++)for(let v=min(...ys);v<=max(...ys);v++)bin[v*n+u].push(test)
  }
  return (x,y)=>{
    const tests=bin[n*f(y,minor)+f(x,0)]
    let h=-Infinity
    for(const test of tests)h=max(h,test(x,y))
    return h
  }
}

// Loose-fill cushions are built from matched front and rear panels. The two
// panels meet at the piping. Corners retain more fabric than the centre.
function cushion(parent,m,seat,{name,x,w,h,seed,front=false,fabric=m.wool}){
  const root=group(parent,name)
  const nx=front?42:46,ny=front?39:24
  const ox=front?0:x+.03, oy=front?0:seed*.104
  function profile(i,j){
    const u=i*2/nx-1, v=j/ny
    const sx=sin(PI*v)
    const sy=cos(PI*u*.5)
    const side=abs(u)**5
    const tuck=sin(8*u+seed*4)
    const belly=bell((v-.57)/.36)
    const taper=front?1-.032*belly:.932+.068*max(0,1-abs(2*v-1)**6)
    const x0=x+(w*.5-.004)*u*taper
      +.0026*sin(3.7*v+seed)*side+(front?-.092*(v-.235):.001*sin(seed+2*u))
    const seam=front ? .384-.194*v+.012*sin(u*3+v)+.041*u : .155-.059*v+.003*sin(u*4+seed)
    const rise=front ? .036 : .024
    const extra=(front ? .018 : .007)*side-.004*sin(u*4.13+seed)+(front ? u*.027 : 0)
    const height=v*(h+rise+extra)+.003*tuck*v**4
    const tension=front ? .111 : .080
    const loft=i===0||i===nx||j===0||j===ny?0:tension*max(0,sx)**.363*max(0,sy)**.211
    const bottom=bell((v-.073)/.112)
    const corners=bell((abs(u)-.831)/.203)
    const gather=sin(31*u+8*v+seed+3*sin(6.6*u+seed))+.48*cos(46*u+13*v)
    const edgeWave=cos(39*v+7*u+seed+2*cos(12*v+seed))
    const wrinkle=(.0049*bottom*gather+.0032*edgeWave*corners-.002*tuck*v**4)
    const crease=(front ? .0106 : .0038)*(
      bell((u+.61-.52*v-.12*v*v)/.058)*bell((v-.13)/.35)
      +.73*bell((u-.42+.16*sin(6*v))/.067)*bell((v-.11)/.27)
      +.62*bell((v-.74+.43*(u+.84))/.042)*bell((u+.83)/.24))
    const fold=(wrinkle-crease)*smooth(sx*sy,0,.26)
    // Broad contact where stuffing presses against the ledge or the pads
    // behind. The lower hem spreads onto the sag of the seat.
    const broad=max(0,height-rise)
    const yAt=z=>{
      const at=seat(x0,z)
      return (Number.isFinite(at)?at:seatHeight(x0,z))+broad+
        .00169*max(bell(v/.026),abs(u)**12)+.00039
    }
    let z0=seam-loft-fold*.32
    if(front) {
      // Squash the back of the loose pillow into the fixed cushion.
      for(let step=0;step<3;step++)z0=max(z0,front(x0,yAt(z0))+.00374)
    } else {
      z0=max(.04503+.020*smooth(v,.846,.962),z0)
    }
    const z1=max(z0,seam+loft+fold)
    const frontPoint=[x0,yAt(z1),z1]
    const backPoint=[x0,yAt(z0),z0]
    return {frontPoint,backPoint,u,v}
  }
  const samples=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)samples.push(profile(i,j))
  const position=(i,j)=>samples[j*(nx+1)+i]
  let face
  for(const reverse of [false,true]){
    const surf=patch(nx,ny,(u,v,i,j)=>{
      const {frontPoint,backPoint}=position(i,j)
      return [...(reverse?backPoint:frontPoint),ox+u*w,oy+v*(h+.05)]
    },reverse)
    dye(surf)
    const panel=add(root,surf,fabric,null,null,reverse?'Rear panel':'Facing')
    if(!reverse)face=panel
  }
  const points=seamOrder(nx,ny).map(([i,j])=>{
    const p=position(i,j)
    return V(...p.frontPoint).lerp(V(...p.backPoint),.5)
  })
  flange(root,'Rolled seam',fabric,points,.00163,front?0xead5ad:0xbcb8ad)
  return face
}

export function upholstery(parent,m){
  const g=group(parent,'Reading corner upholstery')
  const seat=support(pad(g,m),1)
  const back=cushion(g,m,seat,{name:'Window bolster',x:-.711,w:1.064,h:.327,seed:2})
  cushion(g,m,seat,{name:'Table bolster',x:.360,w:1.064,h:.313,seed:5})
  cushion(g,m,seat,{name:'Saffron ticking',x:-.944,w:.453,h:.394,seed:9,
    front:support(back,2),fabric:m.linen})
}
