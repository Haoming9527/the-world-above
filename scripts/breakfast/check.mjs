// Run after editing the breakfast scene. This uses the actual Three.js
// meshes and tests the artist hierarchy and its runtime batches separately.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {createSurfaces} from '../../src/surfaces/index.js';
import {createBreakfast} from '../../src/breakfast/index.js';
import {finishes} from '../../src/breakfast/finishes.js';
import {buildChair,buildTable,tableHeight} from '../../src/breakfast/furniture.js';
import {serveFruit} from '../../src/breakfast/orchard.js';
import {serveTea} from '../../src/breakfast/ceramics.js';
import {layBooks} from '../../src/breakfast/journals.js';

const files=new Set();
const loader={load(path){if(path.startsWith('/breakfast/'))files.add(path);return new T.Texture()}};
const surface=createSurfaces(loader);
const materials=finishes(surface,loader);
const chair=buildChair(materials),table=buildTable(materials);
const tea=serveTea(table,materials);
serveFruit(table,materials);
layBooks(table,materials);
for(const r of [chair,table])r.updateMatrixWorld(true);

const parts=(root,name=null)=>{
  const found=[];
  root.traverse(p=>{if(p.isMesh&&(!name||p.name===name))found.push(p)});
  return found;
};
const named=(root,name)=>{
  const p=root.getObjectByName(name);
  assert(p,`${name} missing from ${root.name}`);
  return p;
};
const box=object=>new T.Box3().setFromObject(object,true);
const nearby=(measured,expected,label,tolerance=.00002)=>{
  assert(Math.abs(measured-expected)<tolerance,`${label} measures ${measured} m, expected ${expected} ± ${tolerance} m`);
};

// Distances must use triangles in the same physical space. The broad phase
// only rejects disjoint boxes. AABB overlap alone never counts as contact.
const identity=new T.Matrix4(),cache=new Map();
function mesh(p) {
  if(!cache.has(p)){
    const geo=p.geometry.clone().applyMatrix4(p.matrixWorld);
    geo.computeBoundingBox();
    geo.boundsTree=new MeshBVH(geo);
    cache.set(p,geo);
  }
  return cache.get(p);
}
function distance(a,b,limit=.004) {
  let dist=limit;
  for(const left of parts(a)) for(const right of parts(b)){
    // A mesh with six triangles can itself be a single leaf. Traverse the
    // larger tree first so the outer query supplies the leaf's bounds.
    let f=mesh(left),g=mesh(right);
    if(f.index.count<g.index.count)[f,g]=[g,f];
    if(!f.boundingBox.clone().expandByScalar(dist).intersectsBox(g.boundingBox))continue;
    const hit=f.boundsTree.closestPointToGeometry(g,identity,{},{},1e-9,dist);
    if(hit)dist=Math.min(dist,hit.distance);
    if(dist<1e-9)return 0;
  }
  return dist;
}
let contacts=0;
function touch(a,b){
  nearby(distance(a,b),0,a.name+' to '+b.name);
  contacts++;
}

function checkGeometry(root) {
  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),n=new T.Vector3(),u=new T.Vector3();
  let triangles=0;
  for(const p of parts(root)){
    const g=mesh(p);
    const a=g.attributes.position,b=g.attributes.normal,index=g.index;
    for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite),p.name+' nonfinite');
    for(let i=0;i<index.count;i+=3){
      const i0=index.getX(i),i1=index.getX(i+1),i2=index.getX(i+2);
      x.fromBufferAttribute(a,i0); y.fromBufferAttribute(a,i1); z.fromBufferAttribute(a,i2);
      n.crossVectors(y.sub(x),z.sub(x));
      assert(n.lengthSq()>1e-26,p.name+' zero-area triangle');
      for(const k of [i0,i1,i2]){
        u.fromBufferAttribute(b,k);
        assert(Math.abs(u.length()-1)<1e-5,p.name+' invalid normal');
        assert(n.dot(u)>=0,p.name+' reversed normal at a corner');
      }
      triangles++;
    }
  }
  return triangles;
}

