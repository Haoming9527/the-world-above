import {timberAlbedo} from '../home/timber.js';
// Imported only by the local acquisition tool. No offline tracer code is shipped.
import * as T from 'three';
import {surfaceSet,layout} from './layout.js';
import {aperture,DAWN} from '../base/day.js';
import {clamp,HOME} from '../base/space.js';
import {fixtures} from '../../scripts/light/vessels/fixtures.js';
const v=new T.Vector3(),n=new T.Vector3();
function props(rec){
  const mat=rec.mat;
  const base=mat.userData.albedo||mat.color.toArray();
  const diffuse=rec.g.userData?.jointBounds?timberAlbedo(rec.g.userData.jointBounds,base):base;
  const metal=1-mat.metalness;
  let power=mat.userData.bakePower??(mat.emissiveIntensity||0);
  if(mat.name==='lightbar')power=37;
  if(mat.name==='night')power=13;
  if(mat.name==='Cabinet diffuser')power=9;
  const emission=mat.emissive?.toArray().map(a=>a*power)||[0,0,0];
  return {color:diffuse.map(c=>clamp(c*metal,0,1)),emission};
}
function collectors(root){
  const proxies=[];
  const add=(g,p,m,albedo)=>{
    const local=new T.Matrix4().makeTranslation(...p);
    proxies.push({g,local,mat:{metalness:0,userData:{albedo}}});
  };
  // A loose facsimile of the closed door seals the hall.
  const wood=[.23,.14,.067];
  add(new T.BoxGeometry(1.10,2.39,.075),[.23,1.155,4.283],null,wood);
  add(new T.BoxGeometry(.083,2.39,1.01),[-1.074,1.155,3.50],null,wood);
  root.traverse(o=>{
    if(o.userData.bakeProxy&&o.geometry){
      const local=new T.Matrix4().copy(root.matrixWorld).invert().multiply(o.matrixWorld);
      proxies.push({g:o.geometry,local,mat:o.material});
    }
  });
  // Rigid plant faces form a contiguous suffix for the local air solve.
  return [...proxies,...fixtures(root)];
}

export function acquire(root,density=54,area=undefined,proxies=undefined){
  const {records,charts,width,height,hash,vertexCount,pad,count}=area??layout(surfaceSet(root),density);
  const all=[...records,...(proxies??collectors(root))];
  let total=0;
  for(const {g} of all)total+=(g.index?g.index.count:g.attributes.position.count)/3;
  const tri=new Float32Array(total*15),pts=new Float32Array(vertexCount*6);
  const refinements=[];
  let it=0,ip=0,emitters=0;
  const pos=new T.Vector3(),shade=new T.Vector3(),c=[0,0,0];
  for(const rec of all){
    const {g,mat,local,map}=rec;
    const vertices=g.attributes.position,normals=g.attributes.normal,colors=mat.vertexColors?g.attributes.color:null,index=g.index;
    const normalMatrix=new T.Matrix3().getNormalMatrix(local);
    const {color,emission}=props(rec);
    const len=index?index.count:vertices.count;
    if(g.userData?.lmDrape){
      const top=rec.faces?.[4];
      if(!top||top.q[10]<.99999)throw Error('Draped receivers require horizontal lmTop');
      top.drape={first:it/15,count:len/3};
    }
    if(emission[0]+emission[1]+emission[2]>.00001)emitters+=len/3;
    for(let j=0;j<len;j+=3){
      c[0]=c[1]=c[2]=0;
      for(let k=0;k<3;k++){
        const i=index?index.getX(j+k):j+k;
        pos.fromBufferAttribute(vertices,i).applyMatrix4(local).toArray(tri,it);it+=3;
        if(colors){c[0]+=colors.getX(i);c[1]+=colors.getY(i);c[2]+=colors.getZ(i)}
      }
      for(let k=0;k<3;k++)tri[it++]=clamp(color[k]*(colors?c[k]/3:1),0,1);
      for(let k=0;k<3;k++)tri[it++]=emission[k];
    }
    if(rec.start===undefined)continue;
    const start=ip/6;
    for(let i=0;i<vertices.count;i++){
      if(map&&map[2*i]>=0)continue;
      pos.fromBufferAttribute(vertices,i).applyMatrix4(local);
      shade.fromBufferAttribute(normals,i).applyNormalMatrix(normalMatrix);
      if(shade.lengthSq()<.25)shade.set(0,1,0);
      pos.toArray(pts,ip);shade.toArray(pts,ip+3);ip+=6;
    }
    // Small vertex-lit pieces can request extra paths without increasing
    // the size or sampling cost of any neighbouring chart.
    const samples=rec.m?.userData?.lightSamples;
    if(samples!=null&&ip/6>start){
      if(!Number.isSafeInteger(samples)||samples<1)throw Error('Invalid lightSamples');
      refinements.push({start,count:ip/6-start,samples});
    }
  }
  if(ip!==pts.length)throw Error('Mismatched receiver count');
  const suns=[DAWN,7.93,11.8,17.7].map(h=>aperture(h).sub(new T.Vector3(0,HOME+1.6,0)).normalize().toArray());
  const totalPixels=charts.reduce((a,c)=>a+c.w*c.h,0);
  const meta={version:1,width,height,hash,count,vertexCount,emitters,pad,density,total,suns,totalPixels,charts};
  if(refinements.length)meta.refinements=refinements;
  const fixed=all.filter(rec=>rec.fixture);
  if(fixed.length){
    let start=total-fixed.reduce((n,f)=>n+f.fixture.count,0);
    meta.fixtures=fixed.map(({fixture})=>{
      const rec={...fixture,start};
      start+=fixture.count;
      return rec;
    });
  }
  return {meta,tri,pts};
}
