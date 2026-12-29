import * as T from 'three';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {railcar} from './form.js';
import {createLibrary,placeCar} from './library.js';
import {boreFrame} from './bore.js';
import {installTransfer} from './transfer.js';
import {materials} from './material.js';
import {riderList,passengerRange} from './seating.js';
import {trainBanner,idle,yard} from './display.js';
export {railcar};

async function transfer(){
  const r=await fetch('/transit/light.bin');
  if(!r.ok)throw Error('Missing Aster light transport');
  if(r.body&&typeof DecompressionStream!=='undefined'){
    const stream=r.body.pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return gunzipSync(new Uint8Array(await r.arrayBuffer()));
}
const cutoffs=[
  [14,69,249,2410],
  [20,97,353,2820],
  [29,138,472,3170],
  [37,166,589,3760]
];
const within=(d,limit,was)=>d<limit*(was?1.077:1);

export async function createTransit(assets,options){
  const {maxCars=96}=options;
  const loaded=transfer(),paint=materials(assets,options);
  const {levels,parts}=createLibrary();
  const [packet]=await Promise.all([loaded,paint.ready]);
  try{installTransfer(parts,packet)}
  catch(e){if(!import.meta.env?.DEV)throw e;console.warn(e.message)}
  const group=new T.Group();
  group.name='Aster Rail';
  const history=new WeakMap(),riders=riderList();
  const stats={levels:[0,0,0,0],cars:0,draws:0,triangles:0,detail:0};
  let detail;
  const setQuality=value=>{detail=Math.min(3,Math.max(0,value|0));stats.detail=detail};
  setQuality(options.quality??2);
  for(const item of parts){
    const cap=maxCars*item.multiple;
    const mesh=item.mesh=new T.InstancedMesh(item.geo,paint.forPart(item),cap);
    mesh.name=item.name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Preserve the windscreen fillets and door seams even 10 km from
    // the world origin. Keep full world matrices for the shadow passes.
    item.offset=new T.InstancedBufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
    item.geo.setAttribute('eyeDelta',item.offset);
    if(item.geo.hasAttribute('room')){
      item.way=new T.InstancedBufferAttribute(new Int16Array(4*cap),4,true).setUsage(T.DynamicDrawUsage);
      item.geo.setAttribute('movingFrame',item.way);
    }
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*cap),3).setUsage(T.DynamicDrawUsage);
    mesh.castShadow=item.level<2&&!item.glass;
    mesh.receiveShadow=item.level<2;
    if(item.glass)mesh.renderOrder=4;
    mesh.count=0;
    mesh.visible=false;
    group.add(mesh);
  }

  const frustum=new T.Frustum(),vp=new T.Matrix4(),inverse=new T.Matrix4();
  const sphere=new T.Sphere(new T.Vector3(),9.82);
  const rider=new T.Vector3(),eye=new T.Vector3();
  const center=new T.Vector3(),downLight=new T.Vector3();
  const sunSweep=new Float32Array(6);
  const boards=new Map(),platforms=new Map();
  let service=0,location=idle,under=null;
  const emit=(l,key,matrix,head,door)=>{
    for(const item of levels[l][key]){
      const {mesh}=item;
      // Reject individual interiors and drives against the view pyramid.
      // Extend each plane by its projected shadow span so a seat behind
      // the observer can still darken the patch of floor ahead.
      if(!l){
        const sphere=item.geo.boundingSphere;
        center.copy(sphere.center).applyMatrix4(matrix);
        const radius=sphere.radius*(key==='passage'?1.26:1)+.045;
        let outside=false;
        for(let i=0;i<6;i++){
          if(frustum.planes[i].distanceToPoint(center)+radius+(mesh.castShadow?sunSweep[i]:0)<0){outside=true;break}
        }
        if(outside)continue;
      }
      const i=mesh.count++;
      mesh.setMatrixAt(i,matrix);
      if(under&&item.way){boreFrame(item.way,i,under,matrix);item.uploadWay=true}
      const e=matrix.elements;
      item.offset.setXYZ(i,e[12]-eye.x,e[13]-eye.y,e[14]-eye.z);
      // Use the moving-door slot for the illuminated words on static
      // headers. The sign selects a baked or ambient-only diffuse response.
      const code=key==='body'||key==='tail'?2+location:door;
      mesh.instanceColor.setXYZ(i,service,head,(item.geo.hasAttribute('room')?1:-1)*(1+code));
    }
  };
  function update(camera,cars,states){
    if(cars.length>maxCars)throw Error('Aster instance capacity exceeded');
    riders.reset();
    boards.clear();platforms.clear();
    if(states)for(const state of states){
      boards.set(state.id,trainBanner(state));
      // Signed distance of the train centre from the nearest stop along
      // its own track. A reversal or empty shunt can use the other track.
      if(state.station)platforms.set(state.id,0);
      else if(state.phase==='running'){
        const d=state.distance<state.distanceToNext?state.distance:-state.distanceToNext;
        if(Math.abs(d)<86)platforms.set(state.id,d*state.dir);
      }
    }
    stats.levels.fill(0);stats.cars=0;stats.draws=0;stats.triangles=0;
    for(const item of parts)item.mesh.count=0;
    const limits=cutoffs[detail];
    camera.updateWorldMatrix(true,false);
    eye.setFromMatrixPosition(camera.matrixWorld);
    paint.eye.copy(eye);
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp,camera.coordinateSystem,camera.reversedDepth);
    const aperture=options.uniforms.uAperture.value;
    downLight.subVectors(eye,aperture).normalize().multiplyScalar(options.uniforms.uDay.value>.001?52:0);
    for(let i=0;i<6;i++)sunSweep[i]=Math.max(.0,frustum.planes[i].normal.dot(downLight));
    const zoom=camera.isPerspectiveCamera?T.MathUtils.clamp(Math.abs(camera.projectionMatrix.elements[5])*.604,.85,4):1;
    for(let i=0;i<cars.length;i++){
      const car=cars[i],M=car.matrix;
      sphere.center.set(0,1.87,0).applyMatrix4(M);
      const actual=sphere.center.distanceTo(eye),d=actual/zoom;
      if(d>=limits[3]||(actual>23&&!frustum.intersectsSphere(sphere)))continue;
      const prev=history.get(car)??4;
      const l=within(d,limits[0],prev===0)?0:within(d,limits[1],prev<=1)?1:within(d,limits[2],prev<=2)?2:3;
      history.set(car,l);
      let axles=l,seats=l;
      if(!l){
        rider.copy(eye).applyMatrix4(inverse.copy(M).invert());
        const aboard=Math.abs(rider.x)<1.33&&rider.y>=1.1&&rider.y<3.7&&Math.abs(rider.z)<8.5;
        // The floor seals the drive units from the occupied interior.
        if(aboard)axles=2;
        else if(d>limits[0]*.73||rider.y>10)axles=1;
        else if(rider.y>1.7){
          // The opaque raised deck hides the drive detail behind the
          // 50 mm clearance slot. Keep the silhouette and shadows below
          // it, and leave views from the track or beyond the ends intact.
          const offset=platforms.get(car.trainId);
          if(offset!==undefined){
            const side=-car.lead*rider.x;
            const station=offset+railcar.pitch*(car.index-(car.line==='local'?1:2));
            if(side>1.55&&side<5.41&&Math.abs(station)<44&&Math.abs(station+rider.z)<51)axles=1;
          }
        }
        if(!aboard&&d>limits[0]*.902)seats=1;
      }
      stats.levels[l]++;stats.cars++;
      const bore=T.MathUtils.clamp(car.bore||0,0,1);
      under=bore>.0001?car:null;
      service=(car.line==='local'?2:0)+bore;
      location=boards.get(car.trainId)??idle;
      if(actual<passengerRange&&l<2&&location!==yard)riders.add(car,i);
      placeCar(car,cars[i+1],l,emit,axles,seats);
    }
    for(const item of parts){
      const mesh=item.mesh;
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      for(const a of [mesh.instanceMatrix,mesh.instanceColor,item.offset]){
        a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true;
      }
      if(item.uploadWay){
        const a=item.way;
        a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*4);a.needsUpdate=true;
        item.uploadWay=false;
      }
      stats.draws++;stats.triangles+=mesh.count*item.geo.index.count/3;
    }
    return stats;
  }
  function dispose(){
    group.removeFromParent();
    for(const item of parts){item.mesh.dispose();item.geo.dispose()}
    paint.dispose();riders.dispose();group.clear();
  }
  return {group,update,setQuality,stats,passengers:riders.passengers,dispose};
}
