// Shared dimensions for the mechanism, lamp sequence, strike and motor.
// Metres, kilograms and seconds. The origin in time is physical release.
export const BAR=Object.freeze({
  length:.560,width:.072,thickness:.0235,node:.224,impact:.486,
  mallet:.090,speed:2,capRadius:.016,delay:.052,
  s:-135.18,h:1.226,z:117.82
})
export const LIFT=Object.freeze({
  lower:2.25,bottom:12.65,raise:13.49,top:29.30,slide:32.10,
  release:16.11,rest:2.11,z:118.76
})
export const BALL=Object.freeze({
  radius:.155,mass:12,s:-133.508,h:15.778,z:118.10,landing:1.778
})
export const CYCLE=Object.freeze({arm:1.42,ready:33.12,period:60})
const ramp=.14
// The velocity ramps in and out with zero endpoint acceleration.
// Integrating it gives a constant cruising rate through the central 72%.
function distance(x){
  if(x<=0)return 0
  if(x>=1)return 1
  if(x>1-ramp)return 1-distance(1-x)
  if(x>=ramp)return (x-.5*ramp)/(1-ramp)
  const u=x/ramp
  return ramp*(u*u*u*(1-.5*u))/(1-ramp)
}
export const travel=(t,start,end)=>distance((t-start)/(end-start))
export function carriageHeight(t){
  const {release,rest,lower,bottom,raise,top}=LIFT
  return release+(rest-release)*(travel(t,lower,bottom)-travel(t,raise,top))
}
