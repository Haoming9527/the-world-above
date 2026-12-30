import * as T from 'three';

// The end facing away from the sun has no occluders beyond it. Red at
// the first row and green at the last row therefore share an empty row.
// Blue wraps around the cylinder, so its last column is the first one.
// Use the spare alpha channel in the cover map. RGB and the native
// filtering of the crop survey stay intact.
export function insertHorizon(rgba,sky,n) {
  const size=2*n-1;
  if(n!==1025||rgba.length!==size*size*4||sky.length!==n*n*4)throw Error('Survey resolution mismatch');
  for(let y=0;y<n;y++){
    const source=y*n*4,upper=y*size*4+3,lower=upper+(n-1)*size*4;
    for(let x=0;x<n;x++){
      const k=source+x*4;
      rgba[upper+x*4]=sky[k+1];
      rgba[lower+x*4]=sky[k];
      if(x<n-1)rgba[upper+(x+n)*4]=sky[k+2];
    }
  }
}

export function solarCover(cover,horizon) {
  const c=document.createElement('canvas');
  c.width=c.height=cover.image.width;
  const context=c.getContext('2d',{willReadFrequently:true});
  const plane=({image})=>{
    context.drawImage(image,0,0);
    return context.getImageData(0,0,image.width,image.height).data;
  };
  const size=c.width,rgba=plane(cover);
  insertHorizon(rgba,plane(horizon),horizon.image.width);
  c.width=c.height=0;
  const map=new T.DataTexture(new Uint8Array(rgba.buffer),size,size);
  map.name='Survey · cover and horizon';
  map.magFilter=cover.magFilter;
  map.minFilter=cover.minFilter;
  map.generateMipmaps=cover.generateMipmaps;
  map.needsUpdate=true;
  return map;
}

export const sampleHorizon=/*glsl*/`
vec3 packedHorizon(vec2 uv){
  vec2 p=clamp(uv*1025.,vec2(.5),vec2(1024.5));
  float east=textureLod(uCover,(p+vec2(0.,1024.))/2049.,0.).a;
  float west=textureLod(uCover,p/2049.,0.).a;
  float rim=textureLod(uCover,(p+vec2(1025.,0.))/2049.,0.).a;
  if(p.x>1023.5){
    float seam=textureLod(uCover,vec2(1025.5,p.y)/2049.,0.).a;
    rim=mix(rim,seam,p.x-1023.5);
  }
  return vec3(east,west,rim);
}
`;
