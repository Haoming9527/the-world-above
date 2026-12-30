import {assetJSON} from '../base/transfer.js';
import * as T from 'three';
import {assetGzip} from '../base/unpack.js';
import {surfaceSet,layout} from './layout.js';
import {batchRoom} from './batch.js';
import {attachDiffuse,probeGrid} from './lobes.js';
import {anchorGardens} from './vessels.js';
import {canopyVolumes} from './canopy.js';
import {windowFilter} from './window-filter.js';
import {panelLight} from './panels.js';
import {rugContacts} from './rug.js';
import {smooth,mix} from '../base/space.js';

export async function loadCache(depot,path='/light'){
  // Compact plates use the same normalized UVs and vertex samples.
  const folder=path+(depot.compact?'/compact/':'/');
  const tex=async id=>{
    const t=await depot.loader.loadAsync(folder+id+'.webp');
    t.flipY=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.magFilter=T.LinearFilter;
    // Decode the linear plates while assembling the district. Keeping the
    // source image on the texture also permits recovery after a lost context.
    if(depot.uploadPlate){
      const original=t.image;
      let bitmap;
      if(typeof createImageBitmap==='function'){
        try{bitmap=await createImageBitmap(original,{colorSpaceConversion:'none',premultiplyAlpha:'none'})}catch{}
      }
      try{
        if(bitmap)t.image=bitmap;
        depot.uploadPlate(t);
      }finally{t.image=original;bitmap?.close()}
    }
    return t;
  };
  const manifest=assetJSON(path+'/index.json');
  const [meta,values,cloth,...maps]=await Promise.all([
    manifest,assetGzip(path+'/details.bin'),manifest.then(m=>m.linen?tex('fold'):null),
    tex('sky'),tex('sun'),tex('lamp'),tex('aux')
  ]);
  const lighting=depot.lightComponents?.(maps,path)??maps;
  const result=[meta,values,...lighting];
  // Keep the runtime asset profile with the maps, outside the solve metadata.
  if(depot.compact)result.compact=true;
  if(cloth)result.cloth=cloth;
  return result;
}

