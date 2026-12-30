// Use the same dequantized positions, world transforms, wind weights and sRGB
// atlases as the garden shader. The tracer takes one linear albedo per face.
// This module runs only when exporting the apartment or gallery from the local browser.
import * as T from 'three';

const linear=Float64Array.from({length:256},(_,i)=>{
  const v=i/255;
  return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
});

function pixels(texture){
  if(texture.flipY||texture.colorSpace!==T.SRGBColorSpace)
    throw Error('Expected the botanical atlas in unflipped sRGB');
  const {image}=texture,w=image.width,h=image.height;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  return {w,h,data:ctx.getImageData(0,0,w,h).data};
}

const G=.6180339887498949;
// Barycentric area samples pair linearised pigments with the local vertex
// tint. Leaf visibility affects irradiance separately from pigment.
function sample(a,uv,colors,i,j,k){
  const u=uv.getX(i)*a.w,v=uv.getY(i)*a.h;
  const du=uv.getX(j)*a.w-u,dv=uv.getY(j)*a.h-v;
  const eu=uv.getX(k)*a.w-u,ev=uv.getY(k)*a.h-v;
  const n=Math.max(12,Math.min(384,Math.ceil(.3*Math.abs(du*ev-eu*dv))));
  let r=0,g=0,b=0,valid=0;
  for(let t=0;t<n;t++){
    const f=Math.sqrt((t+.5)/n),y=f*(((t+.5)*G)%1),x=f-y;
    const s=Math.min(a.w-1,Math.max(0,Math.floor(u+x*du+y*eu)));
    const p=Math.min(a.h-1,Math.max(0,Math.floor(v+x*dv+y*ev)));
    const off=4*(p*a.w+s),data=a.data;
    if(data[off+3]<110)continue;
    valid++;
    r+=linear[data[off]]*((1-f)*colors.getX(i)+x*colors.getX(j)+y*colors.getX(k));
    g+=linear[data[off+1]]*((1-f)*colors.getY(i)+x*colors.getY(j)+y*colors.getY(k));
    b+=linear[data[off+2]]*((1-f)*colors.getZ(i)+x*colors.getZ(j)+y*colors.getZ(k));
  }
  if(valid<n)throw Error('A fixed garden face crosses a transparent area. Check the botanical masks.');
  return [r/n,g/n,b/n];
}

export function fixtures(root){
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(),maps=new Map(),entries=[];
  root.traverse(m=>{
    if(!m.userData.botanical)return;
    const {geometry,material}=m,{index}=geometry;
    const {position,uv,garden,color}=geometry.attributes;
    if(!maps.has(material.map))maps.set(material.map,pixels(material.map));
    const atlas=maps.get(material.map);
    const local=inv.clone().multiply(m.matrixWorld);
    const pos=[],pigment=[];
    function mobile(i){
      return garden.getX(i)!==0||garden.getY(i)!==0||garden.getZ(i)!==0;
    }
    for(let f=0;f<index.count;f+=3){
      const i=index.getX(f),j=index.getX(f+1),k=index.getX(f+2);
      // All three corners must be rigid and opaque tissue-free solids.
      if(mobile(i)||mobile(j)||mobile(k))continue;
      const albedo=sample(atlas,uv,color,i,j,k);
      for(const id of [i,j,k]){
        pos.push(position.getX(id),position.getY(id),position.getZ(id));
        pigment.push(...albedo);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(pigment,3));
    const id=geometry.name;
    if(!pos.length||!id)throw Error('No opaque anchored faces in '+m.name);
    entries.push({g,mat:material,local,fixture:{id,matrix:local.toArray(),
      count:pos.length/9,all:index.count/3}});
  });
  return entries;
}
