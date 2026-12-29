import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3,Matrix4,InstancedBufferAttribute,InstancedMesh,BoxGeometry,MeshStandardMaterial} from 'three';
import {chartLayout,residentialParts} from '../src/peninsula/boxes.js';
import {loadHouses,unpackHousing} from '../src/peninsula/houses.js';
import {fittingReach} from '../src/ways/reach.js';

const names=['box','t12:1','t13:1.214','face'];
function kit(counts){
  const parts=counts.map((n,row)=>{
    const mesh=new InstancedMesh(new BoxGeometry(1,1,1),new MeshStandardMaterial(),n);
    mesh.name='Geometry test · '+names[row]+' × '+n;
    const sizes=[.21,1.246,3.63];
    for(let i=0;i<n;i++){
      const a=i%3,b=(i+(i%2?1:2))%3,c=3-a-b;
      const xyz=row?[.436,.52+(i%11)*.447,.436]:i>=12&&i%2?[.05,.04,.03]:[sizes[a],sizes[b],sizes[c]];
      mesh.setMatrixAt(i,new Matrix4().makeScale(...xyz).setPosition((i%79)*2,0,-Math.floor(i/79)*1.5));
    }
    mesh.geometry.setAttribute('panelFinish',new InstancedBufferAttribute(new Float32Array(n*4),4));
    return {mesh,level:row?2:0,limit:34};
  });
  return {parts};
}

test('Six box orientations, tapered fittings, equal extents and dynamic shelf ends pack without overlap',()=>{
  const batches=residentialParts(kit([7103,2691,2114,41]));
  assert.equal(batches.length,3);
  assert.equal(batches[1].tube.sides,12);assert.equal(batches[2].tube.taper,1.214);
  for(const compact of [false,true]){
    const layout=chartLayout(batches,compact);
    assert.deepEqual(layout,chartLayout(batches,compact));
    const {count,samples,charts,width,height}=layout;
    const pixels=new Uint8Array(width*height);
    const orders=new Set();
    let total=0;
    for(let i=0;i<count;i++){
      const k=4*i,x=charts[k],y=charts[k+1],u=charts[k+2],v=charts[k+3];
      let w,h;
      if(v&32768){
        const cap=(v>>7)&127;
        w=u;h=(v&127)+cap;
        total+=w*(v&127)+cap*cap*2;
        assert.ok(w>2*cap);
      }else{
        const a=u&127,b=u>>7,c=v&127;
        w=2*(a+b);h=c+a;
        total+=2*(a*b+b*c+a*c);
        assert.ok(a>0&&a<=b&&b<=c&&c<=96);
        if(i<6)orders.add(v>>7);
      }
      assert.ok(x+w<=width&&y+h<=height);
      for(let j=0;j<h;j++)for(let a=0;a<w;a++)assert.equal(pixels[(j+y)*width+x+a]++,0);
    }
    assert.equal(samples,total);assert.equal(orders.size,6);
    const before=layout.signature;
    batches[1].matrices[12]+=1;
    assert.notEqual(chartLayout(batches,compact).signature,before);
    batches[1].matrices[12]-=1;
  }
});

