import {mix,smooth} from '../base/space.js'
import {S,H,Z,directions,tau,pi,half} from './forge.js'
import {plate} from './labels.js'
import {clusters} from './understory.js'

const radius=7.216,mid=2.018
const r0=radius-.013,lip=1.66
const stoneName='The Falling Minute'
const polar=(a,r,y=0)=>[r*Math.sin(a),y,mid+r*Math.cos(a)]
const upper=[0,1,0]
const base=(x,z)=>{
  const rim=Math.hypot(x,z-mid)-radius
  const walk=Math.min(Math.abs(z),z<0?Math.abs(x):20)-lip
  return -.044*smooth(0,.52,Math.min(rim,walk))
}

function connections(k){
  // A fan between a true annulus and a square site. Three straight
  // approach strips keep the trail width and UV projection across all
  // joints. The remainder falls a little toward soft ground.
  const p=k.p
  k.app.ward.access.rect(S-10,S+10,Z-10,Z+10,
    (s,z)=>H+base(s-S,z-Z),stoneName,'grass',6)
  k.app.ward.access.rect(S-radius,S+radius,Z+mid-radius,Z+mid+radius,
    (s,z)=>(s-S)**2+(z-Z-mid)**2<=radius**2?H:NaN,stoneName,'tile',7)
  for(let i=0;i<4;i++){
    const side=Math.sin(half*i),end=Math.cos(half*i)
    const corner=t=>Math.atan2(side*10+end*t,end*10-side*t-mid)
    const width=t=>Math.atan2(side*Math.sqrt(radius**2-(t+mid*side)**2)+end*(t+mid*side),
      end*Math.sqrt(radius**2-(t+mid*side)**2)-side*(t+mid*side))
    const arc=(a,b,u)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u
    const outside=i===0?[[-10,10]]:[[-10,-lip],[-lip,-1.499],[-1.499,1.499],[1.499,lip],[lip,10]]
    for(const [a,b] of outside){
      const path=i!==0&&a>=-lip&&b<=lip
      const lane=path&&b-a>1
      const stone=lane?p.aggregate:path?p.earth:p.soil
      const nu=Math.ceil((b-a)/.196),nv=path?8:9
      k.grid(stone,nu,nv,(u,v)=>{
        const t=mix(a,b,u)
        const angle=path?width(t):arc(a===-10?corner(a):width(a),b===10?corner(b):width(b),u)
        const x=mix(Math.sin(angle)*r0,10*side+end*t,v)
        const z=mix(mid+Math.cos(angle)*r0,10*end-side*t,v)
        const y=base(x,z)-.002*(1-smooth(0,.045,v))
        const uv=i===2?[z+Z+.176,x+S-.713]:[side*(S+x)+.176,-side*(z+Z)-.713]
        return [[x,y,z],upper,path?uv:[x,z],path?(lane?.993:1.045):.846]
      },{flip:true,xs:2,ys:2})
    }
    k.quad(p.soil,[10*(side-end),0,10*(end+side)],
      [10*(side+end),0,10*(end-side)],[10*(side+end),-.133,10*(end-side)],
      [10*(side-end),-.133,10*(end+side)],{
        step:.35,contour:([x,y,z],n,t)=>[[x,y+base(x,z),z],n,t],tone:.75
      })
  }
}
function inlay(k,m,r0,r1,h,seg=128,start=0,extent=tau,tone=1){
  k.grid(m,seg,1,(u,v)=>{
    const a=start+extent*u
    const p=polar(a,mix(r0,r1,v),h)
    return [p,upper,[u*extent*r1,v*(r1-r0)]]
  },{flip:true,tone,xs:2})
}
function paving(k){
  const p=k.p
  const under=radius-.005
  k.grid(p.seal,192,17,(u,v)=>{
    const q=polar(tau*u,under*v,-.0036)
    return [q,upper,[q[0],q[2]],.576]
  },{flip:true,xs:2,ys:3})
  const seams=[.368,.786,1.294,1.878,2.396,2.982,3.506,4.029,4.602,5.108,5.627,6.205,6.743,7.027,radius]
  const counts=[8,12,16,22,22,28,32,32,39,42,46,48,75,64]
  for(let j=1;j<seams.length;j++){
    const n=counts[j-1],pitch=tau/n,start=pitch*(j%2?.05:.568)
    const a=seams[j-1]+.003,b=seams[j]-.003
    const h=j===seams.length-1?.0018:0
    const stone=j===13?p.ash:j===12?p.slate:j===1?p.sand:p.slate
    const avg=.5*(a+b),subdiv=Math.ceil(b*pitch/.238)
    for(let i=0;i<n;i++){
      const theta=start+pitch*i
      const repl=(j===10&&i===14)||(j===12&&i===41)||(j===5&&i===6)
      const g=k.rng(-12,13),f=k.rng(-3,8),tone=k.rng(.924,1.084)*(repl?.632:1)
      const c=Math.cos(theta),s=Math.sin(theta)
      k.grid(repl?p.ash:stone,subdiv,2,(u,v)=>{
        const r=mix(a,b,v)
        const angle=theta+u*pitch+(.5-u)*.006/avg
        const [x,y,z]=polar(angle,r,h)
        const value=.968+.032*(.86+.14*Math.sin(r+angle*12))
        return [[x,y,z],upper,[x*c-z*s+g,z*c+x*s+f],value]
      },{flip:true,tone,xs:2,ys:2})
    }
  }
  // Two unbroken bands are the retained tank seats. The plugged recesses
  // coincide with the former bolt circle rather than a decorative texture.
  for(const rr of [1.294,5.627,6.743]){
    inlay(k,p.oil,rr-.025,rr+.024,.0009)
    inlay(k,p.bronze,rr-.018,rr+.018,.0017)
  }
  k.detail(1,()=>{
    for(let i=0;i<60;i++){
      const a=i*tau/60
      const [x,,z]=polar(a,6.91)
      k.pin(p.oil,x,.001,z,.026,.004,{seg:10})
      k.pin(i%5?p.warm:p.gold,x,.0031,z,.017,.003,{seg:6})
      inlay(k,i%5?p.bronze:p.gold,1.311,i%5?1.38:1.511,.0013,1,a-.005,.01)
    }
  })
  inlay(k,p.bronze,0,.367,.002,52)
  inlay(k,p.patina,.039,.332,.0034,52)
  inlay(k,p.gold,.089,.103,.0047,40)
  for(const s of directions){
    k.quad(p.worn,[.037*s,.005,mid-.041*s],[.037*s,.005,mid+.041*s],
      [.306*s,.005,mid+.003*s],[.306*s,.005,mid-.003*s])
  }
}

