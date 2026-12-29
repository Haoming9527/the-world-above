// The working plane is tangent to the cylinder at the release arc. x is
// spinward, y points to the shaft, and (0, R) is the spin axis in this plane.
// No cylindrical approximation is applied to the free or guided stroke.
import {R,OMEGA} from '../base/space.js'
import {BALL,BAR,LIFT,travel,carriageHeight} from './measure.js'

export const AIR=Object.freeze({density:1.198,viscosity:1.815e-5})
const {radius:a,mass:m,h:h0,landing:land}=BALL
const column=R-h0
const area=Math.PI*a*a,volume=4*area*a/3
const W=OMEGA
const step=1/120
export const along=(x,y)=>BALL.s+R*Math.atan2(x,R-y)
export const height=(x,y)=>R-Math.hypot(x,R-y)
// Ideal ballistic tangent in the inertial frame, transformed back to deck
// arc and height. This independent limit is also useful for calibration.
export function vacuum(t){
  const u=W*t
  return {s:BALL.s+R*(Math.atan(u)-u),h:R-column*Math.sqrt(1+u*u)}
}
// Morrison's 2013 sphere correlation, with the third term factored to
// avoid large negative powers on the first millisecond of the fall.
export function dragCoefficient(re){
  if(re<=0)return 0
  return 24/re+2.6*(re/5)/(1+(re/5)**1.52)
    +.411*(re/263000)**.06/(1+(re/263000)**8)+re**.8/461000
}

// One modest trajectory table serves every release. A four-stage solve
// includes the pressure gradient of the rotating air and relative drag.
// Position and velocity are retained together for sub-frame interpolation.
export function fall({density=AIR.density,viscosity=AIR.viscosity,cd=dragCoefficient}={}){
  const force=W*W*(1-density*volume/m)
  const rate=density*area/(2*m)
  const differential=([x,y,vx,vy])=>{
    const speed=Math.hypot(vx,vy)
    const f=rate*speed*cd(2*a*density*speed/viscosity)
    return [vx,vy,force*x+2*W*vy-f*vx,force*(y-R)-2*W*vx-f*vy]
  }
  const move=(r,v,dt)=>r.map((x,i)=>x+dt*v[i])
  const tick=(q,dt)=>{
    const a=differential(q),b=differential(move(q,a,.5*dt))
    const c=differential(move(q,b,.5*dt)),d=differential(move(q,c,dt))
    return q.map((x,i)=>x+dt*(a[i]+2*b[i]+2*c[i]+d[i])/6)
  }
  const path=[[0,h0,0,0]]
  let stop=0
  for(let k=0;k<360;k++){
    const q=path[k],p=tick(q,step)
    if(height(p[0],p[1])>land){path.push(p);continue}
    let lo=0,hi=step
    for(let i=0;i<33;i++){
      const mid=.5*(hi+lo),hit=tick(q,mid)
      if(height(hit[0],hit[1])>land)lo=mid
      else hi=mid
    }
    path.push(tick(q,hi))
    stop=k*step+hi
    break
  }
  if(!stop)throw Error('No contact in the plummet stroke')
  const [x,y,vx,vy]=path.at(-1)
  const v=Math.hypot(vx,vy),s=along(x,y)
  const energy=.5*m*v*v
  const released=.5*m*force*((R-land)**2-column**2)
  const hit={x,y,s,vx,vy,speed:v,energy,released,loss:released-energy,
    nx:-vx/v,ny:-vy/v,tilt:-Math.atan2(-vx,-vy)}
  const sample=(t,out={})=>{
    const k=Math.max(0,Math.min(path.length-2,Math.floor(t/step)))
    const q=path[k],p=path[k+1],dt=Math.min(step,stop-k*step)
    const u=Math.min(1,Math.max(0,(t-k*step)/dt))
    const f=u*u*(3-2*u),g=u*(u-1)*(u-1),h=u*u*(u-1)
    out.x=q[0]+(p[0]-q[0])*f+dt*(g*q[2]+h*p[2])
    out.y=q[1]+(p[1]-q[1])*f+dt*(g*q[3]+h*p[3])
    const df=6*u*(1-u)/dt,dg=(3*u-4)*u+1,dh=u*(3*u-2)
    out.vx=(p[0]-q[0])*df+dg*q[2]+dh*p[2]
    out.vy=(p[1]-q[1])*df+dg*q[3]+dh*p[3]
    return out
  }
  return {sample,hit,stop}
}
export const flight=fall()
export const STROKE=.630
export const arrest=2*STROKE/flight.hit.speed
// The hydraulic relief valve meters a near-constant deceleration. The
// lower catch holds before the accumulator brings the cradle back to datum.
export function compression(t){
  const d=t-flight.stop
  if(d<=0)return 0
  if(d<arrest){const u=d/arrest;return STROKE*u*(2-u)}
  return STROKE*(1-travel(d,.71,1.94))
}
export function mechanism(t,out={}){
  const {stop,hit}=flight
  const press=compression(t)
  out.saddleX=hit.x-press*hit.nx
  out.saddleY=hit.y-press*hit.ny
  out.rail=carriageHeight(t)
  out.magnetX=hit.x*(travel(t,.17,2.03)-travel(t,LIFT.top,LIFT.slide))
  // The field frame is perpendicular to the mast. A slight offset of the
  // upper axis reflects the cylinder's curvature between the two stations.
  out.magnetY=out.rail-(LIFT.release-h0)+(hit.y-land)*(LIFT.release-out.rail)/(LIFT.release-LIFT.rest)
  if(t<stop)flight.sample(t,out)
  else if(t<LIFT.raise){out.x=out.saddleX;out.y=out.saddleY}
  else{out.x=out.magnetX;out.y=out.magnetY}
  // A cam trips a spring-loaded hammer when the piston is near the
  // bottom. The tip speed at contact is BAR.speed. It retracts freely.
  const d=t-stop-BAR.delay
  const u=Math.min(1,Math.max(0,d<0?-d/.034:d/.079))
  out.hammerGap=BAR.speed*.034*(u-.5*u*u)
  return out
}