test('The packed stream maps independent faces and closed cylindrical seams to the assigned texels',()=>{
  const layout=chartLayout(residentialParts(kit([2,1,1])),false);
  const {width,height,charts,samples}=layout;
  const levels=[47,63,19,16],active=Math.floor(samples/2);
  const skip=Math.ceil(samples/8);
  const bytes=new Uint8Array(skip+4*active);
  for(let i=1;i<samples;i+=2){
    bytes[i>>3]|=1<<(i&7);
    for(let k=0;k<4;k++)bytes[skip+k*active+(i>>1)]=(i%levels[k])+1;
  }
  const meta={width,height,levels,samples,channels:4,active};
  const pixels=unpackHousing(bytes,meta,charts);
  let sample=0;
  function patch(x0,y0,w,h){
    for(let y=0;y<h;y++)for(let x=0;x<w;x++,sample++){
      const offset=((y+y0)*width+x0+x)*4;
      const expected=sample%2?levels.map(n=>Math.round((sample%n+1)*255/n)):[0,0,0,128];
      assert.deepEqual([...pixels.subarray(offset,offset+4)],expected);
    }
  }
  for(let i=0;i<charts.length;i+=4){
    const [x,y,d,e]=charts.subarray(i,i+4);
    const a=d&127,b=d>>7,c=e&127;
    if(e&32768){
      const cap=(e>>7)&127;
      patch(x,y,d,c);
      patch(x,y+c,cap,cap);patch(x+cap,y+c,cap,cap);
    }else for(let side=0;side<2;side++){
      patch(x+b*side,y,b,c);
      patch(x+2*b+a*side,y,a,c);
      patch(x+b*side,y+c,b,a);
    }
  }
  assert.equal(sample,samples);
  assert.throws(()=>unpackHousing(bytes.subarray(1),meta,charts),/length/);
});

test('Swapping drawing distance partitions leaves the original chart on every piece',()=>{
  const model=kit([850,821,430]);
  const parts=residentialParts(model);
  const {charts}=chartLayout(parts,false);
  const original=charts.slice();
  for(const {mesh,first,count} of parts)
    mesh.geometry.setAttribute('houseChart',new InstancedBufferAttribute(charts.subarray(first*4,(first+count)*4),4));
  const choose=fittingReach(model,0);
  const camera={position:new Vector3()};
  for(let step=0;step<28;step++){
    for(const {mesh} of parts)mesh.visible=true;
    camera.position.set((step*41)%157,1.7,-(step%7));
    choose(camera,step%4);
    for(const {mesh,first,count} of parts){
      const m=mesh.instanceMatrix.array,id=mesh.geometry.attributes.houseChart.array;
      for(let i=0;i<count;i++){
        const j=Math.round(m[16*i+12]/2)-79*Math.round(m[16*i+14]/1.5);
        for(let c=0;c<4;c++)assert.equal(id[4*i+c],original[4*(first+j)+c]);
      }
    }
  }
});

test('Installed data for both tiers has valid structure and safe fallbacks',async t=>{
  const original=globalThis.fetch,ctor=globalThis.DecompressionStream;
  t.after(()=>{globalThis.fetch=original;globalThis.DecompressionStream=ctor});
  const root=new URL('../public/',import.meta.url);
  globalThis.fetch=async url=>new Response(readFileSync(new URL(url.slice(1),root)));
  for(const compact of [false,true]){
    const houses=await loadHouses({compact});
    assert.equal(houses.stats.fallback,undefined);
    const {width,height,count,active,samples,channels}=houses.meta;
    assert.equal(width,compact?1536:2048);assert.ok(height<=width);
    assert.ok(count>0&&samples>=count*6&&samples<=width*height&&active>0&&active<=samples);
    const tier=compact?'compact':'full';
    const stream=gunzipSync(readFileSync(new URL('peninsula/houses/'+tier+'/sun.bin',root)));
    assert.equal(stream.length,Math.ceil(samples/8)+channels*active);
    const changed=kit([9]);
    houses.prepare(changed);
    assert.equal(houses.stats.attached,0);
    assert.match(houses.stats.fallback,/geometry changed/);
    assert.equal(changed.parts[0].mesh.geometry.attributes.houseChart,undefined);
  }
  globalThis.DecompressionStream=undefined;
  const old=await loadHouses({});
  assert.equal(old.stats.fallback,undefined);
  assert.ok(old.meta.active>0&&old.meta.width===2048);
  // A truncated stream still needs to fail safely when using the JS decoder.
  globalThis.fetch=async ()=>new Response(new Uint8Array(16));
  const bad=await loadHouses({});
  assert.equal(typeof bad.stats.fallback,'string');
});
