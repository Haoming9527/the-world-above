import {strict as assert} from 'node:assert';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {loggia} from '../../src/home/glazing.js';
import {finishes} from '../../src/home/shell.js';
import {surfaceSet,layout} from '../../src/light/layout.js';
import {createBell} from '../../src/bell/index.js';
import {pivot,suspension,tongue,below,tether,pendulum,limit,radius} from '../../src/bell/motion.js';

const loader={load:()=>new T.Texture()};
const assets={loader,surface:createSurfaces(loader)};
const m=finishes(assets.surface);
const bell=createBell(assets,m);
const {room,parts,clapper}=bell;
const {plate,support,lines,shell,crown,weight,thread,sheet}=parts;
const near=(a,b,tol,why='')=>assert(Math.abs(a-b)<tol,why+' '+a+' ≠ '+b);
const bounds=o=>new T.Box3().setFromObject(o,true);
room.updateMatrixWorld(true);
near(bounds(plate).max.y,0,1e-8,'plate soffit');
near(clapper.y,-.48,1e-9,'clapper drop');
const staticHash=()=>layout(surfaceSet(room)).hash;
const hash=staticHash();
let moving=0,fixed=0,calls=0;
room.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry;
  const count=(g.index?.count||g.attributes.position.count)/3;
  if(plate.children.includes(o)||o.parent?.parent===plate)fixed+=count;
  else {moving+=count;calls++}
  for(const [name,attr] of Object.entries(g.attributes)){
    assert(attr.count===g.attributes.position.count&&attr.array.every(Number.isFinite),o.name+' '+name);
  }
});
const cache=new Map();
function geometry(o){
  if(cache.has(o))return cache.get(o);
  const elements=[];
  const inv=o.matrixWorld.clone().invert();
  o.traverse(obj=>{
    if(!obj.isMesh)return;
    const {geometry:g}=obj,src=g.index?g.toNonIndexed():g;
    const piece=new T.BufferGeometry();
    piece.setAttribute('position',src.attributes.position.clone());
    piece.applyMatrix4(inv.clone().multiply(obj.matrixWorld));
    elements.push(piece);
  });
  const result=mergeGeometries(elements);
  result.boundsTree=new MeshBVH(result);
  cache.set(o,result);return result;
}
function gap(a,b){
  const frame=a.matrixWorld.clone().invert().multiply(b.matrixWorld);
  return geometry(a).boundsTree.closestPointToGeometry(geometry(b),frame).distance;
}
const metal=weight.children[0].children.find(o=>o.material.name==='Spun brass');
const cord=thread.children[0].children.find(o=>o.material.name==='seal');
const eyelet=thread.children[0].children.find(o=>o.material.name==='brass');
const seated=[[plate,lines],[lines,shell],[lines,weight],[weight,thread],[cord,eyelet],[eyelet,sheet]];
for(const pair of seated)near(gap(...pair),0,2e-6,'unseated '+pair[0].name+' and '+pair[1].name);
const throughEye=gap(cord,sheet);
assert(throughEye>.00038,'thread cuts paper');
const clear=gap(metal,shell);
assert(clear>.0139&&clear<.0141,'rest gap');
const clapperHinge=weight.parent;
for(const angle of [-limit,limit]){
  clapperHinge.rotation.x=angle;room.updateMatrixWorld(true);
  near(gap(metal,shell),0,3e-6,'brass contact at limit');
}
clapperHinge.rotation.x=0;room.updateMatrixWorld(true);
assert(surfaceSet(room).every(rec=>plate.children.includes(rec.m)));
assert(calls<=7&&moving<15000&&fixed<3600);
assert.equal(hash,'c950a8a4','eye plate changed, regenerate the room light bake');

// Shoot upward from every point on the top face of the actual mounting
// plate. This catches a location between the soffit boards or on a bevel.
const socket=new T.Vector3(-2.21,2.8335,-5.215);
const balcony=loggia(new T.Group(),m,assets,m.white);
balcony.updateMatrixWorld(true);
const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),hitPoint=new T.Vector3();
const mount=plate.children[0];
let held=0;
for(let i=0,p=mount.geometry.attributes.position;i<p.count;i++){
  hitPoint.fromBufferAttribute(p,i).applyMatrix4(mount.matrixWorld);
  if(hitPoint.y< -1e-7)continue;
  hitPoint.add(socket).y-=.012;
  ray.set(hitPoint,up);
  const first=ray.intersectObject(balcony,true)[0];
  near(first?.distance,.012,1e-6,'soffit seat');held++;
}
assert(held>=48);
ray.set(socket.clone().addScaledVector(up,-.5),up.clone().negate());
const floor=ray.intersectObject(balcony,true)[0].point.y;

