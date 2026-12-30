import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {HOME,rng} from '../src/base/space.js';
import {loggia} from '../src/home/glazing.js';
import {finishes,shell} from '../src/home/shell.js';
import {apartmentView,roomCone} from '../src/view/apertures.js';
import {depthLayer} from '../src/light/rigid.js';
import {defaultFov} from '../src/controls/walk.js';

function eye(aspect=16/9){
  const camera=new T.PerspectiveCamera(defaultFov(aspect),aspect,.038,26000);
  camera.position.set(-2.028,HOME+.928,1.666);
  camera.updateMatrixWorld();
  return camera;
}

test('The four continuous walls of 17D stop rays outside both open ends',t=>{
  const room=new T.Group();
  room.position.y=HOME;
  const m=finishes(()=>new T.MeshStandardMaterial());
  const g=shell(room,m);
  const deck=loggia(room,m,{},new T.MeshStandardMaterial());
  room.updateMatrixWorld(true);
  const barriers=g.children.filter(o=>o.material===m.soffit||o.material===m.concrete||
    o.material===m.dark&&o.position.y<0||o.material===m.plaster&&Math.abs(o.position.x)>4.1);
  barriers.push(...deck.children.filter(o=>o.material===m.concrete||o.material===m.tile||o.material===m.clay));
  assert.ok(barriers.every(o=>o.material.depthWrite&&!o.material.transparent));
  const camera=eye(),cone=roomCone(),random=rng(204552),caster=new T.Raycaster();
  const q=new T.Vector3(),d=new T.Vector3();
  let covered=0;
  // Probe both sides of every structural joint, the party walls as
  // they become slats, and the complete floor out to the channel.
  const axial=[-6.34,-5.28,-5.24,-4.2,-4.11,-3.98,-3.91,-3.88,-3.82,-3.73,-3.67,-3.59,0,4.12];
  for(const station of axial)for(const delta of [-.002,0,.002]){
    const z=station+delta;
    for(const sign of [-1,1]){
      for(const x of [-4.18,-3.927,0,3.927,4.18]){
        if(sign===1&&z< -5.24)continue;
        q.set(x,HOME+1.28,z);d.set(0,sign,0);caster.set(q,d);
        const hit=caster.intersectObjects(barriers,false)[0];
        assert.ok(hit?.distance<(sign===1?1.76:1.36));covered++;
      }
      for(const y of [.0002,.015,.88,1.44,2.428,2.999]){
        if(y>.88&&z< -5.24)continue;
        q.set(0,HOME+y,z);d.set(sign,0,0);caster.set(q,d);
        assert.ok(caster.intersectObjects(barriers,false)[0]?.distance<4.24);covered++;
      }
    }
  }
  t.diagnostic(covered+' structural cross-section samples');
  let hidden=0,seen=0;
  for(let i=0;i<18;i++){
    if(i)camera.position.set(random(-4,4),HOME+random(.18,2.82),random(-3.45,3.93));
    assert.ok(cone.fits(camera));
    const p=camera.position;
    for(let j=0;j<2048;j++){
      // Uniform directions include steep ceiling and floor hits and
      // test both ends without assuming any one horizontal field of view.
      const z=random(-1,1),a=random(-Math.PI,Math.PI),r=Math.sqrt(1-z*z);
      d.set(Math.sin(a)*r,Math.cos(a)*r,z);
      const dist=2**random(-3,14);
      q.copy(p).addScaledVector(d,dist);
      if(cone.sees(q.x,q.y,q.z,q.x,q.y,q.z)){seen++;continue}
      caster.set(p,d);
      const hit=caster.intersectObjects(barriers,false)[0];
      assert.ok(hit?.distance>camera.near&&hit.distance<dist);
      hidden++;
    }
  }
  assert.ok(hidden>18000&&seen>4000);
  t.diagnostic(hidden+' rays hit the opaque shell before reaching the rejected point');
});

test('Whole opening, rim and tangents survive at every tested range and field of view',t=>{
  const cone=roomCone(),random=rng(601241),point=new T.Vector3();
  let tested=0;
  for(const aspect of [.31,390/844,1,16/9,2.41,3.556]){
    const c=eye(aspect),p=c.position;
    for(const r of [0,.9,-.9]){
      c.projectionMatrix.elements[8]=r;c.projectionMatrix.elements[9]=-r;
      for(let k=0;k<8;k++){
        p.set(random(-3.91,3.91),HOME+random(.301,2.699),random(-3.21,3.703));
        assert.ok(cone.fits(c));
        for(const z of [-6.34,-5.24,4.12])for(let j=0;j<128;j++){
          const x=j%7<2?(j%7?4.2:-4.2):random(-4.2,4.2);
          const base=z===-5.24?.88:-.0165;
          const y=HOME+(j%11<2?(j%11?3:base):random(base,3));
          const q=point.set(x,y,z).sub(p);
          for(const d of [1,8,120,510,2500,14160]){
            const a=p.x+q.x*d,b=p.y+q.y*d,u=p.z+q.z*d;
            const w=random(.0001,40);
            // The point is on a different corner of each box.
            const x0=a-(j&1?w:0),y0=b-(j&2?w:0),z0=u-(j&4?w:0);
            assert.ok(cone.sees(x0,y0,z0,x0+w,y0+w,z0+w));
            tested++;
          }
        }
      }
    }
  }
  t.diagnostic(tested+' boxes containing a ray through an open end');
});

