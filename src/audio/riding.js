// The rider hears a nearby machine as well as the cyclists passing on the
// street. All cues use the existing buses, voice pool and visibility fade.
import { RIM, clamp, frame, pressure, ramp, relative } from './acoustics.js'
import { surfaceAt, at } from './sites.js'
import { primeCycles } from './cyclists.js'

const tau=2*Math.PI, rate=24000
const wheel=.35, teeth=50, ratchet=24

// A point on the frame, in the local basis used by the wheelbase midpoint.
// The Y-up rim tangent turns with the cylinder, including across its seam.
export function bikePoint({p,yaw,pitch=0,lean=0},side,height,z) {
  const x=side*Math.cos(lean)-height*Math.sin(lean)
  const y=side*Math.sin(lean)+height*Math.cos(lean)
  const h=y*Math.cos(pitch)-z*Math.sin(pitch)
  const back=z*Math.cos(pitch)+y*Math.sin(pitch)
  const right=x*Math.cos(yaw)+back*Math.sin(yaw)
  const arc=p.x/RIM
  const pos=at(p.x,p.y,p.z+back*Math.cos(yaw)-x*Math.sin(yaw))
  pos.x+=right*Math.cos(arc)-h*Math.sin(arc)
  pos.y+=right*Math.sin(arc)+h*Math.cos(arc)
  return pos
}

// The bell is on the left of the stem. Rotate the cap about the raked
// steering axis through the headset before applying the bicycle pose.
export function bellPoint(bike) {
  const a=bike.steer||0, c=Math.cos(a), s=Math.sin(a)
  const u=1/Math.hypot(1,.364), v=.364*u
  const x=-.133,y=1.085-.742,z=.167-.168,d=y*u+z*v
  return bikePoint(bike,x*c+(u*z-v*y)*s,
    .742+y*c+v*x*s+u*d*(1-c),.168-.57+z*c-u*x*s+v*d*(1-c))
}

// Short damped modes. A recurrence avoids a trig call for each sample.
function tap(data,start,hz,decay,level) {
  const a=tau*hz/rate, k=Math.exp(-1/(decay*rate))
  const w=2*k*Math.cos(a),q=k*k,end=Math.min(data.length,start+Math.ceil(7*decay*rate))
  let prev=0,old=-level*Math.sin(a)
  for(let i=start;i<end;i++){
    const next=w*prev-q*old
    old=prev
    prev=next
    data[i]+=next
  }
}

function bell() {
  const pcm=new Float32Array(rate*2)
  // The split pair beats slowly as the higher modes die away. The tiny
  // mechanical knock before the strike separates this from the lift chime.
  tap(pcm,0,517,.005,.16)
  tap(pcm,57,1190,.004,.072)
  const hit=238
  tap(pcm,hit,2128,.269,.234)
  tap(pcm,hit,2134,.232,.136)
  tap(pcm,hit,3548,.12,.122)
  tap(pcm,hit,4781,.068,.079)
  tap(pcm,hit,7463,.031,.053)
  tap(pcm,hit+21,1337,.014,.137)
  return pcm
}

function landing() {
  const pcm=new Float32Array(7680)
  for(const i of [0,662]) {
    const level=i?.61:1
    tap(pcm,i,82,.033,.42*level)
    tap(pcm,i,183,.026,.27*level)
    tap(pcm,i,376,.016,.172*level)
    tap(pcm,i+106,781,.022,.065*level)
  }
  tap(pcm,1210,1685,.012,.051)
  tap(pcm,1430,2850,.006,.064)
  return pcm
}

function noise(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
}

function clicks(spacing,count,driven=false) {
  const pcm=new Float32Array(spacing*count)
  const rnd=noise(13742+count)
  for(let i=0;i<count;i++){
    const at=i*spacing+Math.round(6+5*rnd())
    const level=.75+.22*rnd()+.09*Math.sin(tau*i/count)
    const f=1+.042*rnd()
    // A chain roller seats, then the adjacent plate rings. The two
    // freehub registers keep the clicks short even when rolling slowly.
    tap(pcm,at,(driven?811:1632)*f,.0019,.268*level)
    tap(pcm,at,(driven?2320:3793)*f,.00112,.34*level)
    tap(pcm,at+17,(driven?3290:862)*f,.00214,.155*level)
    tap(pcm,at+31,5442*f,.00066,.119*level)
  }
  return pcm
}

