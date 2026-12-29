// Encode the opaque aerial plates into BC7 mode 6. The source and
// compressed texture store sRGB codes but downsampling is linear-light.
// See https://registry.khronos.org/OpenGL/extensions/ARB/ARB_texture_compression_bptc.txt
const linear=new Uint32Array(256),encoded=new Uint8Array(4*65535+1);
for(let i=0;i<256;i++){
  const s=i/255;
  linear[i]=Math.round((s<=.04045?s/12.92:((s+.055)/1.055)**2.4)*65535);
}
for(let i=0;i<encoded.length;i++){
  const v=i/(4*65535);
  encoded[i]=Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
}
function mip(bytes,n){
  const dest=new Uint8Array(n*n);
  for(let i=0,j=0,y=0;y<n;y+=2,i+=4*n){
    for(let x=0;x<n;x+=2,j+=4,i+=8){
      for(let k=0;k<3;k++){
        const a=i+k,b=a+4*n;
        dest[j+k]=encoded[linear[bytes[a]]+linear[bytes[a+4]]+linear[bytes[b]]+linear[bytes[b+4]]];
      }
    }
  }
  return dest;
}
// Mode 6 uses one line per 4x4 block, with 16 interpolation factors.
// Each endpoint shares a low bit across all four components.
// Opaque endpoints have P=1, so every channel is an odd 8-bit value.
const weights=[0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64];
function byte(c){return Math.min(255,Math.max(1,(c|0)|1))}
function encode(bytes,n){
  const side=Math.max(4,n);
  const result=new Uint32Array((side*side)>>>2);
  const p=new Int32Array(64);
  let dest=0;
  for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
    let lo=765,hi=-1;
    for(let v=0,k=0;v<4;v++){
      const row=Math.min(y+v,n-1)*n;
      for(let u=0;u<4;u++,k+=4){
        const j=(row+Math.min(x+u,n-1))<<2;
        const r=p[k]=bytes[j],g=p[k+1]=bytes[j+1],b=p[k+2]=bytes[j+2];
        const val=p[k+3]=r+g+b;
        lo=Math.min(lo,val);hi=Math.max(hi,val);
      }
    }
    // Estimate sample positions from mean RGB, then solve the least-squares
    // fit for both endpoints together.
    let aa=0,ab=0,bb=0,ar=0,ag=0,az=0,br=0,bg=0,bz=0;
    const factor=15/Math.max(1,hi-lo);
    for(let k=0;k<64;k+=4){
      const b=weights[(p[k+3]-lo)*factor+.5|0],a=64-b;
      aa+=a*a;ab+=a*b;bb+=b*b;
      ar+=p[k]*a;ag+=p[k+1]*a;az+=p[k+2]*a;
      br+=p[k]*b;bg+=p[k+1]*b;bz+=p[k+2]*b;
    }
    const det=aa*bb-ab*ab;
    let r0,g0,b0,r1,g1,b1;
    if(det>0){
      const gain=64/det;
      r0=byte((bb*ar-ab*br)*gain);
      g0=byte((bb*ag-ab*bg)*gain);
      b0=byte((bb*az-ab*bz)*gain);
      r1=byte((aa*br-ab*ar)*gain);
      g1=byte((aa*bg-ab*ag)*gain);
      b1=byte((aa*bz-ab*az)*gain);
    }else{
      r0=r1=byte(ar/1024);
      g0=g1=byte(ag/1024);
      b0=b1=byte(az/1024);
    }
    const dr=r1-r0,dg=g1-g0,db=b1-b0;
    const f=15/Math.max(1,dr*dr+dg*dg+db*db);
    let left=0,right=0;
    for(let k=60;k>=0;k-=4){
      const v=((p[k]-r0)*dr+(p[k+1]-g0)*dg+(p[k+2]-b0)*db)*f;
      const choice=Math.min(15,Math.max(0,v+.5|0));
      if(k>=32)right=(right<<4)|choice;
      else left=(left<<4)|choice;
    }
    // The first sample omits the high bit. Reverse the line as needed.
    if(left&8){
      left=~left;right=~right;
      let tmp=r0;r0=r1;r1=tmp;
      tmp=g0;g0=g1;g1=tmp;
      tmp=b0;b0=b1;b1=tmp;
    }
    result[dest++]=64|(r0>>1)<<7|(r1>>1)<<14|(g0>>1)<<21|(g1>>1)<<28;
    result[dest++]=(g1>>5)|(b0>>1)<<3|(b1>>1)<<10|0xfffe0000;
    result[dest++]=left&0xfffffff0|(left&7)<<1|1;
    result[dest++]=right;
  }
  return new Uint8Array(result.buffer);
}
self.onmessage=async({data:blob})=>{
  try{
    const image=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});
    const n=image.width;
    if(n!==4096||image.height!==n){
      image.close();
      throw Error('Unexpected albedo size');
    }
    const canvas=new OffscreenCanvas(n,n);
    const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false});
    try{ctx.drawImage(image,0,0)}finally{image.close()}
    let bytes=ctx.getImageData(0,0,n,n).data;
    canvas.width=canvas.height=1;
    const maps=[];
    for(let m=n;m>=1;m>>=1){
      maps.push({width:m,height:m,data:encode(bytes,m)});
      if(m>1)bytes=mip(bytes,m);
    }
    self.postMessage({maps},maps.map(level=>level.data.buffer));
  }catch(e){self.postMessage({message:e.message})}
};