function checkFeet(object,footName,legNames){
  const feet=parts(object,footName),legs=legNames.flatMap(n=>parts(object,n));
  assert.equal(feet.length,4);
  assert.equal(legs.length,4);
  for(const foot of feet){
    const bounds=box(foot),center=bounds.getCenter(new T.Vector3());
    nearby(bounds.min.y,0,foot.name+' to floor');
    const level=bounds.max.y;
    // At a tapered ankle the box centre of the whole leg is a poor proxy
    // for its bearing point. Inspect its actual sawn plane.
    const supports=legs.filter(leg=>{
      const g=mesh(leg),v=new T.Vector3(),base=new T.Box3();
      const a=g.attributes.position;
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i);
        if(Math.abs(v.y-level)<1e-6)base.expandByPoint(v);
      }
      const c=base.getCenter(v);
      return !base.isEmpty()&&Math.hypot(c.x-center.x,c.z-center.z)<.0001;
    });
    assert.equal(supports.length,1,foot.name+' needs exactly one leg centred above it');
    nearby(box(supports[0]).min.y,level,foot.name+' bearing height');
  }
}
checkFeet(chair,'Felt foot',['Rising leg','Continuous reclined post']);
checkFeet(table,'Felt button',['Trestle foot']);
for(const [brace,upholstery,n] of [['Curved seat lath','Wool seat pad',5],['Bow support','Bow-backed lumbar pad',2]]){
  const braces=parts(chair,brace),cushion=named(chair,upholstery);
  assert.equal(braces.length,n);
  for(const single of braces)touch(cushion,single);
  for(const p of ['Rising leg','Continuous reclined post','Arm bridge'].flatMap(name=>parts(chair,name))){
    assert(distance(cushion,p)>.0002,upholstery+' clips '+p.name);
  }
}
for(const arm of parts(chair,'Palm rest')){
  const bridges=parts(chair,'Arm bridge').filter(p=>distance(p,arm)<.00002);
  assert.equal(bridges.length,1);
}
for(const saddle of parts(table,'Trestle saddle')){
  touch(saddle,named(table,'Eased library top'));
  touch(saddle,named(table,'Housed stretcher'));
}
const crown=named(table,'Bookmatched crown');
const checkCrown=p=>{
  assert.deepEqual(p.geometry.userData.lmTop,[1.15,.64,0]);
  assert.deepEqual(p.position.toArray(),[0,tableHeight,0]);
  nearby(box(p).min.y,tableHeight,'Crown height');
  nearby(box(p).max.y,tableHeight,'Crown level');
};
checkCrown(crown);
const obj=name=>named(table,name);
for(const n of ['Reed trivet','Warmed saucer','Fluted celadon','Lower board','Open covers','Silk marker']){
  const p=obj(n);
  nearby(box(p).min.y,tableHeight,n+' on crown');
  touch(crown,p);
}
for(const [upper,lower] of [
  ['Thrown body','Reed trivet'],['Iron slip drinking cup','Warmed saucer'],
  ['Vented lid','Thrown body'],['Lifting knob','Vented lid'],
  ['Flared side handle','Thrown body'],['Drawn pouring lip','Thrown body'],
  ['Tea meniscus','Iron slip drinking cup'],['Pitted rind','Fluted celadon'],
  ['Outer skin','Fluted celadon'],['Juice sacs','Fluted celadon'],
  ['Calyx','Pitted rind'],['Picked stem','Calyx'],['Last leaf','Picked stem'],
  ['Central fibre','Juice sacs'],['Snyder, Earth, 1900','Field sheet, 22 April 6341']
])touch(obj(upper),obj(lower));
for(const n of ['Pitted rind','Outer skin','Juice sacs'])nearby(box(obj(n)).min.y,tableHeight+.009,n+' on platter');
for(const bubble of parts(table,'Bubble'))touch(bubble,obj('Tea meniscus'));
const low=obj('Pear collection III'),high=obj('Pear collection IV');
touch(named(low,'Upper board'),named(high,'Lower board'));
touch(named(high,'Upper board'),obj('Ferrules and nib'));
for(const rim of parts(high,'Label edge')){
  touch(rim,named(high,'Upper board'));
  touch(rim,obj('Collection label'));
}
const sets=['Bowl of tea','Side-handle teapot','Quay fruit','Pear collection III','Pear collection IV','Open sketchbook'];
let maximumRadius=0;
for(const [k,name] of sets.entries()){
  const member=obj(name);
  for(const p of parts(member)){
    const positions=mesh(p).attributes.position;
    for(let i=0;i<positions.count;i++){
      const r=Math.hypot(positions.getX(i)/.571,positions.getZ(i)/.316);
      maximumRadius=Math.max(maximumRadius,r);
    }
  }
  for(const earlier of sets.slice(0,k)){
    if(member===high&&obj(earlier)===low)continue;
    assert(distance(member,obj(earlier))>.002,name+' overlaps '+earlier);
  }
}
assert(maximumRadius<1,'Objects extend over the table edge');
for(const [left,right] of [['Satsuma','Loose peel'],['Satsuma','One segment'],['One segment','Loose peel']]){
  assert(distance(obj(left),obj(right))>.0005,left+' cuts into '+right);
}
const ray=(p,o)=>new T.Raycaster(o,new T.Vector3(0,-1,0)).intersectObject(p,false)[0];
const hit=ray(obj('Tea meniscus'),tea.clone().add(new T.Vector3(0,.1,0)));
assert(hit&&hit.face.normal.y>.9999,'Steam anchor must meet a horizontal surface');
nearby(hit.point.y,tea.y,'Steam anchor');
const lid=obj('Vented lid');
const vent=lid.localToWorld(new T.Vector3(-.0146,.135,.0153));
assert(!ray(lid,vent),'Lid vent is blocked');
assert(ray(lid,vent.add(new T.Vector3(.003,0,0))),'Lid vent is too broad');

