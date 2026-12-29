// Read the saddle against the original Aster mesh, including the actual
// crown, tensioned central channel and bevels. Units are metres.
import {assemble} from '../../src/cycles/assembly.js';
import {BB} from '../../src/cycles/drive.js';

export function seatProfile(){
  const {geometry,ranges}=assemble('market',0);
  const i=ranges.findIndex(r=>r[0]==='leather sling');
  const from=ranges[i][1],to=ranges[i+1][1];
  const vertices=geometry.attributes.position.array;
  const triangles=[];
  const indices=geometry.index.array;
  for(let j=0;j<indices.length;j+=3){
    if(indices[j]<from||indices[j]>=to)continue;
    for(let u=j;u<j+3;u++){
      const k=3*indices[u];
      triangles.push(vertices[k],vertices[k+1],vertices[k+2]);
    }
  }
  return {triangles,bb:BB};
}
if(process.argv[2]==='--float32'){
  const seat=seatProfile();
  process.stdout.write(Buffer.from(new Float32Array([...seat.bb,...seat.triangles]).buffer));
}
