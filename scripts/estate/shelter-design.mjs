// Send the same cut lists used in the live scene to the offline light tracer.
import {shelterWork} from '../../src/land/estate/yards/shelter.js';
import {finish} from '../../src/land/estate/yards/finishes.js';
const survey={height:()=>0};
const settings=[
  {kind:8,width:4.8,depth:3.7,code:0},
  {kind:9,width:4.2,depth:2.6,code:0},
  {kind:9,width:4.2,depth:2.6,code:2}
];
const sets=settings.map(spec=>{
  const pages=shelterWork({...spec,s:0,z:0,h:0,yaw:0,seed:3,colour:0},survey,2);
  const bodies=[];
  for(const k of [1,2]){
    const page=pages[k];
    for(let j=0;j<page.length;j+=16){
      const frame=Array.from(page.slice(j,j+16));
      const [x,y,z,coat,qx,qy,qz,qw,w,h,d,offset,r,g,b,phase]=frame;
      bodies.push({centre:[x,y,z],rotation:[qx,qy,qz,qw],dimensions:[w,h,d],
        albedo:[r,g,b],round:k===2,emitter:coat===finish.glass});
    }
  }
  return {spec,bodies};
});
console.log(JSON.stringify(sets));