const authored=checkGeometry(table)+checkGeometry(chair);
// Node does not serve root-relative paths. Keep the same binary reader
// as the browser and source this one response directly from public/.
async function fromDisk(options){
  const saved=globalThis.fetch;
  globalThis.fetch=async path=>{
    assert.equal(path,'/chaircast/boatneck.bin');
    return new Response(await readFile(new URL('../../public'+path,import.meta.url)));
  };
  try{return await createBreakfast(options)}finally{globalThis.fetch=saved}
}
const assembled=await fromDisk({surface,loader});
for(const r of [assembled.chair,assembled.table])r.updateMatrixWorld(true);
const rendered=checkGeometry(assembled.table)+checkGeometry(assembled.chair);
const draws=parts(assembled.chair).length+parts(assembled.table).length;
const garment=named(assembled.chair,'Tamarind · boatneck');
const knitTriangles=checkGeometry(garment);
assert.equal(knitTriangles,16558);
assert.equal(parts(garment).length,1);
assert.equal(rendered-knitTriangles,authored);
assert(rendered-knitTriangles<80000&&draws-1<=12);
assert(tea.equals(assembled.tea));
checkCrown(named(assembled.table,'Bookmatched crown'));
const standard=new Set(files);
files.clear();
const compact=await fromDisk({surface:createSurfaces(loader,{compact:true}),loader,compact:true});
for(const key of ['chair','table']){
  const a=parts(assembled[key]),b=parts(compact[key]);
  assert.equal(a.length,b.length);
  a.forEach((p,i)=>{
    assert.deepEqual(p.geometry.attributes.position.array,b[i].geometry.attributes.position.array);
    assert.deepEqual(p.geometry.index.array,b[i].geometry.index.array);
    const {map,normalMap,roughnessMap}=p.material;
    if(map)assert.equal(map.colorSpace,T.SRGBColorSpace);
    for(const texture of [normalMap,roughnessMap])if(texture)assert.equal(texture.colorSpace,T.NoColorSpace);
  });
}
assert.equal(standard.size,6);
assert.equal(files.size,6);
for(const path of files)assert(path.includes('/compact/')||path.endsWith('/thread.webp'),path);
let bytes=0,compactBytes=0,standardBytes=0;
for(const path of new Set([...standard,...files])){
  const data=await readFile(new URL('../../public'+path,import.meta.url));
  bytes+=data.length;
  if(files.has(path))compactBytes+=data.length;
  if(standard.has(path))standardBytes+=data.length;
  if(path.endsWith('snyder.jpg')){
    assert.equal(createHash('sha256').update(data).digest('hex'),
      'b61ab60c88ee924b480ab6e7304d28de092687fe01c8b69260faa7f9d5b23dc0','USDA plate checksum');
  } else assert.equal(data.toString('ascii',8,12),'WEBP',path);
}
assert(bytes<3e6);
console.log({triangles:rendered,draws,knitTriangles,contacts,tableRadiusUsed:maximumRadius.toFixed(3),
  tea:tea.toArray(),bytes,standardBytes,compactBytes});
