import * as T from 'three';
import {aperture} from '../../src/base/day.js';
import {R} from '../../src/base/space.js';
import {windowEmission} from '../peninsula/windows.js';

const unit=new T.Vector3(),tone=new T.Color(),normal=new T.Vector3(),color=new T.Color(),temp=new T.Color();
const v=new T.Vector3(),W=new T.Matrix4(),I=new T.Matrix4(),N=new T.Matrix3();
const center=new T.Vector3(0,2,-22),dir=new T.Vector3();
const sizes=['surfaces','plants','cafe','buildings','tools'];

export function collect(app) {
  // The visible scene has already been batched, interleaved, instanced and
  // bent. Extract those actual world matrices and colour variations, not
  // lower precision copies reconstructed from the plans.
  const {house,shops,cafe,surfaces,garden}=app.ward;
  const windows=windowEmission(app);
  let buffer=new Float32Array(1048576),it=0,lights=0;
  const groups={};
  const stash=new Float32Array(9);
  function face(p,ids,source,emission,shade){
    let i=0;
    const [a,b,c]=ids;
    unit.set(0,0,0);
    for(const id of ids){
      unit.add(v.fromBufferAttribute(p,id).applyMatrix4(W));
      v.toArray(stash,i);i+=3;
    }
    if(stash.some(x=>!Number.isFinite(x)))return;
    unit.multiplyScalar(1/3);
    if(Math.abs(unit.x)>137||unit.y>67||Math.abs(unit.z)>168)return;
    if(it+15>=buffer.length){
      const old=buffer;buffer=new Float32Array(old.length*2);buffer.set(old);
    }
    buffer.set(stash,it);it+=9;
    tone.copy(source);
    if(shade){
      color.set(0,0,0);
      for(const id of ids)color.add(temp.fromBufferAttribute(shade,id));
      tone.multiply(color.multiplyScalar(1/3));
    }
    tone.toArray(buffer,it);
    emission.toArray(buffer,it+3);
    if(emission.r>.000001)lights++;
    it+=6;
  }
  const albedo=new T.Color(),emissive=new T.Color(),inst=new T.Color(),material=new T.Color();
  function guideway(mesh){
    if(!mesh.visible||mesh.isInstancedMesh)return;
    const {geometry:g}=mesh,{position:p,surface}=g.attributes;
    const bound=g.boundingSphere;
    if(bound&&bound.center.distanceTo(center)>bound.radius+196)return;
    const start=g.drawRange.start,end=Math.min(g.index.count,start+g.drawRange.count);
    W.copy(mesh.matrixWorld);
    emissive.setScalar(0);
    for(let i=start;i<end;i+=3){
      const a=g.index.getX(i),code=Math.round(surface.getW(a)*255)%32;
      const ids=[a,g.index.getX(i+1),g.index.getX(i+2)];
      albedo.fromBufferAttribute(surface,a).convertSRGBToLinear();
      if([7,8,9,10,13,22].includes(code))albedo.multiplyScalar(.128);
      if(code===14||code===24)emissive.copy(albedo).multiplyScalar(3);
      else emissive.setScalar(0);
      face(p,ids,albedo,emissive,null);
    }
  }
  function add(mesh){
    if(mesh.isMesh&&mesh.geometry.attributes.way&&mesh.geometry.attributes.surface)return guideway(mesh);
    if(!mesh.isMesh||mesh.userData.depthOnly||mesh.material.transparent||!mesh.material.isMeshStandardMaterial)return;
    const mat=mesh.material,g=mesh.geometry,name=mat.name;
    const {position:p,color:shade,panelFinish:pf}=g.attributes;
    const e=g.index,ne=e?e.count:p.count;
    const n=mesh.isInstancedMesh?mesh.count:1;
    const a=mat.userData.albedo;
    if(a)material.fromArray(a);
    else material.copy(mat.color);
    // The window return is partially absorbed by the space beyond.
    if(mat.userData.inhabited)material.setRGB(.05,.07,.08);
    const gain=mat.userData.bakePower??(mat.userData.lantern&&mat.emissive.r?.84:mat.emissiveIntensity);
    emissive.copy(mat.emissive).multiplyScalar(gain);
    if(mat.userData.lantern&&!mat.userData.bakePower)emissive.multiplyScalar(3.53);
    if(mat.emissiveMap)emissive.multiplyScalar(.17);
    for(let i=0;i<n;i++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(i,I);W.multiplyMatrices(mesh.matrixWorld,I)}
      else W.copy(mesh.matrixWorld);
      let metal=mat.metalness;
      albedo.copy(material);
      if(pf){
        mesh.getColorAt(i,inst);
        albedo.multiply(inst);
        metal=Math.abs(pf.getW(i));
      }
      albedo.multiplyScalar(Math.max(.061,1-metal));
      albedo.r=Math.min(.912,albedo.r);albedo.g=Math.min(.912,albedo.g);albedo.b=Math.min(.912,albedo.b);
      function write(signal){
        for(let k=0;k<ne;k+=3){
          const ids=e?[e.getX(k),e.getX(k+1),e.getX(k+2)]:[k,k+1,k+2];
          face(p,ids,albedo,signal,mat.vertexColors?shade:null);
        }
      }
      if(mat.userData.inhabited)windows.panels(mesh,i,W,write);
      else write(emissive);
    }
  }
  function ingest(name,g){
    const prev=it;
    g.updateWorldMatrix(true,true);
    g.traverse(add);groups[name]=(it-prev)/15;
  }
  ingest('pavement',surfaces.root);
  ingest('street',garden.kit.group);
  ingest('shops',shops.kit.group);
  ingest('house',house.kit.group);
  ingest('cafe',cafe.room);ingest('apron',cafe.envelope);
  for(const name of ['archive','workshop','grafts']){
    const b=app.ward.market[name];
    ingest(name,b.room);
    if(b.doors)ingest(name+' doors',b.doors.bound);
  }
  ingest('shaft',app.quay.shaft.plant.posts);
  ingest('lift',app.quay.shaft.stops[0].fixed);
  if(app.stations)ingest('station',app.stations.get('rim-tamarind').detail.local);
  if(app.tracks?.group)ingest('tracks',app.tracks.group);
  const extras=new T.Group();
  const solid=(geo,c,p,q,scale)=>{
    const o=new T.Mesh(geo,new T.MeshStandardMaterial({color:c}));
    o.position.copy(p);if(q)o.quaternion.copy(q);if(scale)o.scale.copy(scale);extras.add(o);
  };
  solid(new T.BoxGeometry(176,2.11,229),0x6a653f,new T.Vector3(0,-1.33,-15));
  for(const {frame,size,type,h,z} of garden.shade){
    const ht=(type==='plane'?15.3:8)*size,spread=ht*.43;
    const geo=new T.CylinderGeometry(.11*size,.361*size,ht*.58,14);
    solid(geo,0x675448,frame.point(0,h+ht*.29,z),frame.q);
    // Open clusters approximate angular occlusion from the crown without
    // tracing every animated leaf as an opaque triangle.
    for(let i=0;i<11;i++){
      const a=i*6.283/11,r=spread*(.349+.34*Math.cos(3.71*i));
      const p=frame.point(r*Math.cos(a),h+ht*(.688+.091*Math.sin(i*5.31)),z+r*Math.sin(a));
      solid(new T.IcosahedronGeometry(spread*(.27+.075*Math.sin(a)),1),0x3c5421,p,frame.q,
        new T.Vector3(1,1.48,1));
    }
  }
  for(const {frame,wheels} of garden.anchors){
    for(const [x,y,z] of wheels)for(const d of [.0,1.14]){
      const p=frame.point(x,y+.349,z+d);
      const q=frame.q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),1.570796327));
      solid(new T.TorusGeometry(.327,.033,6,18),0x292a23,p,q);
    }
  }
  ingest('foliage etc',extras);
  const suns=[6.3,7.93,11.8,17.7].map(h=>aperture(h).sub(center).normalize().toArray());
  const meta={groups,count:it/15,lights,suns,windows:windows.stats};
  window.yard=buffer.slice(0,it);
  return meta;
}

