import { RIM, clamp, pressure, ramp, relative, perchAt } from './acoustics.js'
import { at, INTAKE, SWIFT, SPINDLE, through, station, viaHall, viaMoon } from './sites.js'

import { sight } from '../land/estate/yards/strand/pool.js'

// The two foot valves, surveyed in the frame of filter bed 4.
export const filters=[at(347.26154,7.45772,-359.95995),at(363.41715,7.4644,-339.98167)]
const worksPath=viaHall(INTAKE),flowerPath=viaHall(SWIFT)
const FLOWERS=station(SWIFT,8.2,1.24,-3.35)
const TRIM=station(SWIFT,-8.79,1.16,3.58)
const BASIN=station(SWIFT,-6.12,.9,-8.78)
const PUMP=station(INTAKE,-9.683,1.037,-5.33)
const CLOCK=station(INTAKE,0,4.112,0)
const WEST=station(INTAKE,-2.65,.224,6.07)
const EAST=station(INTAKE,2.65,.224,6.07)
const SCREEN=station(INTAKE,-37.961,-2.459,-43.94)
const ROTOR={x:4.526,y:64.08+4.442,z:-3.407}
const BENCHES=[at(6.293,-.316,-136.76),at(18.393,-.316,-136.76),at(23.64,-.316,-136.76)]
const PEARS=[at(77.049,5.31,-338.43),at(88.474,5.44,-339.521)]
const GUIDE=[at(-2.77,-1.48,-140.93),at(24.9,-1.48,-140.93)]
const OMEGA=Math.sqrt(9.80665/RIM)
const TAU=2*Math.PI

// Diffuse splash from the eight jets. Three overlapping angular sectors
// retain the energy and centroid of the currently active jets. Their
// weights sum to one at every azimuth, avoiding clicks at sector edges.
const sectors=[[1,0],[-.5,Math.sqrt(.75)],[-.5,-Math.sqrt(.75)]]
export function springField(impacts,flow) {
  const bins=sectors.map(()=>({power:0,x:0,y:0,z:0}))
  for (let j=0;j<8;j++) {
    const p=impacts?.[j]
    const angle=j*TAU/8
    const x=p?p[0]-143:1.75*Math.cos(angle)
    const z=p?p[2]-4:1.75*Math.sin(angle)
    const h=p?p[1]:.259
    const d=Math.hypot(x,z)
    const force=clamp(p?.[3]??flow)
    for(let i=0;i<3;i++) {
      const b=bins[i]
      const c=d>1e-5?(sectors[i][0]*x+sectors[i][1]*z)/d:0
      const power=force*(d>1e-5?(1+c)**2/4.5:1/3)
      b.x+=power*x
      b.y+=power*h
      b.z+=power*z
      b.power+=power
    }
  }
  return bins.map(b=>({
    location:b.power ? at(143+b.x/b.power,b.y/b.power,4+b.z/b.power) : at(143,.259,4),
    weight:b.power/8
  }))
}

export function progress(hour) {
  const open=ramp(5.35,5.65,hour)
  return {
    trade:open*(1-ramp(11.883,12.14,hour)),
    cleanup:open*(1-ramp(12.68,13.02,hour))
  }
}

export function wind(t) {
  // Differentiate the visible anemometer rotation. The pulses below
  // correspond to airflow past each of the three rotating cups.
  const p=t*1.089+.71,q=t*2.241
  const angle=t*4.67+.904*Math.sin(p)+.26*Math.sin(q)
  const speed=4.67+1.089*.904*Math.cos(p)+.26*2.241*Math.cos(q)
  return {angle,speed,relative:speed/4.67}
}

export function gateMotion(before,now,dt) {
  if (!(dt>0 && dt<.32 && Number.isFinite(before))) return 0
  const speed=Math.abs(now-before)*2.312/dt
  // A changed location or reset can skip several metres of travel.
  return speed>1.5*2.312/3.113+.024 ? 0 : speed
}

