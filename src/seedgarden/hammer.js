import {R,OMEGA,clamp} from '../base/space.js';

// In section, in metres. The pivot is below the crown so the centre
// of percussion lands on the reinforced sound bow, clear of the skirt.
export const cavity=[[.092,0],[.088,.006],[.083,.01],[.073,.026],
  [.06,.052],[.052,.081],[.047,.127],[.044,.145],[.037,.158],[.024,.166],[0,.166]];
export const shell=[[.092,0],[.095,0],[.097,.001],[.097,.004],[.094,.008],[.09,.012],
  [.082,.023],[.08,.027],[.078,.028],[.066,.053],[.057,.082],[.052,.127],[.049,.147],
  [.041,.162],[.029,.171],[.019,.173],[.016,.179],[.001,.179],[.0001,.166],...cavity.slice(0,-1).reverse()];
export const pivot=.152,shaft=.13,hammer=.0175;

export function clearance(theta){
  const r=Math.abs(shaft*Math.sin(theta)),y=pivot-shaft*Math.cos(theta);
  let best=Infinity;
  for(let i=1;i<cavity.length;i++){
    const [x0,y0]=cavity[i-1],[x1,y1]=cavity[i];
    const u=x1-x0,v=y1-y0;
    const t=clamp(((r-x0)*u+(y-y0)*v)/(u*u+v*v),0,1);
    best=Math.min(best,Math.hypot(r-x0-u*t,y-y0-v*t));
  }
  return best-hammer;
}
let lo=0,hi=.83;
for(let i=0;i<32;i++){
  const mid=.5*(lo+hi);
  if(clearance(mid)>0)lo=mid;
  else hi=mid;
}
export const angleLimit=lo;

export function chime(h,strike){
  const omega2=OMEGA**2*(R-h)/shaft;
  let theta=0,rate=0,lock=0;
  return {
    get theta(){return theta},
    get rate(){return rate},
    get ready(){return lock<=0},
    tug(){
      if(lock>0)return false;
      rate=6.025;lock=.407;return true;
    },
    advance(dt){
      if(!lock&&!theta&&!rate)return;
      const n=Math.ceil(dt*421);
      if(n<=0)return;
      const step=dt/n;
      for(let i=0;i<n;i++){
        lock=Math.max(0,lock-step);
        rate-=step*(omega2*Math.sin(theta)+2.037*rate);
        theta+=step*rate;
        if(Math.abs(theta)>=angleLimit){
          const dr=Math.abs(rate);
          theta=Math.sign(theta)*angleLimit;
          rate*=-.136;
          if(dr>.47)strike(shaft*dr);
        }
      }
      if(!lock&&Math.abs(theta)<.00004&&Math.abs(rate)<.00041)theta=rate=0;
    }
  };
}
