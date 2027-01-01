import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {civicBarrier,civicFrame,civicFootprints,civicSeats,civicTap,createCivic} from '../src/civic/index.js';
import {construct,forms,levels,decodeShade} from '../src/civic/models.js';
import {jetPath} from '../src/civic/flow.js';
import {C,R,wrap} from '../src/base/space.js';

const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<=epsilon,[a,b,epsilon].join(' / '));
const raw=readFileSync(new URL('../public/civic/indirect.bin',import.meta.url));
const light=decodeShade(raw);
const depot={loader:{load:()=>new T.Texture()},civicOcclusion:raw};

test('furniture uses the bent grade and yaw before any seat or valve offset',()=>{
  for(const s of [0,2011.1,C/2-.091,-C/2+.12])for(const yaw of [0,1.23,-.33,Math.PI]){
    const site={s,h:24.8,z:38.1,slopeX:.029,slopeZ:-.032,yaw};
    const frame=civicFrame(site);
    for(const x of [-1.24,0,1.24])for(const z of [-1,0,1]){
      const p=frame.intrinsic(x,0,z);
      const predicted=site.h+wrap(p.x-s,C)*site.slopeX+(p.z-site.z)*site.slopeZ;
      near(p.y,predicted,.00059);
    }
    const f=civicFrame({...site,slopeX:0,slopeZ:0});
    near(f.intrinsic(0,0,1).z-site.z,Math.cos(yaw));
    near(wrap(f.intrinsic(0,0,1).x-s,C)*(1-site.h/R),Math.sin(yaw));
  }
  const records=[];
  const barriers={box:(...a)=>records.push(a),post:(...a)=>records.push(a)};
  for(const kind of Object.keys(civicFootprints)){
    civicBarrier(barriers,{kind,s:0,h:0,z:0,managed:true});
    civicBarrier(barriers,{kind,s:3,h:4,z:2});
  }
  assert.equal(records.length,Object.keys(civicFootprints).length);
  assert.ok(records.every(r=>r[0]===3&&r[1]===2));
});

test('every detail tier has finite, oriented triangles and matching light samples',()=>{
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),t=new T.Vector3();
  let seen=0;
  for(const name of Object.keys(forms))for(const level of levels(name)){
    const {geometry:g,coating}=construct(name,level),key=name+level;
    const {position,normal,uv}=g.attributes,index=g.index.array;
    assert.equal(position.count,normal.count);
    assert.equal(position.count,uv.count);
    assert.equal(position.count,light.get(key).length,key+' refresh the light cache');
    assert.ok(light.get(key).every(x=>x>=78));
    assert.ok(index instanceof Uint16Array);
    const bounds=civicFootprints[name];
    if(bounds){
      const [w,d,h]=bounds;
      near(g.boundingBox.min.y,0);
      for(const corner of [g.boundingBox.min,g.boundingBox.max])
        assert.ok(Math.abs(corner.x)<=w/2+.0001&&Math.abs(corner.z)<=d/2+.0001&&corner.y<=h+.0001,key);
    }
    for(let i=0;i<position.count;i++){
      assert.ok(Number.isFinite(a.fromBufferAttribute(position,i).lengthSq()));
      near(n.fromBufferAttribute(normal,i).length(),1,.00006);
      assert.ok(uv.getX(i)>.001&&uv.getX(i)<.999&&uv.getY(i)>.001&&uv.getY(i)<.999,key);
    }
    for(let k=0;k<index.length;k+=3){
      const i=index[k],j=index[k+1],l=index[k+2];
      assert.ok(coating[i]===coating[j]&&coating[i]===coating[l]);
      a.fromBufferAttribute(position,i);
      b.fromBufferAttribute(position,j).sub(a).cross(c.fromBufferAttribute(position,l).sub(a));
      assert.ok(b.lengthSq()>1e-22,key+' collapsed triangle');
      n.fromBufferAttribute(normal,i).add(t.fromBufferAttribute(normal,j)).add(t.fromBufferAttribute(normal,l));
      assert.ok(b.dot(n)>=-1e-13,key+' inward winding');
    }
    ++seen;
  }
  assert.equal(seen,light.size);
  assert.throws(()=>decodeShade(raw.subarray(0,raw.length-1)),/lighting cache/);
});

