// Shared by the headless fixture and the running browser. Use the game's
// own integration and swept collision, at the two display clock rates.
import {BODY} from '../../src/controls/physics.js';
import {S,Z,station,ground,HALF,sides} from '../../src/fold/route.js';

const expect=(condition,message)=>{if(!condition)throw Error(message)};
const round=x=>Math.round(x*1e5)/1e5;

export function crossing(app){
  const {user,world}=app;
  const p=user.p;
  const walk=[],rail=[];
  let total=0,discrepancy=0,landings=0,ends=0,returns=0;
  for(const hz of [30,60]){
    for(const run of [true,false]){
      for(const sign of sides){
        const start=sign===1?-6:224;
        const finish=sign===1?224:-6;
        const z=Z(start);
        const h=world.surface(S,z,Infinity);
        user.pose([S,h,z],sign===1?0:Math.PI,0);
        let count=0,rise=0,peak=0;
        let speed=Infinity;
        const input={x:0,z:-1,run};
        while(sign*(finish-station(p.z))>0&&count<hz*180){
          const before=p.y;
          user.tick(1/hz,input,world,true);
          rise=Math.max(rise,Math.abs(p.y-before));
          const t=station(p.z);
          if(t>=.01&&t<=199.99){
            peak=Math.max(peak,p.y);
            discrepancy=Math.max(discrepancy,Math.abs(ground(t,p.x-S)-p.y));
            speed=Math.min(speed,user.speed);
          }
          ++count;
        }
        const end=station(p.z);
        expect(sign*(end-finish)>=0,'Crossing obstructed at '+p.toArray());
        expect(speed>(run?4.2:1.5),'A seam checked motion at '+hz+' Hz');
        expect(rise<.04,'Discontinuous landing at '+hz+' Hz');
        total+=count;
        walk.push({hz,run,sign,frames:count,peak:round(peak),rise:round(rise),slowest:round(speed)});
      }
    }
    // Approach from both quays, close to the inner face of each guard.
    // Then aim directly at each casting, testing for gaps at its edges.
    for(const sign of sides)for(const side of sides){
      const far=sign<0,start=far?201.1:-1.1;
      const enter=(offset)=>{
        user.pose([S+offset*side,.119,Z(start)],far?Math.PI:0,0);
        for(let i=0;i<hz;i++){
          user.tick(1/hz,{x:0,z:-1,run:true},world,true);
          total++;
        }
        return sign*(station(p.z)-start);
      };
      const offset=HALF-BODY-.014;
      expect(enter(offset)>3.6,'Guard caught sleeve at '+p.toArray());
      expect(Math.abs(Math.abs(p.x-S)-offset)<.003,'Skew through the opening');
      returns++;
      for(const x of [2.869,3.065,3.279,3.624]){
        const run=enter(x);
        expect(run<.599&&run>.483,'Unsealed casting at '+p.toArray());
        ends++;
      }
    }
    for(const sign of sides){
      for(const start of [1.5,17,44,69,96,131,152,192]){
        user.pose([S,ground(start),Z(start)],0,-.14);
        const input={x:sign,z:-1,run:true};
        let peak=0;
        for(let j=0;j<2*hz;j++){
          user.tick(1/hz,input,world,true);
          peak=Math.max(peak,Math.abs(p.x-S));
        }
        const ahead=station(p.z)-start;
        expect(Math.abs(peak-(HALF-BODY))<.004,'Rail gap at '+p.toArray());
        expect(ahead>5.37,'Diagonal slide obstructed at '+p.toArray());
        rail.push([hz,sign,start,round(peak),round(ahead)]);
        total+=2*hz;
      }
    }
  }
  for(const x of [-2.5,0,2.47])for(const t of [1,26,46,81,130,154,189,199.99]){
    user.pose([S+x,8.741,Z(t)],0,-.359);
    user.fly(true,world);
    expect(user.fly(false,world),'Missed a free-flight landing');
    expect(Math.abs(p.y-ground(t,x))<.002,'Landed below the deck at '+p.toArray());
    landings++;
  }
  expect(discrepancy<.0003,'Player height and deck diverged');
  return {walk,rail:rail.length,total,discrepancy,landings,ends,returns};
}

