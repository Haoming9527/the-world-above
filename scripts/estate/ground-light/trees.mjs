import {GROVE} from '../../../src/grove/index.js';
import {decodeGrove} from '../../../src/grove/decode.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {skyCover} from '../../../src/land/estate/diffuse.js';
writeFileSync(process.argv[2]+'/profiles.json',JSON.stringify(skyCover));
const meshes=await decodeGrove(readFileSync(new URL('../../../public/grove/grove.bin',import.meta.url)));
for(const [name,g]of meshes)if(name.endsWith('-0')){
  const id=name.slice(0,-3),spec=GROVE[id];
  if(!spec.trunk)continue;
  const {position:p,uv,twig}=g.attributes,faces=g.index.array;
  const out=new Float32Array(3+faces.length*5);out[0]=spec.radius;out[1]=spec.trunk;out[2]=faces.length/3;
  let j=3;
  for(let n=0;n<faces.length;n+=3){
    for(let k=0;k<3;k++){
      const i=faces[n+k];
      out[j+k*3]=p.getX(i);out[j+k*3+1]=p.getY(i);out[j+k*3+2]=p.getZ(i);
      const leaf=(twig.array[4*i+2]&7)>=4;
      out[j+9+k]=leaf?uv.getX(i):-1;
      out[j+12+k]=leaf?uv.getY(i):0;
    }
    j+=15;
  }
  writeFileSync(process.argv[2]+'/'+name+'.bin',out);
}
