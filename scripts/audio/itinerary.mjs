// Generate the same vehicle samples consumed by the application. This audio
// fixture needs no terrain rendering. A flat exterior height is sufficient
// for the short portal blends surrounding the surveyed tunnel interior.
import { readFileSync } from 'node:fs'
import { createRailTime } from '../../src/railtime/index.js'
import { makePortals } from '../../src/tracks/cuts.js'
import { expressRoute } from '../../src/flotilla/navigation.js'
import { toXYZ, upAt, WATER } from '../../src/base/space.js'

const data = name => JSON.parse(readFileSync(new URL('../../public/'+name+'.json',import.meta.url)))
export const river = data('geography/river')

export function itinerary(fps=25) {
  const rim=data('network/rim')
  const rail=createRailTime({rim})
  const next=rail.next('rim','tamarind',1,0,1)
  const portals=makePortals(rail,rim.tunnels,()=>0)
  const ferry=expressRoute(river)
  const frames=[]
  const forward={x:0,y:0,z:-1}
  for (let i=0;i<122*fps;i++) {
    const t=i/fps
    let p={x:-10.86,y:1.31,z:-19.47}
    const state={zone:'street',place:'Second Bloom',surface:'tile',seconds:t,
      hour:7.3,forward,distance:0,stride:0,transit:[],dt:1/fps}
    const walk=(speed,surface)=>{
      state.stride=speed
      state.surface=surface
      state.distance=speed/fps
    }
    if (t<16) {
      if (t>=5.5) p={x:-12.42,y:1.76,z:-22.49}
    } else if (t<22) {
      p={x:17.73,y:1.34,z:-27.63}
      state.place='Quay Archive'
    } else if (t<27) {
      state.place='Reed Line'
      p={x:8+t-22,y:.21,z:-139.95}
      walk(1.34,t<24.48?'deck':'metal')
    } else if (t<76) {
      // Board R01 at Tamarind. Seek forward to the exit from the Orchard
      // bore. The train does a constant 25 m/s across both control windows.
      const seconds=t<58 ? next.arrival+14+t-27 : 175+t-58
      const train=rail.train(next.trainId,seconds)
      const {station,id,position,speed,door}=train
      const s=2560*Math.atan2(position.x,2560-position.y)
      const up=upAt(s)
      p=position.clone().addScaledVector(up,1.55)
      state.up=up
      state.aboard={kind:'rail',trainId:id,station,speed,gate:door,
        tunnel:portals.boreAt('rim',train.d)}
      state.place='Rim Line'
      state.seconds=seconds
      state.transit=[{kind:'rail',id,speed,position,door}]
      if (t<29.2) walk(1.16,'rubber')
    } else if (t<116) {
      // Gannet closes the gate. Sample the clear water run and the last
      // 22 seconds, including the sideways approach and fender compression.
      const seconds=t<84?t-76:t<94?t+11:ferry.duration-(116-t)
      const boat=ferry.sample(seconds)
      const {speed,s,z}=boat
      state.aboard={kind:'boat',speed,gate:1-boat.gate}
      state.place='Gannet'
      state.seconds=seconds
      state.transit=[{kind:'boat',id:'Gannet',position:toXYZ(s,WATER+1.775,z),speed}]
      p=toXYZ(s,WATER+2.18,z)
      state.up=upAt(s)
    } else {
      state.zone='home'
      state.place='Apartment 17D'
      state.radio=true
      state.slide=.789
      p={x:-1.704,y:54.928,z:1.61}
    }
    state.position=p
    frames.push(state)
  }
  return {fps,frames,river}
}
