import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createCycles} from '../src/cycles/index.js';
import {createCivic} from '../src/civic/index.js';
import {Barriers} from '../src/controls/physics.js';
import {collectParking} from '../src/riding/parking.js';
import {bikeAccess,pullOut} from '../src/riding/access.js';
import {createMotion} from '../src/riding/motion.js';
import {Frame} from '../src/quay/works.js';
import {avenue} from '../src/quay/street.js';
import {lots} from '../src/land/estate/lots.js';
import {readSites} from '../src/land/estate/yards/grid.js';
import {district,gateways} from '../src/land/estate/yards/strand/plan.js';
import {placeCourts} from '../src/land/estate/yards/strand/courts.js';
import {buildGrid,parkingShade} from '../src/land/estate/yards/strand/page.js';
import {measure} from '../scripts/estate/survey.mjs';

const depot={loader:{load:()=>new T.Texture()},field:()=>new T.MeshStandardMaterial()};
const cycles=await createCycles(depot);
function fixture(){
  const camera=new T.PerspectiveCamera(63,1.67,.04,26000);
  camera.position.set(0,1.52,3.17);
  camera.lookAt(0,.71,0);
  return {depot,camera,barriers:new Barriers(),scene:new T.Scene(),settings:{tier:2}};
}
const blocked=(app,p)=>app.barriers.resolve(p.clone()).distanceTo(p)>.001;

test('borrowing at a charging rail leaves its neighbour and front coupler, never a phantom bike',async()=>{
  const app=fixture();
  const rack={kind:'rack',s:0,h:0,z:0,vehicles:[2,null,1]};
  const manager=app.civic=await createCivic(app,{sites:[rack],cycles});
  const inventory=collectParking(app),[a,b]=inventory;
  assert.equal(collectParking(app),inventory);
  assert.deepEqual(inventory.map(r=>r.index),[2,1]);
  assert.ok(a.docked&&b.docked);
  assert.ok(a.p.distanceTo(new T.Vector3(-.82,0,.03))<.0002);
  const freeSlot=new T.Vector3(0,0,.37);
  const charger=new T.Vector3(-.82,0,-.54);
  assert.ok(!blocked(app,freeSlot));
  assert.ok(blocked(app,a.p)&&blocked(app,b.p)&&blocked(app,charger));
  // Both the model and the contact imprint must be removed with the
  // camera held still. Touching the view must not be a prerequisite.
  assert.equal(manager.stats.instances,10);
  assert.equal(a.take(),true);assert.equal(a.take(),false);
  assert.ok(a.taken&&!b.taken);
  assert.ok(!blocked(app,a.p)&&blocked(app,b.p)&&blocked(app,charger));
  manager.update(app.camera);
  assert.equal(manager.stats.instances,8);
  assert.equal(manager.parking.get(rack).parts.filter(p=>p.key==='charger').length,3);
  for(const level of [0,3]){
    manager.setQuality(level);
    for(const z of [390,21,3.17]){
      app.camera.position.z=z;
      manager.update(app.camera);
      assert.equal(manager.stats.instances,z===390?0:8);
    }
  }
  b.take();manager.update(app.camera);
  assert.equal(manager.stats.instances,6);
  assert.ok(!blocked(app,b.p)&&blocked(app,charger));
});

test('borrowing a freestanding courier carries its own parcel and stand away together',async()=>{
  const app=fixture();
  const site={kind:'bicycle',s:0,z:0,h:0,yaw:.217,load:true};
  app.civic=await createCivic(app,{sites:[site],cycles});
  const [courier]=collectParking(app);
  assert.ok(courier.load&&!courier.docked&&courier.index%2===1);
  assert.ok(Math.abs(courier.yaw-Math.PI/2-.217)<1e-6);
  assert.ok(blocked(app,courier.p));
  assert.equal(app.civic.cycleStand.length,3);
  assert.equal(app.civic.cycleLoad.length,3);
  assert.equal(app.civic.stats.instances,4);
  courier.take();app.civic.update(app.camera);
  assert.ok(!blocked(app,courier.p));
  assert.equal(app.civic.stats.visible,0);
  assert.equal(app.civic.stats.instances,0);
});

test('a sheltered bike turns out through an empty side bay without crossing walls or neighbours',async()=>{
  const app=fixture();
  const rack={kind:'rack',s:0,h:0,z:0,vehicles:[null,1,null]};
  app.civic=await createCivic(app,{sites:[rack],cycles});
  app.user={p:new T.Vector3(-1.86,0,.42),yaw:-Math.PI/2};
  app.world={height:()=>0};
  for(const z of [-1.52,1.52])app.barriers.box(0,z,10,.29);
  const inventory=collectParking(app),[b]=inventory;
  const motion=createMotion(app);
  assert.equal(bikeAccess(app,inventory).find(),b);
  const site=pullOut(b,app.user,motion);
  assert.ok(site&&site.p.x<-1&&Math.abs(site.p.z)<1);
  assert.ok(motion.pathFree(b.p,site.p,b));
  assert.ok(motion.pathFree(app.user.p,site.p,b));
  for(const x of [-.82,.82])app.barriers.box(x,.03,.64,1.91);
  assert.equal(pullOut(b,app.user,motion),null);
});

