import {aperture} from './aperture.js';
import * as T from 'three';
import {HOME} from '../base/space.js';

// The light's camera owns layers zero and 30. Reserve one bit for the
// colour from each indoor volume. An exterior caster remains available to
// the solar pass, including when the eye looks away from an open window.
const windowBox=new T.Box3(new T.Vector3(-3.947,HOME-.065,-3.885),new T.Vector3(3.947,HOME+2.882,-3.687));
const entranceBox=new T.Box3(new T.Vector3(-.418,HOME-.021,4.187),new T.Vector3(.848,HOME+2.381,4.389));

function enable(group,bit){
  group.traverse(o=>{if((o.layers.mask&1)!==0)o.layers.enable(bit)});
}
export function roomMask(app){
  const {home,camera,scene,sun,ward,crowd}=app;
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  const local=new T.Vector3();
  const rooms=[];
  let working=9;
  function attach(id,kept,frame=null,extents=null){
    const bit=working++;
    for(const root of kept)enable(root,bit);
    for(const o of scene.children)if(o.isLight||o===sun.key.target)o.layers.enable(bit);
    const room={id,bit,extents};
    if(frame){
      const {w,h,d,z}=extents;
      room.inverse=frame.mat.clone().invert();
      room.forward=new T.Vector3(0,0,1).applyQuaternion(frame.q);
      room.door=new T.Box3(new T.Vector3(-w,-.24,z-.257),new T.Vector3(w,h,z+.417)).applyMatrix4(frame.mat);
    }
    rooms.push(room);return room;
  }
  const apartment=attach('apartment',[home.room,app.visitor.body]);
  for(const name of ['archive','workshop','grafts']){
    const block=ward.market[name];
    const size=name==='archive'?{w:7.506,h:4.121,d:9.65,z:.01}:{w:3.025,h:3.846,d:5.08,z:0};
    attach(name,[block.group,crowd.group],block.frame,size);
  }
  const cafe=ward.cafe;
  attach('cafe',[cafe.group,crowd.group],cafe.frame,{w:6.02,h:3.843,d:5.035,z:.117});
  const tunnel=attach('tunnel',[app.tracks.group,app.transit.group,crowd.group]);
  const deck=aperture(app);
  app.studio.setAperture(deck);
  let original=null;
  // An extra separating plane through the eye parallel to the opening.
  // Frustum/box testing alone misses this case when a visitor is only
  // centimetres inside the shop, looking directly into the room.
  const right=new T.Vector3(),up=new T.Vector3(),dir=new T.Vector3();
  function inward(normal){
    right.setFromMatrixColumn(camera.matrixWorld,0).divideScalar(camera.projectionMatrix.elements[0]);
    up.setFromMatrixColumn(camera.matrixWorld,1).divideScalar(camera.projectionMatrix.elements[5]);
    dir.setFromMatrixColumn(camera.matrixWorld,2);
    return dir.dot(normal)>Math.abs(right.dot(normal))+Math.abs(up.dot(normal))+.002;
  }
  function select(stats){
    const p=camera.position;
    if(app.tracks?.stats.enclosed)return tunnel;
    const homeSight=p.x>-4.18&&p.x<4.18&&p.z> -3.675&&p.z<4.151&&
      p.y>HOME+.018&&p.y<HOME+2.999;
    const laneSight=p.y>.167&&p.y<4.321&&Math.abs(p.x)<24.01&&p.z> -34.18&&p.z< -9.93;
    if(!homeSight&&!laneSight)return null;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
        T.WebGLCoordinateSystem,camera.reversedDepth);
    if(homeSight){
      stats.windows=frustum.intersectsBox(windowBox);
      stats.entry=home.state.front>.00035&&frustum.intersectsBox(entranceBox);
      return !stats.windows&&!stats.entry?apartment:null;
    }
    for(const room of rooms){
      if(!room.inverse)continue;
      const {w,h,d}=room.extents;
      local.copy(p).applyMatrix4(room.inverse);
      if(local.y<.042||local.y>h-.1||Math.abs(local.x)>w-.291||local.z>-.31||local.z< -d+.154)continue;
      if(inward(room.forward)||!frustum.intersectsBox(room.door))return room;
    }
    return null;
  }
  function restrict(stats){
    deck?.anticipate();
    stats.windows=stats.entry=true;
    const active=select(stats);
    stats.enclosed=!!active;
    stats.mask=active?.id??'';
    if(active){
      original=camera.layers.mask;
      camera.layers.set(active.bit);
    }
  }
  function restore(){
    if(original!==null){camera.layers.mask=original;original=null}
  }
  return {restrict,restore,rooms};
}

