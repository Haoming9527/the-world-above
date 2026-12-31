import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CatmullRomCurve3,Line3,ShaderLib,Texture,Vector3} from 'three';
import {createCycles} from '../src/cycles/index.js';
import {Bench,F,between,shift,v3} from '../src/cycles/workshop.js';
import {joints} from '../src/civic/articulation.js';
import {patterns} from '../src/civic/patterns.js';
import {createRide} from '../src/civic/ride.js';
import {chainGeometry} from '../src/riding/chain.js';
import {coarseCurves,downTube,marketCurves,matchFramePaint} from '../src/riding/curves.js';

test('Every borrowed frame keeps both paint colours after occlusion and road spray',async()=>{
  const cycleOcclusion=readFileSync(new URL('../public/cycles/indirect.bin',import.meta.url));
  const cycles=await createCycles({loader:{load:()=>new Texture()},cycleOcclusion});
  const palette=[[0x28675d,0xe0e5c7],[0xaf6041,0x3d4c47],[0xe9dfcc,0x287068],
    [0x37475d,0xdbad73],[0xbda15c,0x2b4640],[0x628988,0xe6d4a6]];
  for(const [index,expected] of palette.entries()){
    const ride=await createRide(cycles,{index});
    const {geometry,material}=ride.body.children[0].levels[0].object.children[0];
    matchFramePaint(material,geometry);
    const shader={...ShaderLib.standard,uniforms:{}};
    material.onBeforeCompile(shader);
    const {uFrameEnamel,uFrameStripe}=shader.uniforms;
    assert.deepEqual([uFrameEnamel.value.getHex(),uFrameStripe.value.getHex()],expected);
    ride.dispose();
  }
});

test('Each shared draw includes its own down tube and keeps the sleeve seam behind the head',()=>{
  for(const courier of [false,true]){
    const g=chainGeometry(courier),{start,count}=g.drawRange;
    const {position:p,normal,uv,skinIndex:ids}=g.attributes;
    const radii=new Set();
    let seam=0;
    for(let i=start;i<start+count;i++){
      const j=g.index.getX(i),flag=ids.getW(j);
      if(flag!==4&&flag!==5)continue;
      assert.equal(ids.getX(j),joints.frame);
      // Sample lateral tangencies. Overlapping thin and thick tubes would
      // both draw correctly in silhouette but leave a second radius here.
      if(flag===4&&p.getY(j)<.53&&Math.abs(normal.getX(j))>.9999)
        radii.add(Math.round(Math.abs(p.getX(j))*1000));
      if(flag===5&&Math.abs(1024*uv.getX(j)-12)<.02){
        assert.ok(p.getZ(j)<.168+.364*(p.getY(j)-.742));
        seam++;
      }
    }
    assert.ok(seam>0);
    assert.deepEqual([...radii],[courier?36:41]);
    assert.equal(g.index.array.BYTES_PER_ELEMENT,2);
  }
});

test('Close controls replace complete strips on both frames and retain the original LCD and lighting',async()=>{
  const cycles=await createCycles({loader:{load:()=>new Texture()}});
  for(const index of [0,1]){
    const ride=await createRide(cycles,{index});
    const {geometry:g}=ride.body.children[0].levels[0].object.children[0];
    const {skinIndex,uv}=g.attributes;
    const remove=coarseCurves(g,patterns[index?'courier0':'market0'].parts,!!index);
    const spans=[];
    for(let i=0;i<remove.length;i++)if(remove[i]){
      if(!remove[i-1])spans.push(skinIndex.getX(i));
      const tile=4*(3-Math.floor(4*uv.getY(i)))+Math.floor(4*uv.getX(i));
      assert.ok(tile!==14&&tile!==12);
    }
    // Tube and cap, optional braces, headset, post, collar, bars and hoses.
    const expected=[joints.frame];
    if(index)expected.push(joints.frame);
    expected.push(joints.frame,joints.steer,joints.steer,joints.steer,joints.steer,joints.steer);
    if(!index)expected.push(joints.steer,joints.fork,joints.fork,joints.fork);
    assert.deepEqual(spans,expected);
    for(let i=0;i<g.index.count;i+=3){
      const removed=remove[g.index.getX(i)];
      assert.equal(remove[g.index.getX(i+1)],removed);
      assert.equal(remove[g.index.getX(i+2)],removed);
    }
    ride.dispose();
  }
  const market=chainGeometry(),courier=chainGeometry(true);
  assert.equal(market.index,courier.index);
  assert.equal(market.attributes.position,courier.attributes.position);
  assert.ok(courier.drawRange.count<market.index.count);
});