test('Market Avenue keeps its original paint and empties only the chosen physical slot',()=>{
  const app=fixture();
  app.quay={m:{cinder:new T.MeshStandardMaterial()},light:{decorate(){}}};
  const street=avenue(app,null,441,'Market Avenue');
  const f=new Frame(-6.312,.119,-30.447,-Math.PI*.5);
  const row=street.locking(f,6,[2,1,-1,0,3,5],cycles);
  app.ward={garden:street};
  const bikes=collectParking(app);
  assert.deepEqual(bikes.map(b=>b.index),[2,1,0,3,5]);
  const target=bikes[2];
  assert.ok(target.p.distanceTo(new T.Vector3(-6.882,.119,-30.037))<.0002);
  const empty=f.intrinsic(-.41,0,.57);
  assert.ok(!blocked(app,empty));
  assert.ok(bikes.every(b=>blocked(app,b.p)));
  target.take();
  assert.equal(row.children[3].visible,false);
  assert.ok(row.children.every((part,i)=>i===3||part.visible));
  assert.ok(!blocked(app,target.p)&&blocked(app,bikes[3].p));
  assert.ok(blocked(app,f.intrinsic(.41,0,0)));
});

test('North Strand vacancy redraws shared ground charts without erasing nearby shade',()=>{
  const site={kind:'bicycle'};
  const bike={kind:9.09,s:0,z:-336,c:1,si:0,w:1.9,d:.61,r:.116,cast:.238};
  const pole={kind:6,s:.81,z:-336,c:1,si:0,w:.22,d:.22,r:.078};
  parkingShade(site,bike);
  const grid=buildGrid([bike,pole]),width=1024;
  const height=Math.ceil(grid.memory/(4*width));
  const data=new Float32Array(height*4*width);
  const map=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType);
  grid.pack(data,0);
  const before=data.slice();
  site.setVacancy(1,map);
  // At a shared tile corner, both the direct caster and all four
  // overlapping low-frequency charts reference this bike.
  assert.ok(map.updateRanges.length>4);
  const changed=new Set();
  for(const {start,count} of map.updateRanges){
    assert.equal(start%4,0);assert.equal(count%4,0);
    assert.ok(start%(4*width)+count<=4*width);
    for(let j=start;j<start+count;j++)changed.add(j);
  }
  for(let i=0;i<data.length;i++)if(data[i]!==before[i])assert.ok(changed.has(i));
  assert.ok(bike.parking.rays.length>0);
  for(const [at] of bike.parking.rays)assert.equal(data[at+2],0);
  const onlyPole=new Float32Array(data.length);
  buildGrid([pole]).pack(onlyPole,0);
  assert.equal(bike.parking.tiles.size,4);
  for(const at of bike.parking.tiles.keys()){
    const end=at+2*23*23;
    assert.notDeepEqual(data.subarray(at,end),before.subarray(at,end));
    assert.deepEqual(data.subarray(at,end),onlyPole.subarray(at,end));
  }
});

test('all production survey bikes map to independent colliders and removable instances',async()=>{
  const app=fixture();
  const survey=measure({river:true}),parcel=lots(0).finish();
  const file=readFileSync(new URL('../public/estate/plots.bin',import.meta.url));
  const data=gateways(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
  const sites=[];
  const grid=readSites(data,survey,parcel,app.barriers,sites);
  const strand=placeCourts(survey,district(survey)).places;
  app.civic=await createCivic(app,{sites:[...sites,...strand],cycles});
  const inventory=collectParking(app);
  const count=inventory.length;
  assert.equal(count,1030);
  assert.equal(inventory.filter(b=>!b.docked).length,588);
  assert.equal(new Set(inventory.map(b=>b.barrier)).size,count);
  assert.ok(inventory.every(b=>!!b.barrier&&Number.isFinite(b.p.lengthSq()+b.yaw)));
  assert.ok(inventory.every(b=>blocked(app,b.p)));
  // Keep all adjacent bicycles and yard furniture in place until every
  // approach is checked, using the real steering and borrowing code.
  app.user={p:new T.Vector3(),yaw:0};
  app.world={height:survey.height};
  const motion=createMotion(app),access=bikeAccess(app,inventory);
  function canLeave(b){
    const {p}=app.user;
    for(const a of [b.yaw,b.yaw+Math.PI])for(const r of [1.77,1.45]){
      p.set(b.p.x+r*Math.sin(a),0,b.p.z+r*Math.cos(a));
      p.y=survey.height(p.x,p.z);
      app.user.yaw=a;
      if(motion.free(p)&&access.find()===b&&pullOut(b,app.user,motion))return true;
    }
    return false;
  }
  for(const bike of inventory)assert.ok(canLeave(bike),'No exit at '+bike.p.toArray());
  const before=app.barriers.items.length;
  for(const bike of inventory){
    assert.ok(bike.take());
  }
  assert.equal(app.barriers.items.length,before-count);
  const map=parcel.u.uLots.value;
  assert.equal(map.updateRanges.length,1010);
  const start=grid.table+grid.count*8;
  for(let i=0;i<sites.length;i++){
    const reserved=['rack','bicycle'].includes(sites[i].kind);
    assert.equal(map.image.data[start+i*8+7],reserved?1:0);
  }
  for(const item of app.civic.parking.values())
    assert.ok(item.parts.every(p=>p.key==='charger'));
});
