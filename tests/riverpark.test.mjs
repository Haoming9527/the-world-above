import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Matrix4,Vector3} from 'three';
import {populateShelf,shelfRoom} from '../src/land/riverpark.js';
import {toSHZ} from '../src/base/space.js';
import {decodeGrove} from '../src/grove/decode.js';

test('The park reservation excludes both the bridge abutment and the inhabited quay',()=>{
  for(let z=-355;z<=-132;z++)for(let s=73;s<=92;s++)assert.ok(shelfRoom(s,z)<0);
  for(let s=-224;s<=174;s++)assert.ok(shelfRoom(s,-132)<0);
  assert.ok(shelfRoom(-120,-332)>1.5);
});

test('The baked ivy runners enter the earth on both fine grids',async context=>{
  // The straight section has a surveyed one-metre horizontal run. Its
  // two finest levels keep their original vertex rows. Test the actual
  // compressed stem ends even when a row misses the crest by 31.25 mm.
  const face=z=>-5.5*Math.max(0,Math.min(z+332,1));
  const matrices=[];
  const grove={add(id,p,rotation,scale){
    if(id==='ivy')matrices.push(new Matrix4().compose(p,rotation,scale));
  }};
  const app={land:{height:(s,z)=>face(z)},woods:{grove,forest:{query:()=>0}}};
  const plan={stones:[],reeds:[],trees:[],exclude:[]};
  // Isolate the one-dimensional planting bed. Ignore the other banks.
  const outside=(_,s,z,r)=>z===-332&&shelfRoom(s,z)>r+.16;
  populateShelf(app,plan,{outside,root:()=>null,seat:()=>0,spacing:()=>()=>false});
  assert.ok(matrices.length>50);
  const source=await readFile(new URL('../public/grove/grove.bin',import.meta.url));
  const meshes=await decodeGrove(source);
  const root=new Vector3(),sample=new Vector3();
  let checked=0,highest=-Infinity;
  // Both variants and both physical stem levels. The far shell has only
  // leaves and dissolves into the physical model as the visitor approaches.
  for(const variant of [0,1])for(const level of [0,1]){
    const {position,twig}=meshes.get('ivy'+variant+'-'+level).attributes;
    let ends=0;
    for(let i=0;i<position.count;i++){
      root.fromBufferAttribute(position,i);
      const leaf=(twig.array[4*i+2]&7)>=4;
      if(leaf||root.z>-.012||root.y>=0)continue;
      ends++;
      for(const m of matrices){
        toSHZ(sample.copy(root).applyMatrix4(m),sample);
        assert.ok(sample.x> -210&&sample.x<103);
        for(const step of [.078125,.15625]){
          const a=Math.floor(sample.z/step)*step;
          const h=face(a)+(face(a+step)-face(a))*(sample.z-a)/step;
          highest=Math.max(highest,sample.y-h);
          checked++;
        }
      }
    }
    assert.ok(ends>=16);
  }
  context.diagnostic(checked+' stem probes, minimum burial '+(-highest*1000).toFixed(2)+' mm');
  assert.ok(highest<-.01);
});