test('Basket hoop triangles follow each tube through the bends to within a quarter millimetre',()=>{
  const b=new Bench(0,true);
  marketCurves(b);
  const g=b.finish().geometry,p=g.attributes.position;
  const first=b.ranges.find(([id])=>id===joints.fork)[1];
  const rails=[[.761,.317,.227,.025,.0047],[.889,.359,.261,.04,.0033],[.974,.387,.282,.046,.0055]];
  const a=new Vector3(),c=new Vector3(),seen=new Set();
  for(let i=0;i<g.index.count;i++){
    const j=g.index.getX(i);
    if(j<first||b.tint[3*j]>.14)continue; // Exclude the polished carrying handle.
    const other=g.index.getX(i%3===2?i-2:i+1);
    // Check the chord at its midpoint, where faceting is most apparent.
    a.fromBufferAttribute(p,j).lerp(c.fromBufferAttribute(p,other),.5);
    const [h,w,d,r,t]=rails.find(([height])=>Math.abs(a.y-height)<.009);
    const dx=Math.max(0,Math.abs(a.x)-w/2+r),dz=Math.max(0,Math.abs(a.z+.092)-d/2+r);
    const distance=Math.hypot(Math.hypot(dx,dz)-r,a.y-h);
    assert.ok(Math.abs(distance-t)<.00025);
    if(dx>0&&dz>0)seen.add(h);
  }
  assert.equal(seen.size,3);
});

test('The rolled bezel clears the 63 mm glass at both ends of the tilted display',()=>{
  const b=new Bench(0,true);
  marketCurves(b);
  const count=b.ranges.find(([id])=>id===joints.fork)[1];
  const c=Math.cos(.63),s=Math.sin(.63);
  let top=0;
  for(let i=0;i<count;i++)top=Math.max(top,(b.pos[3*i+1]-1.083)*c+(b.pos[3*i+2]-.195)*s);
  for(const v of [-.5,.5]){
    const glass=(.01155+.0362*v)*c+(.0084-.0497*v)*s;
    assert.ok(glass-top>.00006&&glass-top<.0002);
  }
});

test('The inspection hoses join the fixed ports and moving levers along the original hydraulic line',()=>{
  const geometry=chainGeometry(),{position,normal,uv,skinIndex}=geometry.attributes;
  for(const s of [-1,1]){
    const pin=shift(between([s*.218,1.083,.223],[s*.307,1.103,.322],-.055),s*.014,-.014,-.041);
    const path=new CatmullRomCurve3([pin,shift(pin,-s*.029,-.024,-.043),[s*.137,.964,.112],
      [s*.083,.893,.119],[s*.044,.837,.180],[s*.026,.849,.168+.107*.364]].map(v3));
    let previous;
    for(let i=0;i<position.count;i++){
      if(skinIndex.getX(i)!==joints.steer||s*position.getX(i)<0||position.getY(i)>1.071)continue;
      // Follow one longitudinal seam and undo the wire radius.
      if(uv.getX(i)<.75||Math.abs(uv.getY(i)*1024-524)>.02)continue;
      const t=Math.max(0,Math.round((uv.getX(i)*1024-780)/232*256))/256;
      const p=new Vector3().fromBufferAttribute(position,i)
        .addScaledVector(new Vector3().fromBufferAttribute(normal,i),-.0028);
      assert.ok(p.distanceTo(path.getPointAt(t))<.000002);
      if(!previous){
        assert.equal(t,0);
        assert.equal(skinIndex.getZ(i),0);
      }else{
        const edge=new Line3(previous.p,p);
        for(const f of [.25,.5,.75]){
          const q=path.getPointAt(previous.t+(t-previous.t)*f);
          assert.ok(q.distanceTo(edge.closestPointToPoint(q,true,new Vector3()))<.000115);
        }
      }
      previous={p,t};
      if(t===1)assert.equal(skinIndex.getZ(i),255);
    }
    assert.equal(previous.t,1);
  }
});

test('The battery door touches the gasket at every edge vertex on each frame',()=>{
  for(const courier of [false,true]){
    const bench=new Bench(0,true);
    downTube(bench,courier);
    const {geometry,coating,palette}=bench.finish();
    const {position,uv}=geometry.attributes,lip=new Set(),edge=[];
    for(let i=0;i<position.count;i++){
      const key=new Vector3().fromBufferAttribute(position,i).toArray().join(',');
      if(coating[i]===F.matte.tile)lip.add(key);
      if(coating[i]!==F.enamel.tile||palette[i])continue;
      const u=Math.round(uv.getX(i)*1024),v=Math.round(uv.getY(i)*1024);
      if(u===12||u===244||v===780||v===1012)edge.push(key);
    }
    assert.ok(edge.length>80);
    for(const point of edge)assert.ok(lip.has(point));
  }
});
