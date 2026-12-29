import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {MeshoptEncoder} from 'meshoptimizer';
const [tmp,path]=process.argv.slice(2);
const info=readFileSync(join(tmp,'header.json'));
const raw=readFileSync(join(tmp,'raw.bin'));
await MeshoptEncoder.ready;
const packed=MeshoptEncoder.encodeVertexBuffer(new Uint8Array(raw),raw.length/8,8);
const prefix=Buffer.alloc(12);
prefix.write('FLX1');
prefix.writeUInt32LE(info.length,4);
prefix.writeUInt32LE(raw.length,8);
writeFileSync(path,Buffer.concat([prefix,info,packed]));
console.log(path,12+info.length+packed.byteLength,'bytes');

