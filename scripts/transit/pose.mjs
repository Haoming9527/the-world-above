// A CPU evaluation of the shared crowd's dual-quaternion pose. This keeps
// fit tests on the actual mesh and animation, including soles and clothing.
import {readFileSync} from 'node:fs';
import {decodeResidents} from '../../src/residents/load.js';
export async function residents(){
  return decodeResidents(readFileSync('public/residents/quay.bin'));
}
export function posed(header,model,frame,callback){
  const {position,ids,blend,finish}=model.attributes;
  const row=8*header.bones+8;
  const at=row*(header.walk+header.idle+header.rise+1+frame);
  const f=model.motion;
  const value=new Float64Array(8);
  for(let i=0;i<position.count;i++){
    // Only evaluate surfaces that remain in the residents shader for
    // seated travellers. Aprons and alternate work uniforms collapse.
    const group=Math.floor(finish.getX(i)/16);
    if(group===5||group===7||group===8||group===9)continue;
    value.fill(0);
    for(let j=i*4;j<i*4+4;j++){
      const w=blend.array[j]/255;
      const id=ids.array[j];
      if(!w)continue;
      for(let k=0;k<8;k++)value[k]+=w*f[at+id*8+k];
    }
    let [a,b,c,s,u,v,w,t]=value;
    const z=position.getZ(i),x=position.getX(i),y=position.getY(i);
    const scale=2/(a*a+b*b+c*c+s*s);
    const dx=b*z-c*y+s*x,dy=c*x-a*z+s*y,dz=a*y-b*x+s*z;
    callback(x+scale*(b*dz-c*dy+s*u-t*a+b*w-c*v),
      y+scale*(c*dx-a*dz+s*v-t*b+c*u-a*w),
      z+scale*(a*dy-b*dx+s*w-t*c+a*v-b*u),i);
  }
}
if(process.argv[1]?.endsWith('/pose.mjs')){
  const header=await residents();
  for(const [id,m] of header.models.entries()){
    const byY=new Float64Array(10).fill(8);
    let width=0,arm=0,heel=8,toe=-8,contact=8,rear=-8,rearY=0,thighZ=8;
    for(let frame=0;frame<header.rest;frame++){
      posed(header,m,frame,(x,y,z)=>{
        heel=Math.min(heel,y);toe=Math.max(toe,z);width=Math.max(width,Math.abs(x));
        if(y>.40&&y<1.4){
          const k=Math.floor((y-.4)*10);
          byY[k]=Math.min(byY[k],z);
        }
        if(y>.566&&y<.638&&z>-.16&&z<.2)arm=Math.max(arm,Math.abs(x));
        if(z<.13&&Math.abs(x)<.215){
          if(contact>y){contact=y;thighZ=z;}
          if(rear< -z){rear=-z;rearY=y;}
        }
      });
    }
    const fmt=v=>v.toFixed(3);
    console.log(id,m.style,'heel',fmt(heel),'seat',fmt(contact),fmt(thighZ),'back',fmt(rear),fmt(rearY),'toe',fmt(toe),'half',fmt(width),'arm',fmt(arm),'min z by Y',Array.from(byY,fmt).join(' '));
  }
}
