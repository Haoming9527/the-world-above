// Compare the moving emissive mesh to the road projection in cylinder
// coordinates, including a steered fork, lean, grade and wheelbase swaps.
import * as T from 'three';
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {createCycles} from '../../src/cycles/index.js';
import {toXYZ,groundQuat,Y} from '../../src/base/space.js';
import {decodeResidents} from '../../src/residents/load.js';
import {setupRide,align,fleet,placeRider} from '../../src/residents/pedal.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const depot={loader:{load:()=>new T.Texture()},
  cycleOcclusion:await readFile('public/cycles/indirect.bin'),
  civicOcclusion:await readFile('public/civic/indirect.bin')};
const group=new T.Group();
const vehicles=await fleet(group,await createCycles(depot),depot,2);
const mat=new T.Matrix4(),p=new T.Vector3(),yaw=new T.Quaternion();
const result=[];
for(const index of [1,2])for(const trike of [false,true]){
  let misses=0,theta=0,reachMin=10,reachMax=0,tests=0,originError=0;
  let front,rig,apex,control;
  let aimCount=8;
  for(const [i,model] of data.models.entries()){
    const steering=new Set();
    const rider=setupRide();
    const yaw0=.81*i,s=i*2099-7140;
    for(const curvature of [-.275,-.16,-.032,0,.009,.116,.275]){
      for(const speed of [0,2.64,5.95]){
        const actor={id:(trike?204:132)+16*index+i,travel:5.,pitch:.083*Math.cos(yaw0),
          cycle:{speed,curvature,index,trike}};
        groundQuat(s,yaw).multiply(new T.Quaternion().setFromAxisAngle(Y,yaw0));
        mat.makeRotationFromQuaternion(yaw).setPosition(toXYZ(s,.317,7115-1174*i,p));
        vehicles.reset();
        rider.lamps=1.;
        align(rider,4,{phase:.5},actor,model,mat,1.);
        assert.ok(vehicles.show(actor,rider,mat));
        placeRider(mat,rider);
        group.updateMatrixWorld();
        const frame=group.children.find(s=>s.visible);
        if(rig!==frame){
          rig=frame;
          front=frame.children[0].levels[0].object.children[0];
          const {position,skinIndex}=front.geometry.attributes;
          let nearest=1;
          for(const v of front.geometry.index.array){
            if(skinIndex.getY(v)!==1||position.getZ(v)>=nearest)continue;
            nearest=position.getZ(v);
            apex=new T.Vector3().fromBufferAttribute(position,v);
            control=skinIndex.getX(v);
          }
        }
        assert.equal(control,index===1?0:11);
        const lens=front.skeleton.bones[control].matrixWorld.clone().premultiply(front.matrixWorld);
        const source=apex.clone().applyMatrix4(lens);
        const dip=9.5*Math.PI/180;
        const opticalAxis=new T.Vector3(0,-Math.sin(dip),-Math.cos(dip)).transformDirection(lens);
        const projected=rider.lampSource.clone().applyMatrix4(rider.road);
        const ray=rider.lampAxis.clone().transformDirection(rider.road);
        const t=-rider.lampSource.y/rider.lampAxis.y;
        const reach=Math.hypot(rider.lampAxis.x,rider.lampAxis.z)*t;
        assert.ok(reach>2.4&&reach<5.55);
        assert.ok(Math.abs(rider.lampAxis.dot(rider.lampRight))<1e-9);
        const mark=projected.clone().addScaledVector(ray,t*rider.frame);
        const up=Y.clone().transformDirection(rider.road);
        const travel=mark.clone().sub(source).dot(up)/opticalAxis.dot(up);
        const actual=source.clone().addScaledVector(opticalAxis,travel);
        misses=Math.max(misses,mark.distanceTo(actual));
        theta=Math.max(theta,opticalAxis.angleTo(ray));
        originError=Math.max(originError,source.distanceTo(projected));
        reachMin=Math.min(reachMin,reach);reachMax=Math.max(reachMax,reach);
        if(speed===0)steering.add(rider.lampAxis.x.toFixed(4));
        tests++;
      }
    }
    aimCount=Math.min(aimCount,steering.size);
  }
  const round=x=>+x.toFixed(5);
  result.push({design:index===1?'courier':'market',trike,tests,aimCount,
    lensMM:round(1000*originError),missMM:round(1000*misses),angleRad:round(theta),
    reachLocalM:[reachMin,reachMax].map(round).join('–')});
}
vehicles.dispose();
console.table(result);
for(const r of result){
  assert.ok(r.lensMM<.2&&r.missMM<.92&&r.angleRad<.00001);
  assert.ok(r.design==='courier'?r.aimCount===1:r.aimCount===7);
}

