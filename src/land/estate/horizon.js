import {C,R} from '../../base/space.js';

// The upper half of diffuse irradiance on a vertical wall is projected
// through a half disc. At each azimuth, keep the highest silhouette in
// the neighbouring survey. It already accounts for lower back rows.
// The receiver frame is local tangent x,z, with y measured from its sill.
const tangents=[-.8,-.4,0,.4,.8];
const normals=tangents.map(t=>Math.sqrt(1-t*t));
const samples=tangents.length;
const bins=8*samples;
const cross=new Float64Array(bins),along=new Float64Array(bins);
const rayX=new Float64Array(4*samples),rayZ=new Float64Array(4*samples);
const starts=new Float64Array(16);

function blocked(slope){
  const k=slope/Math.sqrt(1+slope*slope);
  // 2/pi * (atan(slope) + sin(theta) cos(theta)).
  return Math.min(1,k*(1.27323954-k*k*(.193+.08024*k*k)));
}
export function horizons(parcel,output=new Uint16Array(4*parcel.count)){
  const {table:t,count}=parcel;
  output.fill(0);
  let self=0,x=0,z=0,h=0,W=0,D=0,c=0,s=0,level=0;
  function trace(id){
    if(self===id)return;
    const k=12*id;
    let arc=t[k]-x;
    if(arc>C*.5)arc-=C;
    if(arc<-.5*C)arc+=C;
    const dz=t[k+1]-z;
    const top=t[k+6]+t[k+7];
    const dx=arc*(1-top/R);
    const rise=top-level+dx*arc*(.5/R);
    if(rise<=.77)return;
    const a=t[k+2],b=t[k+3];
    const reach=Math.min(55,14+rise*2.49)+Math.max(a,b)+Math.max(W,D);
    if(dx*dx+dz*dz>reach*reach)return;
    const X=dx*c-dz*s,Z=dx*s+dz*c;
    const p=t[k+4]*c+t[k+5]*s,q=t[k+5]*c-t[k+4]*s;
    const spanX=Math.abs(p)*a+Math.abs(q)*b;
    const spanZ=Math.abs(q)*a+Math.abs(p)*b;
    const lo=rise-.77,hi=Math.max(0,rise-.84*h);
    for(let side=0;side<4;side++){
      if((side===0?Z+spanZ<D:side===1?X+spanX<W:side===2?spanZ-Z<D:spanX-X<W))continue;
      const j=4*side;
      const ux=X-starts[j],uz=Z-starts[j+1],vx=X-starts[j+2],vz=Z-starts[j+3];
      const A=ux*p-uz*q,B=ux*q+uz*p,CX=vx*p-vz*q,DZ=vx*q+vz*p;
      for(let sample=0;sample<samples;sample++){
        const u=sample+side*samples;
        const T=rayX[u],N=rayZ[u];
        const rx=1/(p*T-q*N||1e-8),rz=1/(q*T+p*N||1e-8);
        const ax=Math.abs(rx*a),az=Math.abs(rz*b);
        const e=A*rx,f=B*rz;
        let d=Math.max(.1,e-ax,f-az);
        let index=2*side*samples+sample;
        if(d<=Math.min(e+ax,f+az)){
          cross[index]=Math.max(cross[index],lo/d);
          along[index]=Math.max(along[index],hi/d);
        }
        const g=CX*rx,w=DZ*rz;
        d=Math.max(.1,g-ax,w-az);
        index+=samples;
        if(d<=Math.min(g+ax,w+az)){
          cross[index]=Math.max(cross[index],lo/d);
          along[index]=Math.max(along[index],hi/d);
        }
      }
    }
  }
  for(let side=0;side<4;side++){
    const sign=side<2?1:-1;
    for(let i=0;i<samples;i++){
      rayX[i+side*samples]=sign*((side&1)?normals[i]:tangents[i]);
      rayZ[i+side*samples]=sign*((side&1)?-tangents[i]:normals[i]);
    }
  }
  for(self=0;self<count;self++){
    const k=12*self;
    W=t[k+2];D=t[k+3];if(!W||!D)continue;
    x=t[k];z=t[k+1];level=t[k+6];h=t[k+7];c=t[k+4];s=t[k+5];
    for(let side=0;side<4;side++){
      const sign=side<2?1:-1;
      const i=side*4;
      starts[i]=sign*((side&1)?W:-.726*W);
      starts[i+1]=sign*((side&1)?.726*D:D);
      starts[i+2]=sign*((side&1)?W:.726*W);
      starts[i+3]=sign*((side&1)?-.726*D:D);
    }
    cross.fill(0);along.fill(0);
    parcel.visit(x,z,Math.min(68,32+Math.max(W,D)),trace);
    for(let j=0;j<8;j++){
      let near=0,high=0;
      for(let i=0;i<samples;i++){
        const k=j*samples+i;
        near+=blocked(cross[k]);high+=blocked(along[k]);
      }
      const code=Math.round(near*(7/samples))+8*Math.round(high*(7/samples));
      const at=(self<<2)+(j>>1);
      if(j&1)output[at]+=code<<6;else output[at]=code;
    }
  }
  return output;
}

// Match the projection used by the coarse envelope at individual frames.
export function wallCut(code,x,y,width,h){
  if(!code)return 0;
  const a=Math.min(1,Math.max(0,.5+x/(.726*width)));
  const b=Math.min(1,Math.max(0,(y-.77)/(.84*h-.77)));
  const left=(code&7)*(1-b)+(code>>3&7)*b;
  const right=(code>>6&7)*(1-b)+(code>>9)*b;
  return Math.round(255/7*(left*(1-a)+right*a));
}