test('The near plane guard disables culling at every boundary and on alternate cameras',()=>{
  const cone=roomCone();
  for(const aspect of [.35,1,16/9,4,12]){
    const c=eye(aspect);
    for(const [x,y,z] of [[0,.031,0],[0,2.97,0],[0,1.6,-3.62],[0,1.6,4.09],[4.167,1.6,0],[-4.16,1.6,0]]){
      c.position.set(x,HOME+y,z);
      assert.equal(cone.fits(c),false);
    }
    c.position.set(0,HOME+1.2,0);c.near=1.25;
    assert.equal(cone.fits(c),false);
    c.near=.038;new T.Group().add(c);
    assert.equal(cone.fits(c),false);
  }
  assert.equal(cone.fits(new T.OrthographicCamera()),false);
});

test('Only the visitor loses hidden meshes and every solar and mirror layer survives',()=>{
  const scene=new T.Scene(),camera=eye(),shadow=new T.OrthographicCamera();
  shadow.layers.enable(depthLayer);
  const room=new T.Group(),body=new T.Group(),street=new T.Group();
  scene.add(room,body,street);
  function model(root,z){
    const shape=new T.BoxGeometry(1,2,3);
    shape.computeBoundingBox();shape.computeBoundingSphere();
    const o=new T.Mesh(shape,new T.MeshStandardMaterial());
    o.position.set(0,0,z);o.layers.enable(11);o.castShadow=true;root.add(o);
    return o;
  }
  const hidden=model(street,-50),far=model(street,-860),rear=model(street,1280);
  const near=model(room,-50),bird=model(body,-50),manual=model(street,-48);
  manual.frustumCulled=false;
  const shifted=model(street,-50),morph=model(street,-50);
  shifted.material.displacementMap=new T.Texture();
  morph.geometry.morphAttributes.position=[morph.geometry.attributes.position];
  const saved=hidden.layers.mask;
  const mask=apartmentView({camera,scene,home:{room},visitor:{body}});
  assert.ok(mask.begin());scene.updateMatrixWorld(true);
  const on=c=>scene.onBeforeRender(null,scene,c),off=c=>scene.onAfterRender(null,scene,c);
  on(shadow);assert.equal(hidden.layers.mask,saved);off(shadow);
  on(camera);
  assert.equal(mask.count,1);assert.equal(hidden.layers.test(camera.layers),false);
  assert.equal(hidden.layers.test(shadow.layers),true);
  assert.ok([far,rear,near,bird,manual,shifted,morph].every(m=>m.layers.mask===saved));
  off(camera);assert.equal(hidden.layers.mask,saved);
  on(camera);mask.restore();assert.equal(hidden.layers.mask,saved);
  assert.ok(mask.begin());
  street.position.y=HOME;scene.updateMatrixWorld(true);on(camera);
  assert.equal(hidden.layers.mask,saved);off(camera);mask.restore();
  room.visible=false;assert.equal(mask.begin(),null);
  room.visible=true;camera.layers.set(9);assert.equal(mask.begin(),null);
});