function friction(kind) {
  const pcm=new Float32Array(kind==='wind'?32000:24000)
  const rnd=noise(pcm.length+kind.length)
  const overlap=1800
  let fast=0,slow=0,deep=0,envelope=0,tone=0
  for(let i=-overlap;i<pcm.length;i++) {
    const w=rnd()
    fast+=.68*(w-fast)
    slow+=.115*(fast-slow)
    deep+=.021*(slow-deep)
    let y
    if(kind==='wind') {
      envelope+=.00068*(w-envelope)
      y=((slow-deep)+.115*(fast-slow))*(.68+3.1*envelope)
    } else if(kind==='grit') {
      envelope=rnd()>.987?.44+.29*rnd():envelope*.96
      y=(fast-slow)*envelope+.14*(slow-deep)
    } else {
      // Light rim friction. A slight irregular modulation keeps the
      // intermittent pad resonance below the level of a sustained squeal.
      envelope+=.0031*(w-envelope)
      tone+=tau*(1217+291*envelope)/rate
      y=.253*(fast-slow)+Math.sin(tone)*(.029+Math.max(0,envelope)*2.52)
    }
    if(i<0)pcm[i+pcm.length]=y
    else if(i<pcm.length-overlap)pcm[i]=y
    else {
      const phase=(i-pcm.length+overlap)*Math.PI/(2*overlap)
      pcm[i]=y*Math.sin(phase)+pcm[i]*Math.cos(phase)
    }
  }
  return pcm
}

// A sealed board joint makes a short thump at the leading contact.
// Varying the loop rate, instead of testing a sine in the render loop,
// keeps the seam rhythm intact when several boards pass within one frame.
function seams() {
  const pcm=new Float32Array(8000)
  const rnd=noise(31851)
  for(let i=0;i<8;i++) {
    const hit=i*1000+Math.round(22+19*rnd())
    const g=.6+.36*rnd()
    tap(pcm,hit,263,.006,.42*g)
    tap(pcm,hit,738,.003,.25*g)
    tap(pcm,hit+46,1161,.002,.18*g)
  }
  return pcm
}

const generators={
  cycleBell:bell, cycleLand:landing, cycleJoint:seams,
  cycleChain:()=>clicks(400,120,true),
  cyclePawl:()=>clicks(375,48),
  cycleCreep:()=>clicks(1500,24),
  cycleWind:()=>friction('wind'),
  cycleGrit:()=>friction('grit'),
  cycleBrake:()=>friction('brake')
}

function prepare(ctx,mix,id) {
  if(mix.ready(id)||ctx.state==='closed')return
  const pcm=generators[id]()
  const buffer=ctx.createBuffer(1,pcm.length,rate)
  buffer.getChannelData(0).set(pcm)
  mix.install({[id]:{buffer,offset:0,duration:buffer.duration,
    loop:id!=='cycleBell'&&id!=='cycleLand',gain:1,generated:true}})
}

// gain, high-frequency limit, grit pressure, seam pitch in metres
const surfaces={
  concrete:[.177,5790,.011,0],tile:[.164,6130,.009,.62],
  gravel:[.221,6340,.185,0],grass:[.187,2090,.094,0],
  wood:[.182,3170,.018,.31],deck:[.205,3750,.032,.19],
  metal:[.213,7950,.061,.13],rubber:[.128,1530,0,0],wade:[.187,3640,.16,0]
}

