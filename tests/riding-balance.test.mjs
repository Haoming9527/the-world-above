import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Vector3} from 'three';
import {Walking} from '../src/citylife/route.js';
import {sample,wardrobe} from '../src/residents/index.js';
import {decodeResidents} from '../src/residents/load.js';
import {glanceAtRider,passClearance} from '../src/residents/turn.js';
import {expression} from '../src/residents/expression.js';
import {project} from '../src/residents/shadows.js';

const header=await decodeResidents(await readFile(new URL('../public/residents/quay.bin',import.meta.url)));
const path={at(t,p){return Object.assign(p,{x:0,z:t,tx:0,tz:1})}};
function encounter(lane,y=0,speed=6){
  const walker=new Walking(23,{speed:1.24,phase:.31},path,0,0);
  const bicycle={yaw:speed>0?0:Math.PI,speed:Math.abs(speed),lastRing:-Infinity};
  const result=[];
  for(let i=0;i<180;i++){
    const time=i/60,visitor={x:lane,y,z:8-speed*time};
    const a=walker.advance(time,visitor,()=>0,()=>true,bicycle);
    result.push(a.brace);
  }
  return result;
}

test('A close approach raises the appropriate arm before passing and releases it afterwards',()=>{
  for(const side of [-1,1]){
    const response=encounter(1.5*side);
    assert.ok(side*response[31]>.50);
    assert.ok(side*response[62]>.83);
    assert.ok(Math.abs(response.at(-1))<.003);
    for(let i=1;i<response.length;i++)assert.ok(Math.abs(response[i]-response[i-1])<.14);
  }
  for(const passes of [encounter(4),encounter(1,4),encounter(1,0,.43),encounter(1,0,-5)]){
    assert.ok(passes.every(t=>!t));
  }
});

test('Every outfit keeps planted contacts, connected wrists and gaze on the passing side',()=>{
  const pose=new Float32Array(header.bones*8+8),eyes=new Float32Array(6);
  const packed=[];
  for(const [type,model] of header.models.entries()){
    const look=wardrobe(type,header.models);
    function joint(bone,index=bone){
      const y=project(packed,0,pose,bone,model.joints[index],0,0,0);
      return new Vector3(packed[0],y,packed[1]);
    }
    for(const side of [-1,1])for(let frame=0;frame<header.walk;frame+=3){
      const actor={walk:1,brace:side,travel:(frame/header.walk-look.phase)*look.stride};
      sample(header,look,pose,0,actor,-1);
      const before=pose.slice(),arm=side>0?7:15;
      const start=joint(arm+2);
      passClearance(pose,model,actor,look);
      glanceAtRider(pose,model,side*.86);
      expression(eyes,look,frame/60,actor,true);
      assert.ok(eyes[2]*side>.075&&Math.abs(eyes[2])<.11);
      assert.ok(pose.every(Number.isFinite));
      for(const [a,b] of [[0,8],[80,112],[144,pose.length]]){
        assert.deepEqual(pose.subarray(a,b),before.subarray(a,b));
      }
      // The wrist folds towards the body without pulling the skin apart.
      assert.ok(joint(arm+2).y>start.y+.038);
      for(const i of [7,8,9,15,16,17]){
        assert.ok(joint(i).distanceTo(joint(i-1,i))<.0002);
      }
    }
  }
});