function bench(k,x,z,yaw,occupant=false){
  const p=k.p
  k.frame(x,0,z,yaw,()=>{
    k.port(0,0,2.704,.603,.888)
    // One-sided sculpted castings support the slats and the paired loops.
    for(const s of directions){
      k.rim(p.basalt,s*.927,.132,-.014,.329,.279,.464,.013)
      k.rim(p.cast,s*.927,.254,-.018,.339,.045,.482,.009)
      k.rim(p.oxide,s*.927,.326,-.006,.118,.098,.523,.006)
      k.line(p.oxide,[s*.927,.304,-.16],[s*.927,.811,-.33],.073,.065)
      k.rim(p.bronze,s*.927,.806,-.331,.081,.034,.074,.006)
      k.detail(1,()=>{
        const a=s*1.088
        k.tube(p.bronze,[[a,.348,-.194],[a,.495,-.181],[a,.632,-.137],[a,.646,.033],
          [a,.627,.176],[a,.568,.21],[a,.353,.214]],.017,{seg:10,segs:21})
        k.rim(p.wood,a,.666,.05,.062,.035,.231,.011,{tone:1.22,swap:true})
        k.box(p.oxide,s*1.041,.353,-.001,.227,.046,.49)
      })
    }
    for(let i=0;i<6;i++){
      const z=-.1885+.083*i
      k.rim(p.wood,0,.413,z,2.691,.071,.075,.007,{swap:true,tone:k.rng(.885,1.16),u:i*.421})
    }
    for(let i=0;i<3;i++){
      k.set(0,.579+.093*i,-.216-.03*i,-.318,0,0,()=>{
        k.rim(p.wood,0,0,0,2.673,.083,.052,.005,{swap:true,tone:k.rng(.937,1.19),v:i*.51})
        k.detail(2,()=>{
          for(const s of directions)k.rod(p.oil,[s*.927,0,.014],[s*.927,0,.028],.008,{seg:8})
        })
      })
    }
    // A shielded slot below the front arris leaves the seat itself dark.
    k.box(p.dark,0,.354,.188,1.704,.03,.071)
    k.box(p.light,0,.338,.188,1.646,.006,.048,{faces:32,step:.198})
    if(occupant)k.seat(.263,-.009,-.156,true)
  })
}
function footings(k){
  const p=k.p
  // Horizontal reading height works from a chair and standing.
  const x=2.326,z=3.636,yaw=-.336
  k.frame(x,0,z,yaw,()=>{
    k.port(0,0,1.062,.518,1.62)
    k.rim(p.basalt,0,.058,0,1.04,.139,.478,.012)
    k.rim(p.dark,0,.138,0,.857,.028,.249,.004)
    for(const s of directions){
      k.line(p.oxide,[s*.293,.146,.001],[s*.26,1.388,.01],.095,.118)
      k.box(p.warm,s*.266,.824,-.044,.056,.211,.014)
    }
    k.set(0,1.169,-.123,.231,0,0,()=>{
      k.rim(p.oxide,0,0,.026,1.046,.681,.076,.016)
      k.rim(p.patina,0,0,-.008,.999,.616,.023,.005)
      plate(k,'story',0,0,-.035,.978,{nails:57,r:.0094})
      k.rim(p.bronze,0,.337,-.027,1.055,.029,.142,.004)
      k.box(p.light,0,.314,-.069,.872,.008,.048,{faces:32,step:.132})
      const target=k.point(0,0,-.035),eye=k.point(0,0,-1.026)
      const up=k.point(0,1,-.035).sub(target).normalize()
      k.app.actions.add({id:'plummet-history',point:target,radius:.384,reach:2.27,fixed:true,
        enabled:user=>user.p.z<Z+z-.12,
        label:'Read the brass plaque',
        inspect:{eye,target,up,vertical:37,horizontal:56.4,back:'Step back'}})
    })
  })
  k.aim('story',x+.426,z-1.534,x,1.18,z-.172)
}
function floorLitter(k){
  const p=k.p
  // Cones, small twigs and needles gather at the outside of the iron ring.
  // No scattering in the swept approaches or on the visitor's mark.
  k.detail(2,()=>{
    const dry=p.solid(0x805032,.82),amber=p.solid(0xac814a,.87)
    for(let i=0;i<408;i++){
      const t=k.rng(0,tau)
      const r=k.rng(6.917,8.054)
      const [x,,z]=polar(t,r)
      const h=base(x,z)+.0028
      if(Math.abs(z)<1.69||Math.abs(x)<1.75)continue
      const a=k.rng(-pi,pi)
      k.frame(x,h,z,a,()=>{
        if(i%51===0){
          k.tube(dry,[[0,0,0],[-.042,.003,.127],[-.075,.003,.201],[-.089,.012,.343]],.0042,{segs:7,seg:5})
          k.rod(dry,[-.072,.003,.199],[-.169,.011,.253],.0033,{seg:5})
        }
        if(i%27===0){
          k.orb(dry,0,.019,0,[.023,.021,.047],{seg:8,rows:5})
          for(let j=0;j<23;j++){
            const a=j*2.4,l=.021*Math.sin((j+1)*pi/25)
            k.orb(j%4===0?amber:dry,l*Math.cos(a),.02+l*Math.sin(a),.0032*j-.034,
              [.008,.005,.012],{seg:5,rows:3,rot:[0,.35,a]})
          }
        }
        for(let j=0;j<2;j++){
          const w=k.rng(.006,.026),l=k.rng(.041,.104)
          const d=j===0?w:-w
          k.quad(i%3===0?amber:dry,[-.0009,0,0],[d,.0021,l],[d+.0008,.0021,l],[.001,0,0])
        }
      })
    }
  })
  clusters(k,{radius,mid,base})
}
export function court(k){
  connections(k)
  paving(k)
  bench(k,-4.085,-3.061,.714,true)
  bench(k,5.544,3.594,-1.312)
  footings(k)
  floorLitter(k)
  k.aim('approach',0,-27,0,7.501,6.1)
  k.aim('entry',-.173,-9.737,-.046,7.402,6.1)
  k.aim('court',-3.425,-1.278,0,4.54,6.1)
  k.aim('east',10,0,.27,4.908,6.1)
  k.aim('walk',13.77,0,.27,6.66,6.1)
  k.aim('west',-12.84,0,.27,6.86,6.1)
  k.aim('saddle',-.953,3.137,-.344,1.421,6.05)
  k.aim('bar',-1.32,3.93,-1.21,1.23,5.91)
  k.aim('crown',3.11,1.757,-.15,15.29,6.25,1.62,12.936)
}
