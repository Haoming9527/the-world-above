import * as T from 'three';
import {joints,movable} from '../civic/articulation.js';
import {patterns} from '../civic/patterns.js';
import {chainGeometry,driveChain} from './chain.js';
import {fixAxles,replaceTread} from './hardware.js';
import {replaceSaddle,supportWeights} from './saddle.js';
import {coarseCurves,matchFramePaint,hoseShare} from './curves.js';
import {onDome,spindle} from './bell.js';
import {shutter} from './shutter.js';
import {smooth,damp} from '../base/space.js';

const brakeL=Object.keys(joints).length,brakeR=brakeL+1,striker=brakeL+2,legL=brakeL+3,legR=brakeL+4;
const shared=new WeakMap(),controls=new WeakMap(),standShapes=new WeakMap();

// Share the original paint, baked AO, normals and all positions. The
// player model adds three lever joints. Never mutate the traffic fleet.
function variant(g){
  const out=new T.BufferGeometry();
  for(const [name,a] of Object.entries(g.attributes))out.setAttribute(name,a);
  out.setIndex(g.index);
  out.boundingSphere=g.boundingSphere;
  out.boundingBox=g.boundingBox;
  return out;
}

function handControls(g,design,level){
  if(shared.has(g))return shared.get(g);
  const out=variant(g);
  if(!controls.has(g.attributes.skinIndex)){
    const {skinIndex,position:p,uv}=g.attributes,ids=skinIndex.clone();
    const {parts}=patterns[design+level];
    supportWeights(ids,p,parts);
    const k=parts.findIndex(x=>x[1]==='steer');
    // Nickel brake paddles run below the hide grips. Identify them
    // by swatch and the height of the two hinge screws. This avoids
    // depending on the tessellation count of a particular lever.
    let pad,after;
    for(let i=parts[k][0];level<2&&i<parts[k+1][0];i++){
      const tile=4*(3-Math.floor(4*uv.getY(i)))+Math.floor(4*uv.getX(i));
      const x=p.getX(i),y=p.getY(i);
      if(tile===6&&Math.abs(x)>.22&&y<1.083)ids.setX(i,x<0?brakeL:brakeR);
      // At the head tube, both hoses enter fixed rubber grommets. The
      // spare third index byte stores the fixed share of the bend.
      if(tile===7&&y<1.071){
        ids.setZ(i,hoseShare(x,y,p.getZ(i)));
      }
      if(tile===7&&x>-.19&&x<-.15&&y>1.08){
        if(pad===undefined)pad=i;
        after=i+1;
      }
    }
    // Keep the steel arm up to the axle. At close range the extension
    // in bellHardware replaces the short button on the street bikes.
    if(pad!==undefined){
      for(let j=pad-1;j>=parts[k][0]&&p.getY(j)<1.103;j--)ids.setX(j,striker);
    }
    let index=g.index;
    if(level===0){
      fixAxles(ids,p);
      const replaced=coarseCurves(g,parts,design==='courier');
      replaceSaddle(replaced,g,parts);
      replaceTread(replaced,g,parts,design==='courier');
      for(let i=parts[k][0];i<parts[k+1][0];i++)if(onDome(p,uv,i))replaced[i]=1;
      const start=parts.find(x=>x[1]==='pulley')[0],end=parts.find(x=>x[1]==='crank')[0];
      // Swap the closed belt and its pulleys for the articulated links
      // and matching roller sprockets at inspection range.
      index=new T.BufferAttribute(index.array.filter(i=>!replaced[i]&&(i<start||i>=end)&&
        (pad===undefined||i<pad||i>=after)),1);
    }
    controls.set(skinIndex,{ids,index});
  }
  const {ids,index}=controls.get(g.attributes.skinIndex);
  out.setAttribute('skinIndex',ids);
  out.setIndex(index);
  shared.set(g,out);
  return out;
}

function standShape(model,courier){
  const {geometry:g,ranges}=model;
  if(!standShapes.has(g))standShapes.set(g,[]);
  const versions=standShapes.get(g),k=Number(courier);
  if(versions[k])return versions[k];
  const n=g.attributes.position.count,ids=new Uint8Array(4*n),weights=new Uint8Array(4*n);
  const out=variant(g);
  for(let j=0;j<ranges.length;j++){
    const [key,first]=ranges[j],end=ranges[j+1]?.[1]??n;
    if(key==='canvas return'&&!courier)
      out.setIndex(new T.BufferAttribute(g.index.array.filter(i=>i<first||i>=end),1));
    const leg=key.endsWith(' -1')?legL:key.endsWith(' 1')?legR:joints.frame;
    for(let i=first;i<end;i++){ids[i*4]=leg;weights[i*4]=255}
  }
  out.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
  out.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
  out.boundingSphere=g.boundingSphere.clone();out.boundingSphere.radius+=.26;
  versions[k]=out;
  return out;
}

