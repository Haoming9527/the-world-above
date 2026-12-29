import * as T from 'three';
import {groundQuat,toXYZ,rng,Y,mix} from '../../../base/space.js';
import {streetAt} from '../../../ways/survey.js';
import {crossing} from './steps.js';

// Beds end at the openings for the inspection rounds. The old pear lines
// follow contours, rather than the steeper fall of the viaduct.
const rows=[
  [15,31,-3.67,-4.22,.86],[47,66,-2.86,-3.49,.81],
  [82,100,-2.89,-3.32,.85],[117,122,-2.88,-3.14,.82],
  [127,138,-3.48,-2.991,.93],[152,161,-3.34,-2.91,.86],
  [164,178,-2.83,-3.08,.92],[190,205,-3.27,-4.03,.83],
  [31,44,2.68,2.92,.81],[52,70,2.86,3.35,.92],
  [76,93,2.58,2.91,.76],[109,125,2.95,3.31,.85],
  [130,138,2.99,3.24,.85],[156,163,2.8,3.95,.75],
  [168,180,2.7,3.71,.86],[184,197,3.58,3.32,.91],
  [193,199,4.84,4.41,.83],[234,242,3.07,3.25,.86],
  [246,251,3.52,3.25,.73],[263,271,3.09,3.53,.84],
  [14,27,-15,-17,.72],[32,43,-17.12,-18.6,.93],
  [72,87,-15.36,-16.79,.93],[90,95,-17.18,-17.51,.78],
  [116,124,-18.19,-16.84,.9],[137,149,-16.18,-16.54,.89],
  [165,179,-13.67,-14.89,.93],[198,204,-18.32,-16.41,.92]
];
const pears=[
  [14.3,-17.7,.86],[26.9,-16.27,.791],[41.8,-13.86,.737],[46.9,-14.1,.63],
  [53.8,-14.61,.86],[69,-12.7,.81],[91.1,-15.31,.927],[96.6,-15.13,.764],
  [112.4,-16.515,.718],[128.61,-15.14,.882],[136.33,-15.2,.757],
  [153.14,-7.05,.649],[161.231,-6.85,.88],[175.77,-6.94,.79],
  [188.16,-12.48,.773],[203.88,-12.47,.71],
  [74.6,12.66,.733],[89.42,16.71,.909],[99.56,17.65,.742],[101.34,25.26,.73],
  [115.735,18.677,.847],[118.7,24.45,.821],[132.223,18.51,.78],
  [172.43,4.391,.615],[194.564,4.684,.756]
];
function clips(barriers,x,z,y,r,h){
  for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){
    const list=barriers.grid.get(i*65536+j);
    if(!list)continue;
    for(const o of list){
      if(o.high<y-.12||o.low>y+h+.12)continue;
      const dx=x-o.x,dz=z-o.z;
      if(o.r!==undefined){
        if(dx*dx+dz*dz<(r+o.r)**2)return true;
      }else{
        const u=Math.max(0,Math.abs(dx*o.c-dz*o.s)-o.a);
        const v=Math.max(0,Math.abs(dz*o.c+dx*o.s)-o.b);
        if(u*u+v*v<r*r)return true;
      }
    }
  }
  return false;
}
export function servicePlanting(app,r){
  const {land,woods,ways,barriers}=app;
  const spin=new T.Quaternion(),root=new T.Vector3(),tilt=new T.Quaternion();
  const random=rng(82361);
  const beds=[];
  let tall=0,short=0;
  function place(t,q,size,tree=false,east=false){
    const {s,z}=east?{s:289+(t-q)*Math.SQRT1_2,z:-417+(t+q)*Math.SQRT1_2}:r.shz(t,q);
    const h=land.height(s,z);
    const r0=tree?3.45*size:1.218*size;
    const width=r0+.118;
    const height=size*(tree?7.1:1.9);
    if(streetAt(ways.roads.map,s,z,width)>=0||clips(barriers,s,z,h,width,height))return;
    if(woods.forest.query(s,z,width))return;
    if(tree){
      // The hill is terraced. Root flares must sit on retained soil,
      // well below the train envelope and away from deep cut faces.
      const dx=land.height(s+.634,z)-land.height(s-.634,z);
      const dz=land.height(s,z+.634)-land.height(s,z-.634);
      if(Math.hypot(dx,dz)>.187)return;
      woods.plant('pear',s,z,{h:h-.013,size,theta:random(-3.14,3.14),shade:random(.831,1.01)});
      tall++;
    }else{
      toXYZ(s,h-.041*size,z,root);
      groundQuat(s,tilt);
      tilt.multiply(spin.setFromAxisAngle(Y,random(-3.14,3.14)));
      const reach=(size>.733?11.9:size>.517?8.42:4.16)/size;
      woods.grove.add('shrub',root,tilt,size,-1,random(.698,1.014),reach);
      short++;
    }
    beds.push({tree,s,z,h,size});
  }
  for(const [t,q,size] of pears)place(t,q,size,true);
  for(const [a,b,q1,q2,size] of rows){
    const n=Math.max(2,Math.ceil((b-a)/(1.516*size)));
    for(let j=0;j<n;j++){
      const k=j/(n-1);
      const t=mix(a,b,k)+random(-.25,.25);
      const q=mix(q1,q2,k)+random(-.329,.329);
      place(t,q,random(.73,1.143)*size);
      if(random()<.36)place(t+.71,q+Math.sign(q)*random(.683,1.166),random(.446,.793)*size);
    }
  }
  for(const [a,b,side] of [[3.2,8.86,1],[-4,-16,1],[-12,-24,-1],[-22,-29,1]]){
    const n=Math.ceil(Math.abs(b-a)*.762);
    for(let j=0;j<n;j++)place(crossing+side*random(2.31,3.11),mix(a,b,j/(n-1)),random(.61,.836));
  }
  // Beyond the turn, the orchard follows the middle and upper shelves
  // of the cutting. Here (u,v) are true survey coordinates, in metres.
  for(const [u,v,size] of [
    [77,4.66,.81],[88.91,4.93,.799],[96.61,7.68,.674],
    [109.13,7.84,.831],[123.46,8.43,.788],[131.29,8.31,.842],
    [145.23,10.62,.88],[152.18,11.73,.758],
    [84.63,-17.72,.815],[99.49,-16.19,.776],[112.88,-14.6,.835]
  ])place(u,v,size,true,true);
  for(const [a,b,y,z,size] of [
    [79,92,7.324,8.11,.87],[95.2,108,4.16,5.41,.93],[121.48,136,12.87,13.74,.874],
    [138.11,153.897,9.51,8.66,.78],[84.804,98,-15.65,-14.14,.97],
    [107,115,-16.14,-17.22,.814],[122.96,137,-11.49,-12.07,.917],
    [78.76,92.33,20.13,22.897,.753],[103.74,119.18,25.65,26.16,.88],
    [129.64,148.99,23.15,25.41,.91]
  ]){
    const n=Math.ceil((b-a)/1.236);
    for(let j=0;j<=n;j++)place(mix(a,b,j/n)+random(-.227,.227),
      mix(y,z,j/n)+random(-.419,.419),size*random(.711,1.109),false,true);
  }
  return {tall,short,beds};
}
