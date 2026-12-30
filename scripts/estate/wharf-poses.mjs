// Ground-relative views for world.mjs and the two application checks.
import {Vector3} from 'three';
import {measure} from './survey.mjs';
import {design} from '../../src/land/estate/near.js';
import {tangentAt,toSHZ,toXYZ,upAt} from '../../src/base/space.js';
import {BODY,EYE} from '../../src/controls/physics.js';
import {alterations} from '../../src/land/estate/wharf/orders.js';

export const stations={
  shore:[[178,44,-168],[199,8,-362],6.65],
  doorstep:[[172,1.68,-375.2],[169.285,1.47,-381.85],9.22],
  nursery:[[184.57,6.38,-361.8],[192.45,5.76,-359.39],8.069],
  market:[[190.7,9.5,-342.6],[193,4.9,-364],7.4],
  warehouses:[[284,23.1,-434.6],[307,14,-458],8.23],
  laboratory:[[311.28,12.35,-355.65],[306.58,10.66,-340.43],9.71],
  night:[[236.73,9.18,-376.23],[244.58,9.02,-382.55],20.1]
};
const details={
  front:[[166,7.6,-343],[178,11,-387],6.9],
  gallery:[[172.98236,12.34456,-374.75041],[176.92206,11.12197,-382.10884],12.21],
  garden:[[163.9746,8.34768,-382.06217],[168.16466,7.72708,-387.25617],9.53],
  service:[[163.70153,7.63907,-437.48805],[164.04563,3.6269,-442.08754],14.3],
  roof:[[186,29,-364],[179,14,-387],6.9],
  fan:[[175.76129,24.1219,-381.76047],[181.51414,20.11713,-388.1224],9.57],
  drum:[[311.27796,12.35511,-355.64756],[306.58324,10.66256,-340.42754],9.71],
  oculus:[[235.178,17.50352,-375.17123],[245.76095,16.23439,-382.38589],7.3],
  landingNight:[[236.72868,9.1755,-376.22908],[244.57562,9.02145,-382.54799],20.1],
  dark:[[164,5.1,-358],[179,7,-385],21.3],
  malt:[[304,11.5,-442],[313.5,10,-449.5],12.51],
  maltTop:[[313.36,21,-444.31],[313,17,-449],15.63],
  atelier:[[236,14,-611],[251,9,-631],8.89]
};

export function approaches(){
  const site=measure({river:true}),targets=[],views={};
  for(const [id] of alterations){
    const e=design(site,id);
    for(const f of e.facades.filter(f=>f.entry&&!f.door)){
      const u=(f.entryColumn+.5-f.cols*.5)*f.unit,v=f.y?2.18:1.57;
      const point=(x,z,h=0)=>{
        const t=x*f.cos+z*f.sin;
        return f.origin.clone().add(new Vector3(e.X*t-e.Y*h,e.Y*t+e.X*h,z*f.cos-x*f.sin));
      };
      const relative=p=>{
        const at=toSHZ(p);
        return [at.x,at.y-site.height(at.x,at.z),at.z];
      };
      const space=.5*f.entry.width-BODY,grid=[];
      for(let i=-2;i<=2;i++)for(let j=0;j<10;j++){
        grid.push(toSHZ(point(u+.404*i*space,.61+j*.14)).toArray());
      }
      targets.push({id,deck:f.y,start:toSHZ(point(u,v)).toArray(),yaw:Math.atan2(f.sin,f.cos),
        v,target:point(u,0,EYE).toArray(),grid});
      views['entry'+id+'at'+f.side]=[relative(point(u,f.y?2.18:2.8,1.6)),
        relative(point(u,0,1.12)),id%2?15.728:8.913,71.48];
    }
  }
  return {targets,views};
}

// tests/perf.mjs takes ground-chart feet and two angles. The photograph
// and timestamp tools above take eye and aim points relative to grade.
function playback(mobile){
  const {height}=measure({river:true});
  const views={seat:null};
  for(const [name,[[s,h,z],[u,v,w],hour]] of Object.entries(stations)){
    const level=h+height(s,z);
    const line=toXYZ(u,v+height(u,w),w).sub(toXYZ(s,level,z));
    const x=line.dot(tangentAt(s)),y=line.dot(upAt(s));
    const pose=[[s,level-EYE,z],Math.atan2(-x,-line.z),Math.atan2(y,Math.hypot(x,line.z))];
    views[name]={pose,hour};
  }
  return {views,mobile,live:true,width:mobile?390:1920,height:mobile?844:1080,
    dpr:mobile?2:1,frames:96,q:mobile?0:2,url:process.env.WORLD_URL};
}

if(process.argv[1]?.endsWith('/wharf-poses.mjs')){
  const views=process.argv.includes('--playback')?playback(process.argv.includes('--touch')):
    process.argv.includes('--entries')?approaches().views:
    process.argv.includes('--details')?details:stations;
  console.log(JSON.stringify(views));
}
