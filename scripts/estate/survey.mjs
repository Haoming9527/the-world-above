import {serviceCut} from '../../src/ways/grading.js';
// Sample the same two height fields as production, without relying on a browser.
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {applyBanks} from '../../src/riparian/grade.js';
import {restoreSoil} from '../../src/quarter/earth.js';
import {sample} from '../../src/land/survey.js';
import {C,L,clamp,mix,smooth} from '../../src/base/space.js';

const path=file=>fileURLToPath(new URL('../../public/'+file,import.meta.url));
const read=file=>readFileSync(path(file));
const net=file=>JSON.parse(read('network/'+file+'.json'));
function elevation(name){
  const png=read('geography/'+name+'.png'),w=png.readUInt32BE(16);
  if(png.readUInt32BE(20)!==w||png[24]!==8||png[25]!==2||png[28]!==0)
    throw Error('Expected square, non-interlaced RGB8 heightfield');
  const image=[],values=new Float32Array(w*w);
  for(let i=8;i<png.length;){
    const n=png.readUInt32BE(i);
    if(png.toString('ascii',i+4,i+8)==='IDAT')image.push(png.subarray(i+8,i+8+n));
    i+=n+12;
  }
  const bytes=inflateSync(Buffer.concat(image));
  function paeth(a,b,c){
    const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);
    return da<=db&&da<=dc?a:db<=dc?b:c;
  }
  const stride=3*w;
  let row=new Uint8Array(stride),above=new Uint8Array(stride);
  for(let i=0,j=0,y=0;y<w;y++){
    const filter=bytes[i++];
    if(filter>4)throw Error('Unknown survey filter');
    for(let x=0;x<stride;x++){
      const a=x<3?0:row[x-3],b=above[x],c=x<3?0:above[x-3];
      row[x]=bytes[i++]+(filter===0?0:filter===1?a:filter===2?b:filter===3?(a+b)>>1:paeth(a,b,c));
    }
    for(let x=0;x<stride;x+=3)values[j++]=(256*row[x]+row[x+1]-128)*.1;
    [row,above]=[above,row];
  }
  return {values,w,n:w-1};
}
// Original building plans use the survey before the river works. Walking
// and cycling use the graded banks installed by the current site.
export function measure({river=false}={}){
  const land=elevation('ground'),quay=elevation('quay');
  if(river){
    quay.stride=quay.w;quay.half=new Uint16Array(quay.w*quay.w);quay.map={};
    applyBanks({quay});
  }
  serviceCut(land);
  restoreSoil(quay);
  const homes=read('geography/homes.bin');
  const excludes=new Set([...net('express').exclude,...net('rim').exclude,...net('bridges').flatMap(b=>b.exclude??[])]);
  function home(i){
    const j=i*8;
    return {id:i,x:homes.readInt16LE(j)*.5,z:homes.readInt16LE(j+2)*.5,
      w:homes[j+4],d:homes[j+5],yaw:-homes[j+6]*Math.PI/256,kind:homes[j+7]};
  }
  function height(x,z){
    const u=Math.max(Math.abs(x),Math.abs(z));
    let fine=0;
    if(u<768){
      fine=sample(quay.values,quay.w,x+768,z+768);
      if(u<=672)return fine;
    }
    let a=x/C+.5;a-=Math.floor(a);
    const h=sample(land.values,land.w,a*land.n,clamp(z/L+.5,0,1)*land.n);
    return u<768?mix(fine,h,smooth(672,768,u)):h;
  }
  return {home,height,homeCount:homes.length/8,excludes};
}


