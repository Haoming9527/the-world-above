// Node geometry, reach and camera checks against the production module.
// Run from the project root with node scripts/grafts/check.mjs.
import assert from 'node:assert/strict';
import {statSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {architecture} from '../../src/quay/finish.js';
import {Barriers,BODY,EYE} from '../../src/controls/physics.js';
import {attention} from '../../src/controls/attention.js';
import {streetIntegral,streetLayout} from '../../src/light/street-bake.js';
import {depthLayer} from '../../src/light/rigid.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {createFieldSurfaces} from '../../src/fieldmats/index.js';
import {createGrafts} from '../../src/grafts/index.js';
import {rects} from '../../src/grafts/register.js';

const assets=fileURLToPath(new URL('../../public/',import.meta.url));
const point=(...q)=>new T.Vector3(...q);
const bounds=o=>new T.Box3().setFromObject(o,true);
const near=(a,b,t=.00012)=>assert.ok(Math.abs(a-b)<t,a+' versus '+b);
const verifyAsset=(path)=>{
  const n=statSync(assets+path).size;
  assert.ok(n>100,path);
  return n;
};
async function make(compact){
  const loaded=new Set();
  const loader={load(path){
    verifyAsset(path);
    if(path.startsWith('/grafts/')){
      assert.equal(path.startsWith('/grafts/compact/'),compact);
      assert.ok(!loaded.has(path),'duplicate texture '+path);
      loaded.add(path);
    }
    return new T.Texture();
  }};
  const depot={compact,loader,surface:createSurfaces(loader,{compact}),field:createFieldSurfaces(loader,{compact})};
  const room=await createGrafts(depot,architecture(depot));
  assert.equal(loaded.size,10);
  assert.strictEqual(room.room.getObjectByName('Register • plate').material.map,
    room.room.getObjectByName('Brass check • 47').material.map);
  room.room.updateMatrixWorld();
  return room;
}
const a=await make(false),b=await make(true);
const find=name=>{
  const g=a.room.getObjectByName(name);
  assert(g,'missing '+name);
  return g;
};
function metrics(root){
  let vertices=0,triangles=0,parts=0,emitters=0;
  const materials=new Set(),p=point(),q=point(),r=point();
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh)return;
    parts++;
    const g=o.geometry,m=o.material,attrs=g.attributes;
    assert.ok(m.isMeshStandardMaterial&&!m.transparent);
    materials.add(m);
    if(m.userData.bakePower>0)emitters++;
    const {position,normal,uv,color}=attrs,n=position.count;
    assert.ok(normal.count===n&&uv.count===n&&(!m.vertexColors||color?.count===n),o.name);
    for(const attr of Object.values(attrs))assert.ok(attr.array.every(Number.isFinite),o.name);
    for(let j=0;j<n;j++)near(p.fromBufferAttribute(normal,j).length(),1,.00067);
    for(const id of ['map','normalMap','roughnessMap','metalnessMap']){
      const t=m[id];
      if(t)assert.equal(t.colorSpace,id==='map'?T.SRGBColorSpace:T.NoColorSpace,id);
    }
    vertices+=n;
    const ix=g.index?.array,c=ix?.length??n;
    assert.equal(c%3,0);triangles+=c/3;
    for(let i=0;i<c;i+=3){
      p.fromBufferAttribute(position,ix?.[i]??i);
      q.fromBufferAttribute(position,ix?.[i+1]??i+1);
      r.fromBufferAttribute(position,ix?.[i+2]??i+2);
      assert.ok(q.sub(p).cross(r.sub(p)).lengthSq()>1e-20,o.name+' collapsed');
    }
  });
  const extents=bounds(root);
  for(const x of [extents.min.x,extents.max.x])near(Math.abs(x),2.999);
  near(extents.min.z,-5.30);near(extents.max.z,-.058);near(extents.max.y,4.096,.0011);
  assert.ok(extents.min.y>=-.076);
  return {parts,materials:materials.size,emitters,triangles,vertices};
}
const model=metrics(a.room),far=metrics(a.distant);
assert.deepEqual(model,metrics(b.room));
assert.deepEqual(far,metrics(b.distant));
assert.ok(model.triangles<180000&&far.triangles<3400&&far.materials===2&&model.emitters>=4);
assert.deepEqual(a.blocks,b.blocks);
assert.deepEqual(a.inspections,b.inspections);
const hash=room=>streetLayout([room],56,[0,0,0],q=>q.y<-.011||q.y>3.868||Math.abs(q.x)>2.927||q.z< -5.187).hash;
const chartHash=hash(a.room);
assert.equal(chartHash,hash(b.room),'compact layout');
const maps=folder=>readdirSync(assets+folder).filter(k=>k.endsWith('.webp')).sort();
const bytesIn=folder=>maps(folder).reduce((sum,k)=>sum+verifyAsset(folder+'/'+k),0);
assert.deepEqual(maps('grafts'),maps('grafts/compact'));
const bytes={standard:bytesIn('grafts'),compact:bytesIn('grafts/compact')};
assert.ok(bytes.standard+bytes.compact<1200000);
for(const [x,y,w,h] of Object.values(rects))assert.ok(x>4&&y>4&&x+w<2044&&y+h<2044);