test('seat anchors meet physical slats and each sorting chute opens under its hood',()=>{
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const [kind,seats] of Object.entries(civicSeats)){
    for(const level of [0,1,2]){
      const mesh=new MeshBVH(construct(kind,level).geometry);
      for(const [x,y,z] of seats){
        ray.origin.set(x,y+.12,z);
        const hit=mesh.raycastFirst(ray,T.FrontSide,0,.21);
        assert.ok(hit,kind+level+' no seat');
        near(hit.point.y,y,.0001);
      }
    }
  }
  for(const level of [0,1,2]){
    const bin=new MeshBVH(construct('recycle',level).geometry);
    for(const x of [-.529,0,.529]){
      ray.direction.set(0,0,-1);ray.origin.set(x,1.073,.51);
      const mouth=bin.raycastFirst(ray,T.DoubleSide);
      assert.ok(mouth?.point.z<-.114);
      ray.direction.set(0,-1,0);ray.origin.set(x,1.073,.013);
      assert.ok(bin.raycastFirst(ray,T.DoubleSide)?.point.y<.713);
    }
  }
});

test('a rotating nozzle discharges into the physical grille on a hillside',()=>{
  const p=new T.Vector3(),c=new T.Vector3(...civicTap.drain);
  for(const s of [0,305,1156,C/2,-C/2])for(let k=0;k<12;k++){
    const yaw=k*Math.PI/6;
    const site={s,h:12,z:-1711,yaw,slopeX:.036*Math.cos(k*1.212),slopeZ:.03*Math.sin(k*1.212)};
    const {place,speed,flight,impact}=jetPath(site);
    assert.ok(flight>.185&&flight<.192);
    assert.ok(impact.distanceTo(c)<.03);
    const g=new T.Vector3(...civicTap.outlet);
    near(place(0,p).distanceTo(g),0,1e-8);
    let y=g.y;
    const d=.00001,left=new T.Vector3(),right=new T.Vector3();
    near(speed(0),.92);
    for(let i=1;i<=16;i++){
      const t=i*flight/16;
      place(t,p);assert.ok(p.y<y);y=p.y;
      near(speed(t),place(t+d,right).distanceTo(place(t-d,left))/(2*d),2e-6);
    }
  }
  const {impact}=jetPath({s:0,z:0});
  assert.ok(impact.x<-.003&&impact.x>-.0045);
});

test('one press moves the plunger, emits and retracts, even with a static view',async()=>{
  const site={kind:'fountain',s:0,h:0,z:0,yaw:0};
  const camera=new T.PerspectiveCamera(62,1.8,.04,1000);
  camera.position.set(0,1.413,1.24);camera.lookAt(0,.901,.1);
  const m=await createCivic({depot,camera},{sites:[site]});
  const button=m.group.children.find(o=>o.name.includes('valve')&&o.visible);
  const jet=m.group.children.find(o=>o.name.includes('Timed tap'));
  assert.ok(button&&jet);
  assert.equal(m.pour({kind:'bench',s:0,z:0}),false);
  assert.equal(m.pour(site),true);assert.equal(m.pour(site),false);
  m.update(camera,.412);assert.ok(jet.visible);
  near(button.instanceMatrix.array[14],-.0067);
  const flow=jet.children[0].geometry;
  assert.ok(flow.attributes.position.array.every(Number.isFinite));
  const last=flow.attributes.position.count-1;
  const q=new T.Vector3().fromBufferAttribute(flow.attributes.position,last-1);
  near(q.y,civicTap.outlet[1]+.00074);
  q.fromBufferAttribute(flow.attributes.position,last);
  assert.ok(q.y<civicTap.drain[1]&&q.y>.595);
  const fountain=construct('fountain',0).geometry;
  const bvh=new MeshBVH(fountain,{indirect:true,verbose:false});
  const reach=new T.Ray(new T.Vector3(0,.932,civicTap.outlet[2]),new T.Vector3(0,1,0));
  const grate=bvh.raycastFirst(reach,T.DoubleSide);
  near(grate.point.y,civicTap.outlet[1]);
  m.update(camera,civicTap.duration);
  assert.ok(!jet.visible);near(button.instanceMatrix.array[14],0);
  assert.equal(m.pour(site),true);
});

