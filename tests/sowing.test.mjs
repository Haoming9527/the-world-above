import test from 'node:test';
import assert from 'node:assert/strict';
import {seedCell} from '../src/understory/sowing.js';
import {stepS,stepZ} from '../src/understory/habitat.js';
import {cropBearing,phenology,trackWear} from '../src/land/crops.js';
import {ears} from '../src/understory/ears.js';
import {drills} from '../src/understory/culms.js';

test('planting in adjacent cells conserves drills, density and service wheel clearance',()=>{
  const codes=[128,130,144,153,159,171,190,192,211,218,223,241,254];
  let examined=0,least=1,most=0;
  for(const compact of [false,true])for(const detail of [false,true])for(const code of codes){
    const axis=cropBearing(code);
    const plan=[...axis,code];
    const i=(code*953%6780)-3390,j=(code*1303%9671)-4835;
    const build=(w,h)=>{
      const seeds=[];
      for(let row=0;row<4;row+=h)for(let col=0;col<5;col+=w){
        const s=(i+col+w*.5)*stepS,z=(j+row+h*.5)*stepZ;
        const count=seedCell(s,z,w*stepS,h*stepZ,plan,detail,compact,(x,y,prob,theta,width,rise,tint,id)=>{
          assert.ok(x>=s-stepS*w*.5&&x<s+stepS*w*.5&&y>=z-stepZ*h*.5&&y<z+stepZ*h*.5);
          assert.ok(prob>=0&&prob<=1&&Number.isFinite(theta)&&width>0&&rise>0&&tint>=0&&tint<=1&&id>=0&&id<8);
          const dx=x*axis[0]+y*axis[1],dz=-x*axis[1]+y*axis[0];
          const trace=dx+.139*Math.sin(dz*.031+code)+.062*Math.sin(dz*.119);
          const pitch=code>=192?24:18;
          const tyre=Math.abs(Math.abs(trace-pitch*Math.round(trace/pitch))-.836);
          least=Math.min(least,tyre);
          assert.ok(tyre>=(detail?.171:.262)-.000001);
          const wear=trackWear(x,y,()=>code);
          assert.ok(wear<.805);
          const band=detail?6:2;
          assert.ok(Math.abs(trace*band-.242-Math.round(trace*band-.242))<.188);
          seeds.push([x,y,theta,width,rise,tint,id]);
          return true;
        });
        assert.ok(count>0);
      }
      return seeds.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    };
    const tiled=build(1,1),whole=build(5,4);
    assert.deepEqual(tiled,whole);
    for(let n=1;n<tiled.length;n++){
      assert.ok(tiled[n][0]!==tiled[n-1][0]||tiled[n][1]!==tiled[n-1][1]);
    }
    const density=tiled.length/(20*stepS*stepZ);
    assert.ok(detail?density>=37&&density<81:density>2.41&&density<6.35);
    most=Math.max(most,density);
    examined+=tiled.length;
  }
  console.log({examined,least,most});
});
test('forage, straw and turned soil remain distinct without altering the survey bearings',()=>{
  assert.ok(phenology(166,140,92)>.95);
  // Median encoded colour of turned soil in the 2048 × 2048 overview.
  assert.ok(phenology(127,108,84)<-.74);
  assert.ok(phenology(132,109,84)<-.545);
  assert.equal(phenology(74,103,59),0);
  assert.equal(phenology(117,114,111),0);
  for(const i of [0,27,127,191,255])assert.equal(cropBearing(i),null);
  for(let j=0;j<63;j++){
    assert.deepEqual(cropBearing(j+128),cropBearing(j+192));
    assert.ok(Math.abs(Math.hypot(...cropBearing(j+192))-1)<1e-8);
  }
});
test('grain surfaces have finite indexed geometry and sound normals at every tier',()=>{
  for(const g of [ears(false),ears(true),ears(false,0,true),ears(true,0,true),drills(),drills(true)]){
    const {position,normal,pigment}=g.attributes;
    assert.ok(g.isInstancedBufferGeometry&&g.index.count>0&&g.index.count%3===0);
    for(const i of g.index.array)assert.ok(i>=0&&i<position.count);
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    if(pigment){
      assert.equal(pigment.count,position.count);
      assert.ok(pigment.array.every(v=>v>0&&v<=1));
      for(let i=0;i<normal.count;i++){
        const d=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i));
        assert.ok(Math.abs(d-1)<.001);
      }
    }
    g.computeBoundingBox();
    assert.ok(g.boundingBox.max.y>.68&&g.boundingBox.max.y<=1.11);
    g.dispose();
  }
});

