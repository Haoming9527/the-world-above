// Project the transverse rollers behind the propulsors onto a periodic
// concentration field. Each compact vortex turns a disk differentially
// without changing its area. The backtrace preserves the thin boundary
// between entrained air and the clear pockets rolled up into the wash.
import * as T from 'three';
import {rng, smooth} from '../base/space.js';

export function rollers(){
  const n=256,mask=n-1,random=rng(31866);
  const value=new Float32Array(n*n),rgba=new Uint8ClampedArray(4*n*n);
  const field=s=>Float32Array.from({length:s*s},()=>random(-1,1));
  const eddies=[29,14,9,6,5].map(s=>({
    s,h:field(s),u:random(0,s),v:random(0,s),
  }));
  const pools=field(9),gaps=field(24);
  function noise(x,y,a,s){
    const sx=x*s,sy=y*s,i=Math.floor(sx),j=Math.floor(sy);
    const u=smooth(0,1,sx-i),v=smooth(0,1,sy-j);
    const x0=(i+s)%s,x1=(x0+1)%s,y0=((j+s)%s)*s,y1=(y0+s)%(s*s);
    return (1-v)*((1-u)*a[y0+x0]+u*a[y0+x1])+v*((1-u)*a[y1+x0]+u*a[y1+x1]);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let u=x/n,v=y/n;
    for(const e of eddies){
      const a=u*e.s+e.u,b=v*e.s+e.v,i=Math.floor(a),j=Math.floor(b);
      const dx=a-i-.5,dy=b-j-.5,t=1-4*(dx*dx+dy*dy);
      if(t<=0)continue;
      const rate=e.h[(e.s+i)%e.s+((e.s+j)%e.s)*e.s];
      const angle=3.75*rate*t*t,c=(Math.cos(angle)-1)/e.s,s=Math.sin(angle)/e.s;
      u+=dx*c-dy*s;v+=dx*s+dy*c;
    }
    const charge=.78*noise(u,v,pools,9)+.44*noise(u,v,gaps,24);
    const band=.096+.091*noise(x/n,y/n,gaps,24);
    const edge=1-smooth(.008,band+.053,Math.abs(charge+.097));
    const k=x+n*y;
    rgba[4*k]=255*(edge+.81*smooth(-.021,.49,charge));
    value[k]=.68*charge+.32*noise(x/n,y/n,pools,9);
    rgba[4*k+1]=127.5+178*value[k];
  }
  // The green channel is relief. Blue and alpha are the signed slopes
  // of that same surface. The three are filtered at the same footprint.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=x+n*y;
    rgba[4*k+2]=127.5+239*(value[n*y+((x+1)&mask)]-value[n*y+((x-1)&mask)]);
    rgba[4*k+3]=127.5+239*(value[n*((y+1)&mask)+x]-value[n*((y-1)&mask)+x]);
  }
  const map=new T.DataTexture(new Uint8Array(rgba.buffer),n,n);
  map.name='Canal · aerated rollers';
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
