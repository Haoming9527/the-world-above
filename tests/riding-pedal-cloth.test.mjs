import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {decodeResidents} from '../src/residents/load.js';
import {skinMaterial} from '../src/residents/material.js';
import {pedalPattern} from '../src/residents/pedal-cloth.js';

const header=await decodeResidents(await readFile(new URL('../public/residents/quay.bin',import.meta.url)));

test('Moving hems and outsoles fit each riding outfit without overwriting its hand or saddle samples',()=>{
  const data={header,albedo:new T.Texture(),weave:new T.Texture()};
  const {material,depth,fibre,gripMap}=skinMaterial(data,null,null,true);
  try{
    const {data:bytes,width}=gripMap.image;
    const row=bytes.subarray(-4*width);
    assert.deepEqual(row.subarray(0,4*header.saddle.length),Uint8Array.from(header.saddle.flat()));
    for(const [i,m] of header.models.entries()){
      assert.deepEqual(bytes.subarray(i*32768,(i+1)*32768),m.grip);
      assert.equal(row[4*(160+i)],Math.round(1000*m.ride.height)-930);
      const at=4*(176+20*i);
      const fit=row.subarray(at,at+6);
      const [kx,ky,kz]=m.joints[11],[ax,ay,az]=m.joints[12];
      const mm=[1000*kx,1000*ky-400,1000*ax,1000*ay,1000*kz+64,1000*az+64];
      assert.ok(mm.every((v,j)=>Math.abs(fit[j]-v)<=.5));

      const hem=[],sole=[];
      for(let j=0;j<=16;j++){
        hem.push(row[at+8+4*j]);
        sole.push(row[at+9+4*j]);
      }
      assert.equal(hem[16],hem[0]);
      assert.equal(sole[16],sole[15]);
      assert.ok(hem.every((h,j)=>h>=40&&h<155&&(!j||Math.abs(h-hem[j-1])<=7)));
      assert.ok(sole.every((h,j)=>h<48&&(!j||Math.abs(h-sole[j-1])<=9)));
      // Both response envelopes must taper to zero before either of
      // the shader's early outs, even on the shortest inseam.
      assert.ok(Math.max(...hem)+153<300);
      const knee=fit[1]+400;
      assert.ok(knee-143>300&&knee+143<750);
      // The forefoot rests on the pedal. The toe curves up away from it.
      assert.ok(Math.min(...sole.slice(9,13))<=3);
      assert.ok(sole[15]>sole[11]+10);
    }
  }finally{
    for(const item of [material,depth,fibre,gripMap,data.albedo,data.weave])item.dispose();
  }
});

test('Every fitted riding upper can flex without moving the heel, sole or pedal bearing surface',()=>{
  const row=new Uint8Array(512*4);
  for(const [index,model] of header.models.entries()){
    pedalPattern(model,row,0,index);
    const last=row.subarray(4*(176+20*index));
    const [heel,toe]=last.subarray(6,8);
    const {position,finish}=model.attributes;
    const sole=j=>last[9+4*j];
    for(const sign of [-1,1]){
      let low=Infinity,high=-Infinity,contacts=0,uppers=0;
      for(let i=0;i<position.count;i++){
        if(finish.getX(i)!==5||sign*position.getX(i)<=0)continue;
        const z=1000*position.getZ(i),y=1000*position.getY(i);
        low=Math.min(low,z);high=Math.max(high,z);
        const run=276*(z+heel)/(heel+toe);
        // All vertices must use the negative, riding-only chart, even
        // at the rounded heel where the cut is quantised to 1 mm.
        assert.ok(-2-run<0);
        const t=T.MathUtils.clamp((z+70)/20,0,15),j=Math.floor(t);
        const rise=y-T.MathUtils.lerp(sole(j),sole(j+1),t-j);
        const front=T.MathUtils.smoothstep(rise,16,47)*T.MathUtils.smoothstep(run,93,172);
        if(rise<=16||run<=93){
          assert.equal(front,0);
          if(rise<2&&run>122&&run<228)contacts++;
        }else{
          // Bound the deepest point of the crease over the whole
          // crank revolution, even if its peak sits on this vertex.
          const bend=front*(Math.min(5,.11*rise)+3.1);
          assert.ok(rise-bend>=16);
          if(front>.6)uppers++;
        }
      }
      assert.ok(Math.abs(low+heel)<1&&Math.abs(high-toe)<1);
      assert.ok(contacts&&uppers,model.style);
    }
  }
});
