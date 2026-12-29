import * as T from 'three';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import {createBath} from '../../src/bath/index.js';
import {Barriers} from '../../src/controls/physics.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {finishes} from '../../src/home/shell.js';
import {acquire} from '../../src/light/export.js';

export function model(){
  const urls=new Set();
  const loader={load:url=>{urls.add(url);return new T.Texture()}};
  const surface=createSurfaces(loader);
  const barriers=new Barriers();
  const {room,mirror}=createBath({surface,loader},finishes(surface),barriers);
  return {room,mirror,barriers,urls};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const out=process.argv[2];
  const {room}=model();
  room.position.y=54;
  const {tri,pts,meta}=acquire(room,+process.argv[3]||55);
  await mkdir(out,{recursive:true});
  await writeFile(out+'/meta.json',JSON.stringify(meta));
  await writeFile(out+'/tri.bin',tri);
  await writeFile(out+'/pts.bin',pts);
  console.log(meta.hash,meta.vertexCount,meta.totalPixels);
}
