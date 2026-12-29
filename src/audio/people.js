import { RIM, clamp, ramp, relative } from './acoustics.js'
import { at,SPINDLE,surfaceAt } from './sites.js'

// In the decoded walk clips, phase zero is the left heel contact and
// phase one half the right. These are the centers of the sole patches,
// fitted across all eight residents. The patch stays planted as the
// ankle advances. Carry the remaining fraction of the stride into the
// emission position only, then leave the contact fixed on the paving.
export function footfall(person,number,remaining) {
  const {actor:a,look}=person
  const across=number%2===0?.071:-.071
  const along=look.stride*.214+remaining
  const forward=Math.sin(a.yaw||0),right=Math.cos(a.yaw||0)
  return at(a.s+forward*along+right*across,a.h+.018,a.z+right*along-forward*across)
}

// Offset of the first substantial transient in each decoded paving cue.
// Predict only as far ahead as the next impact. A discontinuity never
// sounds the contacts that occurred while an actor was out of range.
export const transient=[.052,.054,.005,.048,.045,.055,.004]
const circuit=2*Math.PI*RIM
const range=8
const leading={concrete:transient,
  deck:[.036,.012,.040,.051,.042,.045,.049],
  metal:[.063,.062,.008,.053,.002,.064,.061],
  tile:[.046,.041,.048,.037,.046,.031,.038],
  grass:[.101,.096,.092,.067,.049,.097,.006]}

// Classify the shoe position, even when the listener is on a different
// surface. The two garden circuits share the same trail through the
// clock court, with a circular patch of stone between the paths.
export function paving(p,name) {
  const {z}=p
  if(z<=-132&&z>=-332) {
    const s=RIM*Math.atan2(p.x,RIM-p.y)
    if(Math.abs(s-SPINDLE)<2.82)
      return surfaceAt({position:p,place:'Spindle Bridge'},'deck')
  }
  if(z>66&&(name==='Pine path'||name==='Lower garden')) {
    const s=RIM*Math.atan2(p.x,RIM-p.y)
    if(Math.hypot(s+134,z-114.018)<7.216)return 'tile'
    if(name==='Pine path'||s< -110||z>99.128)return 'grass'
  }
  if(name==='Hollow'&&z>124.2)return 'grass'
  if(name==='Lido'&&z> -16&&RIM*Math.atan2(p.x,RIM-p.y)>115)return 'tile'
  return 'concrete'
}

