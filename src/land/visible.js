import * as T from 'three';
import {C,L,R,TAU} from '../base/space.js';
import {crownReach} from '../tracks/clearance.js';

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

// Bound each cutting in unrolled survey space. In the chord frame the
// centre lies at t * (1 - t) * (a + b * t) for t in [0,1]. Its absolute
// displacement never exceeds 1/4 of the larger end coefficient. Keep
// the full lateral width and a guard for crest fitting and interpolation.
export function cuttingTest(axes,curves){
  const boxes=axes.map(({x,y,z:u,w:v},i)=>{
    const {x:run,y:a,z:b,w:width}=curves[i];
    // Use one shading path across the approach and over its roof.
    // Switching to early depth inside this interval can change the
    // derivative footprint on a nearly tangent triangle at the crest.
    const r=width+Math.max(Math.abs(a),Math.abs(a+b))*.25+4;
    const s=x+run*u,t=y+run*v;
    return [Math.min(x,s)-r,Math.min(y,t)-r,Math.max(x,s)+r,Math.max(y,t)+r,Math.max(0,crownReach-width)];
  });
  return (x,z,w)=>{
    const s=C*(x-.5),b=L*(z-.5),u=C*w,v=L*w;
    // Keep two extra grid intervals on all four sides. The uncertainty of
    // a pixel grows with its projected footprint on a distant skirt.
    for(const q of boxes){
      // Match surfacePoint in relief.js. Sixteen intervals across
      // 1/128 of the map are exactly one texel each in the 2048 DEM.
      // Keep whole-texel patches in their original footprint.
      const guard=w<1/128?q[4]:0;
      if(s+1.125*u>=q[0]-guard&&b+1.125*v>=q[1]-guard&&s-.125*u<=q[2]+guard&&b-.125*v<=q[3]+guard)return true;
    }
    return false;
  };
}

function bucket(g,capacity){
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',g.attributes.position);
  geometry.setIndex(g.index);
  const list=new T.InstancedBufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('tile',list);
  geometry.instanceCount=0;
  return {geometry,list,fill(n){
    geometry.instanceCount=n;
    if(n){list.clearUpdateRanges();list.addUpdateRange(0,n*3);list.needsUpdate=true}
  }};
}

// Only a handful of tiles carry tunnel mouths. Compiling a discard on
// the entire valley can force fragment shading even behind opaque walls.
// The second program shares every uniform and the entire vertex stage.
function openGround(mesh,g,capacity,rank){
  const source=mesh.material;
  const {railCutAxes,railCutCurves}=source.uniforms??{};
  if(!railCutAxes||!railCutCurves||!mesh.parent||!source.fragmentShader.includes('CONTINUOUS_GROUND'))return null;
  const nearCut=cuttingTest(railCutAxes.value,railCutCurves.value);
  const {vertexShader,fragmentShader,uniforms,defines}=source;
  const material=new T.ShaderMaterial({name:source.name+' • continuous',vertexShader,fragmentShader,uniforms,
    defines:{...defines,CONTINUOUS_GROUND:1}});
  function span(delta){
    const bin=bucket(g,capacity);
    const plane=new T.Mesh(bin.geometry,material);
    plane.name=mesh.name+' • continuous';plane.visible=false;
    plane.frustumCulled=false;plane.renderOrder=rank+delta;
    plane.layers.mask=mesh.layers.mask;
    mesh.parent.add(plane);
    return {...bin,plane};
  }
  return {rank,before:span(-.001),after:span(.001),nearCut,source,version:source.version,cut:new Uint8Array(capacity)};
}