test('cycle lane shadows use only fixed fittings in the quay footprint',async()=>{
  const a={kind:'bollard',s:-7.714,z:-128.517,h:.119,managed:true};
  const b={...a,s:-6.174,slopeZ:.033};
  const c={...a,kind:'recycle',s:-9.911,z:-129.741,yaw:Math.PI};
  const sites=[a,b,c,{...a,z:-11},{...c,s:-162},{...b,kind:'cart'}];
  const casters=[];
  const m=await createCivic({depot,shadows:{add:mesh=>casters.push(mesh)}},{sites});
  assert.equal(casters.length,2);
  for(const [i,placements] of [[0,[a,b]],[1,[c]]]){
    const mesh=casters[i];
    assert.ok(mesh.isInstancedMesh&&mesh.boundingSphere.radius>0);
    assert.equal(mesh.count,placements.length);
    assert.ok(m.group.children.some(o=>o.geometry===mesh.geometry));
    for(const [j,site] of placements.entries()){
      const mat=new T.Matrix4();
      mesh.getMatrixAt(j,mat);
      assert.deepEqual(mat.elements,Array.from(civicFrame(site).mat.elements,Math.fround));
    }
  }
});

test('the instance pages expand, hold still, cull, and react to quality changes',async()=>{
  const points=Array.from({length:52},(_,i)=>({kind:'bench',s:(i%8-4)*2.1,z:-Math.floor(i/8)*1.8,seed:i,managed:true}));
  for(let i=0;i<3500;i++)points.push({kind:'bollard',s:200+i*.6,z:i%277+210,managed:true});
  const camera=new T.PerspectiveCamera(70,1.5,.04,26000);
  camera.position.set(0,1.6,1.5);
  const m=await createCivic({depot,camera,settings:{tier:3}},{sites:points});
  assert.equal(m.stats.sites,3552);
  assert.equal(m.stats.visible,52);assert.equal(m.stats.instances,104);
  assert.ok(m.stats.activeCells<8);
  const detail=m.stats.triangles;
  camera.position.x+=.0001;m.update(camera);
  assert.equal(m.stats.uploads,0);
  m.setQuality(0);m.update(camera);
  assert.ok(m.stats.triangles<detail);
  camera.position.y=170;m.update(camera);
  assert.equal(m.stats.visible,0);assert.equal(m.stats.triangles,0);
  assert.ok(m.group.children.every(m=>!m.visible));
});

