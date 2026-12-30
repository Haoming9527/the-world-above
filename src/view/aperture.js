import {ahead} from '../base/loader.js';
import {Box3} from 'three';
import {HOME} from '../base/space.js';
import {depthLayer} from '../light/rigid.js';

// A visitor can see the sky through the glazing and still have the shops
// completely occluded by the concrete deck. Take both openings as clear,
// even with the doors shut. Evaluate sight lines at a plane 12 cm below
// the planks. The concrete floor and balcony overlap by 20 cm, with
// both outer edges inset here to stay inside the flat part of the slab.
export function belowDeck(p,bounds){
  const h=p.y-(HOME-.12),drop=p.y-bounds.max.y;
  if(!(drop>h))return false;
  // Between the inboard faces of the two thresholds, side walls and
  // plinths meet the floor uninterrupted. Farther out use the open deck.
  if(h*(p.z-bounds.min.z)<drop*(p.z+3.64)&&
     h*(bounds.max.z-p.z)<drop*(4.12-p.z))return true;
  return h*(p.z-bounds.min.z)<drop*(p.z+6.57)&&
    h*(bounds.max.z-p.z)<drop*(4.39-p.z)&&
    h*(p.x-bounds.min.x)<drop*(p.x+4.31)&&
    h*(bounds.max.x-p.x)<drop*(4.31-p.x);
}

// Preserve solar casters and all their transforms. The six room
// probe faces share one eye, independent of the visitor.
export function aperture({settings,depot,ward,flowers,intake,lido,plummet,renderer,home,camera,user}){
  if(!settings.compact||!depot.loader.stageShops)return;
  const {archive,workshop,grafts}=ward.market;
  const roots=[archive.group,workshop.group,grafts.group,ward.cafe.group,
    ward.shops.word,ward.garden.letters,flowers.group,intake.group,lido.group,plummet.group];
  const masked=[],layers=[],box=new Box3();
  // The gallery probe can see many of these finishes in one face. On
  // opening the door or beginning to look down over the rail, submit at
  // most one per frame. Any normal draw still takes precedence.
  let eye,collect=true,pending;
  const deferred=new Set();
  const area=t=>(t.image?.width||0)*(t.image?.height||0);
  const uploaded=t=>renderer.properties.has(t)&&renderer.properties.get(t).__webglTexture;
  function anticipate(){
    if(!pending){
      if(!deferred.size)return;
      const p=camera.position;
      if(!user.flight&&!home.state.door&&p.z<4.08&&
        !(p.z< -3.74&&camera.matrixWorld.elements[9]>.016))return;
      pending=[...deferred].filter(t=>!uploaded(t)).map(t=>({t}));
      deferred.clear();
    }
    // Keep at most three prepared or decoding. Never force the original
    // image into GL while its optional decode is still in progress.
    for(let i=0;i<Math.min(3,pending.length);i++){
      const item=pending[i],{t}=item;
      if(item.busy!==undefined||!t.image?.decode||uploaded(t))continue;
      item.busy=true;
      ahead(renderer,t).finally(()=>{item.busy=false});
    }
    while(pending.length){
      const {t,busy}=pending[0];
      if(busy)return;
      pending.shift();
      if(uploaded(t))continue;
      renderer.initTexture(t);
      break;
    }
  }
  function check(o){
    if(!o.isMesh||!(o.layers.mask&1)||o.isInstancedMesh||o.isBatchedMesh||
       o.isSkinnedMesh||o.morphTargetInfluences||o.material?.displacementMap||
       !o.material?.isMeshStandardMaterial)return;
    // Canvas signs cannot benefit from concurrent image decode. Keep
    // their original first upload out of a sudden downward turn.
    if(o.material.map?.isCanvasTexture||o.material.map?.image?.getContext)return;
    const g=o.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).expandByScalar(.25);
    if(!belowDeck(eye,box))return;
    if(collect)for(const t of [o.material.map,o.material.normalMap,o.material.roughnessMap])
      if(t&&!t.isRenderTargetTexture&&area(t)>65536&&!uploaded(t))deferred.add(t);
    masked.push(o);layers.push(o.layers.mask);o.layers.set(depthLayer);
  }
  function restrict(p){
    // If the browser cannot prepare the first maps asynchronously, keep
    // the original probe draws and their initial uploads.
    // A change of detail can extend the shop interior radius from 27
    // to 78 metres. In that case the original probe submits those rooms
    // immediately, keeping their transfers out of a steep downward turn.
    if(settings.tier!==0||!depot.loader.storefrontReady)return;
    if(Math.abs(p.x)>=4.07||p.z< -3.6||p.z>4.06||p.y<HOME+.095||p.y>HOME+2.9)return;
    eye=p;
    for(const group of roots){
      if(!group.visible)continue;
      group.updateWorldMatrix(true,true);
      group.traverseVisible(check);
    }
  }
  function restore(){
    for(let i=0;i<masked.length;i++)masked[i].layers.mask=layers[i];
    masked.length=layers.length=0;
    collect=false;
  }
  return {restrict,restore,anticipate};
}