export function createRidingAudio(ctx,mix) {
  let live=false,primed=false
  // These transients last a single simulation frame. Capture them before
  // the normal field update is decimated to the browser control rate.
  function events(state) {
    const {bike,bikeEvent}=state
    if(!bike||!bikeEvent)return
    const view=frame(state)
    if(bikeEvent.ring) {
      prepare(ctx,mix,'cycleBell')
      mix.once(view,'cycleBell',.31,{position:bellPoint(bike),wet:true,radius:2,
        move:point=>Object.assign(point,bellPoint(bike))})
    }
    if(bikeEvent.impact>.25) {
      prepare(ctx,mix,'cycleLand')
      mix.once(view,'cycleLand',.216*ramp(.2,2.68,bikeEvent.impact),{
        position:bikePoint(bike,0,.055,0),wet:true,radius:2.6,
        hz:state.surface==='grass'?1940:5860})
    }
  }
  function update(view,state,now) {
    const b=state.bike
    // Most mounts leave time before the first metre of movement. Share
    // the existing tyre PCM with passing cyclists whenever it is ready.
    if(b&&!primed&&globalThis.requestIdleCallback) {
      primed=true
      globalThis.requestIdleCallback(()=>primeCycles(ctx,mix),{timeout:384})
    }
    if(!b||Math.abs(b.speed)<.046) {
      if(live)for(const id of ['cycleTyre','cycleGrit','cycleJoint','cyclePawl','cycleCreep',
          'cycleChain','cycleBrake','cycleLeft','cycleRight'])
        mix.set(now,id,'point',0,0,0,1,.022)
      live=false
      return
    }
    live=true
    const speed=Math.abs(b.speed), v=clamp(speed/10,0,1.42)
    const patch=bikePoint(b,0,.038,-.14)
    const floor=surfaceAt({position:patch,place:state.place},state.surface)
    const [trim,hz,grit,spacing]=surfaces[floor]||surfaces.concrete
    const tread=relative(view,patch)
    const hub=relative(view,bikePoint(b,.053,.35,.57))
    const speedGain=ramp(.04,.58,speed)*Math.sqrt(v)
    const ground=b.grounded?speedGain*pressure(tread.distance,2.48):0
    const rear=speedGain*pressure(hub.distance,2.12)
    if(ground)primeCycles(ctx,mix)
    mix.set(now,'cycleTyre','point',ground*trim,tread,hz*(.62+.64*v),
      .517+v*.878,.033,-1.3,'tread')
    const point=(name,gain,rel,cutoff,ratio,lag)=>{
      if(gain>.00017)prepare(ctx,mix,name)
      mix.set(now,name,'point',gain,rel,cutoff,ratio,lag)
    }
    point('cycleGrit',grit*ground,tread,hz,.65+.671*v,.04)
    point('cycleJoint',spacing?ground*.086:0,tread,hz,spacing?speed/(spacing*24):1,.019)
    // The driven pulley rotates 50/22 times as fast as the crank.
    // Overrunning the drive makes the ratchet audible even on a descent.
    const cadence=b.pedalling?Math.abs(b.cadence||0):0
    const free=Math.max(0,speed/wheel-cadence*teeth/22)*ratchet/tau
    const ratchetLevel=rear*.331*ramp(.7,5,free)
    const fast=ramp(20,34,free)
    point('cycleCreep',ratchetLevel*(1-fast),hub,8290,free/16,.019)
    point('cyclePawl',ratchetLevel*fast,hub,8690,free/64,.019)
    const drive=relative(view,bikePoint(b,.052,.292,.12))
    const force=1+.216*Math.cos(2*b.crank-.47)
    point('cycleChain',speedGain*.226*force*pressure(drive.distance,2.34)*ramp(0,1.6,cadence),
      drive,7600,cadence*teeth/(tau*60),.021)
    point('cycleBrake',b.braking?speedGain*.126*pressure(tread.distance,2.07):0,
      tread,3410+v*2860,.877+.302*v,.015)
    // Two independent phases create a near-ear wash. Moving the camera
    // behind the rider puts the observer out of the head slipstream.
    const air=.084*v*v*pressure(tread.distance,2.37)
    if(air>.00017)prepare(ctx,mix,'cycleWind')
    for(const side of [-1,1])mix.set(now,side<0?'cycleLeft':'cycleRight','room',air,
      side*.78,642+v*2180,.73+.354*v,.14,side<0?-1.217:-.218,'cycleWind')
  }
  return {events,update}
}
