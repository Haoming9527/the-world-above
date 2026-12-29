import * as T from 'three';
import {C,L,R,TAU} from '../base/space.js';

// Only select the terrain drawn for the eye. Shadow casters, all six
// environmental faces, the bathroom mirror, contact and street builders
// continue to see the complete ordered survey, including every skirt.
function blocks(sheet){
  const {values,w,n}=sheet;
  const step=n/64;
  const levels=new Float32Array(64*64);
  levels.fill(-Infinity);
  let low=Infinity,high=-Infinity;
  for(let j=0;j<w;j++){
    const start=64*Math.min(63,Math.floor(j/step));
    for(let k=0;k<64;k++){
      const end=j*w+(k===63?w:(k+1)*step);
      let top=levels[start+k];
      for(let i=j*w+k*step;i<end;i++){
        const value=values[i];
        low=Math.min(low,value);top=Math.max(top,value);
      }
      levels[start+k]=top;high=Math.max(high,top);
    }
  }
  return {low,high,peak(x,z,ax,az){
    // One extra source interval for bilinear support at a cell edge.
    const x0=Math.floor((x-ax-1)/step),x1=Math.floor((x+ax+1)/step);
    const z0=Math.floor((z-az-1)/step),z1=Math.floor((z+az+1)/step);
    if(x0<0||z0<0||x1>63||z1>63||x1-x0>4||z1-z0>4)return high;
    let h=-Infinity;
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++)h=Math.max(h,levels[j*64+i]);
    return h;
  }};
}
export function terrainBounds(survey){
  const outer=blocks(survey.land),port=blocks(survey.quay);
  const low=Math.min(outer.low,port.low)-1;
  return (x,z,w,out,index=0)=>{
    const s=C*(x+.5*w-.5),b=L*(z+.5*w-.5);
    // fitCrest can move the second row toward the cap on the tidal wall.
    const edge=w>=1/4096&&w<=1/512&&Math.abs(b+332)<w*L*.5+5?3:0;
    const sx=C*w*.5+.04,sz=L*w*.5+edge+.04;
    const local=Math.max(Math.abs(s)+sx,Math.abs(b)+sz);
    const away=Math.max(Math.abs(s)-sx,Math.abs(b)-sz);
    let h=-Infinity;
    if(local>671)h=outer.peak(1024+s*(2048/C),1024+b*.1,sx*(2048/C),sz*.1);
    if(away<769)h=Math.max(h,port.peak(768+s,768+b,sx,sz));
    // A height sample is a convex combination on one grid, or between
    // both. Allow one metre each way for half precision on the ridge.
    // The rail cut can shorten a skirt but never extends it.
    const outerR=R-low+Math.min(40,2+1780*w);
    const innerR=R-h-1;
    const a=TAU*(x+w*.5-.5);
    const sin=Math.sin(a),cos=Math.cos(a);
    const theta=w*Math.PI;
    const near=innerR*Math.cos(theta);
    const centre=.5*(outerR+near);
    const radial=.5*(outerR-near),lateral=outerR*Math.sin(theta);
    out[index]=sin*centre;out[index+1]=R-cos*centre;out[index+2]=b;
    out[index+3]=Math.abs(sin)*radial+Math.abs(cos)*lateral+.08;
    out[index+4]=Math.abs(cos)*radial+Math.abs(sin)*lateral+.08;
    out[index+5]=sz;
    return out;
  };
}
function selection({g,tile,mesh},bounds){
  const extents=new Float32Array(6*tile.count);
  const visible=new T.InstancedBufferGeometry();
  visible.setAttribute('position',g.attributes.position);
  visible.setIndex(g.index);
  const eye=new T.InstancedBufferAttribute(new Float32Array(tile.count*3),3).setUsage(T.DynamicDrawUsage);
  visible.setAttribute('tile',eye);
  visible.instanceCount=0;
  let version=-1;
  function crop(planes,changed){
    if(!mesh.visible){version=-1;return 0}
    if(version!==tile.version){
      for(let j=0;j<g.instanceCount;j++){
        const i=3*j;
        bounds(tile.array[i],tile.array[i+1],tile.array[i+2],extents,j*6);
      }
      changed=true;version=tile.version;
    }
    if(changed){
      let n=0;
      const volume=extents;
      tiles:for(let j=0;j<g.instanceCount;j++){
        const m=6*j;
        const x=volume[m],y=volume[m+1],z=volume[m+2];
        const dx=volume[m+3],dy=volume[m+4],dz=volume[m+5];
        for(let k=0;k<6;k++){
          const {normal:a,constant:b}=planes[k];
          if(a.x*x+a.y*y+a.z*z+b+Math.abs(a.x)*dx+Math.abs(a.y)*dy+Math.abs(a.z)*dz<0)continue tiles;
        }
        const t=3*j;
        eye.setXYZ(n++,tile.array[t],tile.array[t+1],tile.array[t+2]);
      }
      visible.instanceCount=n;
      if(n){
        eye.clearUpdateRanges();eye.addUpdateRange(0,n*3);eye.needsUpdate=true;
      }
    }
    mesh.geometry=visible;
    return visible.instanceCount;
  }
  return {crop,restore(){mesh.geometry=g}};
}
export function terrainView({ground,survey},camera,target){
  const bounds=terrainBounds(survey);
  const bins=ground.parts.map(part=>selection(part,bounds));
  const frustum=new T.Frustum(),last=new T.Matrix4(),next=new T.Matrix4();
  let count=0;
  return {get count(){return count},
    apply(){
      next.copy(camera.projectionMatrix);
      // The exposure pass can shift the projection up to 7/16 of a pixel
      // after this point. Expand by a full pixel on all four sides.
      const x=target.width/(target.width+2),y=target.height/(target.height+2);
      for(let j=0;j<16;j+=4){
        next.elements[j]*=x;next.elements[j+1]*=y;
      }
      next.multiply(camera.matrixWorldInverse);
      const changed=!next.equals(last);
      if(changed){
        frustum.setFromProjectionMatrix(next,camera.coordinateSystem,camera.reversedDepth);
        last.copy(next);
      }
      count=0;
      for(const group of bins)count+=group.crop(frustum.planes,changed);
    },
    restore(){for(const group of bins)group.restore()}
  };
}
