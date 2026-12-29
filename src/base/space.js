import {Vector3, Quaternion, MathUtils} from "three";

// Intrinsic coordinates are (arc along the inhabited band, elevation toward the shaft, axial distance).
export const R=2560, L=20480, HOME=54, WATER=-2.5, C=2*Math.PI*R;
export const TAU=2*Math.PI, OMEGA=Math.sqrt(9.80665/R), SUN_RADIUS=.004625;
export const X=new Vector3(1,0,0), Y=new Vector3(0,1,0), Z=new Vector3(0,0,1);
export const upAt=(s,v=new Vector3())=>v.set(-Math.sin(s/R),Math.cos(s/R),0);
export const tangentAt=(s,v=new Vector3())=>v.set(Math.cos(s/R),Math.sin(s/R),0);
export function toXYZ(s,h,z,v=new Vector3()){
  return v.set((R-h)*Math.sin(s/R),R-(R-h)*Math.cos(s/R),z);
}
export function toSHZ({x,y,z},v=new Vector3()){
  return v.set(R*Math.atan2(x,R-y),R-Math.hypot(x,R-y),z);
}
export const groundQuat=(s,q=new Quaternion())=>q.setFromAxisAngle(Z,s/R);
export function placeOnRim(object,s,h,z,angle=0){
  toXYZ(s,h,z,object.position);
  groundQuat(s,object.quaternion);
  object.rotateY(angle);
  return object;
}
export function bend(geometry){
  const {position:p,normal:n}=geometry.attributes;
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)/R, r=R-p.getY(i), s=Math.sin(a), c=Math.cos(a);
    p.setXY(i,r*s,R-r*c);
    if(n){
      const x=n.getX(i)*R/r,y=n.getY(i),z=n.getZ(i),l=Math.hypot(x,y,z)||1;
      n.setXYZ(i,(x*c-y*s)/l,(x*s+y*c)/l,z/l);
    }
  }
  p.needsUpdate=true;
  if(n)n.needsUpdate=true;
  geometry.computeBoundingSphere();
  return geometry;
}
export const {lerp:mix,clamp,damp}=MathUtils;
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
export const fract=x=>x-Math.floor(x);
export const wrap=(x,range)=>x-Math.floor(x/range+.5)*range;
export const mod=(x,range)=>x-Math.floor(x/range)*range;
export function rng(seed=634122){
  let n=seed|0;
  return (a=0,b=1)=>{
    let z=n=(n+0x6D2B79F5)|0;
    z=Math.imul(z^(z>>>15),z|1);
    z^=z+Math.imul(z^(z>>>7),z|61);
    return mix(a,b,((z^(z>>>14))>>>0)/4294967296);
  }
}
export const linearColor=(color)=>color.toArray();
