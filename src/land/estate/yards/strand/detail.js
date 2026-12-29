import * as T from 'three';

// Limit member-level detail by actual occupancy cells. A single city-wide
// bounding box spans the bridge and would keep all the books, fruit stems
// and canopy hardware visible from every point on both banks. Major
// cladding and all shadow casters keep their distance-only city bounds.
export function details(parts){
 const groups=[];
 const matrix=new T.Matrix4(),bounds=new T.Box3();
 for(const {mesh,level,limit} of parts){
   if(!mesh.instanceMatrix||level<2)continue;
   const cells=new Map(),shape=mesh.geometry;
   const attrs=[mesh.instanceMatrix,mesh.instanceColor,
     ...Object.values(shape.attributes).filter(a=>a.isInstancedBufferAttribute)].filter(Boolean);
   if(!shape.boundingBox)shape.computeBoundingBox();
   const streams=attrs.map(attribute=>({attribute,master:attribute.array.slice()}));
   for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,matrix);
     const e=matrix.elements;
     const key=Math.floor(e[12]/16)*1024+Math.floor(e[14]/16);
     let block=cells.get(key);
     if(!block){
       block={box:new T.Box3(),ranges:[],count:0,active:true};
       cells.set(key,block);
     }
     bounds.copy(shape.boundingBox).applyMatrix4(matrix);
     block.box.union(bounds);
     const range=block.ranges.at(-1);
     if(range&&range[1]===i)range[1]++;
     else block.ranges.push([i,i+1]);
     block.count++;
   }
   for(const block of cells.values())block.box.expandByScalar(1.4);
   groups.push({mesh,cells:[...cells.values()],streams,limit,visible:mesh.count});
 }
 const frustum=new T.Frustum();
 return (camera,quality)=>{
   const scale=[.51,.72,1,1.43][quality];
   const p=camera.position;
   matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth);
   for(const group of groups){
     const {mesh,cells,streams,limit}=group;
     if(!mesh.visible)continue;
     let changed=false,n=0;
     for(const block of cells){
       const d=block.box.distanceToPoint(p);
       const active=d<limit*scale&&(d<5.3||frustum.intersectsBox(block.box));
       if(active!==block.active)changed=true;
       block.active=active;
       if(active)n+=block.count;
     }
     mesh.visible=n>0;
     if(!changed)continue;
     mesh.count=n;
     if(!n)continue;
     for(const {attribute,master} of streams){
       const {itemSize,array}=attribute;
       let i=0;
       for(const block of cells)if(block.active){
         for(const range of block.ranges){
           const start=range[0]*itemSize,end=range[1]*itemSize;
           for(let j=start;j<end;j++)array[i++]=master[j];
         }
       }
       attribute.clearUpdateRanges();
       attribute.addUpdateRange(0,i);
       attribute.needsUpdate=true;
     }
   }
 };
}