export function createNeighbors(mix,rand,latency=0) {
  const heel=new WeakMap()
  let bench,nextRustle,seat,settled,shifted
  const output=clamp(latency||0,0,.05)

  function steps(person,view,t,d2) {
    const {actor:a,look}=person
    const stride=look.stride
    const phase=2*(a.travel/stride+look.phase)
    const row=heel.get(a)
    if (row && t===row.t) return
    if (!row || t<row.t || t-row.t>.206 || a.travel<row.travel ||
      a.travel-row.travel>(t-row.t)*3.43+.009) {
      heel.set(a,{t,travel:a.travel,issued:Math.floor(phase),last:-1})
      return
    }
    const speed=(a.travel-row.travel)/(t-row.t)
    row.t=t
    row.travel=a.travel
    if (a.walk<.35) {
      row.issued=Math.max(row.issued,Math.floor(phase))
      return
    }
    const number=row.issued+1
    const remaining=(number-phase)*stride*.5
    if (speed<.16 || remaining>speed*.109) return
    row.issued=Math.max(number,Math.floor(phase))
    if (remaining < -speed*.073) return
    const proximity=1-ramp(3.16,range,Math.sqrt(d2))
    const strength=proximity*ramp(.16,1.09,speed)*a.walk*(1-.741*(view.hall||0))
    if (strength<.033) return
    // Each shoe has its own color. Keep the source quieter than the
    // listener's own feet, including when passing at arm's length.
    const draw=Math.floor(rand(0,row.last<0?7:6))
    row.last=draw>=row.last && row.last>=0 ? draw+1 : draw
    const rate=(1.693/look.height)*rand(.961,1.044)
    const position=footfall(person,number,remaining)
    const floor=paving(position,person.path?.name)
    const surface=mix.ready&&!mix.ready(floor+'0')?'concrete':floor
    const delay=Math.max(0,remaining/speed-leading[surface][row.last]/rate-output)
    mix.once(view,surface+row.last,rand(.059,.082)*strength,{
      position,wet:true,rate,delay,
      radius:1.7,hz:3790+1610*proximity,spatialize:d2<17.64
    })
  }

  function promenade(view,state,t) {
    if (!state.passers?.length || view.zone!=='street' || view.ride || view.platform) return
    const p=view.position
    const arc=view.arc??RIM*Math.atan2(p.x,RIM-p.y)
    const h=view.alt??RIM-Math.hypot(p.x,RIM-p.y)
    let near,next,first=range**2,second=range**2
    for (const person of state.passers) {
      const {actor:a,look}=person
      if (!a || a.present===false || a.seat || a.cycle || !(a.walk>=.11)) continue
      const dz=a.z-p.z
      if (Math.abs(dz)>=range || !(look?.stride>0 && look.height>0) ||
          !Number.isFinite(look.phase+a.travel+a.h+a.s+dz)) continue
      const d=arc-a.s
      const dx=d-circuit*Math.round(d/circuit)
      const d2=dx*dx+dz*dz+(a.h-h)**2
      if (d2>=second) continue
      if (d2<first) {
        second=first
        next=near
        near=person
        first=d2
      } else {
        second=d2
        next=person
      }
    }
    if (near) steps(near,view,t,first)
    if (next) steps(next,view,t,second)
  }

  // Cloth moves first. The weight reaches the actual seat near the
  // end of the camera transition. Backing out early cancels that contact.
  function rest(view,focus) {
    if (!focus || focus.optics || !['Stand up','Sit up','Get up'].includes(focus.back)) {
      seat=undefined
      return
    }
    if (focus!==seat) {
      seat=focus
      shifted=settled=false
    }
    const {eye,entering,amount}=focus
    if (amount>.239 && entering && !shifted) {
      shifted=true
      mix.once(view,'paper',.109,{pan:-.133,rate:rand(.702,.81),hz:4180,
        slice:{from:rand(.376,.481),length:.459,rise:.192,body:.681}})
    }
    if (amount>.746 && entering && shifted && !settled && eye) {
      settled=true
      const up=focus.up||{x:0,y:1,z:0}
      const position={x:eye.x-.678*up.x,y:eye.y-.678*up.y,z:eye.z-.678*up.z}
      mix.once(view,rand(0,1)<.48?'wood4':'wood0',focus.back==='Sit up'?.073:.104,{
        position,radius:1.21,rate:rand(.647,.799),hz:714,wet:view.zone==='street'&&!view.ride,
        slice:{from:.001,length:.274,rise:.087,body:.43}})
    }
    if (!entering && amount<.86 && shifted) {
      shifted=false
      mix.once(view,'paper',.096,{pan:.107,rate:rand(.841,.966),hz:3550,
        slice:{from:rand(.518,.615),length:.466,rise:.316,body:.793}})
    }
  }

  function waiting(view,platforms,now) {
    if (!view.platform || !platforms) {
      bench=null
      return 0
    }
    let closest,source,distance=5.28
    for (const st of platforms) {
      if (!st.detail?.platforms || st.detail.local?.visible===false) continue
      if (!view.place.startsWith(st.name) || Math.abs(st.H-view.height)>3) continue
      for (const platform of st.detail.platforms) {
        for (const seat of platform.seats) {
          for (const a of seat.users) {
            if (a.present===false || a.seat<.8 || Math.abs(a.z-view.position.z)>distance) continue
            const pos=at(a.s,a.h+.921,a.z)
            const d=relative(view,pos).distance
            if (d>=distance) continue
            closest=a
            source=pos
            distance=d
          }
        }
      }
    }
    if (bench!==closest) {
      bench=closest
      nextRustle=now+rand(2.71,7.94)
    }
    if (!bench) return 0
    if (now>=nextRustle) {
      mix.once(view,'paper',rand(.056,.073),{
        position:source,wet:true,radius:1.93,hz:4570,rate:rand(.71,.891),
        slice:{from:rand(.053,.441),length:.618,rise:.13,body:.633}
      })
      nextRustle=now+rand(16.74,38.51)
    }
    return .264*relative(view,source).side*(1-ramp(2.29,5.28,distance))
  }

  return function neighbors(view,state,now) {
    rest(view,state.focus)
    promenade(view,state,state.seconds??now)
    const side=waiting(view,state.platforms,now)
    if (view.platform || view.forecourt) {
      const level=(view.platform?.083:.056)*(.247+.753*view.day)
      mix.set(now,'travellers','street',level,side,1760,.965,.145,-11.457,'plaza')
    } else mix.set(now,'travellers','street',0,0,1870,1,.083)
  }
}
