import * as T from 'three';
import {R,Y,TAU,clamp,mix,rng,toXYZ,toSHZ,groundQuat} from '../base/space.js';
import {Frame} from '../quay/works.js';
import {COURT} from '../quay/address.js';
import {PEARS} from '../pear/index.js';

export const turn=Math.PI,half=turn/2,both=[-1,1];
export const title='Old Seed Garden';
export const west=9.747,east=60.896,north=-114.372,south=-65.313;
export const centre=30.414,lane=-91.5,walk=1.98,path=.056;
export const oldTree=[36.524,-97.002],lastTwig=[35.62,-80.82];
export const frame=(s,z,angle=0,h=0)=>new Frame(s,h,z,angle);
export const limit=[west,north,east,south];
export const entries=[
  [west,lane,-half,'Landing'],
  [east,lane,half,'East gate'],
  [centre,north,turn,'Water gate'],
  [centre,south,0,'School orchard']
];
export function walls(){
  const list=[];
  for(const [s,z,angle,place] of entries){
    const lo=angle===0?west-s:angle===turn?s-east:angle===half?z-south:north-z;
    const hi=angle===0?east-s:angle===turn?s-west:angle===half?z-north:south-z;
    const f=frame(s,z,angle);
    const straight=angle===turn||angle===0;
    const at=d=>straight?frame(s+(angle===0?d:-d),z,angle):f.offset(d,0,0);
    list.push({at,f,lo,hi,place,s,z,angle});
  }
  return list;
}
export function orchard(){
  const trees=[],rand=rng(4203804);
  function add(s,z,h,variant){
    const plant=PEARS[variant];
    const tree={s,z,h,variant,scale:h/plant.height,r:h/plant.height*plant.radius,
      yaw:variant?rand(-turn,turn):0,shade:variant?rand(.88,1.048):1};
    trees.push(tree);
  }
  add(...oldTree,5.6,0);
  const stations=[-109.891,-103.569,-97.145,-85.267,-78.842,-72.42];
  for(const [i,x] of [14.031,20.067,25.261,36.482,43.483,50.044,56.432].entries()){
    for(let j=0;j<stations.length;j++){
      if(i===2&&j>2||i===3&&j>=2||i>=5&&j<2||i===6&&j===2||i===4&&j===5)continue;
      if(i===0&&j===4||i===5&&j===4)continue;
      const variant=1+Math.floor(rand(0,3));
      const size=i===2?rand(3.07,4.02):rand(3.233,4.75);
      add(x+rand(-.391,.296),stations[j]+rand(-.317,.334),size,variant);
    }
  }
  return trees;
}
export function plantPears(app,pears,trees){
  for(const t of trees){
    const {s,z,h,yaw,variant,scale,r,shade}=t;
    pears.add(toXYZ(s,.026,z),yaw,h,variant,shade);
    app.barriers.post(s,z,scale*PEARS[variant].trunk+.018,-.24,2.669);
    t.mulch=variant?.83*scale:1.12;
  }
  pears.commit();
}