export function illuminate(home,rig,cache,studio){
  const {room,state}=home;
  const [meta,values,sky,beam,lamp,more]=cache;
  const atlas=layout(surfaceSet(room),meta.density);
  if(atlas.hash!==meta.hash){
    const error='Lightmaps do not match geometry ('+meta.hash+' / '+atlas.hash+')';
    if(import.meta.env.DEV){
      console.warn(error);
      batchRoom(room,atlas.records);
      return {update(){},stale:true,hash:atlas.hash};
    }
    throw Error(error);
  }
  const panels=panelLight(meta,values,cache.cloth);
  const anchors=anchorGardens(room,values,meta,false,panels?.stream);
  const canopy=anchors&&canopyVolumes(meta,values,room.position.y);
  const grid=probeGrid(values,atlas.vertexCount*12);
  const u=rig.uniforms;
  const weights=new T.Vector4(1,0,0,0);
  const filter=panels&&windowFilter(home,u,cache.compact);
  const uniforms={
    ...studio.uniforms,...panels?.uniforms,...filter?.uniforms,
    skyEnergy:{value:new T.Color()},directEnergy:{value:new T.Color()},
    positionWeights:{value:weights},lampGain:{value:0},bounceGain:{value:1},
    curtainFold:{value:0},sunInRoom:u.uSun,movingLight:{value:grid.map},
    mapSky:{value:sky},mapBeam:{value:beam},mapLamp:{value:lamp},mapMore:{value:more}
  };
  function fill(rec,g){
    const count=g.attributes.position.count;
    const mask=rec.map??new Float32Array(count*2).fill(-1);
    g.setAttribute('chartUV',new T.BufferAttribute(mask,2));
    for(let channel=0;channel<4;channel++){
      const data=new Uint8Array(count*3);
      for(let i=0,src=rec.start*12+channel*3;i<count;i++){
        if(mask[i*2]>=0)continue;
        data[3*i]=values[src];data[3*i+1]=values[src+1];data[3*i+2]=values[src+2];src+=12;
      }
      g.setAttribute('gi'+channel,new T.BufferAttribute(data,3,true));
    }
    if(panels){
      const data=new Uint8Array(count*3),hinge=new Uint8Array(count*3),extra=panels.stream;
      for(let i=0,src=rec.start*6;i<count;i++){
        if(mask[i*2]>=0)continue;
        data[3*i]=extra[src++];data[3*i+1]=extra[src++];data[3*i+2]=extra[src++];
        hinge[3*i]=extra[src++];hinge[3*i+1]=extra[src++];hinge[3*i+2]=extra[src++];
      }
      g.setAttribute('giFold',new T.BufferAttribute(data,3,true));
      g.setAttribute('giHinge',new T.BufferAttribute(hinge,3,true));
    }
  }
  function material(mat){
    const m=mat.clone();m.onBeforeCompile=mat.onBeforeCompile;
    if(Object.hasOwn(mat,'customProgramCacheKey'))m.customProgramCacheKey=mat.customProgramCacheKey;
    attachDiffuse(m,m.userData.alwaysOn?{...uniforms,...studio.bath}:uniforms,false);
    return m;
  }
  const footShade=rugContacts(atlas.records,home.breakfast);
  const fixed=batchRoom(room,atlas.records,{fill,material,compact:cache.compact});
  footShade?.(fixed.copies);
  const pool=new Set();
  room.traverse(o=>{
    let mat=o.material;
    if(canopy&&o.userData.botanical&&mat?.defines?.ANCHOR_LIGHTS){
      // The same atlas supplies two locations with different irradiance.
      // Preserve the texture and compiled program, vary only the field.
      const copy=mat.clone();
      copy.defines={...mat.defines,ANGULAR_LIGHTS:1};
      copy.customProgramCacheKey=mat.customProgramCacheKey;
      copy.onBeforeCompile=mat.onBeforeCompile;
      o.material=mat=copy;
      attachDiffuse(mat,{...uniforms,...canopy.select(o)},true);
      pool.add(mat);
      return;
    }
    if(o===home.bath?.mirror||!mat?.isMeshStandardMaterial||mat.transparent||mat.userData.outdoor||o.parent===fixed.group||pool.has(mat))return;
    attachDiffuse(mat,uniforms,true);
    pool.add(mat);
  });
  const active=[...fixed.copies,...[...pool].map(m=>[m,m])].map(([a,b])=>[b,b.emissiveIntensity]).filter(([m])=>['Cabinet diffuser','night','lightbar','Lamp silk','Reading globe','Mulberry'].includes(m.name));
  let last=-12,illum=-1,gate=-1,lastBeam=-1;
  function update(renderer){
    if(renderer&&room.visible)filter?.update(renderer);
    const h=u.uHour.value;
    const g=state.lamps==null?u.uNight.value:+state.lamps;
    const t1=smooth(6.3,7.93,h),t2=smooth(7.93,11.8,h),t3=smooth(12.4,17.7,h);
    weights.set(1-t1,t1-t2,t2-t3,t3);
    panels?.update(weights,state.gather);
    uniforms.skyEnergy.value.copy(u.uSkylight.value).multiplyScalar(1.12+.19*state.gather);
    uniforms.directEnergy.value.copy(u.uFlux.value).multiplyScalar((.61+.22*state.gather)*(rig.solar??1));
    uniforms.lampGain.value=g;
    uniforms.curtainFold.value=state.gather;
    for(const [mat,power] of active)mat.emissiveIntensity=power*g;
    // The physical curtain and a passing cloud change the moving bounce
    // even while the clock is stopped. Use the same solar gain as fixed
    // surfaces, with a small dead band to avoid uploading a grid per frame.
    const flux=uniforms.directEnergy.value.r;
    if(room.visible&&(Math.abs(last-h)>.016||Math.abs(illum-g)>.014||
        Math.abs(lastBeam-flux)>.039||Math.abs(gate-state.gather)>.034)){
      last=h;illum=g;gate=state.gather;lastBeam=flux;
      grid.update(uniforms.skyEnergy.value,uniforms.directEnergy.value,weights,g);
      canopy?.update(uniforms.skyEnergy.value,uniforms.directEnergy.value,weights,g);
    }
  }
  update();
  return {update,uniforms,fixed,hash:atlas.hash,meta,anchors,canopy,panels,filter};
}
