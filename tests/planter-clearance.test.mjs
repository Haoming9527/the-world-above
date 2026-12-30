// Use the decoded ceramic, including flared rims. A conservative circle
// bounding the actual vessel tests approaches as well as landing positions
// behind the plants which cannot be reached on foot from the room.
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {PerspectiveCamera,Vector3} from 'three';
import {decodePlants} from '../src/botany/index.js';
import {windowPlants} from '../src/botany/places.js';
import {HOME} from '../src/base/space.js';
import {Barriers,BODY,homeBarriers,Player} from '../src/controls/physics.js';

await MeshoptDecoder.ready;
const bytes=readFileSync(new URL('../public/botany/botany.bin',import.meta.url));
const plots=decodePlants(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const stops=new Barriers();
homeBarriers(stops);

for(const {id,x,z,scale}of windowPlants)test(id+' ceramic clears the body on all sides of the rim',()=>{
  const {position,uv}=plots.get(id).geometry.attributes;
  let radius=0,count=0;
  for(let i=0;i<position.count;i++){
    const a=2816*uv.getX(i),b=2048*uv.getY(i);
    if(!(id==='pachira'?b>=1792:b>=1024&&a<672))continue;
    count++;
    radius=Math.max(radius,scale*Math.hypot(position.getX(i),position.getZ(i)));
  }
  assert.ok(count>100&&radius>.2&&radius<.27);
  const pos=new Vector3();
  let gap=1;
  for(let i=0;i<4096;i++){
    const a=Math.PI*i/2048,d=radius+BODY-.0001;
    pos.set(x+Math.cos(a)*d,HOME,z+Math.sin(a)*d);
    stops.resolve(pos);
    gap=Math.min(gap,Math.hypot(pos.x-x,pos.z-z)-BODY-radius);
  }
  assert.ok(gap>=.025,id+' has '+gap+' m clearance');
  assert.ok(gap<.06,id+' is unreachable from the room');
  const eye=new PerspectiveCamera(58,16/9,.05,30000);
  const player=new Player(eye,stops);
  const room={support:()=>true};
  for(const hz of [30,60]){
    player.pose([x,HOME,z+1.02],0,-1);
    const distance=()=>Math.hypot(player.p.x-x,player.p.z-z)-BODY-radius;
    let closest=1;
    for(const [axis,seconds]of [[-1,.67],[0,.15],[1,.51]]){
      for(let j=0;j<Math.round(hz*seconds);j++){
        player.tick(1/hz,{x:0,z:axis,run:false},room,false);
        closest=Math.min(closest,distance());
      }
    }
    assert.ok(closest>=.025&&closest<.13 && distance()>closest+.2,
      id+' approach at '+hz+' Hz, nearest '+closest+' m');
  }
});