function append(skeleton,name){
  const b=new T.Bone();
  b.name=name;
  skeleton.bones.push(b);skeleton.boneInverses.push(new T.Matrix4());
  return b.matrixWorld;
}
const tmp=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
function about(mat,point){
  tmp.copy(point).applyMatrix4(mat);
  mat.setPosition(tmp.subVectors(point,tmp));
}
function lever(point,angle,mat,parent){
  mat.makeRotationY(angle);
  about(mat,point);
  mat.premultiply(parent);
}

export function fittings(vehicle,app,index,load){
  const courier=index%2===1,design=courier?'courier':'market',initial=courier?.68:2.32;
  const lod=vehicle.body.children[0],skeleton=vehicle.skeleton;
  const sweep=skeleton.bones[joints.steer].matrixWorld;
  const brake=[append(skeleton,'left brake'),append(skeleton,'right brake')];
  const hammer=append(skeleton,'bell thumb');
  const arms=[-1,1].map(side=>{
    // A compound cam folds both feet back and inwards. Keep the
    // retracted legs in the space between the wheel and crank arms.
    const start=new T.Vector3(side*.182,-.203,-.027).normalize();
    const end=new T.Vector3(side*.068,.023,.266).normalize();
    return {side,blade:append(skeleton,'stand '+side),pivot:new T.Vector3(.012*side,.212,.758),
      // Sweep the feet aft on the undocked stand. This keeps them
      // clear even if dismounted with either crank pointing down.
      park:new T.Quaternion().setFromAxisAngle(up,-side*1.15),
      fold:new T.Quaternion().setFromUnitVectors(start,end),
      pin:new T.Vector3(side*(.218-.089*.055+.014),1.083-.020*.055-.014,.223-.099*.055-.041)};
  });
  const roll=driveChain(skeleton);
  for(let i=0;i<3;i++){
    const layer=lod.levels[i].object,mesh=layer.children[0];
    mesh.geometry=handControls(mesh.geometry,design,i);
    if(i===0){
      matchFramePaint(mesh.material,mesh.geometry);
      const chain=movable(chainGeometry(courier),mesh.material,skeleton,mesh.customDepthMaterial);
      chain.name='Quay • roller drive';
      // Individual plates are finer than a depth texel. Opaque guards
      // and chainrings still contribute to the sun's moving shadow.
      layer.add(chain);
    }
    const stand=app.civic?.cycleStand?.[i],parcel=load&&app.civic?.cycleLoad?.[i];
    if(stand){
      const legs=movable(standShape(stand,courier),stand.material,skeleton,mesh.customDepthMaterial);
      legs.name='Quay • folding stand';
      layer.add(legs);
    }
    if(parcel){
      const cargo=new T.Mesh(parcel.geometry,parcel.material);
      cargo.name='Quay • orchard delivery';
      cargo.castShadow=cargo.receiveShadow=true;
      layer.add(cargo);
    }
  }
  const exposure=shutter(vehicle,app.quay.light.u,app.rig.uniforms.uSkylight);
  let pull=0,folded=0;
  function update(state,dt,signal,inspect){
    exposure.update(state,state.riding,inspect);
    roll((state.crank??0)-initial);
    pull=dt?damp(pull,state.braking?1:0,32,dt):Number(!!state.braking);
    // Time the spring to the first half of the mounting motion. Keep
    // its current angle on a zero-delta handoff to or from walking.
    folded=state.riding?Math.max(folded,Math.min(1,(state.mountBlend??1)/.54)):Math.max(0,folded-dt/.24);
    lever(spindle,signal.turn,hammer,sweep);
    for(let i=0;i<2;i++){
      const arm=arms[i];
      lever(arm.pin,-arm.side*.246*pull,brake[i],sweep);
      arm.blade.makeRotationFromQuaternion(q.copy(arm.park).slerp(arm.fold,smooth(0,1,folded)));
      about(arm.blade,arm.pivot);
    }
    return folded;
  }
  return {update,dispose:exposure.dispose};
}
