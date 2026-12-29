import { indexRiver, nearWater, pressure, ramp, relative } from './acoustics.js'

// Metres after transforming the shop, reading room and berth survey into
// the same co-rotating frame as the camera. The urn sits on the counter.
// The two customers talking at the near table are a separate sound source.
const AVENUE = [-1.8,1.65,-30.6]
const COUNTER = [-13.24,1.19,-21.77]
const BOILER = [-13.33,1.36,-23.147]
const TABLE = [-10.78,1.12,-18.35]
const DESKS = [[17.31,1.02,-27.68],[16.94,1.02,-19.35]]
const BERTH = [13,-1.55,-141]
const BERTH_LINE = [[3.02,-1.33,-141],[22.32,-1.25,-141]]
const MOORING = [-114.08,1.04,-146.45]

export function createPlaces(mix,rand) {
  let river, shoreline
  let service = 0, visitor = 0, page = 0, buoy = 0, china = 0, wave = 1
  function update(view, state, now) {
    if (river !== state.river) {
      river=state.river
      shoreline=river?.length>1 ? indexRiver(river) : null
    }
    const water = shoreline && !state.shore ? shoreline(view) : nearWater(view,state.shore)
    const shoreGain = .284*pressure(water.distance,7.3)*(1-ramp(81,178,water.distance))*
      (1-.418*(view.bridge||0))
    mix.set(now,'water','street',shoreGain,water.side*.69,11900/(1+water.distance*.034),.962)

    const activity = .13 + .87*view.day + .13*view.sunset
    const square = relative(view,state.plaza || AVENUE)
    const crowd = .126*pressure(square.distance,7.4)*(1-ramp(39,89,square.distance))
    mix.set(now,'plaza','street',crowd*activity,square.side*.72,1820/(1+.016*square.distance))

    const people = relative(view,TABLE)
    const serviceDistance = relative(view,COUNTER).distance
    const sheltered = /second bloom|covered market/i.test(view.place)
    const chat = .148*activity*pressure(people.distance,3.97)*(1-ramp(17,33,people.distance))
    mix.set(now,'market','street',chat,people.side*.78,(sheltered?3440:2530)/(1+.035*people.distance))

    const outdoors = !view.ride && view.zone==='street'
    if (outdoors && serviceDistance<13 && mix.ready('urn')) {
      if (!service) service=now+rand(.65,1.65)
      if (now>=service) {
        const pour = china++%3===1
        mix.once(view,pour?'urn':'china'+china%2, (pour ? .186:.158)*activity,{
          position:pour?BOILER:COUNTER,wet:true,radius:2.5,hz:8180,rate:rand(.925,1.052)
        })
        service=now+rand(5.7,11.9)
      }
    } else service=0
    if (outdoors && people.distance<8 && mix.ready('china0')) {
      if (!visitor) visitor=now+rand(2.45,5.71)
      if (now>=visitor) {
        mix.once(view,'china0',.122*activity,{position:TABLE,wet:true,radius:2.2,rate:rand(.82,.97)})
        visitor=now+rand(9.37,17.73)
      }
    } else visitor=0
    if (outdoors && /archive|reading room/i.test(view.place)) {
      if (!page) page=now+rand(3.11,7.71)
      if (now>=page) {
        mix.once(view,'paper',.099,{position:DESKS[rand(0,1)<.5?0:1],rate:rand(.81,1.036),hz:5260})
        page=now+rand(11.4,28.5)
      }
    } else page=0

    // The wash at a fixed mooring arrives in groups. The vessel's own
    // bow wave is a separate sound that travels with the passenger.
    const tender = relative(view,MOORING).distance<32
    if (!view.ride && mix.ready('cleat') && (tender || relative(view,BERTH).distance<34)) {
      if (!buoy) buoy=now+rand(.53,1.4)
      if (now>=buoy) {
        const line = wave%3===1
        const hook = tender ? MOORING : BERTH_LINE[view.position.x<13 ? 0 : 1]
        mix.once(view,line?'cleat':'slap'+wave%2,line ? .129:.174,{
          position:hook,wet:true,radius:7,rate:rand(.81,1.111),hz:line?7860:5640
        })
        wave++
        buoy=now+rand(2.69,6.53)
      }
    } else buoy=0
  }
  return update
}
