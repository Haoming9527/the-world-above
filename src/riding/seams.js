import {Vector3} from 'three';
import {clamp} from '../base/space.js';

// Fit the two end poses once when making the personal rider. Stretch can
// travel along the binding but cannot pull the pads off the brake, grip
// or bell. The running simulation only interpolates the fitted offsets.
export function* fitSeams(position,index,lids,entries,pose,stroke){
  yield;
  const live=entries.filter(e=>e.give>0&&!e.stay);
  // UV islands duplicate vertices along the glove's cut lines. A pair
  // sewn to the same point must share one displacement and one normal
  // correction. Use exact bind coordinates, never a proximity weld
  // (the two sides of a pinched fold may be very close to each other).
  const slot=new Uint16Array(position.count),joined=new Map();
  const src=position.array,indices=index.array,source=[],m=[],f=[];
  for(const e of live){
    const {x,y,z}=e.point,key=x+' '+y+' '+z;
    if(!joined.has(key)){
      joined.set(key,source.length+1);
      source.push(3*e.i);
      m.push(e.give);
    }
    slot[e.i]=joined.get(key);
  }
  // Only the mobile panel and its pinned boundary enter the solver.
  const moving=source.length;
  for(let j=0;j<indices.length;j+=3){
    const a=slot[indices[j]],b=slot[indices[j+1]],c=slot[indices[j+2]];
    if(!(a&&a<=moving||b&&b<=moving||c&&c<=moving))continue;
    for(let k=j;k<j+3;k++){
      const i=indices[k];
      if(!slot[i]){
        slot[i]=source.length+1;
        source.push(3*i);m.push(0);
      }
      f.push(slot[i]-1);
    }
  }
  function read(){
    const v=new Float32Array(source.length*3);
    for(let i=0;i<source.length;i++){
      const k=source[i];
      v[3*i]=src[k];v[3*i+1]=src[k+1];v[3*i+2]=src[k+2];
    }
    return v;
  }
  const v=read(),edges=[],threads=[],area=[],reference=[];
  // Distance in millimetres to the two rows of stitches (mitt.js).
  // Thread stretches less along the seam than the panels across it.
  const binding=source.map(k=>{
    const i=k/3,y=lids.getZ(i)-256,z=lids.getY(i)-4,x=lids.getX(i)+74-.44*z;
    if(x<56&&z< -16){
      const side=y-5+.28*(z+44),base=-z-65.2+.14*(y+28);
      return .5*(side+base+Math.hypot(side-base,5))+13;
    }
    if(y>32){
      const off=x-94;
      return Math.hypot(.58*off,z+70+off*(.135+.011*off))-7.88;
    }
    return NaN;
  });
  const x=new Vector3(),y=new Vector3(),z=new Vector3();
  for(let j=0;j<f.length;j+=3){
    if(j%12288===0)yield;
    const a=f[j],b=f[j+1],c=f[j+2];
    x.fromArray(v,3*a);y.fromArray(v,3*b).sub(x);z.fromArray(v,3*c).sub(x);
    const s=binding[a],t=binding[b],u=binding[c];
    if(Math.min(s,t,u)<0&&Math.max(s,t,u)>=0){
      // Gradient perpendicular in barycentric coordinates. This is
      // tangent to the seam even on a long, oblique triangle.
      const da=t-u,db=u-s,dc=s-t;
      const denom=m[a]*da*da+m[b]*db*db+m[c]*dc*dc;
      if(denom>.0001){
        const r=x.copy(y).multiplyScalar(db).addScaledVector(z,dc).length();
        threads.push({a,b,c,da,db,dc,r,denom});
      }
    }
    y.cross(z);
    area.push(y.length());
    y.normalize().toArray(reference,reference.length);
    for(let k=0;k<3;k++){
      const a=3*f[j+k],b=3*f[j+(k+1)%3];
      if(a>=b)continue;
      const ma=m[a/3],mb=m[b/3];
      if(!(ma+mb))continue;
      const length=Math.hypot(v[a]-v[b],v[a+1]-v[b+1],v[a+2]-v[b+2]);
      if(length<.0001)continue;
      const gain=.65/Math.max(.65,ma+mb);
      edges.push(a,b,length,ma*gain,mb*gain);
    }
  }
  function stitch(p){
    for(const {a,b,c,da,db,dc,r,denom} of threads){
      x.fromArray(p,3*a);y.fromArray(p,3*b);z.fromArray(p,3*c);
      const d=n.copy(x).multiplyScalar(da).addScaledVector(y,db).addScaledVector(z,dc).length();
      if(d<1e-8)continue;
      const k=.94*(clamp(d,.964*r,1.036*r)/d-1)/denom;
      x.addScaledVector(n,k*da*m[a]).toArray(p,3*a);
      y.addScaledVector(n,k*db*m[b]).toArray(p,3*b);
      z.addScaledVector(n,k*dc*m[c]).toArray(p,3*c);
    }
  }
  // Thin triangles near the web can collapse even when their long edges
  // hold their lengths. Project area separately on both sides of the hem.
  const n=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3();
  function tension(p){
    for(let h=0;h<area.length;h++){
      const j=3*h,i=f[j],k=f[j+1],l=f[j+2];
      x.fromArray(p,3*i);y.fromArray(p,3*k);z.fromArray(p,3*l);
      n.crossVectors(a.subVectors(y,x),b.subVectors(z,x));
      const d=n.length(),base=area[h];
      const forward=n.dot(a.fromArray(reference,h*3));
      if(base<1e-10)continue;
      let error;
      if(forward<.49*base){
        n.copy(a);error=.49*base-forward;
      }else{
        if(d>.74*base&&d<1.3*base)continue;
        n.multiplyScalar(1/d);
        error=(d>base?1.3:.74)*base-d;
      }
      a.subVectors(y,z).cross(n);b.subVectors(z,x).cross(n);c.subVectors(x,y).cross(n);
      const norm=m[i]*a.lengthSq()+m[k]*b.lengthSq()+m[l]*c.lengthSq();
      const scale=.91*error/Math.max(1e-9,norm);
      x.addScaledVector(a,m[i]*scale).toArray(p,3*i);
      y.addScaledVector(b,m[k]*scale).toArray(p,3*k);
      z.addScaledVector(c,m[l]*scale).toArray(p,3*l);
    }
  }
  function normals(points){
    const sum=new Float32Array(points.length);
    for(let j=0;j<f.length;j+=3){
      const a=3*f[j],b=3*f[j+1],c=3*f[j+2];
      x.fromArray(points,a);y.fromArray(points,b).sub(x);z.fromArray(points,c).sub(x);
      y.cross(z);
      for(let k=0;k<3;k++){
        const i=3*f[j+k];
        sum[i]+=y.x;sum[i+1]+=y.y;sum[i+2]+=y.z;
      }
    }
    return sum;
  }
  function* drape(turn,shift,bend){
    yield;
    pose(1,turn,0);
    const start=read(),fitted=start.slice();
    // Alternate sweep direction so constraint order doesn't drag the
    // panel to one side. A small allowance leaves room for the weave.
    for(let pass=0;pass<14;pass++){
      if(pass%2===0)yield;
      for(let k=0;k<edges.length;k+=5){
        const j=pass%2?k:edges.length-5-k;
        const a=edges[j],b=edges[j+1],rest=edges[j+2];
        const dx=fitted[a]-fitted[b],dy=fitted[a+1]-fitted[b+1],dz=fitted[a+2]-fitted[b+2];
        const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
        if(d<.00001)continue;
        const stretch=Math.abs(d-rest)<.054*rest?0:1-(d>rest?1.054:.946)*rest/d;
        // Bending resistance. Diffuse the *correction* along the seam
        // rather than smoothing the actual shape of the bones beneath.
        const l=edges[j+3],r=edges[j+4];
        for(let h=0;h<3;h++){
          const delta=fitted[a+h]-fitted[b+h];
          const move=delta*stretch+.135*(delta-start[a+h]+start[b+h]);
          fitted[a+h]-=l*move;fitted[b+h]+=r*move;
        }
      }
      stitch(fitted);
      if(pass%2)tension(fitted);
    }
    for(let k=0;k<9;k++){
      stitch(fitted);
      if(k%3===2)tension(fitted);
    }
    const before=normals(start),after=normals(fitted);
    for(const e of live){
      const i=3*(slot[e.i]-1);
      e[shift]=new Vector3().fromArray(fitted,i).sub(x.fromArray(start,i));
      e[bend]=new Vector3().fromArray(after,i).normalize().sub(x.fromArray(before,i).normalize());
    }
  }
  yield* drape(-stroke,'press','bend');
  yield* drape(0,'ease','lift');
  pose(0,0,0);
}
