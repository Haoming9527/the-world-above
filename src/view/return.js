import {TextureSource,UnsignedByteType,RGBAFormat,RGFormat,RedFormat,Sphere,Vector3} from 'three';

import {returnPrint} from '../base/loader.js';

const slots=['map','normalMap','roughnessMap','metalnessMap','bumpMap','emissiveMap'];
const formats=[RGBAFormat,RGFormat,RedFormat];
const area=t=>t.image.width*t.image.height;

// Find large immutable plates unique to 17D. Exclude any surface sharing
// a source with the exterior and the textiles beside the waking eye.
function roomImages({scene,home,camera,renderer}){
  const {room}=home;
  const seen=new Set(),kept=new Set(),materials=new Map();
  function keep(m){
    if(!m||seen.has(m))return;
    seen.add(m);
    for(const k in m)if(m[k]?.isTexture)kept.add(m[k].source);
    if(m.uniforms)for(const k in m.uniforms){
      const t=m.uniforms[k]?.value;
      if(t?.isTexture)kept.add(t.source);
    }
  }
  function exclude(o){
    if(Array.isArray(o.material))o.material.forEach(keep);
    else keep(o.material);
    keep(o.customDepthMaterial);
  }
  for(const o of scene.children)if(o!==room)o.traverse(exclude);
  const sphere=new Sphere();
  room.updateWorldMatrix(true,true);
  room.traverse(o=>{
    const {material:m,geometry:g}=o;
    if(!m?.isMeshStandardMaterial||m.transparent||!g){exclude(o);return}
    if(!g.boundingSphere)g.computeBoundingSphere();
    const d=sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld).distanceToPoint(camera.position);
    if(d<1)keep(m);
    else materials.set(m,Math.min(materials.get(m)??Infinity,d));
  });
  const images=new Map();
  for(const [m,distance] of materials)for(const key of slots){
    const t=m[key];
    if(!t?.version||kept.has(t.source)||t.onUpdate||!t.generateMipmaps||t.mipmaps.length||
       t.isRenderTargetTexture||t.type!==UnsignedByteType||!formats.includes(t.format))continue;
    const i=t.image;
    const photo=i instanceof HTMLImageElement&&i.complete&&i.naturalWidth;
    const bitmap=typeof ImageBitmap==='function'&&i instanceof ImageBitmap;
    if(!(photo||bitmap)||area(t)<262144||Math.min(i.width,i.height)<4||
       Math.max(i.width,i.height)>renderer.capabilities.maxTextureSize)continue;
    if(!images.has(t))images.set(t,{full:t,distance,links:[]});
    const item=images.get(t);
    item.distance=Math.min(distance,item.distance);
    item.links.push({m,key});
  }
  return [...images.values()].sort((a,b)=>a.distance-b.distance);
}

export function homeTransfers(app){
  const {renderer,quay,settings,user,camera,home}=app;
  if(!settings.compact)return;
  const images=roomImages(app),{well}=quay;
  const ready=t=>renderer.properties.has(t)&&renderer.properties.get(t).__webglTexture;
  const start=camera.position.clone(),relative=new Vector3();
  // A fast flight can cover the whole transition in two frames. Begin
  // returning the fine levels if the current path approaches the room.
  function approaching(){
    if(!user.flight)return false;
    const v=user.velocity;
    if(v.lengthSq()<1)return false;
    relative.subVectors(camera.position,home.room.position);
    const t=Math.min(1.4,-relative.dot(v)/v.lengthSq());
    return t>0&&relative.addScaledVector(v,t).lengthSq()<32*32;
  }
  function far(item){
    const {full:t,links}=item;
    if(!ready(t)||links.some(({m,key})=>m[key]!==t))return;
    // Start the distant texture at the existing second mip. A GPU blit
    // retains the filter, colour space and orientation of the full image.
    // Allocate only the reduced chain and never read pixels into JS.
    if(!item.small){
      const {width,height}=t.image;
      const s=item.small=t.clone();
      s.source=new TextureSource({width:width>>2,height:height>>2});
      s.source.dataReady=false;
    }
    renderer.copyTextureToTexture(t,item.small,null,null,2,0);
    for(const {m,key} of links)m[key]=item.small;
    t.dispose();
  }
  function near({full,small,links}){
    if(!small||!ready(small))return;
    for(const {m,key} of links)if(m[key]===small)m[key]=full;
    small.dispose();
    renderer.initTexture(full);
  }
  let full=images.length,preparing=false;
  return close=>{
    if(close<37&&full===images.length)return;
    const {motor}=well;
    const inward=close<37||motor.target===1&&motor.phase==='moving'&&well.aboard()||approaching();
    if(inward&&full<images.length){
      // One transfer per frame during an ascent or a return to bed.
      // Prioritise the closest finishes if a visitor moves immediately.
      if(!preparing){
        preparing=true;
        for(let i=full;i<images.length;i++){
          const item=images[i],decode=returnPrint(renderer,item.full);
          if(decode){
            item.wait=3;
            decode.finally(()=>{item.wait=0});
          }
        }
        // The first room frame already has to change the view and shadows.
        if(close<4&&camera.position.distanceToSquared(start)<.16)return;
      }
      const reach=close<14?1+camera.position.distanceTo(start):0;
      const next=images[full];
      // A slow or unavailable decoder cannot delay close inspection.
      if(next.wait>0&&next.distance>reach){next.wait--;return}
      near(images[full++]);
      while(full<images.length&&images[full].distance<reach)near(images[full++]);
    }else if(!inward&&close>44&&full){preparing=false;far(images[--full])}
  };
}
