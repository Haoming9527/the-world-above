import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {HOME,SUN_RADIUS} from '../src/base/space.js';
import {DAWN,lightRig} from '../src/base/day.js';
import {Yard,wheelPoint} from '../src/sky/alloy.js';
import {supportRings} from '../src/sky/anchors.js';
import {endWall} from '../src/sky/cap.js';
import {optics,stays} from '../src/sky/sunline.js';

const eye=new T.Vector3(-.203,55.595,-4.729);
const zero=new T.Vector3(0,HOME+1.6,0);

// Use both sides of the actual triangles, including all instanced struts.
function steel(root,skip){
  const positions=[],indices=[],v=new T.Vector3(),m=new T.Matrix4();
  root.updateMatrixWorld(true);
  root.traverseVisible(o=>{
    if(!o.isMesh||skip.has(o.parent))return;
    const {attributes:{position},index}=o.geometry;
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
      if(o.isInstancedMesh){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);}
      else m.copy(o.matrixWorld);
      const start=positions.length/3;
      for(let j=0;j<position.count;j++){
        v.fromBufferAttribute(position,j).applyMatrix4(m);
        positions.push(v.x,v.y,v.z);
      }
      for(let j=0;j<(index?.count??position.count);j++)indices.push(start+(index?index.getX(j):j));
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(indices);
  return new MeshBVH(g);
}

for(const near of [false,true])test('The balcony sees the full solar image through the '+(near?'near':'distant')+' relay',()=>{
  const rig=lightRig(),sky=new T.Group();
  const caps=[-1,1].map(side=>endWall(sky,rig,side));
  const {feed,detail}=optics(sky,rig);
  for(const [z,r] of supportRings){
    const kit=new Yard();
    stays(kit,z,r,(a,radius)=>wheelPoint(radius,a,z));
    kit.finish(sky,rig);
  }
  const focal=near?26000:970;
  detail(eye,focal);
  for(const gate of caps)gate.updatePort(eye,focal);
  const {group,truck,distant}=feed;
  const tree=steel(sky,new Set([group,truck,distant]));
  const cam={position:eye},ray=new T.Ray(eye),d=new T.Vector3();
  const a=new T.Vector3(),b=new T.Vector3(),Y=new T.Vector3(0,1,0);
  const image=rig.uniforms.uAperture.value;
  const head=near?group:distant;
  // The projector's local -Y tip is closest to the image. Bound the
  // independently pivoting saddle by a sphere around its swivel axis.
  const lowest=new T.Box3().setFromObject(head,true).min.y;
  const envelope=new T.Box3().setFromObject(truck,true);
  const corner=envelope.max.clone().max(envelope.min.clone().negate());
  assert.ok(corner.length()< -lowest);
  let luminous=0;
  for(let minute=0;minute<1440;minute++){
    rig.set(minute/60);
    feed.update(cam,focal);
    assert.equal(group.visible,near);
    assert.equal(truck.visible,near);
    assert.equal(distant.visible,!near);
    if(rig.uniforms.uFlux.value.r<=.0001)continue;
    luminous++;
    const radius=image.distanceTo(zero)*SUN_RADIUS;
    const gap=head.position.distanceTo(image)+lowest-radius;
    assert.ok(gap>.8,'Exit clearance at minute '+minute);
    a.copy(Y).applyQuaternion(head.quaternion);
    assert.ok(a.dot(b.subVectors(head.position,image).normalize())>.999999);
    assert.ok(a.dot(b.subVectors(eye,image))<0);
    const range=d.subVectors(image,eye).length();
    d.normalize();
    a.crossVectors(d,Y).normalize();
    b.crossVectors(a,d);
    // Stop at the front of the image. At both terminal bearings test
    // 1024 samples. Check the centre, the limb and the interior in transit.
    const count=minute===DAWN*60||minute===(24-DAWN)*60?1024:32;
    for(let i=0;i<=count;i++){
      const r=i===0?0:radius*(i%2?.9999:Math.sqrt((i-1)/count));
      const theta=i*2.399963229728653;
      const s=r/range,c=Math.sqrt(1-s*s);
      ray.direction.copy(d).multiplyScalar(c).addScaledVector(a,s*Math.cos(theta)).addScaledVector(b,s*Math.sin(theta));
      const entry=range*c-Math.sqrt(radius*radius-r*r);
      const hit=tree.raycastFirst(ray,T.DoubleSide,0,entry);
      assert.ok(!hit,'Steel crosses the image at minute '+minute+', ray '+i);
    }
  }
  assert.ok(luminous>=720);
});

test('The unlit projector returns to the east without a cut at midnight',()=>{
  const rig=lightRig(),{feed}=optics(new T.Group(),rig);
  const pose=feed.group,origin=new T.Vector3(),last=new T.Vector3(),q=new T.Quaternion();
  for(let t=0;t<=86400;t++){
    rig.set(t/3600);
    feed.update();
    if(t===0)origin.copy(pose.position);
    else{
      assert.ok(last.distanceTo(pose.position)<2.1,'Jump at second '+t);
      assert.ok(q.angleTo(pose.quaternion)<.001,'Rotation at second '+t);
    }
    last.copy(pose.position);q.copy(pose.quaternion);
  }
  assert.ok(origin.distanceTo(last)<1e-6);
});
