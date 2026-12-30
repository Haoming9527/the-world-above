import {cutting} from './scarp.js';
import {Frame} from '../../../../quay/works.js';
import {R} from '../../../../base/space.js';

// Chainage along the old irrigation gallery, then the two offsets of
// the spring wall. The retaining bank steps back around mature root
// systems and the downpipes on the underside of the newer railway.
// start, end, v1, v2, depth, openings, impost, rise, coping, trim.
export const filters=[
  [10.29,20.932,-7.73,-6.488,4.623,3,1.372,.812,3.283,0],
  [37.23,52.103,-6.231,-4.433,6.36,3,1.868,1.488,4.736,1],
  [67.31,73.8,-4.105,-3.273,6.91,1,2.118,1.297,5.204,2],
  [81.298,107.432,-1.441,1.327,7.798,5,2.095,1.592,5.631,3],
  [117.55,141.532,2.328,5.106,7.849,6,1.667,1.138,5.238,4]
];

export function filterPlan(height){
  const plans=[];
  for(const [a,b,v,f,depth,n,spring,rise,h,style] of filters){
    const [s,z]=cutting((a+b)*.5,(v+f)*.5);
    const [s0,z0]=cutting(a,v),[s1,z1]=cutting(b,f);
    const alt=height(s,z);
    const ds=(s1-s0)*(1-alt/R),dz=z1-z0;
    const angle=-Math.atan2(dz,ds);
    const frame=new Frame(s,alt,z,angle);
    const width=Math.hypot(ds,dz),bay=width/n;
    function terrain(x,q){
      const p=frame.intrinsic(x,0,q);
      return height(p.x,p.z)-p.y;
    }
    let sill=-Infinity,bottom=Infinity,back=-Infinity;
    for(let i=0;i<=48;i++){
      const x=(i/48-.5)*width;
      sill=Math.max(sill,terrain(x,-.486));
      bottom=Math.min(bottom,terrain(x,.426));
      back=Math.max(back,terrain(x,-depth));
    }
    sill+=.115;
    bottom-=1.12;
    const cap=alt+Math.max(h+sill,back+.416);
    plans.push({frame,s,z,angle,alt,style,depth,n,width,bay,rise,spring:sill+spring,
      h:cap-alt,sill,bottom,back,span:bay-(style===2?1.88:1.178)});
  }
  return plans;
}

// Local service street at the toe of the retaining wall. The original
// granite stays under the guideway while the re-laid collector is limestone.
export const conduit=[
  [2.98,-4.32],[7.12,-4.27],[9.39,-4.73],[20.97,-4.51],
  [23.54,-5.734],[31.477,-5.683],[37.482,-4.679],[39.612,-3.326],
  [43.066,-3.249],[44.879,-2.203],[50.429,-2.242],[52.768,-.22],
  [55.17,-.107],[57.885,1.482],[62.066,1.345],[64.073,1.899],
  [73.642,1.931],[74.989,2.523],[80.361,2.895],[81.433,2.388],[85.712,2.142],
  [88.75,1.638],[91.843,2.16],[96.853,1.832],[105.781,3.036],
  [108.796,2.941],[109.781,3.01],[111.322,4.259],[118.062,4.752],
  [124.43,5.323],[131.342,5.777],[139.2,7.074],[142.193,7.981]
];

// A dogleg clears the house, its garden wall and the pear at the
// foot of the descent. The last two marks meet the letterpress mews.
export const wellLane=[
  [106.65,39.1],[106.59,40.092],[105.62,40.83],[102.698,41.107],[101.11,41.994],
  [100.645,43.491],[100.419,45.645],[100.665,46.837],[99.547,47.985],[96.98,48.133]
];

export function servicePads(survey,ribbon,panel){
  const run=(w,p,label,k=1)=>ribbon(k,w,p.map(([u,v])=>cutting(u,v)),'conduit '+label);
  run(2.81,conduit.slice(0,5),'bottom');
  run(2.184,conduit.slice(4,9),'ash');
  run(2.743,conduit.slice(8,14),'rose');
  run(2.51,conduit.slice(13,20),'pressed');
  run(2.442,conduit.slice(19,27),'throat');
  run(2.189,conduit.slice(26),'tail');
  run(2.347,wellLane,'pear');
  panel(2,...cutting(106.65,39.87),4.041,3.143,-Math.PI*.25,.299);
  panel(1,...cutting(116.6,5.797),4.373,3.997,-Math.PI*.25,.26);
  for(const p of filterPlan(survey.height)){
    const t=p.style;
    const d=[5.922,4.165,4.004,3.585,3.037][t];
    const offset=t===1?1.067:0; // Hedge at the older west bank.
    const pad=p.frame.intrinsic(offset,0,d*.5-.326);
    panel(t===1||t===3?3:2,pad.x,pad.z,p.width+1.738-2*offset,d,p.angle,.351);
    panel(6,p.s,p.z,p.width+.1,.538,p.angle,.013);
    const mass=p.frame.intrinsic(0,0,-.5*p.depth);
    panel(8+p.h,mass.x,mass.z,p.width,p.depth,p.angle,.063);
  }
  // Paving broadens only at the ladder cradles and hydrant couplings.
  for(const [u,v,w,d,k] of [[4.553,-4.739,9.726,4.44,2],[41.681,-.997,5.805,7.289,3],
    [51.019,-1.015,7.064,6.494,2],[71.739,.403,8.553,5.243,3],
    [77.406,.679,6.74,5.601,2],[83.542,1.292,7.511,4.915,3],
    [112.976,2.062,8.295,7.602,2],[115.652,4.533,6.107,4.833,1]]){
      panel(k,...cutting(u,v),w,d,-.887,.473);
  }
}
