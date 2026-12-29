import * as T from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

// One fixed pattern, three jointly relaxed states. Positions use ~40 micron
// steps in the track direction and ~33 microns through the aperture.
export function cutPanels(bytes){
  const header=new DataView(bytes),n=header.getUint32(4,true);
  if(header.getUint32(0)!==0x464c5831)throw Error('Unexpected flax file');
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,12,n)));
  const raw=new Uint8Array(header.getUint32(8,true));
  MeshoptDecoder.decodeVertexBuffer(raw,raw.length/8,8,new Uint8Array(bytes,12+n));
  const data=new DataView(raw.buffer);
  const {anchor,track,step,v,top}=meta,rows=v.length;
  let offset=0;
  return meta.panels.map(({side,hooks,m})=>{
    const count=m*rows;
    const uv=new Float32Array(count*2),index=new Uint16Array((m-1)*(rows-1)*6);
    let at=0;
    for(let row=0;row<rows;row++)for(let j=0;j<m;j++){
      const i=row*m+j;
      uv[i*2]=j*step;uv[i*2+1]=v[row];
      if(row+1===rows||j+1===m)continue;
      const b=i+m,r=i+1;
      if(side<0){
        index[at++]=i;index[at++]=b;index[at++]=r;
        index[at++]=b;index[at++]=b+1;index[at++]=r;
      }else{
        index[at++]=i;index[at++]=r;index[at++]=b;
        index[at++]=b;index[at++]=r;index[at++]=b+1;
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(new T.BufferAttribute(index,1));
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    const begin=offset;
    for(const suffix of ['Close','Half','']){
      offset=begin+count*8*(suffix==='Close'?2:suffix==='Half'?1:0);
      const p=new Float32Array(count*3),h=new Uint8Array(count*4);
      for(let j=0;j<m;j++)for(let row=0;row<rows;row++,offset+=8){
        const i=row*m+j;
        p[i*3]=side*(anchor+.08-data.getUint16(offset,true)/24000);
        p[i*3+1]=top-v[row]+data.getInt16(offset+2,true)/30000;
        p[i*3+2]=track+data.getInt16(offset+4,true)/30000;
        const packed=data.getUint16(offset+6,true);
        for(let k=0;k<4;k++){
          const a=(packed>>(4*k))&15;
          h[i*4+k]=Math.round(a*a*(255/225));
        }
      }
      geo.setAttribute('position',new T.BufferAttribute(p,3));
      geo.deleteAttribute('normal');geo.computeVertexNormals();
      if(suffix){
        geo.setAttribute('position'+suffix,geo.getAttribute('position'));
        const norm=geo.getAttribute('normal');
        geo.setAttribute('normal'+suffix,new T.BufferAttribute(Int8Array.from(norm.array,a=>Math.round(a*127)),3,true));
      }
      geo.setAttribute('reveal'+suffix,new T.BufferAttribute(h,4,true));
    }
    offset=begin+count*8*3;
    geo.computeBoundingSphere();
    geo.boundingSphere.radius+=.18;
    return {geo,side,hooks,track,top,columns:m,width:(m-1)*step};
  });
}

// The stream is stored open, half drawn, gathered. A reverse traversal in
// cutPanels leaves the open state in Three's standard position/normal slots.
export async function loadFlax(assets){
  const file='/linen/flax.bin';
  const loader=new T.FileLoader(assets.manager).setResponseType('arraybuffer');
  const [bytes]=await Promise.all([loader.loadAsync(file),MeshoptDecoder.ready]);
  return cutPanels(bytes);
}

