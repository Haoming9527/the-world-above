import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ShaderLib,Texture,Vector3} from 'three';
import {assemble} from '../src/cycles/assembly.js';
import {HUB,RADIUS,WHEELBASE} from '../src/cycles/wheels.js';
import {Bench} from '../src/cycles/workshop.js';
import {mudflap,rearLens} from '../src/cycles/guard.js';
import {createCycles,unpackCycles} from '../src/cycles/index.js';
import {createRide} from '../src/civic/ride.js';
import {patterns} from '../src/civic/patterns.js';
import {trafficFinish} from '../src/riding/road-use.js';
import {roadFinish} from '../src/riding/patina.js';

const cache=readFileSync(new URL('../public/cycles/indirect.bin',import.meta.url));
const bake=unpackCycles(cache);

test('Each mould is a closed, consistently wound shell including the rolled lower lip',()=>{
  for(const lod of [0,1])for(const shape of [
    g=>mudflap(g,0,2.215),
    g=>mudflap(g,WHEELBASE,2.05),
    g=>rearLens(g,[0,.742,1.462],Math.PI/2,true),
    g=>rearLens(g,[0,.404,1.518],1.43,false)
  ]){
    const g=new Bench(lod,true);
    shape(g);
    const edges=new Set();
    for(let i=0;i<g.corners;i++){
      const a=g.faces[i],b=g.faces[i%3===2?i-2:i+1];
      edges.add(a*g.count+b);
    }
    assert.equal(edges.size,g.corners,'each directed edge occurs exactly once');
    for(const key of edges)
      assert.ok(edges.has((key%g.count)*g.count+Math.floor(key/g.count)));
    assert.equal(g.count-edges.size/2+g.corners/3,2);
  }
});

test('Rolled rubber clears both casings and retains the fleet joints and baked lighting',()=>{
  for(const name of ['courier','market'])for(const lod of [0,1]){
    const {geometry,coating,ranges}=assemble(name,lod);
    const {position:p,normal:n}=geometry.attributes;
    assert.equal(p.count,bake.get(name+'-'+lod).length);
    assert.equal(p.count,patterns[name+lod].n);
    assert.ok(geometry.index.array instanceof Uint16Array);
    for(const [side,z] of [['front',0],['rear',WHEELBASE]]){
      const index=ranges.findIndex(([part])=>part===side+' fender');
      let count=0,min=1,max=0;
      for(let i=ranges[index][1];i<ranges[index+1][1];i++)if(coating[i]===2){
        const a=new Vector3().fromBufferAttribute(p,i);
        const radius=Math.hypot(a.y-HUB,a.z-z);
        assert.ok(radius-RADIUS>.0065,'at least 6.5 mm outside the swept tyre');
        assert.ok(a.y>.085&&Math.abs(a.x)<.03);
        assert.ok(Math.abs(new Vector3().fromBufferAttribute(n,i).length()-1)<.00006);
        min=Math.min(min,radius);max=Math.max(max,radius);count++;
      }
      assert.equal(count,lod?24:96);
      assert.ok(max-min>.008,'the free end curves away from the wheel');
    }
  }
});

test('Only the powered upper lens receives a lamp channel on every market and courier finish',async()=>{
  const cycles=await createCycles({loader:{load:()=>new Texture()},cycleOcclusion:cache});
  for(const index of [0,1,2,3,4,5]){
    const ride=await createRide(cycles,{index});
    const {levels}=ride.body.children[0];
    for(const lod of [0,1]){
      const {position:p,skinIndex:id,uv}=levels[lod].object.children[0].geometry.attributes;
      let lamp=0,reflector=0;
      for(let i=0;i<p.count;i++)if(Math.floor(4*uv.getX(i))===1&&uv.getY(i)<.25&&p.getZ(i)>1.45){
        if(p.getY(i)>.72){
          assert.equal(id.getY(i),2);
          lamp++;
        }else{
          assert.equal(id.getY(i),0);
          reflector++;
        }
      }
      assert.equal(lamp,lod?24:96);
      assert.equal(reflector,lamp);
    }
    const mat=levels[0].object.children[0].material;
    const traffic=trafficFinish(ride,index);
    roadFinish(mat,true);
    for(const m of [mat,traffic]){
      const shader={...ShaderLib.standard,uniforms:{}};
      m.onBeforeCompile(shader);
      assert.match(shader.fragmentShader,/float returnCone=0/);
      assert.match(shader.fragmentShader,/reflectedLight.directDiffuse\*=1\.\+returnCone/);
      assert.doesNotMatch(shader.fragmentShader,/uniform sampler\w+ (?:uGuard|uTail)/);
    }
    ride.dispose();
  }
});