test('moving pedals preserve axle length and all tyres keep ground contact while steering',async()=>{
  const {createCycles}=await import('../src/cycles/index.js');
  const {createRide}=await import('../src/civic/ride.js');
  const {joints}=await import('../src/civic/articulation.js');
  const {BB}=await import('../src/cycles/drive.js');
  const cycles=await createCycles(depot);
  const p=new T.Vector3(),q=new T.Vector3(),centre=new T.Vector3(...BB);
  for(const [index,trike] of [[0,false],[1,false],[3,true],[4,true]]){
    const ride=await createRide(cycles,{depot,index,trike});
    const other=await createRide(cycles,{depot,index,trike});
    assert.notEqual(ride.skeleton,other.skeleton);
    assert.equal(ride.headlight.bone,index%2?joints.frame:joints.fork);
    near(new T.Vector3(...ride.headlight.beam).length(),1);
    assert.ok(ride.headlight.beam[1]<0&&ride.headlight.beam[2]<-.95);
    const offset=index%2?.68:2.32;
    for(let level=0;level<3;level++){
      const meshes=ride.body.children[0].levels[level].object.children;
      assert.equal(meshes.length,trike?2:1);
      for(let j=0;j<meshes.length;j++){
        const mesh=meshes[j],mate=other.body.children[0].levels[level].object.children[j];
        assert.equal(mesh.geometry,mate.geometry);
        const {position,skinIndex:bone}=mesh.geometry.attributes;
        const emitting=new Set();
        for(const i of mesh.geometry.index.array){
          const kind=bone.getY(i);
          if(kind===1){
            assert.ok(position.getZ(i)<.07&&position.getY(i)>.678);
            assert.equal(bone.getX(i),ride.headlight.bone);
          }
          if(kind===2)assert.ok(position.getZ(i)>1.45);
          if(kind===3)assert.ok(position.getZ(i)>1.92&&position.getY(i)>1.3);
          if(kind!==0)emitting.add(kind);
        }
        assert.deepEqual([...emitting].sort(),j?(index===4?[2]:[2,3]):trike?[1]:[1,2]);
        const rolling=j?[joints.port,joints.starboard]:trike?[joints.front]:[joints.front,joints.rear];
        const bound=mesh.geometry.boundingBox;
        if(j)assert.ok(bound.max.z<=ride.dimensions.wheelbase+ride.dimensions.rear
                      &&bound.max.x<=ride.dimensions.width/2);
        const samples=Array.from({length:position.count},(_,i)=>i).filter(i=>rolling.includes(bone.getX(i)));
        for(let frame=0;frame<12;frame++){
          const crank=-frame*.79,spin=-frame*.551,steer=.489*Math.cos(frame*2.26);
          const saddleDrop=.055*(frame/12),leftPitch=.178,rightPitch=-.24;
          ride.drive({spin,crank,steer,saddleDrop,leftPitch,rightPitch,coverage:.93});
          for(const s of [-1,1]){
            const n=s>0?'right':'left',pitch=s>0?rightPitch:leftPitch;
            const m=ride.skeleton.bones[joints[n]].matrixWorld;
            p.set(s*.145,BB[1]+s*.17*Math.cos(offset),BB[2]+s*.17*Math.sin(offset)).applyMatrix4(m);
            near(p.y,BB[1]+s*.17*Math.cos(crank));near(p.z,BB[2]+s*.17*Math.sin(crank));
            q.set(0,0,-1).transformDirection(m);
            near(q.y,Math.sin(pitch));
            near(p.setX(0).distanceTo(centre),.17);
          }
          p.set(0,.951,.886).applyMatrix4(ride.skeleton.bones[joints.seat].matrixWorld);
          near(p.y,.951-saddleDrop);near(p.z,.886-.301*saddleDrop);
          const low=new Map(rolling.map(k=>[k,Infinity]));
          for(const i of samples){
            mesh.getVertexPosition(i,p);
            const key=bone.getX(i);
            if(p.y<low.get(key))low.set(key,p.y);
          }
          for(const y of low.values()){
            // The shader flattens the deflected part of a tyre at y=0.
            assert.ok(y>=-.00341&&y<.000011,index+' / '+level+' / '+frame+' = '+y+' m');
          }
        }
      }
    }
    ride.dispose();other.dispose();
  }
});


