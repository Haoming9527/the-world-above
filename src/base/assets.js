import {loadBinary} from './binary.js';
import {plates} from './loader.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createSurfaces} from '../surfaces/index.js';

export function assets(progress=()=>{},compact=false,renderer,parallel=0){
  const manager=new T.LoadingManager();
  let entries=0,done=0;
  const failures=[];
  const waiters=[];
  manager.onStart=(url,completed,total)=>{entries=total;done=completed};
  manager.onProgress=(url,completed,total)=>{
    entries=total;done=completed;progress(completed,total);
  };
  manager.onError=url=>{failures.push(url);console.error('Missing asset',url)};
  manager.onLoad=()=>{for(const r of waiters.splice(0))r()};
  const loader=plates(manager,compact,renderer);
  loader.parallel=parallel;
  const gltf=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  return {
    compact,manager,loader,failures,surface:createSurfaces(loader,{compact}),
    async loadGLB(path){
      const base=T.LoaderUtils.extractUrlBase(path);
      const model=await loadBinary(manager,path,bytes=>gltf.parseAsync(bytes,base));
      return model.scene;
    },
    async ready(){
      if(entries>done)await new Promise(r=>waiters.push(r));
      if(failures.length)throw Error('Could not load '+failures.join(', '));
    }
  };
}