export function slidePosition(p,age) {
  const height=ramp(.734,3.24,age)-ramp(3.324,4.91,age)
  const lateral=.138*ramp(.872,.988,height)
  const source=at(-119+9.284+lateral,.119+.769+3.8*height,-95-4.591)
  Object.assign(p,source)
}

export function districtPlay(mix,view,name,position,gain,duration) {
  if (name==='fountain') {
    // Tied to the 4.2 s physical spring cycle, including initial delay
    // and last drops. Spatial placement follows the co-rotating bowl.
    mix.once(view,name,.271*clamp(gain,0,1.7),{position,wet:true,hall:view.moon>.35,
      trace:view.moon>.35?viaMoon:undefined,radius:1.61,hz:9820,rate:1})
    return true
  }
  if (name==='dropHit') {
    mix.once(view,name,.164*clamp(gain,0,1.7),{position,hall:true,move:slidePosition,trace:worksPath,
      radius:2.79,hz:4260,rate:1})
    return true
  }
  if (name==='flower-roll' || name==='flower-latch') {
    const roll=name==='flower-roll'
    mix.once(view,roll?'flowerRoll':'flowerLatch',(roll?.154:.123)*clamp(gain,0,1.7),
      {position,hall:true,trace:flowerPath,radius:2.426,hz:7430,seconds:duration})
    return true
  }
  return false
}