test('Primary clipping leaves the complete shadow and mirror populations in the woodland',async t=>{
  const {readFile}=await import('node:fs/promises');
  const {createGrove}=await import('../src/grove/index.js');
  const {lightRig}=await import('../src/base/day.js');
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile('public'+url)));
  const scene=new T.Scene(),room=new T.Group(),body=new T.Group(),shadows={scene:new T.Scene(),dirty(){}};
  const assets={loader:{loadAsync:async()=>new T.Texture()}};
  const grove=await createGrove(assets,lightRig(),{shadows});
  t.after(()=>grove.dispose());
  const camera=eye(),alternate=camera.clone();
  camera.lookAt(0,54,-12);
  const sight=apartmentView({camera,scene,home:{room},visitor:{body}});
  const frame=(id,x,y,z)=>grove.add(id,new T.Vector3(x,y,z),new T.Quaternion(),1,0);
  for(const x of [0,3,-4])for(const z of [-4,-6,-9,-14,-25,-60,-115,-260]){
    for(const y of [0,16,32,36,38,40,43,45,48,49,51,53,54]){
      frame('shrub',x,y,z);
      frame('pear',x+2,y,z);
    }
  }
  grove.commit();scene.add(grove.group);
  function data(group,eye){
    const records=[];
    for(const m of group.children)if(m.visible){
      m.onBeforeRender(null,scene,eye);
      const n=m.count;
      const attrs=[m.instanceMatrix,m.instanceColor];
      for(let i=0;i<n;i++){
        const row=[m.geometry.name||m.name];
        for(const a of attrs){
          const size=a.itemSize;
          row.push(...a.array.subarray(size*i,size*(i+1)));
        }
        records.push(row.join('/'));
      }
      m.onAfterRender(null,scene,eye);
    }
    return records.sort();
  }
  const take=enabled=>{
    sight.enabled=enabled;
    sight.track();
    grove.update(camera);
    const primary=data(grove.group,camera),second=data(grove.group,alternate);
    assert.deepEqual(data(grove.group,camera),primary);
    assert.deepEqual(data(grove.group,alternate),second);
    return {primary,second};
  };
  const before=take(false),after=take(true);
  assert.deepEqual(before.second,after.second);
  assert.ok(after.primary.length>0&&after.primary.length<before.primary.length);
  const control=new Set(before.primary);
  assert.ok(after.primary.every(record=>control.has(record)));
  t.diagnostic(before.primary.length+' to '+after.primary.length+
    ' visible entries, all '+after.second.length+' unchanged in auxiliary views');
  assert.deepEqual(take(false),before);
});

test('Rigged world transforms retain every actual mesh point inside either cone',t=>{
  const scene=new T.Scene(),camera=eye(),room=new T.Group(),body=new T.Group();
  const mask=apartmentView({camera,scene,home:{room},visitor:{body}}),rand=rng(153672);
  const shape=new T.BoxGeometry(3.2,4.7,2.03),sphere=shape.clone();
  shape.computeBoundingBox();sphere.computeBoundingSphere();
  const mat=new T.MeshBasicMaterial(),objects=[];
  for(let i=0;i<256;i++){
    const parent=new T.Group(),mesh=new T.Mesh(i%2?shape:sphere,mat);
    parent.position.set(rand(-174,115),rand(-15,119),rand(-230,211));
    parent.rotation.set(rand(-1,1),rand(-2,2),rand(-1,1));
    parent.scale.set(rand(.6,4.6),rand(.6,7.5),rand(.6,4.6));
    mesh.rotation.set(rand(-3,3),rand(-2,2),rand(-3,3));
    mesh.position.set(rand(-3,3),rand(-2,2),rand(-3,3));
    parent.add(mesh);scene.add(parent);objects.push(mesh);
  }
  scene.updateMatrixWorld(true);
  const point=new T.Vector3(),a=shape.attributes.position;
  let tested=0,culled=0;
  for(const x of [-3.8,0,2.95])for(const z of [-3.4,-.86,1.6,3.84]){
    camera.position.set(x,HOME+rand(.19,2.8),z);
    const gate=mask.begin();assert.ok(gate);
    scene.onBeforeRender(null,scene,camera);
    for(const m of objects)if(!m.layers.test(camera.layers)){
      culled++;
      for(let i=0;i<a.count;i++){
        point.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);
        const {x,y,z}=point;
        assert.equal(gate.sees(x,y,z,x,y,z),false);tested++;
      }
    }
    scene.onAfterRender(null,scene,camera);mask.restore();
    assert.ok(objects.every(m=>m.layers.mask===1));
  }
  assert.ok(culled>400);t.diagnostic(tested+' rejected vertices in '+culled+' sheared assemblies');
});

test('Logarithmic fragment depth retains the original command stream',()=>{
  const camera=eye(),scene=new T.Scene(),home={room:new T.Group()},visitor={body:new T.Group()};
  const renderer={capabilities:{logarithmicDepthBuffer:true}};
  const sight=apartmentView({camera,scene,home,visitor,renderer});
  const mesh=new T.Mesh(new T.BoxGeometry(1,2,3),new T.MeshStandardMaterial());
  mesh.geometry.computeBoundingBox();mesh.position.z=-50;
  scene.add(home.room,visitor.body,mesh);scene.updateMatrixWorld(true);
  sight.track();assert.equal(sight.live,null);assert.equal(sight.begin(),null);
  scene.onBeforeRender(null,scene,camera);
  assert.equal(mesh.layers.mask,1);assert.equal(sight.count,0);
  scene.onAfterRender(null,scene,camera);sight.restore();
});
