import {test} from 'node:test'
import assert from 'node:assert/strict'
import {R,OMEGA as w} from '../src/base/space.js'
import {BALL as b,BAR,LIFT,CYCLE,carriageHeight} from '../src/plummet/measure.js'
import {AIR,fall,flight,along,height,vacuum,STROKE,arrest,mechanism,dragCoefficient} from '../src/plummet/dynamics.js'
import {regulator} from '../src/plummet/clock.js'
const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' differs from '+b)

test('vacuum limit follows the exact inertial tangent on a rotating cylinder',()=>{
  const free=fall({density:0})
  for(let j=0;j<=321;j++){
    const t=j*free.stop/321,p=free.sample(t),ref=vacuum(t)
    close(along(p.x,p.y),ref.s,1e-8)
    close(height(p.x,p.y),ref.h,1e-8)
  }
  close(free.hit.loss,0,1e-6)
  close(free.stop,Math.sqrt(((R-b.landing)/(R-b.h))**2-1)/w)
})

test('independent inertial-frame integration reproduces the drag and energy budget',()=>{
  const rho=AIR.density,area=Math.PI*b.radius*b.radius
  const buoyancy=-4/3*area*b.radius*rho*w*w/b.mass
  const coast=(x,y,u,v)=>{
    // Air rotates with the hull while the test coordinates stay inertial.
    const dx=u+w*y,dy=v-w*x
    const speed=Math.hypot(dx,dy),res=rho*(2*b.radius)*speed/AIR.viscosity
    const drag=.5*rho*area*dragCoefficient(res)*speed
    return [buoyancy*x-drag*dx/b.mass,buoyancy*y-drag*dy/b.mass,drag*speed*speed]
  }
  let x=0,y=b.h-R,u=-w*y,v=0,spent=0
  const n=12763,dt=flight.stop/n
  for(let i=0;i<n;i++){
    const [a,c]=coast(x,y,u,v)
    const q=u+a*dt*.5,r=v+c*dt*.5
    const [ax,ay,loss]=coast(x+u*dt*.5,y+v*dt*.5,q,r)
    x+=q*dt;y+=r*dt;u+=ax*dt;v+=ay*dt
    spent+=loss*dt
    if(i%73===0||i===n-1){
      const t=(i+1)*dt,p=flight.sample(t)
      const sin=Math.sin(w*t),cos=Math.cos(w*t)
      close(x*cos+y*sin,p.x,1e-7)
      close(R+y*cos-x*sin,p.y,1e-7)
      close((u+w*y)*cos+(v-w*x)*sin,p.vx,1e-6)
      close((v-w*x)*cos-(u+w*y)*sin,p.vy,1e-6)
    }
  }
  close(spent,flight.hit.loss,2e-5)
  assert.ok(spent>0&&spent<.02*flight.hit.energy)
  close(flight.hit.s,b.s-.984,.001)
  close(flight.stop,1.704,.0005)
  // Surface polish affects the drag crisis. Neither extreme moves the
  // sphere out of the entrance to the inclined catch.
  for(const c of [.12,.58]){
    const bracket=fall({cd:()=>c})
    close(bracket.hit.x,flight.hit.x,.004)
  }
})

test('capture, compression, pickup, hoist and traverse stay in contact',()=>{
  const {hit,stop}=flight
  close(hit.nx*hit.vy-hit.ny*hit.vx,0)
  const at=mechanism(stop)
  close(at.saddleX,hit.x)
  close(at.saddleY,hit.y)
  close(mechanism(stop+BAR.delay).hammerGap,0)
  close(mechanism(stop+BAR.delay-1e-7).hammerGap/1e-7,BAR.speed,1e-4)
  close(mechanism(stop+arrest).y,hit.y-hit.ny*STROKE)
  const force=b.mass*(hit.speed/arrest+w*w*(R-b.landing)*hit.ny)
  assert.ok(force>2600&&force<2700)
  let p=mechanism(0),peak=0
  for(let k=1;k<40000;k++){
    const t=k/1000,next=mechanism(t)
    peak=Math.max(peak,Math.hypot(next.x-p.x,next.y-p.y)*1000)
    assert.ok(next.y>=hit.y-STROKE&&next.y<=b.h+.000001)
    if(t>=stop&&t<=LIFT.raise){
      close(next.x,next.saddleX)
      close(next.y,next.saddleY)
    }
    if(t>=LIFT.raise){
      close(next.x,next.magnetX)
      close(next.y,next.magnetY)
    }
    if(t>LIFT.lower&&t<LIFT.bottom)assert.ok(carriageHeight(t)<=p.rail)
    if(t>LIFT.raise&&t<LIFT.top)assert.ok(carriageHeight(t)>=p.rail)
    p=next
  }
  close(peak,hit.speed,.016)
  close(p.x,0)
  close(p.y,b.h)
  close(mechanism(LIFT.bottom).magnetY,hit.y)
  close(mechanism(LIFT.bottom).magnetX,hit.x)
})

test('one release and strike per cycle regardless of render cadence',()=>{
  for(const dt of [1/30,1/60,.173,1.9,72.6]){
    const events=[]
    const clock=regulator(()=>events.push('release'),()=>events.push('strike'))
    assert.ok(clock.available)
    assert.ok(clock.call())
    assert.ok(!clock.call()&&clock.warning)
    let total=CYCLE.arm+181.9
    while(total>1e-10){
      const step=Math.min(total,dt)
      clock.advance(step);total-=step
    }
    assert.deepEqual(events,Array(4).fill(['release','strike']).flat())
    close(clock.time,1.9)
    assert.equal(clock.call(),false)
    clock.advance(32)
    assert.ok(clock.call())
  }
})
