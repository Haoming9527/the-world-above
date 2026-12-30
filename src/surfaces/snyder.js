import {SRGBColorSpace} from 'three';

// The notebook and the framed print use the same reproduction. Share its
// complete mip chain while keeping the board and page finishes independent.
const prints=new WeakMap();
export function snyderPrint(loader,compact){
  let cache=prints.get(loader);
  if(!cache){cache=new Map();prints.set(loader,cache)}
  const path=compact?'/breakfast/compact/snyder.webp':'/breakfast/snyder.jpg';
  if(!cache.has(path)){
    const map=loader.load(path);
    map.name='Quay • snyder.jpg';
    map.colorSpace=SRGBColorSpace;
    map.anisotropy=compact?4:8;
    cache.set(path,map);
  }
  return cache.get(path);
}