function selection({g,tile,mesh},bounds,separate,index){
  const extents=new Float32Array(6*tile.count);
  const primary=bucket(g,tile.count);
  const normalOrder=mesh.renderOrder;
  const other=separate?openGround(mesh,g,tile.count,normalOrder+.01*index):null;
  const order=new Uint16Array(tile.count);
  let version=-1,lastSplit=false,n=0;
  function crop(planes,changed,partition,opening){
    if(!mesh.visible){version=-1;return 0}
    // An inspection tool may substitute a different surface. Always draw
    // the requested material on every tile in that case.
    const split=!!(partition&&other&&other.source===mesh.material&&other.version===mesh.material.version);
    if(version!==tile.version){
      for(let j=0;j<g.instanceCount;j++){
        const i=3*j;
        const x=tile.array[i],z=tile.array[i+1],w=tile.array[i+2];
        bounds(x,z,w,extents,j*6);
        if(other)other.cut[j]=other.nearCut(x,z,w);
      }
      changed=true;version=tile.version;
    }
    if(changed||lastSplit!==split){
      lastSplit=split;
      n=0;
      const volume=extents;
      let first=tile.count,last=0;
      tiles:for(let j=0;j<g.instanceCount;j++){
        const m=6*j;
        const x=volume[m],y=volume[m+1],z=volume[m+2];
        const dx=volume[m+3],dy=volume[m+4],dz=volume[m+5];
        if(opening&&!opening.sees(x-dx,y-dy,z-dz,x+dx,y+dy,z+dz))continue;
        for(let k=0;k<6;k++){
          const {normal:a,constant:b}=planes[k];
          if(a.x*x+a.y*y+a.z*z+b+Math.abs(a.x)*dx+Math.abs(a.y)*dy+Math.abs(a.z)*dz<0)continue tiles;
        }
        if(split&&other.cut[j]){first=Math.min(first,n);last=n+1}
        order[n++]=j;
      }
      // Keep every instance in survey order, even the crack skirts. At
      // a grazing angle two such edges can round to identical depth.
      function copy(bin,a,b){
        for(let j=a;j<b;j++){
          const t=3*order[j];
          bin.list.setXYZ(j-a,tile.array[t],tile.array[t+1],tile.array[t+2]);
        }
        bin.fill(b-a);
      }
      if(!split)copy(primary,0,n);
      else{
        if(!last)first=last=n;
        copy(other.before,0,first);copy(primary,first,last);copy(other.after,last,n);
      }
    }
    mesh.geometry=primary.geometry;
    if(other){
      if(split)mesh.renderOrder=other.rank;
      other.before.plane.visible=split&&other.before.geometry.instanceCount>0;
      other.after.plane.visible=split&&other.after.geometry.instanceCount>0;
    }
    return n;
  }
  return {crop,restore(){
    mesh.geometry=g;mesh.renderOrder=normalOrder;
    if(other)other.before.plane.visible=other.after.plane.visible=false;
  }};
}
export function terrainView({ground,survey},camera,target,separate=true){
  const bounds=terrainBounds(survey);
  const bins=ground.parts.map((part,index)=>selection(part,bounds,separate,index));
  const frustum=new T.Frustum(),last=new T.Matrix4(),next=new T.Matrix4();
  let count=0,previous=null;
  const options={split:separate,get count(){return count},
    apply(opening=null){
      next.copy(camera.projectionMatrix);
      // The exposure pass can shift the projection up to 7/16 of a pixel
      // after this point. Expand by a full pixel on all four sides.
      const x=target.width/(target.width+2),y=target.height/(target.height+2);
      for(let j=0;j<16;j+=4){
        next.elements[j]*=x;next.elements[j+1]*=y;
      }
      next.multiply(camera.matrixWorldInverse);
      const changed=previous!==opening||!next.equals(last);
      previous=opening;
      if(changed){
        frustum.setFromProjectionMatrix(next,camera.coordinateSystem,camera.reversedDepth);
        last.copy(next);
      }
      count=0;
      for(const group of bins)count+=group.crop(frustum.planes,changed,options.split,opening);
    },
    restore(){for(const group of bins)group.restore()}
  };
  return options;
}
