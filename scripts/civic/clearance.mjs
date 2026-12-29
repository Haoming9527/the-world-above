/** Measurements on final emitted triangles in local metres. */
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {assemble} from '../../src/cycles/assembly.js';
import {construct} from '../../src/civic/models.js';
import {pathToFileURL} from 'node:url';

const identity=new T.Matrix4();
const tree=g=>g.boundsTree??=new MeshBVH(g,{verbose:false,indirect:true});

export function component(source,test){
  const {geometry:g,ranges}=source;
  const out=new T.BufferGeometry();
  let cursor=0,base=0;
  const points=[],faces=[];
  for(const [i,[name,start]] of ranges.entries()){
    const end=ranges[i+1]?.[1]??g.attributes.position.count;
    const wanted=typeof test==='string'?name===test:test.test(name);
    if(wanted){
      const p=g.attributes.position.array;
      for(let k=3*start;k<3*end;k++)points.push(p[k]);
    }
    while(cursor<g.index.count&&g.index.array[cursor]<end){
      if(wanted)faces.push(base+g.index.array[cursor]-start);
      cursor++;
    }
    if(wanted)base+=end-start;
  }
  if(!points.length||!faces.length)throw new Error('No faces selected for '+test);
  out.setAttribute('position',new T.Float32BufferAttribute(points,3));out.setIndex(faces);
  out.computeBoundingBox();
  return out;
}

export function distance(a,b,m=identity){
  tree(b);
  return tree(a).closestPointToGeometry(b,m,{},{},1e-8).distance;
}

export function bikeGaps(level=0){
  const bike=assemble('courier',level),mount=construct('stand',level),carrier=construct('load',level);
  const gaps={};
  const measure=(key,a,b)=>gaps[key]=Number((distance(a,b)*1000).toFixed(3));
  for(const name of ['rear triangle','crank shell','rear tyre','rear fender','drive belt','sprockets','pedals'])
    if(bike.ranges.some(([s])=>s===name))measure(name,mount.geometry,component(bike,name));
  measure('cargo support',carrier.geometry,component(bike,'rear carrier'));
  measure('bag clearance',carrier.geometry,component(bike,'waxed pannier'));
  measure('bridge join',component(mount,'bridge'),component(mount,'hinge'));
  for(const side of [-1,1]){
    measure('pivot '+side,component(mount,'hinge'),component(mount,'blade '+side));
    measure('sole '+side,component(mount,'shoe '+side),component(mount,'blade '+side));
  }
  return gaps;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.table([0,1,2].map(bikeGaps));
