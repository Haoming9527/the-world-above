import {layOut} from './courtyard.js';
import {plantBeds} from './gardens.js';
import {sunShades} from './canvas.js';
import {civicFootprints,civicFrame,civicSeats} from '../../../../civic/sites.js';
import {parkingShade} from './page.js';

// Siting is in the tangent frame of each licence. The existing inventory
// handles alignment to the rendered heightfield, steering around supports,
// pooling, lighting, occupied seats and public interactions.
const furniture=[
 ['table','cafe',-3.118,6.078,.062],
 ['table','cafe',3.227,6.304,-.173],
 ['table','cafe',4.638,8.841,.224],
 ['table','cafe',7.499,7.932,1.483],
 ['table','fountain',7.806,4.521,.205],
 ['table','bicycle',-8.498,3.099,1.633],
 ['mill','cafe',-4.68,6.653,.041],
 ['mill','cafe',-4.735,8.802,.158],
 ['mill','cafe',-7.976,8.05,-1.463],
 ['mill','rack',8.236,6.186,-.183],
 ['mill','recycle',-13.837,2.267,1.551],
 ['mill','bench',-12.842,8.869,-.42],
 ['inn','cafe',3.275,5.718,-.049],
 ['inn','cafe',3.555,8.073,.133],
 ['inn','cart',-5.31,1.316,-1.4],
 ['tea','cafe',1.853,5.726,.08],
 ['studio','bench',-4.533,4.487,-.012],
 ['winter','bicycle',-2.618,3.801,.072],
 ['workroom','bicycle',-1.951,1.821,-.151],
 ['sail','cart',-1.419,3.203,.061]
];

const shades=[
 ['inn',3.532,6.877,1.878,.471,0xdbc299],
 ['table',4.072,7.667,2.098,.167,0xe3d5b4],
 ['mill',-4.538,7.863,1.996,-.431,0xb95129]
];
export function placeCourts(survey,plan){
  const {figures,panel}=plan,parasols=[],places=[];
  function site(type,x,z,theta=0){
    const frame=figures.find(f=>f.type===type);
    const [s,b]=frame.spot(x,z);
    return {s,z:b,h:survey.height(s,b),yaw:frame.a+theta,type};
  }
  for(const [i,[type,kind,x,z,a]] of furniture.entries()){
    const q=site(type,x,z,a);
    const [w,d]=civicFootprints[kind];
    Object.assign(q,{kind,seed:5574+i,id:'river-court-'+i,neighbours:[]});
    places.push(q);
    panel(6,q.s,q.z,w*.852,d*.81,q.yaw,.081);
    if(kind==='rack'||kind==='bicycle')parkingShade(q,plan.surface.at(-1));
  }
  for(const [type,x,z,r,a,color] of shades){
    const q=site(type,x,z,a);
    Object.assign(q,{r,color});
    parasols.push(q);
    panel(6,q.s,q.z,.586,.586,q.yaw,.211);
    panel(102.867,q.s,q.z,r*1.75,r*1.75,q.yaw,.844*r);
  }
  const gardens=plantBeds(survey,plan);
  for(const [i,[kind,x,z,a]] of [
    ['bench',-1.635,-2.379,Math.PI*.5],
    ['bench',-1.625,3.687,Math.PI*.5],
    ['fountain',-1.252,.208,Math.PI*.5],
    ['cafe',1.306,.164,Math.PI*.5],
    ['cafe',1.211,2.974,Math.PI*.5]
  ].entries()){
    const p=gardens.market.intrinsic(x,0,z),s=p.x;
    const yaw=gardens.market.a+a;
    const q={s,z:p.z,h:survey.height(s,p.z),yaw,type:'kiosk',kind,seed:2738+i,
      id:'market-stoop-'+i,neighbours:[]};
    places.push(q);
    const [w,d]=civicFootprints[kind];
    panel(6,q.s,q.z,w*.851,d*.814,yaw,.081);
  }
  const landings=plan.orchard&&layOut(survey,plan,places,parasols);
  return {...landings,places,parasols,curtains:sunShades(plan),...gardens};
}

const roster=[
 [1,0,356,514],[1,1,358,496],
 [6,0,306,474],[6,1,304,469],
 [36,0,351,435],[36,1,357,447]
];
export function regulars(app,courts){
  if(!app.crowd?.settle)return;
  roster.forEach(([index,n,a,b],i)=>{
    const site=courts.places[index];
    const f=civicFrame(site),pose=civicSeats.cafe[n];
    const seatKey=site.id+'-'+n;
    site.neighbours[n]=app.crowd.settle(2850+i,f,pose,true,{seatKey,hours:[a,b],converse:true});
  });
}
