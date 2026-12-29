import * as T from 'three';

// Separate floor and sidewall transport for the two seat layouts. Rotation
// of a wheel must never turn a precomputed contact shadow with its tread.
export function samples(parts){
  const set=[];
  for(const item of parts){
    if(item.glass||item.level>0||item.key==='wheel'||item.key==='truck')continue;
    const key=item.key;
    if(!['local','straps','loop'].includes(key))set.push({item,line:'express'});
    if(['body','local','straps','loop'].includes(key))set.push({item,line:'local'});
  }
  return set;
}
export function stamp(set){
  // Tolerate minor cross-platform transcendental rounding. The hash sees
  // reordered vertices, changed coatings and displacements above a millimetre.
  let hash=0x41535204;
  for(const {item,line} of set){
    const {position,coat,dye}=item.geo.attributes;
    hash=Math.imul(hash^line.length^position.count,16777619);
    for(let i=0;i<position.count;i++){
      hash=Math.imul(hash^Math.round(position.getX(i)*1e3),16777619);
      hash=Math.imul(hash^Math.round(position.getY(i)*1e3),16777619);
      hash=Math.imul(hash^Math.round(position.getZ(i)*1e3),16777619);
      hash=Math.imul(hash^coat.array[i*4+2]^dye.array[i*4],16777619);
    }
  }
  return hash>>>0;
}
export const packet=5;
export function installTransfer(parts,bytes){
  const set=samples(parts);
  const header=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(header.getUint32(0,true)!==stamp(set))throw Error('Aster transport needs a re-bake');
  let offset=4;
  for(const {item,line} of set){
    const geo=item.geo,n=geo.attributes.position.count;
    const coat=new Uint8Array(n*4),solar=new Uint8Array(n);
    for(let i=0;i<n;i++){
      const p=offset+i*packet;
      coat[i*4]=bytes[p];coat[i*4+1]=bytes[p+1];
      coat[i*4+2]=bytes[p+2];coat[i*4+3]=bytes[p+3];solar[i]=bytes[p+4];
    }
    const sh=new T.Uint8BufferAttribute(coat,4,true);
    if(line==='local'&&geo.hasAttribute('room'))geo.setAttribute('rim',sh);
    else{
      geo.setAttribute('room',sh);geo.setAttribute('rim',sh);
      geo.setAttribute('solar',new T.Uint8BufferAttribute(solar,1,true));
    }
    offset+=n*packet;
  }
  if(offset!==bytes.length)throw Error('Incomplete Aster lighting packet');
}
