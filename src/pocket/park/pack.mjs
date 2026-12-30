// node src/pocket/park/pack.mjs (run after updating the Grove nursery).
// Extract just the trained avenues from Grove. No runtime mesh decoder or gzip
// workspace required on the phone. Vertex channels carry the original bake.
import fs from 'node:fs'
import {decodeGrove} from '../../grove/decode.js'
const paths=['plane2-1','plane2-2','plane3-2','pear2-1','pear2-2','grass0-2','shrub0-2']
const all=await decodeGrove(fs.readFileSync('public/grove/grove.bin'))
const output=[]
for(const key of paths){
  const g=all.get(key),{position,uv,normal,twig}=g.attributes
  const n=position.count
  const packed=new Int16Array(n*5)
  const colour=new Uint8Array(n*3)
  for(let i=0;i<n;i++){
    const wood=(twig.array[4*i+2]&7)<4
    const strength=(.42+twig.getW(i)*.58)*(.48+(twig.array[4*i+2]>>3)*1.12/31)
    for(let j=0;j<3;j++){
      packed[5*i+j]=Math.round(1800*position.array[3*i+j])
      colour[3*i+j]=Math.min(255,Math.round(strength*(wood?[75,52,36][j]:239)))
    }
    packed[5*i+3]=wood?-32000:Math.round(32000*uv.getX(i))
    packed[5*i+4]=Math.round(32000*(wood?0:uv.getY(i)))
  }
  const header=new Uint16Array([n,g.index.count])
  for(const data of [header,packed,normal.array,colour,g.index.array])output.push(Buffer.from(data.buffer,data.byteOffset,data.byteLength))
}
fs.writeFileSync('public/pocket/park/avenue.bin',Buffer.concat(output))
