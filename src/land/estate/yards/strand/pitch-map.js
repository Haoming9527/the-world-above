import * as T from 'three';

// The two GPU layers share one sampler and have independent mip chains.
// The file uses one RGB panel and three grey panels. Subsampling chroma
// during transfer cannot soften a mortar joint or couple its slopes.
export function pitchMap(){
  const blank=new T.DataArrayTexture(Uint8Array.of(108,105,98,255,128,128,147,255),1,1,2);
  blank.needsUpdate=true;
  const base={value:blank};
  function bind(depot){
    if(!depot?.loader)return;
    const path='/estate/pitching'+(depot.compact?'-small':'')+'.webp';
    depot.loader.load(path,texture=>{
      const img=texture.image,n=img.width;
      if(!(n>0&&img.height===4*n))throw Error('Incomplete pitching map');
      const pad=document.createElement('canvas');
      pad.width=pad.height=n;
      const ctx=pad.getContext('2d',{willReadFrequently:true});
      const plane=4*n*n;
      const pixels=new Uint8Array(2*plane);
      for(let k=0;k<4;k++){
        ctx.drawImage(img,0,k*n,n,n,0,0,n,n);
        const raw=ctx.getImageData(0,0,n,n).data;
        if(k===0)pixels.set(raw);
        else for(let i=0,j=plane+k-1;i<plane;i+=4,j+=4)pixels[j]=raw[i+1];
      }
      for(let i=plane+3;i<pixels.length;i+=4)pixels[i]=255;
      pad.width=pad.height=0;
      const map=new T.DataArrayTexture(pixels,n,n,2);
      map.name='North Strand · pitching';
      map.magFilter=T.LinearFilter;
      map.minFilter=T.LinearMipmapLinearFilter;
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.generateMipmaps=true;
      map.anisotropy=depot.compact?2:4;
      map.needsUpdate=true;
      base.value=map;
      depot.uploadPlate?.(map);
      blank.dispose();texture.dispose();
    });
  }
  return {base,bind};
}
