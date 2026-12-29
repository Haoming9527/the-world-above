// Six-directional irradiance probes at the body, chest and head. Each
// location has the same sources, static occlusion and transfer weights as
// the corresponding architectural bake. All positions are local metres.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import * as T from 'three';
import {cafeOrigin} from '../../src/quay/shop.js';
import {lots} from '../../src/quay/market-light.js';
import {seats as library} from '../../src/archive/desks.js';
import {seats as terrace} from '../../src/cafe/terrace.js';

const [, ,baker,out,cafe,workshop,grafts,archive]=process.argv;
if(!archive)throw Error('Expected bake executable, output directory and cafe, workshop, grafts and archive scene exports');
const groups={
  cafe:{file:cafe,frame:cafeOrigin,base:.268,gain:1.07,
    places:[[3,-.16,0,-.70,0],[5,2.08,0,-.76,0],[6,...terrace[0]],[1,...terrace[1]]]},
  workshop:{file:workshop,...lots.workshop,
    places:[[51,1.997,0,-2.486,0],[52,1.839,0,-.773,Math.PI]]},
  grafts:{file:grafts,...lots.grafts,
    places:[[53,-.66,0,-3.17,.10],[54,-1.33,0,-1.19,-.91]]},
  archive:{file:archive,...lots.archive,places:[[55,...library[4]],[56,...library[2]]]}
};
await mkdir(out,{recursive:true});
const layout={stations:[],values:[]};
const axes=[[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]];
for(const [key,{file,frame,base,gain,places}] of Object.entries(groups)){
  const meta=JSON.parse(await readFile(join(file,'meta.json'),'utf8'));
  if(meta.section!==key||meta.suns.length!==4)throw Error('Mismatched section '+key);
  const points=[];
  for(const [id,x,seat,z,angle] of places){
    const levels=seat?[.51,.87,1.23]:[.69,1.12,1.55];
    layout.stations.push({id,base,gain,levels,location:[x,seat,z,angle],section:key,hash:meta.hash});
    const face=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle);
    for(const y of levels){
      for(const axis of axes){
        const n=new T.Vector3(...axis);
        // Sample the moving body on the exposed side. For seated
        // visitors keep the downward sample above the seat cushion.
        const p=new T.Vector3(0,y,seat?.073:.047).addScaledVector(n,.126);
        if(seat)p.y=Math.max(p.y,seat+.008);
        p.applyQuaternion(face).add(new T.Vector3(x,0,z)).applyQuaternion(frame.q);
        n.applyQuaternion(face).applyQuaternion(frame.q);
        points.push(...p.toArray(),...n.toArray());
      }
    }
  }
  if(key==='archive'){
    // The reader's stationery rests closer to the green table lamp than
    // the reader. Measure the desktop separately at twenty points.
    const [x,,z,a]=library[2];
    const pose=frame.offset(x,0,z,a);
    for(let t=0;t<5;t++)for(let s=0;s<4;s++){
      const here=pose.point(-.018+(.5-s/3)*.208,.7704,.641+(.5-t/4)*.278).sub(frame.p);
      const n=new T.Vector3(0,1,0).applyQuaternion(pose.q);
      points.push(...here.toArray(),...n.toArray());
    }
    // An outstretched hand is closer to the reading lamps. At this
    // distance the flux changes rapidly from the elbow to the fingertips.
    for(const [_,px,,pz,turn] of places){
      const body=frame.offset(px,0,pz,turn);
      const folder=px>0;
      for(const z of [.29,.615])for(const axis of axes){
        const n=new T.Vector3(...axis);
        const here=new T.Vector3(folder?.139:-.095,folder?.864:.816,z).addScaledVector(n,.029);
        here.applyMatrix4(body.mat).sub(frame.p);
        n.applyQuaternion(body.q);
        points.push(...here.toArray(),...n.toArray());
      }
    }
  }
  const pts=join(out,key+'.bin'),radiance=join(out,key+'-light.bin');
  await writeFile(pts,Buffer.from(Float32Array.from(points).buffer));
  execFileSync(resolve(baker),[join(file,'tri.bin'),pts,radiance,'--spp','32768','--bounces','4',
    ...meta.suns.flatMap(p=>['--sun',...p.map(String)]),'--quiet'],{stdio:'inherit'});
  const raw=await readFile(radiance);
  const samples=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4);
  if(samples.length!==18*points.length/6||!samples.every(v=>v>=0&&Number.isFinite(v)))throw Error('Invalid radiance '+key);
  const values=Array.from(samples,x=>Number(x.toFixed(6)));
  if(key==='archive'){
    layout.paper=values.splice(18*18*places.length,20*18);
    layout.arms=values.splice(18*18*places.length);
  }
  layout.values.push(...values);
  for(let k=0;k<places.length;k++){
    const pick=c=>Array.from({length:6},(_,n)=>values[18*(18*k+12+n)+c].toFixed(3)).join(' ');
    console.log(key,places[k][0],'sky',pick(0),'lamps',pick(6));
  }
}
await writeFile(join(out,'counter.json'),JSON.stringify(layout));

