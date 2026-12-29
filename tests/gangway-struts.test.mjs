import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MeshBVH} from 'three-mesh-bvh';
import {Vector3,MeshStandardMaterial,Scene,Ray,Float32BufferAttribute,BufferGeometry,DoubleSide} from 'three';
import {toXYZ,upAt,mix} from '../src/base/space.js';
import {works} from '../src/quay/works.js';
import {Barriers} from '../src/controls/physics.js';
import {ramp,deck,half} from '../src/harbour/plan.js';
import {shelter,hang} from '../src/harbour/shelter.js';
import {brow,walkways} from '../src/harbour/ramp.js';
import {promenade} from '../src/harbour/concourse.js';

// Preserve the actual instanced section profiles when moving the test to
// a CPU-only machine. Interiors and reversed windings can both block a ray.
function build(draw){
  const scene=new Scene(),mat=new MeshStandardMaterial();
  const m=new Proxy({},{get:()=>mat});
  const app={quay:{m,light:{decorate(){}}},settings:{tier:2},scene,barriers:new Barriers(),actions:{add(){}}};
  const kit=works(app);
  draw(app,kit,m);
  kit.commit();
  const vertices=[],v=new Vector3();
  for(const item of kit.stock){
    const idx=item.geometry.index,p=item.geometry.attributes.position;
    const M=item.matrix.clone();
    for(let i=0;i<item.count;i++){
      item.getMatrixAt(i,M);
      for(let j=0;j<idx.count;j++){
        v.fromBufferAttribute(p,idx.getX(j)).applyMatrix4(M);
        vertices.push(v.x,v.y,v.z);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(vertices,3));
  return new MeshBVH(g);
}

test('There is headroom beneath the overlap of the ferry eaves and inclined access',()=>{
  const structure=build((a,k,m)=>shelter(a,k,m));
  const {a,b,c,d}=ramp;
  const B=brow(),ray=new Ray();
  let minimum=Infinity,count=0,hitAt;
  for(let i=0;i<=1056;i++)for(let j=0;j<=24;j++){
    const s=mix(a,b,i/1056),z=mix(c+.302,d-.302,j/24);
    toXYZ(s,B.cross(s),z,ray.origin);upAt(s,ray.direction);
    const hit=structure.raycastFirst(ray,DoubleSide,.03,5.);
    if(!hit)continue;
    count++;
    if(hit.distance<minimum){minimum=hit.distance;hitAt=[s,z]}
  }
  console.log('eave',minimum,hitAt,count);
  assert.ok(count>0&&minimum>=2.125);
});

test('All four wayfinding hanger ends meet solid roof at the right depth',()=>{
  const structure=build((a,k,m)=>shelter(a,k,m));
  const ray=new Ray();
  let count=0;
  for(const [kind,f] of [['blade',deck(6.327,-138.869,-half)],['band',deck(13,-140.309)]]){
    hang({box(){},post(m,x,y,z,r,l){
      const bottom=y-l*.5;
      f.point(x,bottom,z,ray.origin);
      ray.direction.set(0,1,0).applyQuaternion(f.q);
      const hit=structure.raycastFirst(ray,DoubleSide,.007,2);
      assert.ok(hit&&hit.distance<l&&l-hit.distance<.17,kind+' hanger '+x);
      assert.ok(bottom<(kind==='blade'?2.868:2.939));
      count++;
    }},{},f,kind);
  }
  assert.equal(count,4);
});

test('The loaded tread and gripping inlays follow the same inclined chord',()=>{
  const surface=build((a,k,m)=>walkways(k,m,{rect(){}}));
  const {a,b,c,d}=ramp;
  const B=brow(),ray=new Ray();
  let lowest=0,highest=0,contacts=0;
  for(let i=0;i<2048;i++)for(let j=0;j<5;j++){
    const s=mix(a+.415,b-.415,(i+.25)/2048),z=mix(c+.351,d-.351,j/4);
    toXYZ(s,B.cross(s)+.131,z,ray.origin);upAt(s,ray.direction).negate();
    const hit=surface.raycastFirst(ray,DoubleSide,0,.25);
    assert.ok(hit);
    const delta=.131-hit.distance;
    lowest=Math.min(delta,lowest);highest=Math.max(delta,highest);
    if(delta>=-.00057&&delta<.0015)contacts++;
  }
  console.log('near-surface samples',contacts,'top and seam',highest,lowest);
  assert.ok(contacts>9860&&highest<.002&&lowest>-.057);
});

test('The old frontage, later crossing pads and the drain form one pavement',()=>{
  const material=new MeshStandardMaterial();
  let cover;
  const rectangles=promenade({rect(){},access:{rect(...x){cover=x}}},new Proxy({},{get:()=>material}));
  assert.deepEqual(cover.slice(0,4),[-190,110.001,-132,-118]);
  const area=rectangles.reduce((sum,[a,b,c,d])=>sum+(b-a)*(d-c),0);
  assert.ok(Math.abs(area-(110.001+190)*14)<1e-8);
  for(const [i,[a,b,c,d]] of rectangles.entries()){
    assert.ok(b>a&&d>c);
    for(let k=0;k<i;k++){
      const [e,f,g,h]=rectangles[k];
      assert.ok(a>=f||b<=e||c>=h||d<=g);
    }
  }
});
