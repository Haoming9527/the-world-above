import * as T from 'three';

// A quadratic on the unit sphere. Split the even quadratic from the
// odd linear term so both sides of a blade cost nine texture reads total.
// The six signed axes alone cannot distinguish xy, yz and zx.
export const canopyGLSL=/*glsl*/`
  uniform highp sampler3D canopyField;
  uniform vec3 canopyCorner,canopyScale;
  vec3 termAt(vec3 p,float band){
    p.y=(p.y+band)/9.;
    return texture(canopyField,p).rgb;
  }
  void leafField(vec3 p,vec3 N,out vec3 front,out vec3 reverse){
    vec3 size=vec3(textureSize(canopyField,0));
    size.y/=9.;
    vec3 norm=clamp((p-canopyCorner)*canopyScale,0.,1.);
    vec3 t=(norm*(size-1.)+.5)/size;
    vec3 d=N*N,h=N*N.yzx;
    vec3 evenPart=d.x*termAt(t,0.)+d.y*termAt(t,1.)+d.z*termAt(t,2.)+
                  h.x*termAt(t,6.)+h.y*termAt(t,7.)+h.z*termAt(t,8.);
    vec3 oddPart=N.x*termAt(t,3.)+N.y*termAt(t,4.)+N.z*termAt(t,5.);
    front=max(vec3(0.),evenPart+oddPart);
    reverse=max(vec3(0.),evenPart-oddPart);
  }
`;

function chamber(code,first,dims,box,height,scale){
  const [nx,ny,nz]=dims;
  const [lo,hi]=box;
  const corner=new T.Vector3(...lo);
  const span=new T.Vector3(1,1,1).divide(new T.Vector3(...hi).sub(corner));
  corner.y+=height;
  const map=new T.Data3DTexture(new Uint16Array(nx*ny*nz*9*4),nx,ny*9,nz);
  map.type=T.HalfFloatType;map.format=T.RGBAFormat;
  map.magFilter=map.minFilter=T.LinearFilter;
  const data=map.image.data;
  // Transpose the independently solved light terms once, in texture order.
  // Keep the signed factors. The response for a given direction becomes
  // nonnegative only after all orders have been combined.
  const coeff=new Float32Array(nx*ny*nz*9*18);
  let src=first;
  for(let x=0;x<nx;x++)for(let y=0;y<ny;y++)for(let z=0;z<nz;z++)for(let i=0;i<9;i++){
    const offset=x+nx*(y+ny*(i+9*z));
    data[offset*4+3]=0x3c00;
    for(let k=0;k<18;k++){
      const q=code[src++]-128;
      coeff[offset*18+k]=q*Math.abs(q)*scale[Math.floor(k/3)];
    }
  }
  const pack=T.DataUtils.toHalfFloat;
  function update(sky,sun,w,gain){
    const a=sky.toArray(),b=sun.toArray();
    for(let ci=0,out=0;ci<coeff.length;ci+=18,out+=4){
      for(let k=0;k<3;k++){
        const i=ci+k;
        const beam=coeff[i+3]*w.x+coeff[i+9]*w.y+coeff[i+12]*w.z+coeff[i+15]*w.w;
        data[out+k]=pack(a[k]*coeff[i]+b[k]*beam+gain*coeff[i+6]);
      }
    }
    map.needsUpdate=true;
  }
  const uniforms={canopyField:{value:map},canopyCorner:{value:corner},canopyScale:{value:span}};
  return {uniforms,box,map,update};
}

const roomPlots={pachira:0,heart:0,calathea:1,herbs:2,flower:3,succulent:4,tomato:5};

export function canopyVolumes(meta,bytes,height){
  const field=meta.anchors?.field;
  if(field?.kind!=='quadratic')return null;
  const {boxes,scales,dims,roomGrid}=field;
  const step=dims.reduce((a,v)=>a*v,9*18);
  if(boxes.length!==(roomGrid?6:3)||boxes.length*step!==field.bytes)throw Error('Bad plant volume');
  const start=meta.anchors.start-field.bytes;
  const grids=boxes.map((box,i)=>chamber(bytes,start+i*step,dims,box,height,scales[i]));
  function select(o){
    const {x,z}=o.position;
    const index=roomGrid?roomPlots[o.geometry.name]:(z>6.2?2:Number(x>0));
    return grids[index].uniforms;
  }
  function update(sky,sun,w,gain){
    for(const record of grids)record.update(sky,sun,w,gain);
  }
  return {select,grids,update};
}
