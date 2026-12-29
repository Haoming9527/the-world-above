import * as T from 'three';
import {Player} from '../../src/controls/physics.js';
import {S,H,Z} from '../../src/lido/site.js';

const rim=Array.from({length:45},(_,i)=>{
  const a=i*Math.PI/22;
  return [11.473*Math.cos(a),15.258*Math.sin(a)];
});
export const trips={
  west:[[-28.177,0],[-1.234,0]],
  south:[[0,30.241],[0,4.632],[-5.529,4.632]],
  north:[[0,-30.161],[0,-10.286]],
  east:[[26.164,0],[4.372,0]],
  westWalk:[[-16.082,-15.913],[-16.082,15.861]],
  eastWalk:[[17.834,-18.94],[17.834,18.697]],
  spray:[[-.861,3.436],[2.849,3.436],[2.849,-2.146],[-2.176,-2.146],[-2.176,2.576]],
  axis:[[-15.082,-1.237],[17.812,-1.237]],
  perimeter:rim,
  changing:[[-13.637,17.516],[13.337,17.516]],
  deck:[[-11.813,-15.236],[11.316,-15.236]],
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
    if(rise>.17)errors.push({id,message:'rise',rise});
    data[id]={metres:+dist.toFixed(3),maxRise:+rise.toFixed(5),ticks};
  }
  return {data,errors};
}