const bench=bounds(find('Bench rubber'));
const contact=['Snyder • No. 47','Check 47','Bypass pruners','Wax pencil','Gummed paper tape','Morning slip'];
const gaps=contact.map(name=>{
  const result=bounds(find(name));
  const {min,max}=result;
  near(min.y,bench.max.y,.000029);
  assert(min.x>bench.min.x&&max.x<bench.max.x&&min.z>bench.min.z&&max.z<bench.max.z,name);
  return Math.round((min.y-bench.max.y)*1e6);
});
near(bench.max.y,.92391);
assert(find('Bench rubber').geometry.userData.lmScale>=10);
near(bounds(find('Field labels')).min.y,.918);
near(bounds(find('Pear register • resting on desk')).min.y,.904);
for(const n of ['Joiner’s bench','Reading desk','Garden archive','Wash station','Cold store','Stock trolley','Sapling collection']){
  near(bounds(find(n)).min.y,0);
}
assert.equal(a.room.getObjectsByProperty('name','Quarry course').length,187);
for(const tile of a.room.getObjectsByProperty('name','Quarry course'))near(bounds(tile).max.y,0);
const floorRay=new T.Raycaster(point(0,1,0),point(0,-1,0));
const aim=(p,d)=>{floorRay.set(p,d);return floorRay.intersectObject(a.room,true)[0]};
const drain=aim(find('Belfast basin').localToWorld(point(0,.942,0)),point(0,-1,0));
assert.equal(drain.object.parent.name,'Belfast basin');
near(drain.point.y,.6835);
for(const s of [-1,1]){
  const wall=aim(point(0,2.52,-1.166),point(s,0,0));
  near(Math.abs(wall.point.x),2.898);
}
near(aim(point(0,3.41,-3.29),point(0,0,-1)).point.z,-5.176);
near(bounds(find('Lintel slab')).min.y,3.846);

function checkCutting(){
  // Coincidence of both outlines and the ends of the bark mesh. Reject a
  // tilted cap that is still attached to the stem at only one point.
  const bark=find('Young wood').geometry.attributes.position;
  let seam=0;
  for(const [name,start] of [['Heel',0],['Cut face',bark.count-29]]){
    const end=find(name).geometry.attributes.position;
    const p=point(),q=point();
    for(let j=1;j<end.count;j++){
      p.fromBufferAttribute(end,j);
      const distance=Math.min(...Array.from({length:29},(_,i)=>
        q.fromBufferAttribute(bark,start+i).distanceTo(p)));
      seam=Math.max(seam,distance);
    }
  }
  assert.ok(seam<.000001);
  const tag=find('Check 47'),item=find('Snyder • No. 47');
  const eyelet=tag.children.find(o=>o.geometry?.type==='TorusGeometry');
  const cord=item.children.find(o=>o.geometry?.type==='TubeGeometry');
  const {path,tubularSegments,radius}=cord.geometry.parameters;
  const pts=path.getSpacedPoints(tubularSegments).map(p=>tag.worldToLocal(cord.localToWorld(p)));
  const distance=Math.min(...pts.slice(1).map((b,i)=>new T.Line3(pts[i],b)
    .closestPointToPoint(eyelet.position,true,point()).distanceTo(eyelet.position)));
  const ring=eyelet.geometry.parameters;
  assert.ok(distance+radius<ring.radius-ring.tube);
  return {seamMicrons:Math.round(seam*1e6),cordOffsetMm:+(distance*1e3).toFixed(3)};
}

