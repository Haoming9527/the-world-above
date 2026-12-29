import {SRGBColorSpace,NoColorSpace,RepeatWrapping} from 'three';

// The apartment and two shops use these same immutable finishes, down
// to the physical repeat and sampler settings. Keep separate materials
// and a single set of maps per loader and asset profile.
const sheets=new WeakMap();
function repeat(loader,compact,id,pitch,colour=false){
  let cache=sheets.get(loader);
  if(!cache){cache=new Map();sheets.set(loader,cache)}
  const anisotropy=compact?4:8,key=id+'/'+anisotropy;
  if(cache.has(key))return cache.get(key);
  const texture=loader.load(id+'.webp');
  texture.name=id;
  texture.colorSpace=colour?SRGBColorSpace:NoColorSpace;
  texture.anisotropy=anisotropy;
  texture.wrapS=texture.wrapT=RepeatWrapping;
  texture.repeat.setScalar(1/pitch);
  texture.updateMatrix();
  cache.set(key,texture);
  return texture;
}
export function ashGlaze(loader,compact){
  return {
    map:repeat(loader,compact,'/library/ash',.2816,true),
    normalMap:repeat(loader,compact,'/library/relief',.2816)
  };
}
export function copperSheet(loader,compact){
  const metal=repeat(loader,compact,'/cafe/copper-rm',.541);
  return {
    map:repeat(loader,compact,'/cafe/copper',.541,true),
    normalMap:repeat(loader,compact,'/cafe/copper-n',.541),
    roughnessMap:metal,metalnessMap:metal
  };
}
