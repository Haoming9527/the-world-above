import {CYCLE} from './measure.js'
import {flight} from './dynamics.js'

// The regulator runs on simulated elapsed seconds. A jump of solar hour
// does not move machinery, replay a strike or shorten a visitor's warning.
export function regulator(onRelease=()=>{},onCatch=()=>{}){
  const {arm,ready,period}=CYCLE
  let time=38
  const clock={
    get time(){return time},
    get warning(){return time<0||time>=period-arm},
    get available(){return time>=ready&&time<period-arm},
    call(){
      if(!clock.available)return false
      time=-arm
      return true
    },
    advance(dt){
      if(!(dt>0&&Number.isFinite(dt)))return
      // Accurate edge detection even if a frame straddles an event.
      for(;;){
        const edge=time<0?0:time<flight.stop?flight.stop:period
        const remaining=edge-time
        if(dt<remaining){time+=dt;break}
        dt-=remaining
        if(edge===flight.stop){
          time=flight.stop
          onCatch()
        }else{
          time=0
          onRelease()
        }
      }
    }
  }
  return clock
}