function checkTrees(){
  const tree=find('Shinseiki • 6318'),growth=tree.getObjectByName('Leaves and flowers');
  const crown=bounds(growth);
  assert.ok(crown.min.x> -1.327&&crown.max.x<1.327);
  assert.ok(crown.min.z> -5.126&&crown.max.z< -4.518&&crown.max.y<3.067);
  const greenery=a.room.getObjectsByProperty('name','Leaves and flowers');
  assert.equal(greenery.length,8);
  for(const mesh of greenery){
    if(mesh===growth)continue;
    const leaves=bounds(mesh);
    assert.ok(leaves.max.z<-.058&&leaves.max.z> -1);
    assert.ok(leaves.min.x>1.24||leaves.max.x< -1.24);
  }
  const rows=tree.children.filter(o=>o.geometry?.type==='CylinderGeometry'&&bounds(o).getSize(point()).x>2);
  const ties=tree.children.filter(o=>o.geometry?.type==='TubeGeometry'&&o.geometry.parameters.closed);
  assert.equal(rows.length,6);assert.equal(ties.length,24);
  // Place each closed loop in contact with a support. The two thin strands
  // use overlapping solids at the crossing.
  for(const tie of ties){
    const {path,radius}=tie.geometry.parameters;
    const linked=rows.some(o=>{
      const {height,radiusTop}=o.geometry.parameters;
      return path.getPoints(96).some(p=>Math.abs(p.x)<height/2&&
        Math.hypot(p.y-o.position.y,p.z-o.position.z)<radius+radiusTop);
    });
    assert.ok(linked);
  }
  return {trees:greenery.length,wireRows:rows.length,ties:ties.length};
}
const detail={...checkCutting(),...checkTrees()};

// A fresh collision world with the two occupied staff and visitor marks.
// Test a wider clearance than the walking capsule by dilating obstacles.
function reachable(margin){
  const walls=new Barriers();
  function add(x,z,w,d){walls.box(x,z,w+2*margin,d+2*margin)}
  for(const [x,z,w,d] of a.blocks){
    assert.ok(Math.abs(x)-.5*w>=1.24||z+.5*d<=-1,'entrance');
    add(x,z,w,d);
  }
  for(const s of [-1,1])add(s*2.03,-.016,1.812,.076);
  function fits(x,z){
    const pose=point(x,0,z);
    walls.resolve(pose);
    return Math.hypot(x-pose.x,z-pose.z)<1e-6;
  }
  for(const [x,,z] of [...a.staff,a.guest]){
    assert.ok(fits(x,z),'anchor '+x);
    walls.post(x,z,.253+margin);
  }
  // A 50 mm four-neighbour flood fill from the open threshold.
  const q=[[0,4]],seen=new Set(['0,4']);
  for(let i=0;i<q.length;i++){
    const [x,z]=q[i];
    for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
      const u=x+dx,v=z+dz,id=u+','+v;
      if(Math.abs(u)>48||v< -86||v>4||seen.has(id)||!fits(u*.05,v*.05))continue;
      seen.add(id);q.push([u,v]);
    }
  }
  for(const target of [[0,-30],[-31,-47],[31,-47],[0,-75],[27,-80],[-33,-76]]){
    assert.ok(seen.has(String(target)),'blocked '+target);
  }
  return seen.size;
}

