// Feed proxies.raster from the shipped, quantized leaf surfaces. No
// upstream model or texture downloads are needed for the border meshes.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {decodeGrove} from '../../src/grove/decode.js'
const meshes=await decodeGrove(readFileSync(new URL('../../public/grove/grove.bin',import.meta.url)))
for(const variant of [0,1]){
  const shape=meshes.get('shrub'+variant+'-0')
  const {position:p,normal:n,uv,twig}=shape.attributes
  const data=new Float32Array(p.count*11)
  for(let i=0;i<p.count;i++){
    const code=twig.array[4*i+2]
    data.set([p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),
      uv.getX(i),uv.getY(i),code&7,.48+(code>>3)*1.12/31,twig.getW(i)],i*11)
  }
  writeFileSync(join(process.argv[2],variant+'.v'),data)
  writeFileSync(join(process.argv[2],variant+'.i'),shape.index.array)
}