// Integrate closed, signed tetrahedra in shell space. The body motion
// must agree with the geometry's mass, support height and transverse moment.
const p=shell.geometry.attributes.position,index=shell.geometry.index.array;
const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3();
const square=(a,b,c)=>(a*a+b*b+c*c+a*b+a*c+b*c)/10;
let volume=0,first=0,second=0;
for(let i=0;i<index.length;i+=3){
  A.fromBufferAttribute(p,index[i]);B.fromBufferAttribute(p,index[i+1]);C.fromBufferAttribute(p,index[i+2]);
  const dv=A.dot(D.copy(B).cross(C))/6;
  volume+=dv;
  first+=dv*(A.y+B.y+C.y)/4;
  second+=dv*(square(A.y,B.y,C.y)+square(A.z,B.z,C.z));
}
const mass=volume*7150,centre=first/volume,moment=second/volume-centre*centre;
near(mass,.2104,.00005,'mass kg');
near(centre,-.025922,1e-6,'centre m');
near(moment,.0005601,1e-7,'inertia per kilogram');

// Simulate gusts and finger taps. Compare the articulated render meshes
// to the reported source point, including after rebound and while tilted.
let minHeight=Infinity,minWall=Infinity,travel=0,span=0,stripLength=0;
const surface=geometry(shell).boundsTree;
const pos=sheet.geometry.attributes.position;
const lengthened=()=>{
  let length=0;
  for(let j=1;j<=40;j++){
    const k=9*(j+5)+4;
    length+=A.fromBufferAttribute(pos,k).distanceTo(B.fromBufferAttribute(pos,k-9));
  }
  return length;
};
const rest=lengthened();
let nFrame=0;
for(let i=1;i<=60*72;i++){
  if(i%211===1)bell.strike();
  const strength=bell.update(i/60,1/60,1.5);
  assert(Number.isFinite(strength)&&strength>=0&&strength<=1);
  room.updateMatrixWorld(true);
  const top=support.getWorldPosition(A),inner=crown.getWorldPosition(B);
  near(top.y,-pivot,1e-9);
  near(top.distanceTo(inner),suspension,1e-9,'upper cord stretch');
  near(inner.distanceTo(clapper),tongue,1e-9,'striker stretch');
  near(clapper.distanceTo(weight.localToWorld(C.set(0,-tongue,0))),0,1e-9,'audio source drift');
  const knot=thread.parent.getWorldPosition(C);
  near(knot.distanceTo(clapper),below,1e-9,'striker knot drift');
  near(knot.distanceTo(sheet.getWorldPosition(D)),tether,1e-9,'strip detached');
  const local=shell.worldToLocal(D.copy(clapper));
  const contact=surface.closestPointToPoint(local).distance-radius;
  minWall=Math.min(minWall,contact);
  assert(contact>=-3e-7,'clapper intersects iron '+contact);
  travel=Math.max(travel,Math.hypot(clapper.x,clapper.z));
  stripLength=Math.max(stripLength,Math.abs(lengthened()-rest));
  if(i%4===0){
    const a=bounds(sheet);
    minHeight=Math.min(minHeight,a.min.y+socket.y-floor);
    span=Math.max(span,Math.abs(a.max.z),Math.abs(a.min.z));
    for(let j=0;j<pos.count;j++){
      A.fromBufferAttribute(pos,j);
      assert(sheet.geometry.boundingSphere.containsPoint(A),'frustum bound');
    }
  }
  nFrame++;
}
assert(minHeight>2.0&&span<.41);
assert(travel>.011&&travel<.049&&minWall<1e-5);
assert(stripLength<2e-7);
assert.equal(staticHash(),hash);
const prev=clapper.clone(),version=pos.version;
assert.equal(bell.update(72,0),0);
assert.equal(version,pos.version);
assert(prev.equals(clapper));

// Compare natural impact times and amplitudes across real frame steps.
// A manual tap gets an impulse, never a sound until the wall is reached.
function timeline(hz,wind){
  const model=pendulum(),events=[];
  for(let i=1;i<=hz*200;i++){
    const value=model.update(i/hz,1/hz,wind);
    if(value)events.push([i/hz,value]);
  }
  return events;
}
const base=timeline(120,1);
assert(base.length>0);
assert.equal(timeline(60,0).length,0);
for(const rate of [15,24,30,60]){
  const other=timeline(rate,1);
  assert.equal(other.length,base.length);
  for(let i=0;i<base.length;i++){
    near(other[i][0],base[i][0],1/rate+1e-8);
    near(other[i][1],base[i][1],.0005);
  }
}
let manual=0,latest=0,softest=1;
for(const wind of [0,.5,.8,1,1.5]){
  const model=pendulum();
  for(let i=0;i<12000;i++){
    const h=1/60,t=i*h;
    model.update(t,h,wind);
    const tap=pendulum();Object.assign(tap.state,model.state);
    tap.strike();
    for(let j=1;j<=8;j++){
      const hit=tap.update(t+h*j,h,wind);
      if(!hit)continue;
      latest=Math.max(latest,j*h);softest=Math.min(softest,hit);manual++;
      break;
    }
  }
}
assert.equal(manual,60000);
const begin=performance.now();
for(let i=1;i<=6000;i++)bell.update(72+i/60,1/60,1);
const microseconds=(performance.now()-begin)*1000/6000;
console.log({
  moving,fixed,calls,hash,held,floor,mass,centre,moment,
  clear,throughEye,nFrame,minHeight,minWall,travel,span,stripLength,
  manual,latest,softest,events:base.length,firstHit:base[0],microseconds
});
