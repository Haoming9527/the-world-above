import {DataUtils} from 'three';

// Recovered topsoil caps the root zones in Pine Prospect. The wearing
// courses plus a shoulder either side of every path stay on the rim datum.
// Profiles are compact C2 functions with horizontal toes and crests.
export const berms=[
  [-103.941,88.361,18.123,12.613,2.003,-.061],
  [-153.34,85.196,13.911,11.707,1.637,-.206],
  [-187.747,101.122,13.427,16.665,1.98,.291],
  [-207.133,83.26,12.729,11.262,1.574,-.677],
  [-169.277,133.73,19.906,13.228,1.893,.039],
  [-120.217,136.652,30.716,9.648,1.11,.151],
  [-199.148,125.747,17.939,16.772,2.239,-.36],
  [-213.367,105.144,8.417,17.141,1.139,.226],
  [-185.712,135.429,11.826,13.635,1.47,.23],
  [123.846,127.214,17.011,14.27,1.966,.243],
  [145.412,128.706,12.78,13.919,1.637,-.45],
];
export function knoll(s,z){
  let h=0;
  for(const [x,y,rx,ry,top,a] of berms){
    const r=rx+ry,u=s-x,v=z-y;
    if(Math.abs(u)>r||Math.abs(v)>r)continue;
    const c=Math.cos(a),sn=Math.sin(a);
    const w=(u*c-v*sn)/rx,d=(u*sn+v*c)/ry;
    if(w*w+d*d<1)h+=top*(1-w*w-d*d)**3;
  }
  return h;
}

export function restoreSoil(quay){
  if(quay.bermCount!=null)return quay.bermCount;
  const {w,values,half,stride=w,pixelStride=1}=quay;
  let count=0;
  for(const [a,b] of [[-224,-80],[101,165]]){
    for(let z=67;z<=152;z++)for(let s=a;s<=b;s++){
      const h=knoll(s,z);
      if(h<.00005)continue;
      const j=s+768+(z+768)*w;
      values[j]+=h;
      if(half)half[(s+768)*pixelStride+(z+768)*stride]=DataUtils.toHalfFloat(values[j]);
      ++count;
    }
  }
  if(quay.map)quay.map.needsUpdate=true;
  return quay.bermCount=count;
}

