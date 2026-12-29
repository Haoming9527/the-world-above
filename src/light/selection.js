import {DynamicDrawUsage,Frustum,InstancedMesh,Matrix4,Scene} from 'three';

// Long, shallow projections defeat a sphere around a citywide batch.
// Use axis-aligned bounds per instance, grouped in constructor order.
// The shadow meshes are read-only. Only the outer, selected stream is
// rewritten as the sun, the caster layout or the LOD changes.
const span=32;
const tmp=new Matrix4();
const first=(i,n)=>(n+i)*6;

function boundaries(mesh,d){
  const n=mesh.count,blocks=Math.ceil(n/span);
  if(d&&n>d.index.length){d.subset?.dispose();d=null}
  if(!d)d={
    bounds:new Float32Array((blocks+1+n)*6),index:new Uint32Array(n),
    matrix:new Matrix4(),version:-1,subset:null
  };
  const geometry=mesh.geometry;
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const x=(min.x+max.x)*.5,y=(min.y+max.y)*.5,z=(min.z+max.z)*.5;
  const a=(max.x-min.x)*.5,b=(max.y-min.y)*.5,c=(max.z-min.z)*.5;
  const margin=.047+mesh.userData.castMargin;
  const data=d.bounds;
  function begin(o){
    data[o]=data[o+1]=data[o+2]=Infinity;
    data[o+3]=data[o+4]=data[o+5]=-Infinity;
  }
  function extend(o,k){
    for(let j=0;j<3;j++){
      data[o+j]=Math.min(data[o+j],data[k+j]);
      data[o+j+3]=Math.max(data[o+j+3],data[k+j+3]);
    }
  }
  const head=first(blocks,n);
  begin(head);
  for(let i=0;i<n;i++){
    const off=6*i,g=first(i>>5,n);
    if(i%span===0)begin(g);
    mesh.getMatrixAt(i,tmp);tmp.premultiply(mesh.matrixWorld);
    const m=tmp.elements;
    for(let j=0;j<3;j++){
      const u=m[j],v=m[4+j],w=m[8+j];
      const centre=m[12+j]+x*u+y*v+z*w;
      const radius=Math.abs(u)*a+Math.abs(v)*b+Math.abs(w)*c+margin;
      data[off+j]=centre-radius;
      data[off+3+j]=centre+radius;
    }
    extend(g,off);
    if((i+1)%span===0||i+1===n)extend(head,g);
  }
  d.top=head;d.matrix.copy(mesh.matrixWorld);d.version=mesh.instanceMatrix.version;
  d.geometry=geometry;d.attribute=mesh.instanceMatrix;d.count=n;d.valid=false;
  return d;
}

function intersects(planes,b,i){
  for(let j=0;j<6;j++){
    const p=planes[j],{x,y,z}=p.normal;
    if(b[i+(x<0?0:3)]*x+b[i+(y<0?1:4)]*y+b[i+(z<0?2:5)]*z+p.constant<0)return false;
  }
  return true;
}

function select(mesh,d,planes,stats){
  const {bounds:b,index}=d,n=mesh.count;
  if(!intersects(planes,b,d.top))return null;
  let changed=!d.valid,count=0;
  for(let i=0;i<n;i+=span){
    if(!intersects(planes,b,first(i>>5,n)))continue;
    const end=Math.min(i+span,n);
    for(let j=i;j<end;j++)if(intersects(planes,b,j*6)){
      if(index[count]!==j){changed=true;index[count]=j}
      count++;
    }
  }
  if(!count)return null;
  if(count===n){d.valid=false;return mesh}
  let part=d.subset;
  if(!part||part.instanceMatrix.count<count||part.geometry!==mesh.geometry){
    part?.dispose();
    part=d.subset=new InstancedMesh(mesh.geometry,mesh.material,index.length);
    part.instanceMatrix.setUsage(DynamicDrawUsage);
    part.frustumCulled=part.matrixAutoUpdate=part.matrixWorldAutoUpdate=false;
    changed=true;
  }
  // Three orders depth draws by the original batch's sphere centre.
  // Preserve that ordering for overlapping submissions and depth ties.
  part.boundingSphere=mesh.boundingSphere;
  part.renderOrder=mesh.renderOrder;
  part.material=mesh.material;
  part.matrixWorld.copy(mesh.matrixWorld);
  if(changed||part.count!==count){
    const src=mesh.instanceMatrix.array,dst=part.instanceMatrix;
    for(let i=0;i<count;i++){
      const k=index[i]*16;
      for(let j=0;j<16;j++)dst.array[16*i+j]=src[k+j];
    }
    dst.clearUpdateRanges();
    dst.addUpdateRange(0,16*count);
    dst.needsUpdate=true;
    part.count=count;
    stats.uploads+=count;
    d.valid=true;
  }
  return part;
}

// The first two shadow passes have already brought the world matrices up
// to date. This secondary scene borrows their draw objects without changing
// their scene graph, parentage or attributes for the following camera.
export function narrowPass(){
  const layer=new Scene(),frustum=new Frustum(),clip=new Matrix4();
  layer.matrixWorldAutoUpdate=false;
  const groups=new WeakMap();
  const stats={groups:0,before:0,after:0,uploads:0};
  function reduce(source,camera){
    layer.children.length=0;
    layer.background=source.background;
    stats.groups=stats.before=stats.after=stats.uploads=0;
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
    for(const mesh of source.children){
      if(!mesh.visible)continue;
      const margin=mesh.userData.castMargin;
      if(margin===undefined||!mesh.isInstancedMesh||mesh.instanceColor||mesh.count<3||mesh.geometry.isInstancedBufferGeometry){
        layer.children.push(mesh);continue;
      }
      if(mesh.frustumCulled&&!frustum.intersectsObject(mesh))continue;
      let d=groups.get(mesh);
      if(!d||d.version!==mesh.instanceMatrix.version||d.count!==mesh.count||
          d.attribute!==mesh.instanceMatrix||d.geometry!==mesh.geometry||!d.matrix.equals(mesh.matrixWorld)){
        d=boundaries(mesh,d);groups.set(mesh,d);
      }
      stats.before+=mesh.count;stats.groups++;
      const part=select(mesh,d,frustum.planes,stats);
      if(part){
        stats.after+=part.count;
        layer.children.push(part);
      }
    }
    return layer;
  }
  return {reduce,stats};
}