// Each group is active only in a small part of the city. Running voices
// receive a release even on a location jump or when boarding a vehicle.
export function createDistrict(mix,rand) {
  const active=new Map()
  let view,now,t
  let lastTime,lastGate,beat
  let trim=0,turn=0,vent=0,swifts=0,response=0
  let bee=0,beeKind=0,groan=0,guide=0,pear=0

  function bed(key,source,gain,route,pan,hz,rate=1,lag=.113,origin) {
    if (!(gain>.00017)) return
    active.set(key,now)
    mix.set(now,key,route,gain,pan,hz,rate,lag,origin,source)
  }

  function localized(key,source,path,gain,radius,reach,hz,rate=1,start,fixture=false) {
    const d=path.distance
    if (d>=reach) return
    const direct=path.gain??1
    const level=gain*pressure(d,radius)*(1-ramp(reach*.63,reach,d))*direct
    const route=fixture?'fixture':path.gain!==undefined?'vault':'street'
    const cutoff=hz*(.18+.82*direct)*(.852+.148*path.front)/(1+d*.036)
    bed(key,source,level,route,fixture?path:path.side*.876,cutoff,rate,.083,start)
  }

  function works(state,dt) {
    if (Math.abs(view.arc+119)<48 && Math.abs(view.position.z+95)<47 && view.alt<26) {
      const flush=clamp(state.flush||0)
      const near=through(view,INTAKE,WEST)
      const far=through(view,INTAKE,EAST)
      const load=through(view,INTAKE,PUMP)
      localized('delivery','pump',load,.209+.044*flush,3.51,30,2530,1+.027*flush,-6.43,true)
      localized('west','rill',near,.143+.13*flush,2.06,26,9890,.977-.088*flush,-1.73,true)
      localized('east','rill',far,.187,2.16,26,9120,.913,-6.857,true)
      localized('head','bypass',near,.247*Math.sqrt(flush),2.59,30,8750,.965,-2.76)
      // Catch the same division of the visible dial after a day change.
      // A discontinuity never queues a burst of overdue escapement ticks.
      const tick=Math.floor((.51+OMEGA*t)*60/TAU)
      if (tick===beat+1 && dt>0 && dt<.32) {
        const path=through(view,INTAKE,CLOCK)
        if (path.distance<9.12) mix.once(view,'escapement'+tick%2,.071,
          {position:CLOCK.point,hall:true,trace:worksPath,radius:2.13,hz:6730})
      }
      beat=tick
    } else beat=undefined
    if (Math.abs(view.arc+156.961)<17) {
      localized('rack','rill',relative(view,SCREEN.point),.164,3.67,17,5430,.725,-4.82)
    }
  }

  function filterHouse(hour) {
    if(Math.abs(view.arc-356)>35||Math.abs(view.position.z+350)>35||view.alt>28)return
    // The two connections share a bank, heard separately at each end.
    // Behind the wall the soil buries both shoes. Attenuate at the
    // return, rather than letting a source through a solid tank.
    const {draw,fill}=sight(hour)
    const across=-.7785*(view.arc-355.7664)+.6277*(view.position.z+350.3142)
    const screen=.087+.913*ramp(-.37,.272,across)
    const west=relative(view,filters[0]),east=relative(view,filters[1])
    if(draw>1e-8){
      const group=Math.sqrt(draw/.00855)
      localized('lower-weir','rill',west,.172*group*screen,2.17,18,4210*screen,.877+.039*group,-3.18,true)
      localized('lower-main','rill',east,.139*group*screen,2.69,18,4620*screen,.798+.059*group,-1.248,true)
    }
    if(fill>1e-8){
      const group=Math.sqrt(fill/.00478)
      localized('first-lift','pump',west,.158*group*screen,2.27,18,1840*screen,.886+.038*group,-2.988,true)
      localized('lower-fill','rill',east,.146*group*screen,2.428,18,3430*screen,.801+.044*group,-5.816,true)
    }
  }

  function exchange(hour) {
    if (Math.abs(view.arc+38.5)>44 || Math.abs(view.position.z+91.5)>39 || view.alt>24) {
      trim=vent=response=0
      return
    }
    const {trade,cleanup}=progress(hour)
    const talk=through(view,SWIFT,FLOWERS)
    const wash=through(view,SWIFT,BASIN)
    const cut=through(view,SWIFT,TRIM)
    localized('stall','market',talk,.186*trade+.022*cleanup,4.23,24,3960,.989,-10.26)
    localized('rinse','pour',wash,.103*cleanup,1.53,13,8150,.865,-1.827,true)
    if (cleanup>.21 && Math.min(talk.distance,cut.distance)<14) {
      // Favor the counter being approached. A visitor moving from
      // one end of the exchange to the other hears a different task.
      const nearest=cut.distance<talk.distance
      if (!trim || nearest!==turn) {
        trim=now+rand(.773,2.34)
        turn=nearest
      }
      if (now>=trim) {
        const snip=Math.min(cut.distance,talk.distance)<7.32 ? nearest : rand(0,1)<.61
        const source=snip?TRIM:FLOWERS
        mix.once(view,snip?'shears':'wrap',rand(.096,.139)*cleanup,{
          position:source.point,hall:true,trace:flowerPath,radius:2.62,rate:rand(.893,1.097),hz:8760
        })
        trim=now+rand(5.97,12.82)/(.67+.33*trade)
      }
    } else trim=0

    if (view.day>.38 && Math.abs(view.arc+38.5)<18 && Math.abs(view.position.z+91.5)<13) {
      if (!vent) vent=now+rand(2.83,8.9)
      if (now>=vent || response && now>=response) {
        const i=swifts++%2
        const x=-38.5+(i?3.28:-2.64)
        mix.once(view,'swift'+i,rand(.056,.083)*view.day,{
          position:at(x,9.21,-91.5),wet:!view.hall,hall:!!view.hall,
          radius:5.28,rate:rand(.966,1.014),hz:7610,
          move(p,age) { p.x=x+age*(i?-4.51:4.69) }
        })
        response=!response && rand(0,1)<.73 ? now+rand(.43,.69) : 0
        vent=now+rand(20.61,51.73)
      }
    } else vent=response=0
  }

  function orchard(state,speed) {
    const s=view.arc,z=view.position.z
    if (speed>.008 && Math.abs(s-60.896)<26 && Math.abs(z+91.5)<29) {
      for (const side of [-1,1]) {
        const p=at(61.43,.173,-91.5+side*(1.224+state.cedar*2.312))
        const path=relative(view,p)
        const level=.214*Math.sqrt(speed)*pressure(path.distance,2.42)
        bed('roller'+side,'cedar',level,'street',path.side*.88,2530+1840*speed,
          .37+.63*speed,.043,-2.13+side*.73)
      }
    }
    const trees=view.orchard*(1-.721*(view.moon||0))
    if (!trees) {bee=0;return}
    const drift=.825+.106*Math.sin(.57*t)+.088*Math.sin(1.376*t)
    // Rows and the old pear stand on either side of a broad central path.
    for (const [i,row] of [25.261,36.524].entries()) {
      const crown=at(row,4.62,clamp(z,-109.89,-72.42))
      const path=relative(view,crown)
      const level=.138*trees*drift*pressure(path.distance,9.3)
      bed('branch'+i,'canopy',level,'street',.696*path.side,9010,.967+.041*i,.133,-4.75*i)
    }
    // The bee on Snyder 47 is visible at close range. Its mesh transform
    // follows the flower and moves through the local frame with each gust.
    // Silence the wings as soon as they fold against its body.
    const visitor=state.bee
    if (visitor?.stats?.range<4.62) {
      bee=0
      const pose=visitor.bee?.matrixWorld?.elements
      if (pose && visitor.stats.visiting && visitor.stats.wing>0) {
        const path=relative(view,{x:pose[12],y:pose[13],z:pose[14]})
        const flutter=clamp(visitor.stats.wing)
        const gain=.162*pressure(path.distance,.252)*flutter*(1-ramp(1.39,3.22,path.distance))
        bed('mason','mason',gain,'point',path,3910,.913+.087*flutter,.022)
      }
      return
    }
    const busy=ramp(5.96,7.17,state.hour??6.3)*(1-ramp(16.34,18.22,state.hour??6.3))
    if (busy*trees>.12 && view.alt<4.33 && !view.moon) {
      if (!bee) bee=now+rand(1.96,4.97)
      if (now>=bee) {
        const i=beeKind++%2
        const sign=i?1:-1
        const x=clamp(s+sign*rand(.88,2.41),11.39,59.18)
        const y=rand(.58,1.32),az=clamp(z+rand(-1.43,1.63),-112.26,-66.8)
        mix.once(view,'bee'+i,.066*Math.sqrt(busy),{
          position:at(x,y,az),radius:.875,wet:true,hz:3420,rate:rand(.961,1.028),
          move(p,age) {
            const a=ramp(.03,i?1.71:1.39,age)
            Object.assign(p,at(x-sign*a*1.21,y+.163*Math.sin(a*6.24),az+a*.773))
          }
        })
        bee=now+rand(9.31,22.11)
      }
    } else bee=0
  }

  function fountains(state) {
    if (!view.lido || !(state.lido>0)) return
    const flow=clamp(state.lido)
    const jets=springField(state.springs,flow)
    for(const [i,source] of ['rill','bypass','water'].entries()) {
      const {location,weight}=jets[i]
      const p=relative(view,location)
      if (p.distance>33) continue
      if (view.cabin) {
        // Inside a changing room the jet is heard through the doorway.
        for(const key of ['side','front','vertical']) p[key]+=view.cabin*(view.mouth[key]-p[key])
      }
      const level=.292*Math.sqrt(weight)*pressure(p.distance,2.92)*(1-ramp(16.41,33,p.distance))
      const cutoff=(5920+3910*flow)*(.879+.121*p.front)/(1+p.distance*.041)
      bed('spring'+i,source,level,'point',p,cutoff,.836+.148*flow+.067*i,.101,-2.031-1.74*i)
    }
  }

  function air() {
    const meter=wind(t)
    if (view.roof) {
      const path=relative(view,ROTOR)
      const pulse=.814+.13*Math.sin(3*meter.angle)+.055*Math.cos(meter.angle)
      localized('bearing','cups',path,.159*pulse*meter.relative*view.roof,
        2.84,11.87,5320,.717+.283*meter.relative,-.641)
      bed('parapet','stays',.127*meter.relative*view.roof,'street',
        path.side*.326,3860,.787+.163*meter.relative)
    }
    if (view.pines) {
      const breeze=.97+.129*Math.cos(.538*t)+.099*Math.sin(t*.915)
      const needles=relative(view,perchAt(view,6.66+2.23*Math.cos(.304*t),3.73,-7.8+1.56*Math.sin(.291*t)))
      const blow=relative(view,perchAt(view,-6.91,5.97,2.741))
      bed('needles','canopy',.188*breeze*view.pines,'street',
        .577*needles.side,4870,.813,.133,-5.51)
      bed('pineAir','stays',.066*view.pines*meter.relative,'street',.39*blow.side,2190,.738,.149,-6.59)
    }
    if (view.bridge) {
      const z=clamp(view.position.z,-286,-178)
      const crown=1-((z+232)/54)**2
      for (const side of [-1,1]) {
        const x=SPINDLE+side*(3.334-.825*crown)
        const path=relative(view,at(x,6.06+4.74*crown,z))
        const eddy=.941+.13*Math.cos(.787*t+side*1.674-z*.133)
        localized('stays'+side,'stays',path,.163*view.bridge*eddy*meter.relative,4.9,22.6,
          5960,.767+.203*meter.relative+side*.033,-5.29+side*3.41)
      }
    }
  }

  function landing() {
    if (Math.abs(view.position.z+339)<15 && Math.abs(view.arc-SPINDLE)<21) {
      for (const [i,p] of PEARS.entries()) {
        localized('pear'+i,'canopy',relative(view,p),.139,4.61,15,7820,.95+.053*i,-5.83*i)
      }
      if (view.day>.38) {
        if (!pear) pear=now+rand(2.831,6.277)
        if (now>=pear) {
          mix.once(view,'sparrow'+Math.floor(rand(0,3)),rand(.081,.109)*view.day,
            {position:PEARS[rand(0,1)<.5?0:1],wet:true,radius:5.62,rate:rand(.93,1.018)})
          pear=now+rand(11.18,27.66)
        }
      }
    } else pear=0
    if (!view.pier) {groan=0;return}
    const use=view.pier*(.24+.76*view.day)
    for (const [i,p] of BENCHES.entries()) {
      localized('waiting'+i,'plaza',relative(view,p),.086*use,2.24,10.3,3270,
        .932+i*.041,-6.331*i)
    }
    if (!groan) groan=now+rand(2.391,6.444)
    if (now>=groan) {
      mix.once(view,'sleeve',rand(.129,.169)*view.pier,{
        position:GUIDE[guide++%2],wet:true,radius:5.13,hz:2920,rate:rand(.866,1.077)
      })
      groan=now+rand(10.824,21.72)
    }
  }

  return function update(v,state,timestamp) {
    view=v
    now=timestamp
    t=state.seconds??now
    const dt=t-lastTime
    const speed=gateMotion(lastGate,state.cedar??0,dt)
    lastTime=t
    lastGate=state.cedar
    if (view.nearDistrict && mix.ready('canopy')) {
      if (view.lido) fountains(state)
      else if (!view.roof) {
        works(state,dt)
        filterHouse(state.hour??6.3)
        exchange(state.hour??6.3)
        orchard(state,speed)
        landing()
      }
      air()
    } else {
      beat=undefined
      trim=vent=response=bee=groan=pear=0
    }
    for (const [key,last] of active) {
      if (last===now) continue
      mix.set(now,key,'street',0,0,11700,1,key==='mason'?.012:key.startsWith('roller')?.043:.105)
      active.delete(key)
    }
  }
}