test('the trike differential preserves path length through turns in either direction',async()=>{
  const {mechanism,joints,cargoHub}=await import('../src/civic/articulation.js');
  const {skeleton,drive}=mechanism(false,true);
  const [half,radius]=cargoHub;
  const top=new T.Vector3(0,1,0);
  function rotation(key,angle){
    const axis=top.clone().transformDirection(skeleton.bones[joints[key]].matrixWorld);
    near(axis.y,Math.cos(angle));near(axis.z,Math.sin(angle));
  }
  for(const scale of [.934,1,1.027])for(const yaw of [-7.32,-.687,0,.973,8.1]){
    const r=4.6,arc=Math.abs(yaw)*r;
    const travel=arc/scale;
    const frontPath=Math.abs(yaw)*Math.hypot(r,scale*1.49);
    drive({spin:-travel/.35,frontSpin:-frontPath/(.35*scale),yawTotal:yaw});
    rotation('front',-frontPath/(.35*scale));
    rotation('port',-(arc-yaw*half*scale)/(scale*radius));
    rotation('starboard',-(arc+yaw*half*scale)/(scale*radius));
  }
  skeleton.dispose();
});

test('a surveyed hill uses the rendered half-precision plane without moving adjacent hand-placed props',async()=>{
  const {seatSites}=await import('../src/civic/grade.js');
  const n=128,w=n+1;
  const data=new Uint16Array(w*w);
  const height=141.095;
  for(let j=0;j<w;j++)data.fill(T.DataUtils.toHalfFloat(height+.75*(j-n/2)),j*w,(j+1)*w);
  const grid={w,n,map:{image:{data}}};
  const sites=Object.keys(civicFootprints).map((kind,i)=>Object.freeze({
    kind,s:1852.4,z:0,h:height,yaw:i*.313,managed:true
  }));
  const outer={...sites[0]};
  const land={survey:{land:grid,quay:grid},city:{amenities:sites}};
  for(let pass=0;pass<2;pass++){
    await seatSites(land,[...sites,outer]);
    near(civicFrame(outer).intrinsic(0,0,0).y,height);
    for(const site of sites){
      const f=civicFrame(site);
      near(site.h,height);
      for(const [x,z] of [[0,0],[.67,.29],[-.73,.41],[0,-.9]]){
        const p=f.intrinsic(x,0,z);
        near(p.y,141+.75*p.z*n/20480,.00076);
      }
      if(site.kind==='fountain')near(jetPath(site).f.p.distanceTo(f.p),0);
    }
  }
});


test('a raised platform carries furniture, seated anchors, collision and the valve on its original frame',async()=>{
  const {civicPlan}=await import('../src/civic/place.js');
  const floor=civicFrame({s:661,h:25,z:50,yaw:-.27,slopeX:.021,slopeZ:-.006});
  const native=floor.offset(8.216,.034,-3.761,.586);
  const site={kind:'fountain',frame:native};
  assert.equal(civicFrame(site),native);
  assert.equal(jetPath(site).f,native);
  const record=[];
  civicBarrier({box:(...a)=>record.push(a)},site);
  const p=native.intrinsic(0,0,0);
  near(record[0][0],p.x);near(record[0][1],p.z);
  near(record[0][4],p.y-.09);near(record[0][6],native.a);
  const b={kind:'bench',frame:native},plan=civicPlan([site,b]);
  const model=plan.bins.flatMap(b=>b.items).find(o=>o.parts[0].key==='bench');
  const m=new T.Matrix4().fromArray(model.parts[0].mat);
  for(const [x,y,z] of civicSeats.bench){
    const physical=new T.Vector3(x,y,z).applyMatrix4(m);
    const anchor=civicFrame(b).offset(x,y,z).p;
    near(anchor.distanceTo(physical),0,.00005);
  }
  const camera=new T.PerspectiveCamera(44,1,.037,26000);
  const alternate={kind:'fountain',frame:floor.offset(-7.5,0,-3)};
  const c=await createCivic({depot,camera},{sites:[site,alternate]});
  assert.ok(c.pour(alternate));
  near(c.group.children.find(o=>o.name.startsWith('Timed tap')).position.distanceTo(alternate.frame.p),0);
});

