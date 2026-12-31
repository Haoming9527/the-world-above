// Test ordering and caster inputs without a graphics driver. The browser
// route checks in preflight.mjs exercise the actual generated GLSL.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {firstPass,preflight} from '../src/view/preflight.js';

function host(){
  const events=[],start={},view={target:{}};
  let target=start,queries=0,polls=0;
  const gl={
    TIMEOUT_EXPIRED:0x911b,
    fenceSync:()=>({}),
    flush:()=>events.push('flush'),
    clientWaitSync(){events.push('poll');return ++polls===1?gl.TIMEOUT_EXPIRED:0x911a},
    deleteSync:()=>events.push('delete'),isContextLost:()=>false
  };
  const renderer={
    getRenderTarget:()=>target,setRenderTarget:t=>target=t,getContext:()=>gl,
    compile(root){
      assert.equal(target,view.target);
      if(root.isMesh){(this.proxies??=[]).push(root);return}
      events.push(root.isScene?'scene':'shadows');
      if(!root.isScene)this.casters=root.children;
    },
    info:{programs:[{isReady:()=>++queries>1,getUniforms(){events.push('tables')}}]},
    async compileAsync(){assert.equal(target,view.target);events.push('async')}
  };
  const pass=name=>({prepare:()=>events.push(name)});
  return {events,renderer,view,start,camera:new T.PerspectiveCamera(),scene:new T.Scene(),
    shadows:{scene:new T.Scene()},fleet:pass('boat'),orchard:{snyder:pass('petals')},quay:{light:pass('probe')},
    depot:{uploadPlate:t=>events.push(t)},land:{survey:{fieldTracks:()=>events.push('field')}}};
}

test('Compiling defers atlas transfers and restores the former target before yielding',async()=>{
  const h=host(),upload=h.depot.uploadPlate;
  const finish=firstPass(h,{attach(){}});
  assert.equal(h.renderer.getRenderTarget(),h.start);
  h.depot.uploadPlate('first');h.depot.uploadPlate('second');
  const ready=preflight(h);
  assert.equal(h.renderer.getRenderTarget(),h.start);
  await ready;
  assert.equal(h.events.at(-1),'tables');
  finish();
  assert.equal(h.depot.uploadPlate,upload);
  assert.deepEqual(h.events,['scene','scene','shadows','probe','boat','petals','flush','field','poll','poll','delete','tables','first','second']);
});

test('Caster samples preserve explicit shadow sides, skinning, maps and instancing',async()=>{
  const h=host(),shape=new T.PlaneGeometry();
  const bicycle=new T.SkinnedMesh(shape,new T.MeshBasicMaterial({map:new T.Texture()}));
  bicycle.customDepthMaterial=new T.MeshDepthMaterial();
  const lodging=new T.Mesh(shape,new T.MeshBasicMaterial({shadowSide:T.BackSide}));
  lodging.customDepthMaterial=new T.MeshDepthMaterial();
  const grass=new T.InstancedMesh(shape,new T.MeshBasicMaterial({alphaToCoverage:true}),1);
  grass.customDepthMaterial=new T.ShaderMaterial({defines:{PLANT_DEPTH:1}});
  grass.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3),3);
  const twig=new T.Mesh(shape);
  twig.customDepthMaterial=new T.ShaderMaterial();
  const canopy=new T.InstancedMesh(shape,new T.ShaderMaterial({side:T.DoubleSide,alphaToCoverage:true}),1);
  canopy.customDepthMaterial=new T.MeshDepthMaterial({side:T.DoubleSide});
  canopy.instanceColor=grass.instanceColor;
  const all=[bicycle,lodging,grass,twig,canopy];
  all.forEach(o=>o.castShadow=true);
  h.scene.add(...all);
  await preflight(h);
  const [bike,building,plants,flower,tree]=h.renderer.casters;
  assert.ok(bike.isSkinnedMesh&&plants.isInstancedMesh);
  assert.equal(bike.material.map,bicycle.material.map);
  assert.equal(building.material.side,T.BackSide);
  assert.equal(plants.count,0);
  assert.equal(plants.instanceColor,grass.instanceColor);
  assert.equal(plants.material.alphaTest,.5);
  assert.equal(flower.material,twig.customDepthMaterial);
  assert.equal(tree.material.alphaTest,.5);
  assert.equal(tree.material,canopy.customDepthMaterial);
  assert.equal(tree.instanceColor,canopy.instanceColor);
  for(const o of all)assert.equal(o.parent,h.scene);
});

test('Close bicycle colour and depth programs join the desktop queue without a street instance',async()=>{
  for(const compact of [false,true]){
    const h=host(),root=new T.Group(),part=new T.SkinnedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
    part.customDepthMaterial=new T.MeshDepthMaterial();
    root.add(part);
    h.settings={compact};
    let prepared=0;
    h.bikes={async prepareWorkshop(){
      assert.equal(h.renderer.getRenderTarget(),h.start);
      ++prepared;
      return root;
    }};
    await preflight(h);
    assert.equal(prepared,compact?0:1);
    assert.equal(root.parent,null);
    assert.equal(h.renderer.getRenderTarget(),h.start);
    if(!compact){
      assert.equal(h.renderer.casters.length,1);
      assert.equal(h.renderer.casters[0].material,part.customDepthMaterial);
      assert.equal(h.renderer.casters[0].isSkinnedMesh,true);
    }
  }
});

test('Public compilation fallback restores the target even on driver failure',async()=>{
  const h=host();
  h.renderer.info.programs=undefined;
  h.renderer.getContext().fenceSync=()=>null;
  await preflight(h);
  assert.equal(h.events.at(-1),'async');
  assert.equal(h.renderer.getRenderTarget(),h.start);
  h.renderer.compileAsync=async()=>{throw Error('device unavailable')};
  await assert.rejects(preflight(h),/device unavailable/);
  assert.equal(h.renderer.getRenderTarget(),h.start);
});

test('Position-only solar casters share one compiler sample per material',async()=>{
  const h=host();
  const side=new T.MeshBasicMaterial(),thin=new T.PlaneGeometry().deleteAttribute('normal');
  const bare=new T.Mesh(thin,side);
  h.shadows.scene.add(new T.Mesh(new T.PlaneGeometry(),side),bare,
    new T.Mesh(thin,side),new T.InstancedMesh(thin,side,1));
  await preflight(h);
  assert.deepEqual(h.renderer.proxies,[bare]);
  assert.equal(bare.parent,h.shadows.scene);
});

test('Directional shadows warm a distinct sample for position-only rigid proxies',async()=>{
  const h=host(),full=new T.BoxGeometry(),positions=new T.BufferGeometry();
  positions.setAttribute('position',full.attributes.position);
  const ordinary=new T.Mesh(full);
  const proxies=[new T.Mesh(positions),new T.Mesh(positions),
    new T.Mesh(positions,new T.MeshBasicMaterial({side:T.DoubleSide})),
    new T.InstancedMesh(positions,new T.MeshBasicMaterial(),1)];
  for(const proxy of proxies){
    proxy.userData.depthOnly=true;
    proxy.layers.set(30);
  }
  for(const o of [ordinary,...proxies]){o.castShadow=true;h.scene.add(o)}
  await preflight(h);
  const casters=h.renderer.casters;
  assert.equal(casters.length,2);
  assert.equal(casters[0].geometry,full);
  assert.equal(casters[1].geometry,positions);
  assert.ok(casters.every(o=>o.material.isMeshDepthMaterial&&o.material.side===T.BackSide));
});
