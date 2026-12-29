// Geometry and solar schedule for nap.py. The same assembly is also
// used by check-rugs.mjs so a moved chair cannot silently leave a mark.
import * as T from 'three';
import {writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildChair,buildTable} from '../../../src/breakfast/furniture.js';
import {combine} from '../../../src/breakfast/workshop.js';
import {fabrics} from '../../../src/home/loom.js';
import {bearings,dress} from '../../../src/home/rug-shell.js';
import {castEdge,ends} from '../../../src/home/tassel.js';
import {tint} from '../../../src/home/twill.js';
import {atlas} from '../../../src/home/nap.js';
import {lightRig} from '../../../src/base/day.js';

export function samples(){
  const mats=Object.fromEntries(['ash','oak','cloth','stitches'].map(name=>[name,new T.MeshStandardMaterial({name})]));
  const table=combine(buildTable(mats)),chair=combine(buildChair(mats));
  table.rotation.y=-.255;table.position.set(1.32,.0095,-1.11);
  chair.rotation.y=-.75;chair.position.set(2.336,.0095,-2.2);
  const root=new T.Group();
  root.add(table,chair);
  return fabrics.map((config,i)=>{
    const rug=new T.Group();
    rug.rotation.y=config.yaw;
    rug.position.set(config.x,0,config.z);
    root.add(rug);
    root.updateMatrixWorld(true);
    const feet=i===0?bearings(rug,{table,chair}):[];
    const shape=dress(config,feet);
    const core=shape.geo,edge=castEdge(shape,config,tint(config));
    const tracks=[];
    const cords=ends(shape,config,thread=>tracks.push(thread));
    return {config,feet,shape,core,edge,cords,tracks,table,chair,rug};
  });
}

function schedule(){
  const optical=lightRig();
  const sun=optical.uniforms.uSun.value;
  return Array.from({length:(atlas.angles-1)*4+1},(_,i)=>{
    const [low,high]=[6.3,12];
    let t=low,u=high;
    const aim=atlas.first+(atlas.last-atlas.first)*i/(4*(atlas.angles-1));
    for(let k=0;k<24;k++){
      const h=.5*(t+u);
      optical.set(h);
      if(-sun.z/sun.y>aim)t=h;else u=h;
    }
    return [-sun.x/sun.y,-sun.z/sun.y];
  });
}

function emit(dir){
  const data={atlas,light:schedule(),rugs:[]};
  for(const {config,core,edge,cords} of samples()){
    for(const [part,g] of Object.entries({core,edge,cords})){
      const triangles=g.toNonIndexed().attributes.position.array;
      writeFileSync(join(dir,config.body+'-'+part+'.bin'),Buffer.from(triangles.buffer));
    }
    const {body,w,h,yaw}=config;
    data.rugs.push({body,w,h,yaw});
  }
  writeFileSync(join(dir,'marks.json'),JSON.stringify(data));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)emit(resolve(process.argv[2]));
