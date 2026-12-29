import {delivery} from './delivery.js';
import {cart} from './cart.js';
import {recycle,parcel} from './service.js';
import {fountain,valve} from './fountain.js';
import {bench,bollard,cafe} from './seats.js';
import * as T from 'three';
import {yieldTask} from '../cycles/assembly.js';
import {Shop} from './shop.js';
import {stand,parcelOnRack,silhouette,distantDock} from './cycles.js';

export const forms={
  stand,load:parcelOnRack,bench,bollard,cafe,fountain,valve,recycle,parcel,cart,
  freight:g=>delivery(g),harvest:g=>delivery(g,true),
  market:g=>silhouette(g,false),courier:g=>silhouette(g,true),dock:distantDock
};
export const levels=name=>['market','courier','dock'].includes(name)?[2]:[0,1,2];

export function construct(name,level){
  const g=new Shop(level);
  forms[name](g);
  return g.finish();
}

const surfacesCache=new WeakMap(),shadeCache=new WeakMap();
function surfaces({loader,compact}){
  if(surfacesCache.has(loader))return surfacesCache.get(loader);
  const map=name=>{
    const image=loader.load('/civic/'+name+'.webp');
    image.colorSpace=name==='c'?T.SRGBColorSpace:T.NoColorSpace;
    image.anisotropy=compact?2:4;
    image.name='Aster Works · '+name;
    return image;
  };
  const packed=map('rm');
  const mat=new T.MeshStandardMaterial({
    name:'Aster Works · street furniture',
    map:map('c'),normalMap:map('n'),normalScale:new T.Vector2(.84,.84),vertexColors:true,
    metalness:1,roughness:1,metalnessMap:packed,roughnessMap:packed
  });
  mat.userData.albedo=[.194,.155,.132];
  // A single draw per assembled model. Alpha is a dye-coverage mask on
  // powder coat or canvas. It must never tint the bare metal and labels.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR_ALPHA)
        vColor=vec4(color.rgb*mix(vec3(1.),instanceColor.rgb,color.a),1.);
      #else
        #include <color_vertex>
        #ifdef USE_COLOR_ALPHA
          vColor.a=1.;
        #endif
      #endif
    `);
  };
  mat.customProgramCacheKey=()=>'street-coat-1';
  surfacesCache.set(loader,mat);
  return mat;
}

export function decodeShade(buffer){
  const bytes=ArrayBuffer.isView(buffer)?new Uint8Array(buffer.buffer,buffer.byteOffset,buffer.byteLength):new Uint8Array(buffer);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const length=view.getUint16(0,true);
  const entries=JSON.parse(new TextDecoder().decode(bytes.subarray(2,length+2)));
  const output=new Map();
  let offset=length+2;
  for(const [key,n] of entries){
    output.set(key,bytes.subarray(offset,offset+n));
    offset+=n;
  }
  if(bytes.byteLength!==offset)throw new Error('Invalid street furniture lighting cache.');
  return output;
}

function colour(model,raw){
  const {geometry,tint,palette}=model,n=palette.length;
  const values=new Uint16Array(n*4);
  const {position:p,normal}=geometry.attributes;
  for(let i=0;i<n;i++){
    const occlusion=raw?raw[i]/255:1,y=p.getY(i);
    // Kerb spray reaches the base and the underside of low horizontal lips.
    // Bare feet do not gradually fade to black against the pavement.
    const spray=.148*Math.exp(-Math.max(0,y-.016)*16)*(.7-.3*normal.getY(i));
    for(let j=0;j<3;j++){
      const soil=j===0?.156:j===1?.107:.067;
      const v=(tint[3*i+j]*(1-spray)+soil*spray)*occlusion;
      values[4*i+j]=Math.min(65535,Math.round(65535*v));
    }
    values[4*i+3]=palette[i]*257;
  }
  // Trim builder capacities once. Every placement shares these typed arrays.
  for(const a of [...Object.values(geometry.attributes),geometry.index])
    if(a.array.byteLength*1.23<a.array.buffer.byteLength)a.array=a.array.slice();
  geometry.setAttribute('color',new T.BufferAttribute(values,4,true));
  return geometry;
}

export async function catalogue(depot,names){
  const material=surfaces(depot);
  if(!shadeCache.has(depot.loader)){
    const light=typeof document==='undefined'||depot.civicOcclusion!==undefined?
      depot.civicOcclusion:new T.FileLoader(depot.manager||depot.loader.manager)
        .setResponseType('arraybuffer').loadAsync('/civic/indirect.bin');
    shadeCache.set(depot.loader,Promise.resolve(light).then(data=>data?decodeShade(data):null));
  }
  const library={};
  let start=performance.now();
  const jobs=[];
  for(const name of names){
    library[name]=[];
    for(const level of levels(name)){
      const key=name+level,source=construct(name,level);
      jobs.push({name,level,key,source});
      if(performance.now()-start>4){await yieldTask();start=performance.now();}
    }
  }
  const cache=await shadeCache.get(depot.loader);
  for(const {name,level,key,source} of jobs){
    const raw=cache?.get(key),ok=raw?.length===source.palette.length;
    if(cache&&!ok)console.warn('Regenerate civic lighting with scripts/civic/bake.mjs for '+key);
    library[name][level]={material,geometry:colour(source,ok?raw:null),ranges:source.ranges};
    if(performance.now()-start>4){await yieldTask();start=performance.now();}
  }
  return library;
}
