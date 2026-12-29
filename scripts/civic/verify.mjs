/** Exhaustive contact audit kept separate from the fast application tests. */
import * as T from 'three';
import assert from 'node:assert/strict';
import {MeshBVH} from 'three-mesh-bvh';
import {assemble} from '../../src/cycles/assembly.js';
import {construct,forms,levels} from '../../src/civic/models.js';
import {component,distance,bikeGaps} from './clearance.mjs';
import {support} from './support.mjs';
import {mechanism,joints,articulate} from '../../src/civic/articulation.js';

const mm=(a,b)=>1000*distance(a,b);
const same=(a,b,label)=>assert.ok(mm(a,b)<.1,label+' lost contact');
function harness(g){
  // Five parallel tracks across each strap, sampled every 2 mm from
  // above the outside pocket, across the flap and onto the rolled top.
  const outside=new MeshBVH(component(g,/harness/));
  const inner=new MeshBVH(component(g,/folded bag|roll/));
  const r=new T.Ray(new T.Vector3(0,0,.4),new T.Vector3(0,0,-1));
  let min=Infinity,max=-Infinity;
  for(const sign of [-1,1])for(const x of [.081,.087,.093,.099,.105]){
    r.origin.x=sign*x;
    for(let y=480;y<=770;y+=2){
      r.origin.y=y*.001;
      const a=outside.raycastFirst(r,T.DoubleSide),b=inner.raycastFirst(r,T.DoubleSide);
      assert.ok(a&&b,'uncovered harness at '+r.origin.toArray().join(','));
      const gap=(b.distance-a.distance)*1000;
      min=Math.min(min,gap);max=Math.max(max,gap);
    }
  }
  assert.ok(min>1.5&&max<22,'a strap cuts into canvas or hangs loose');
  return [min,max];
}

const rows=[];
for(const name of Object.keys(forms))for(const level of levels(name)){
  const g=construct(name,level),key=name+level;
  const groups=support(g.geometry),elevated=groups.filter(c=>c.box.min.y>.0001);
  const attached=name==='load'||name==='valve'||(name==='stand'&&level<2);
  const ground=name==='cafe'?3:name==='load'||name==='valve'?0:1;
  assert.equal(elevated.length,attached?1:0,key+' unexpected detached group');
  assert.equal(groups.length-elevated.length,ground,key+' unexpected feet');
  if(name==='valve')same(g.geometry,component(construct('fountain',level),'tap'),key);
  if(name==='stand'&&level<2)
    same(component(g,'canvas return'),component(assemble('courier',level),'waxed pannier'),key);
  if(name==='freight'||name==='harvest'){
    const wheels=component(g,/port|starboard/),payload=component(g,/^(?!port$|starboard$|undersling$).*$/);
    assert.ok(mm(wheels,payload)>23,key+' insufficient wheel clearance');
  }
  rows.push({key,groups:groups.length,ground,triangles:g.geometry.index.count/3});
}
console.table(rows);
const dimensions=[];
for(let i=0;i<3;i++){
  const bike=bikeGaps(i);
  for(const key of ['rear triangle','cargo support','bridge join','pivot -1','pivot 1','sole -1','sole 1'])
    assert.equal(bike[key],0,key+' lost contact');
  for(const [key,threshold] of Object.entries({'rear tyre':20,'rear fender':5,'crank shell':1.9,
      'drive belt':11,sprockets:4.9,pedals:46,'bag clearance':.65}))
    assert.ok(bike[key]>threshold,key+' insufficient clearance');
  const f=construct('fountain',i),liner=component(f,'liner');
  const stone=mm(liner,component(f,'corbels')),pipe=mm(liner,component(f,'drain line'));
  assert.ok(stone>8&&pipe>40,'drain or supports cross the bowl');
  const [min,max]=harness(construct('cart',i));
  dimensions.push({tier:i,stone,pipe,min,max,...bike});
}
console.log('Measured clearances in millimetres');
console.table(dimensions);

function moving(design,level){
  const utility=design==='courier';
  const original=assemble(design,level);
  const geometry=articulate(original.geometry,design,level,false);
  const source={geometry,ranges:original.ranges};
  const cargo=construct('freight',level).geometry;
  const fitted=articulate(original.geometry,design,level,true);
  for(const key of ['position','normal','skinIndex','skinWeight'])
    assert.equal(geometry.attributes[key],fitted.attributes[key],key+' must be shared across the fleet');
  assert.ok(geometry.index.count>fitted.index.count);
  const {skeleton,drive}=mechanism(utility,true);
  const part=name=>component(source,name);
  const saddle=part('leather sling'),fender=part('front fender'),fork=part('front fork');
  const frame=part('step and head'),rack=part('rear carrier');
  const lamp=utility?part('headlight'):null;
  const basket=utility?null:part('front carrier'),bars=part('handlebars');
  if(utility)same(lamp,frame,'headlamp bracket');
  else same(basket,fork,'basket stays');
  const minima={design,level};
  const pose=key=>skeleton.bones[joints[key]].matrixWorld;
  const check=(key,min,a,b,from='frame',to='frame')=>{
    const transform=pose(from).clone().invert().multiply(pose(to));
    const value=1000*distance(a,b,transform);
    minima[key]=Math.min(value,minima[key]??Infinity);
    assert.ok(value>min,design+' '+key+' '+value+' mm at tier '+level);
  };
  for(let i=0;i<=6;i++){
    const t=i/6;
    drive({steer:t-.5,saddleDrop:.055*t});
    check('saddle to freight',150,cargo,saddle,'frame','seat');
    check('saddle to rack',67,rack,saddle,'frame','seat');
    check('fender to frame',13,fender,frame,'fork');
    if(utility){
      check('headlamp to fork',6,lamp,fork,'frame','fork');
      check('headlamp to guard',32,lamp,fender,'frame','fork');
    }else{
      check('basket to head',4.5,basket,frame,'fork');
      check('basket to bars',54,basket,bars,'fork','steer');
    }
  }
  skeleton.dispose();
  return minima;
}
const movingClearances=[];
for(const design of ['market','courier'])for(const level of [0,1,2])
  movingClearances.push(moving(design,level));
console.log('Minimum moving distances in millimetres');
console.table(movingClearances);
