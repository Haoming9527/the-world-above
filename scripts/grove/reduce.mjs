// Reduce a closed isosurface in normalized position space before atlas baking.
import {MeshoptSimplifier} from 'meshoptimizer'
import {readFileSync,writeFileSync} from 'node:fs'
await MeshoptSimplifier.ready
const src=Uint8Array.from(readFileSync(0)).buffer
const [n,k]=new Uint32Array(src,0,2)
const positions=new Float32Array(src,8,3*n)
const tris=new Uint32Array(src,8+12*n)
const [ids]=MeshoptSimplifier.simplify(tris,positions,3,k*3,.025,['RegularizeLight'])
writeFileSync(1,Buffer.from(ids.buffer,ids.byteOffset,ids.byteLength))

