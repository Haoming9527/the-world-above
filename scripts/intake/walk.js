import * as T from 'three';
import {Player} from '../../src/controls/physics.js';
import {S,H,Z} from '../../src/intake/works.js';
import {stair} from '../../src/intake/landing.js';
import {test} from '../../src/intake/experiment.js';

const x=(stair.x0+stair.x1)/2;
export const trips={
  lobby:[[0,-28],[0,-8.482]],
  gallery:[[0,-9.66],[7.84,-9.66],[7.84,2.134],[11.477,2.134],[11.477,9.718],[-7.315,9.718],[-7.315,-9.317],[0,-9.317]],
  mechanism:[[7.751,-8.618],[test.x,-8.618],[test.x,-6.162]],
  pump:[[-7.717,-8.549],[-10.298,-8.549],[-10.298,-7.504]],
  exit:[[-8.137,0],[-17.018,0]],
  sideDoor:[[15.655,0],[7.749,0]],
  rear:[[0,9.115],[0,14.321]],
  westThreshold:[[-48.314,0],[-42.038,0]],
  eastThreshold:[[42.113,0],[36.144,0]],
  northThreshold:[[0,31.318],[0,25.341]],
  intake:[[-40.524,-34.851],[-40.524,-39.478],[-43.417,-39.478],[-43.417,-47.385]],
  service:[[-31.954,-34.884],[-31.954,-39.876],[6.766,-39.876],[6.766,-45.624],[-6.833,-45.624],[x,-45.624],[x,-35.206]],
  stairs:[[x,-35.904],[x,-45.57],[7.066,-45.57],[7.066,-39.856],[-31.841,-39.856],[-31.841,-34.257]],
};

export function walk(app,travel=trips){
  const {barriers,world}=app;
  const tmp=new T.Vector3(),player=new Player(new T.PerspectiveCamera(),barriers);
  const data={},errors=[];
  for(const [id,route] of Object.entries(travel)){
    const first=route[0];
    const h=world.surface(first[0]+S,first[1]+Z,.42);
    const p=player.p;
    player.pose([first[0]+S,h,first[1]+Z],0,0);
    let dist=0,rise=0,min=h,max=h,ticks=0;
    for(let i=1;i<route.length;i++){
      const [tx,tz]=route[i];
      const x=tx+S,z=tz+Z;
      let length=Math.hypot(x-p.x,z-p.z),prev=length,still=0;
      for(let j=0;j<3000&&length>.033;j++){
        player.yaw=Math.atan2(p.x-x,p.z-z);
        tmp.copy(p);
        player.tick(1/60,{x:0,z:-1,run:length>1.2},world,true);
        ticks++;
        min=Math.min(min,p.y);max=Math.max(max,p.y);rise=Math.max(rise,Math.abs(tmp.y-p.y));
        dist+=Math.hypot(p.x-tmp.x,p.z-tmp.z);
        length=Math.hypot(x-p.x,z-p.z);
        still=length>prev-.0001?still+1:0;prev=length;
        if(still>22||j===2999){
          errors.push({id,waypoint:i,s:p.x,h:p.y,z:p.z,miss:length});
          break;
        }
      }
      if(errors.at(-1)?.id===id)break;
      player.velocity.set(0,0,0);
    }
    if(['stairs','service'].includes(id)&&(Math.abs(min+1.5)>.002||Math.abs(max-H)>.002)){
      errors.push({id,message:'landing datum',min,max});
    }
    if(rise>.17)errors.push({id,message:'rise',rise});
    data[id]={metres:+dist.toFixed(3),maxRise:+rise.toFixed(5),ticks};
  }
  return {data,errors};
}
