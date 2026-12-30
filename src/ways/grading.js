import {DataUtils} from 'three';
import {C,L,mix,smooth} from '../base/space.js';
import {grades} from './nursery.js';

// Shape the existing 8 by 10 metre terrain lattice. The crest rejoins
// the surveyed road where it levels. Height blends laterally along a
// grass bank outside the carriageway. Beds near the expansion panel
// continue exactly at the original grade.
export function serviceCut(land){
  if(land.grading!==undefined)return land.grading;
  const {w,n,values,half,stride=w,pixelStride=1}=land;
  const dx=C/n,dz=L/n;
  let count=0;
  for(const g of grades){
    const sx=Math.round(g.ax/dx),sz=Math.round(g.az/dz);
    for(let j=sz-13;j<=sz+13;j++)for(let i=sx-14;i<=sx+14;i++){
      const x=i*dx-g.ax,z=j*dz-g.az;
      const u=x*g.ux+z*g.uz;
      if(u<0||u>=86)continue;
      const v=Math.abs(z*g.ux-x*g.uz-g.offset(u));
      if(v>=29)continue;
      const col=i+n/2,row=j+n/2,key=col+row*w;
      const h=values[key];
      const blend=(1.-smooth(14.5,29.,v))*(1.-smooth(64.,86.,u));
      const profile=3.04*smooth(7.,75.,u);
      values[key]=mix(h,profile,blend);
      if(half)half[col*pixelStride+row*stride]=DataUtils.toHalfFloat(values[key]);
      count++;
    }
  }
  if(land.map)land.map.needsUpdate=true;
  return land.grading=count;
}

