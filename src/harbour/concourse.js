import {rng} from '../base/space.js';
import {passageWear} from './wear.js';
import {COURT} from '../quay/address.js';

// Rectangles use arc length along the plating. Line up the paths across
// the old mooring wall with the bridge, ferry, garden and the head of
// the water-service road. The same joints run through every stone course.
export const walks=[
  [-164.651,-143.12],[-123.731,-114.944],[-82.635,-74.895],
  [-41.447,-35.682],[-7.064,7.064],[27.618,33.319],
  [42.582,46.786],[78.736,86.712]
];
export function promenade(p,m){
  const rand=rng(427014);
  const clay=m.brick.clone(),block=m.paving.clone(),stone=m.limestone.clone();
  // Setts outside the busy thresholds retain a broken, open-grain face.
  block.roughness=1.137;stone.roughness=1.367;
  clay.roughness=.996;
  const terraces=[-190,-177.931,-153.33,-134.672,-98.182,-90.646,-60.536,-51.665,-23.7,
    18.55,64.987,97.78,110.001];
  const endpoints=[...terraces,...walks.flat()].sort((a,b)=>a-b);
  // The vehicle drive moved inland. Strips of older fired pavers can
  // still be followed between the lighter granite crossing pads.
  const rows=[-132,-131.532,-131.322,-128.844,-128.716,-124.441,-124.19,-123.906,-119.19,-118.892,-118];
  const positions=[];
  for(let i=0;i<endpoints.length-1;i++){
    const a=endpoints[i],b=endpoints[i+1],s=(a+b)*.5;
    const walk=walks.findIndex(([x,y])=>s>x&&s<y);
    const gates=walk===4||walk===6||walk===7;
    const landing=walk>=0;
    // The same transverse subdivisions on the full width and the narrow
    // seal at the end keep the joints closed over the cylinder.
    const traffic=a<60&&b> -49?{step:.512,depthStep:.586,wear:passageWear}:{step:1.662};
    const aged=rand(.86,1.008);
    function piece(a,b,j,mat,tone,color=0xffffff,swapped=true){
      const c=rows[j],d=rows[j+1];
      p.rect(mat,a,b,c,d,COURT,{swapped,walk:false,tone,color,...traffic});
      positions.push([a,b,c,d]);
    }
    // A shared shear key supports each construction joint. Keep the same
    // longitudinal subdivisions across the curve to avoid T junctions.
    for(let j=0;j<rows.length-1;j++){
      const here=(...args)=>piece(a,b-.035,j,...args);
      if(j===0)here(stone,aged*.754,0xece6cf);
      if(j===1)here(block,.496,0xb8a697);
      if(j===2)here(block,aged*.862,gates?0xfff6df:0xf1f6f1);
      if(j===3||j===5)here(stone,aged*(gates?.956:.657),0xe5d8c3);
      if(j===4){
        if(landing)here(block,gates?1.116:.983,gates?0xfff6e2:0xf7f0e5,false);
        else here(clay,aged*.916,0xcbdde7,false);
      }
      if(j===6)here(block,.567,0xb7b7ac);
      if(j===7)here(block,aged*(landing?.942:.733),landing?0xfff8e7:0xdddcd1);
      if(j===8)here(stone,.543,0xd6c8b1);
      if(j===9)here(block,aged*.612,0xc3bcaa);
      piece(b-.035,b,j,block,.272,0xa3a198);
    }
  }
  p.access.rect(-190,110.001,-132,-118,COURT,'Tamarind Quay','concrete',0);
  return positions;
}

