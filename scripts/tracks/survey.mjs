// Node counterpart of the terrain reader. The shipped two height rasters
// are 8-bit RGB PNG files. They store the numerical height in R and G.
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { sample } from '../../src/land/survey.js';
import { C,L,mod,clamp,mix,smooth } from '../../src/base/space.js';

export const source=name=>readFileSync(new URL('../../public/'+name,import.meta.url));
export const json=name=>JSON.parse(source('network/'+name+'.json'));
function heightImage(name) {
  const data=source('geography/'+name+'.png');
  const w=data.readUInt32BE(16),h=data.readUInt32BE(20);
  if (data[24]!==8||data[25]!==2||data[28]!==0||h!==w) throw Error('Expected a square RGB raster');
  const arr=[];
  for (let i=8;i<data.length;) {
    const n=data.readUInt32BE(i);
    if (data.toString('ascii',i+4,i+8)==='IDAT') arr.push(data.subarray(i+8,i+8+n));
    i+=n+12;
  }
  const raw=inflateSync(Buffer.concat(arr)), size=w*3;
  const values=new Float32Array(w*h), line=new Uint8Array(size), prev=new Uint8Array(size);
  const paeth=(a,b,c)=>{
    const s=a+b-c,da=Math.abs(s-a),db=Math.abs(s-b),dc=Math.abs(s-c);
    return da<=db && da<=dc?a:db<=dc?b:c;
  };
  for(let y=0,k=0,j=0;y<h;y++) {
    const type=raw[k++];
    for(let x=0;x<size;x++) {
      const a=x>=3?line[x-3]:0,b=prev[x],c=x>=3?prev[x-3]:0;
      line[x]=raw[k++]+(type===0?0:type===1?a:type===2?b:type===3?(a+b)>>1:paeth(a,b,c));
    }
    for(let x=0;x<size;x+=3) values[j++]=(line[x]*256+line[x+1]-128)*.1;
    prev.set(line);
  }
  return {values,w,n:w-1};
}

export function survey() {
  const quay=heightImage('quay'),land=heightImage('ground');
  return {height(s,z) {
    const u=Math.max(Math.abs(s),Math.abs(z));
    const a=u>=768?0:sample(quay.values,quay.w,s+768,z+768);
    if(u<=672)return a;
    const b=sample(land.values,land.w,mod(s/C+.5,1)*land.n,clamp(z/L+.5,0,1)*land.n);
    return u>=768?b:mix(a,b,smooth(672,768,u));
  }};
}