function inspection(width,height,index){
  const prompt=a.inspections[index],rig=prompt.inspect;
  const origin=[point(.21,EYE,-1.395),point(1.531,EYE,-2.266)][index];
  const eye=point(...rig.eye),target=point(...rig.target);
  const camera=new T.PerspectiveCamera(59,width/height,.015,42);
  camera.position.copy(origin);camera.lookAt(target);camera.updateMatrixWorld(true);
  const user={velocity:point(),sway:0,flight:false,look(){},align(){}};
  let sound='';
  const controls=attention(user,camera,{}, {play(s){sound=s}});
  for(const k of a.inspections)controls.add({...k,inspect:{...k.inspect,eye:point(...k.inspect.eye),target:point(...k.inspect.target)}});
  assert.equal(controls.gaze().id,prompt.id);
  globalThis.innerWidth=width;globalThis.innerHeight=height;
  assert.equal(controls.projected(width/2,height/2).id,prompt.id);
  assert.ok(controls.use(prompt.id));assert.equal(sound,prompt.sound);
  for(let j=0;j<43;j++){
    controls.frame(1/60,59);
    const hit=aim(camera.position,camera.getWorldDirection(point()));
    assert(hit.distance>.343,'blocked inspection camera');
  }
  near(camera.position.distanceTo(eye),0);
  assert.ok(aim(eye,camera.getWorldDirection(point())).point.distanceTo(target)<.032);
  camera.updateMatrixWorld(true);
  let extent=point();
  for(const name of (index===0?['Cut face','Morning receipt','Brass check • 47','Dipped grips']:
    ['Register • plate','Register • history'])){
    const mesh=find(name),attrs=mesh.geometry.attributes;
    for(let i=0;i<attrs.position.count;i++){
      const c=point().fromBufferAttribute(attrs.position,i).applyMatrix4(mesh.matrixWorld).project(camera);
      assert(Math.abs(c.x)<.98&&Math.abs(c.y)<.98&&Math.abs(c.z)<1,name+' out of frame');
      extent.max(point(Math.abs(c.x),Math.abs(c.y),0));
    }
  }
  assert(controls.zoom(.18));controls.frame(.016,59);
  assert(controls.back());
  for(let j=0;j<42;j++)controls.frame(1/60,59);
  near(camera.position.distanceTo(origin),0);
  assert(!controls.focus);
  return extent.toArray().slice(0,2).map(x=>+x.toFixed(3));
}
const framing={};
for(const [w,h] of [[1920,1080],[1440,1440],[390,844],[320,732]])framing[w+'x'+h]=[
  inspection(w,h,0),inspection(w,h,1)
];
function batching(assembly){
  streetIntegral([assembly.room],null,null);
  assembly.order();
  const batches={opaque:[0,0,0],shadow:0,far:0};
  let colorTris=0,shadowTris=0;
  assembly.room.traverse(o=>{
    if(!o.isMesh)return;
    const depth=o.userData.depthOnly===true;
    assert.equal(o.layers.isEnabled(depthLayer),depth);
    assert.equal(o.layers.isEnabled(0),!depth);
    if(!depth){
      assert.ok(o.renderOrder>=0&&o.renderOrder<=2);
      batches.opaque[o.renderOrder]++;
      colorTris+=o.geometry.index.count/3;
    }
    if(o.castShadow){
      batches.shadow++;
      shadowTris+=o.geometry.index.count/3;
    }
  });
  assembly.distant.traverse(o=>{if(o.isMesh&&!o.userData.depthOnly)batches.far++});
  assert.equal(colorTris,model.triangles);
  assert.equal(shadowTris,model.triangles);
  assert.ok(batches.opaque.every(x=>x>0));
  assert.equal(batches.opaque.reduce((s,v)=>s+v),model.materials);
  assert.equal(batches.far,far.materials);
  return batches;
}
const batches=batching(a);
assert.deepEqual(batches,batching(b));
console.log(JSON.stringify({model,far,bytes,chartHash,contactMicrons:gaps,detail,body:BODY,
  cells:reachable(0),clearanceCells:reachable(.062),framing,batches},null,2));
