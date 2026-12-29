import {BufferGeometry,Float32BufferAttribute,InstancedMesh} from 'three';

// A drawn 46 mm brass tube passes continuously around two bends of 70 mm
// centreline radius. The normals follow the sweep across the tangent points.
// Both open ends sit inside a compression sleeve on a straight section.
export function returnTube(upper,lower){
  const radius=.023,r=.07,pitch=.319,reach=.245;
  const sides=16,arcs=10;
  const position=[],normal=[],index=[];
  const row=(y,z,angle)=>{
    const cy=Math.cos(angle),sz=Math.sin(angle);
    const first=position.length/3;
    for(let i=0;i<sides;i++){
      const theta=2*Math.PI*i/sides;
      const a=Math.cos(theta),b=Math.sin(theta);
      position.push(radius*a,y+radius*b*cy,z+radius*b*sz);
      normal.push(a,b*cy,b*sz);
      if(!first)continue;
      const j=first+i,k=first+(i+1)%sides;
      index.push(j-sides,k-sides,j,j,k-sides,k);
    }
  };
  row(upper,reach,0);
  for(let k=0;k<=arcs;k++){
    const theta=k*(.5*Math.PI)/arcs;
    row(upper+r*(Math.cos(theta)-1),pitch+r*Math.sin(theta),theta);
  }
  for(let k=0;k<=arcs;k++){
    const theta=(1+k/arcs)*.5*Math.PI;
    row(lower+r*(Math.cos(theta)+1),pitch+r*Math.sin(theta),theta);
  }
  row(lower,reach,Math.PI);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(position,3));
  g.setAttribute('normal',new Float32BufferAttribute(normal,3));
  g.setIndex(index);
  return g;
}

const streams=new WeakMap();
export function brassBend(K,finish,x,end,high,low){
  let mesh=streams.get(K);
  if(!mesh){
    // One geometric stream for both ends of two handrails on four stairs.
    mesh=new InstancedMesh(returnTube(high,low),finish.clone(),16);
    mesh.name='Tamarind • handrail returns';
    mesh.receiveShadow=mesh.castShadow=true;
    mesh.matrixAutoUpdate=false;
    mesh.count=0;
    streams.set(K,mesh);
    // Include the single bespoke profile in the same detail and shadow
    // culling passes as the adjoining straight rails.
    K.group.add(mesh);K.stock.push(mesh);
    K.parts.push({mesh,level:3,limit:115});
  }
  if(mesh.count>=mesh.instanceMatrix.count)throw Error('Additional staircase beyond survey');
  mesh.setMatrixAt(mesh.count++,K.at(x,0,0,end<0?Math.PI:0).mat);
  mesh.computeBoundingBox();mesh.computeBoundingSphere();
}
