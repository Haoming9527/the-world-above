import { SINK,pressure,relative } from './acoustics.js'

// Flight and lateral deflection over a 420 mm drop in Apartment 17D.
// Checked against the kitchen's rotating-frame solver by sink.test.mjs,
// keeping this audio path independent of geometry and Three.js loaders.
export const basinFlight=.218795375
export function basinPoint(tap=SINK) {
  return {x:(tap.x??tap[0])-.004296792,y:(tap.y??tap[1])-.455,z:tap.z??tap[2]}
}

export function createSink(mix,random) {
  let opened,previous,jet=false,arriving=false,last
  const pending=[]
  return function sink(view,state,now,seconds,indoor) {
    const running=!!state.waterOn
    const lapse=seconds-previous
    previous=seconds
    if (lapse<0||lapse>.42) {
      // No delayed drips from before a pause or jump.
      pending.length=0
      jet=arriving=running
      opened=running?seconds:undefined
    }
    if (jet!==running) {
      jet=running
      pending.push({at:seconds+basinFlight,on:jet})
    }
    let spill=false
    while (pending.length&&pending[0].at<=seconds) {
      const event=pending.shift()
      arriving=event.on
      if (!arriving)spill=event.at-opened>.255
      else opened=event.at
    }
    if (!arriving&&!last) return
    const basin=basinPoint(state.tap)
    const path=relative(view,basin)
    const home=view.zone==='home'
    if (!arriving&&spill&&home&&path.distance<5.4) {
      // Leave the aerator and handle transient to the switch. What
      // remains is the shallow splash running into the waste basket.
      mix.once(view,'tap',.289,{position:basin,hz:9460,radius:1.19,
        rate:random(.972,1.037),slice:{from:.137,length:.588,rise:.021,body:.788}})
    }
    const flow=arriving?.335*pressure(path.distance,1.12)*indoor:0
    mix.set(now,'pour','speaker',flow,path,(home?11500:2090)/(1+.056*path.distance),
      .985+.009*Math.sin(seconds*.93),arriving?.032:.033)
    last=arriving
  }
}
