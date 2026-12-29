import {Color,Vector3} from "three";
import {L,R,HOME,smooth,mod,mix,clamp} from "./space.js";

export const DAWN=6.3;
export const TIMES=[DAWN,12,17.7,22.1];
const north=new Vector3(1700,1940,-L*.5);
const cradle=new Vector3(0,R,0);
const south=new Vector3(-1700,1940,L*.5);
// One local chief ray. Louvered drums at both ends hand off to a line of
// relays in the gravity-free core. This optical schedule is independent of spin.
export function aperture(h,p=new Vector3()){
  h=mod(h,24);
  const morning=h<12,d=morning?h:24-h;
  const source=morning?north:south;
  p.copy(source);
  const progress=clamp((d-DAWN)/(12-DAWN),0,1);
  const ramp=smooth(DAWN,8.05,d);
  p.x*=1-ramp;
  p.y=mix(source.y,R,smooth(DAWN,7.86,d));
  p.z=source.z*(1-Math.sin(1.57079633*progress)**.9);
  if(d<=DAWN)p.copy(source);
  return p;
}
const base=new Vector3(0,HOME+1.6,0);
export function lightRig(){
  const u={
    uTime:{value:0},uAperture:{value:new Vector3()},uSun:{value:new Vector3()},
    uFlux:{value:new Color()},uSkylight:{value:new Color()},uAir:{value:new Color()},
    uExtinction:{value:0},uNight:{value:0},uDay:{value:1},uHour:{value:DAWN},
    uTwilight:{value:0},uMist:{value:0},uWet:{value:0}
  };
  const set=(hour,time=0)=>{
    const h=mod(hour,24),d=Math.min(h,24-h);
    aperture(h,u.uAperture.value);
    u.uSun.value.subVectors(u.uAperture.value,base).normalize();
    const direct=smooth(5.76,6.48,d),day=smooth(5.1,6.36,d),high=smooth(5.94,9.15,d),night=1-smooth(5.34,6.58,d);
    const warmth=1-smooth(5.68,7.95,d);
    u.uTime.value=time;u.uHour.value=h;
    u.uDay.value=day;u.uTwilight.value=warmth;u.uNight.value=night;
    u.uMist.value=(1-high)*(h<12?1:.48);
    u.uFlux.value.setRGB(1,mix(.89,h<12?.621:.425,warmth),mix(.736,h<12?.298:.177,warmth)).multiplyScalar(direct*mix(6.35,8.7,high));
    // The return from the opposite lining falls as the collectors close.
    const openSky=1.-day*(.072+.244*warmth);
    u.uSkylight.value.setRGB(.019,.028,.052).lerp(new Color().setRGB(.325,.461,.648),day)
      .lerp(new Color().setRGB(.56,.70,.87),high).multiplyScalar(openSky);
    u.uAir.value.setRGB(.022,.034,.066).lerp(new Color().setRGB(.371,.604,.921),day).lerp(new Color().setRGB(.67,.94,1.30),high);
    u.uExtinction.value=mix(.000052,.000085,1-high);
  };
  set(DAWN);
  return {uniforms:u,set};
}
