import {Vector3,DynamicDrawUsage} from 'three';

const exchange=(attribute,i,j)=>{
  const a=attribute.array,size=attribute.itemSize,b=i*size,c=j*size;
  for(let k=0;k<size;k++){
    const old=a[b+k];a[b+k]=a[c+k];a[c+k]=old;
  }
};

// Public works normally fill one city block. A bridge can be over 400 m
// long. Repartition just the small fittings in place, carrying their UV
// origin, surface finish and colour along with each matrix. The retained
// prefix works for the eye, solar map and off-axis reflections alike.
export function fittingReach(k,firstLevel=3){
  const sections=k.parts.filter(part=>part.level>=firstLevel&&part.mesh.isInstancedMesh).map(({mesh,limit})=>{
    const attrs=[mesh.instanceMatrix,mesh.instanceColor,mesh.geometry.getAttribute('panelFinish'),mesh.geometry.getAttribute('houseChart')].filter(Boolean);
    for(const attr of attrs)attr.setUsage(DynamicDrawUsage);
    return {mesh,limit,attrs};
  });
  const last=new Vector3(1e8,0,0);
  let previous=-1;
  return (camera,tier)=>{
    const p=camera.position,scale=[.51,.72,1,1.43][tier];
    const changed=tier!==previous||last.distanceToSquared(p)>2.1;
    for(const {mesh,limit,attrs} of sections){
      if(!mesh.visible)continue;
      const a=mesh.instanceMatrix.array;
      if(changed){
        const radius=(limit*scale+1.03)**2;
        let n=0,first=mesh.count;
        for(let j=0;j<mesh.instanceMatrix.count;j++){
          const i=16*j;
          const d=(p.x-a[i+12])**2+(p.y-a[i+13])**2+(p.z-a[i+14])**2;
          if(d>radius)continue;
          if(j!==n){
            for(const attr of attrs)exchange(attr,n,j);
            first=Math.min(first,n);
          }
          n++;
        }
        if(first<n){
          for(const attr of attrs){
            // Another camera can make a batch visible after the player has
            // moved. Coalesce any not-yet-uploaded ranges into one suffix.
            let start=first*attr.itemSize;
            for(const range of attr.updateRanges)start=Math.min(range.start,start);
            attr.clearUpdateRanges();attr.addUpdateRange(start,n*attr.itemSize-start);
            attr.needsUpdate=true;
          }
        }
        mesh.count=n;
      }
      if(!mesh.count)mesh.visible=false;
    }
    if(changed){last.copy(p);previous=tier}
  };
}
