import {Vector3,Quaternion,Matrix4} from 'three';
import {smooth} from '../base/space.js';
import {fitSeams,cutGusset} from './seams.js';
import {stroke} from './bell.js';
import {padContact} from './press.js';
import {rows,poseThumb,section,contour} from './phalanges.js';

export const rollGrip=-.221;
export const slide=t=>-.028-.002*t;
const tau=2*Math.PI;
const unit=new Vector3(1,0,0);
const opening=(x,y,z)=>x<68&&z< -17&&y<0;
const cutAngle=(x,z)=>Math.atan2((z+50.9)/15,(51-x)/12.5);

// Reuse the thumb's slots in the outfit. The player keeps the same
// draw and skinning palette as before. No change to the city residents.
function stitch(attrs,index,entries,free){
  const {position,ids,blend,lids,finish,uv}=attrs;
  const count=position.count,remove=new Uint8Array(count),edges=new Map(),faces=[];
  for(const i of free)remove[i]=1;
  const key=i=>lids.getX(i)+' '+lids.getY(i)+' '+lids.getZ(i);
  const f=index.array;
  for(let j=0;j<f.length;j+=3){
    const a=f[j],b=f[j+1],c=f[j+2];
    if(!(remove[a]||remove[b]||remove[c])){faces.push(a,b,c);continue}
    for(const [u,v] of [[a,b],[b,c],[c,a]])if(!remove[u]&&!remove[v])edges.set(key(u),v);
  }
  const rim=[];
  let i=edges.values().next().value;
  for(let k=0;k<edges.size;k++){rim.push(i);i=edges.get(key(i))}
  rim.reverse();
  const width=rim.length;
  if((width+1)*(rows.length-1)+1>free.length)throw new Error('No room for finger');
  const angles=new Map();
  for(const e of entries){
    if(!edges.has(key(e.i)))continue;
    const a=cutAngle(e.x,e.z);
    angles.set(key(e.i),a);
  }
  let start=0;
  for(let j=0;j<width;j++){
    const a=angles.get(key(rim[j]))-j*tau/width-angles.get(key(rim[0]));
    start+=Math.atan2(Math.sin(a),Math.cos(a))/width;
  }
  start+=angles.get(key(rim[0]));
  const seam=Math.round((Math.PI-start)*width/tau);
  start+=seam*tau/width;
  // The glove's scanned edge has short and long stitches. Follow
  // their angles to join it to the uniformly sampled knuckle.
  const delta=i=>angles.get(key(i))-start;
  let first=rim[0];
  for(const id of rim)if(Math.cos(delta(id))>Math.cos(delta(first)))first=id;
  const base=rim.indexOf(first);
  const boundary=Array.from({length:width},(_,j)=>rim[(j+base)%width]);
  const step=tau/width;
  function angle(j){
    const a=delta(boundary[j%width])-j*step;
    return Math.atan2(Math.sin(a),Math.cos(a))+j*step;
  }
  let prev=boundary,at=0;
  const samples=[];
  function put(x,y,z,shade,s,t){
    const i=free[at++];
    ids.setXYZW(i,9,128,128,128);
    blend.setXYZW(i,1,0,0,0);
    finish.setXY(i,13,shade);
    lids.setXYZ(i,x+.44*z-74,z+4,y+256);
    uv.setXY(i,s/1100,t);
    return i;
  }
  for(const [k,s] of rows.slice(0,-1).entries()){
    const ring=[],joints=[];
    for(let j=0;j<=width;j++){
      const a=start+(j%width)*tau/width,c=Math.cos(a),h=Math.sin(a),f=smooth(0,14,s);
      const {side,depth}=contour(k,c,h);
      const x=51-3.3*f-(12.5-5.4*f)*c;
      const y=1.2+(-34.1+side-.18*(s-42.55))*f;
      const z=(-50.9+14*h)*(1-f)+(s-72.05)*f;
      const i=put(x,y,z,Math.round(221+5*c),s,j/width);
      ring.push(i);joints.push({i,c,h,side,depth});
    }
    if(!k){
      let a=0,b=0;
      while(a<width||b<width){
        const edge=b===width||a<width&&(angle(a)+angle(a+1))*.5<=(b+.5)*step;
        faces.push(prev[a%width],ring[b],edge?prev[(++a)%width]:ring[++b]);
      }
    }else{
      for(let j=0;j<width;j++)faces.push(prev[j],ring[j],prev[j+1],prev[j+1],ring[j],ring[j+1]);
    }
    samples.push(joints);
    prev=ring;
  }
  const end=put(47.7,-34.76,-18.95,226,53.1,.5);
  for(let j=0;j<width;j++)faces.push(prev[j],end,prev[j+1]);
  index.array=new Uint16Array(faces);index.count=faces.length;
  return {samples,end};
}

export function* fitThumb(attrs,index,origin,inv,across,up,forward){
  const {position,finish,lids}=attrs;
  const entries=[],ranges=[],free=[];
  const basis=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across,up,forward));
  const inverse=basis.clone().invert();
  const rest=origin.clone().applyQuaternion(inv);
  for(let i=0;i<position.count;i++){
    if(i%8192===0)yield;
    if(finish.getX(i)!==13||position.getX(i)<0)continue;
    const y=lids.getZ(i)-256,z=lids.getY(i)-4,x=lids.getX(i)+74-.44*z;
    const range=ranges.at(-1);
    if(!range||i-range.end>64)ranges.push({start:i,end:i+1});
    else range.end=i+1;
    if(opening(x,y,z)){free.push(i);continue}
    const point=new Vector3().fromBufferAttribute(position,i).sub(rest).applyQuaternion(inverse).multiplyScalar(1000);
    const normal=new Vector3().fromBufferAttribute(attrs.normal,i).applyQuaternion(inverse);
    const e={i,point,normal,x,y,z};
    const f=point.z;
    const anchor=smooth(-96,-4,f);
    const finger=smooth(-15,57,f)*(1-smooth(41,59,x));
    e.extend=8*anchor+(25-8*anchor)*finger;
    e.grasp=Math.max(anchor,finger);
    // Keep the folded fingers and brake contact in their original
    // positions as the palm lowers into line with the handle.
    const front=smooth(-46,5,f);
    point.applyAxisAngle(unit,(.061-rollGrip)*front);
    normal.applyAxisAngle(unit,(.061-rollGrip)*front);
    const palm=smooth(54,80,x);
    const edge=Math.hypot((x-51)*(.88-0.193*palm),z+50.9,Math.max(0,y-2)*(.685+0.064*palm));
    const root=(1-smooth(10.3,50.2,edge))*smooth(-14,-4,y);
    e.root=root*(1-(1-root)*(0.196*palm+0.022*smooth(16,44,y)));
    const bulge=Math.exp(-(((x-76)/14)**2+((z+45)/22)**2+((y-11)/13)**2))*smooth(-6,5,y);
    e.bulge=bulge;
    const rear=(x-83)/19,slant=(y-20-.74*(x-83))/17,back=(z+76+.65*(x-83))/21;
    e.heel=Math.exp(-rear*rear-slant*slant-back*back)*smooth(-110,-85,z)*smooth(0,9,y)*
      (1-smooth(30,48,y));
    const side=(x-65)/26,web=(z+54)/23;
    e.lift=Math.exp(-side*side-web*web)*smooth(-3,12,y)*(1-smooth(14,42,y));
    e.root=Math.max(0.034*Math.min(1,e.heel*25),e.root);
    entries.push(e);
  }
  const {samples,end}=stitch(attrs,index,entries,free);
  yield* fitSeams(entries,index,samples[0]);
  const shade=surfaceNormals(attrs,index,entries,samples,end);
  const p=new Vector3(),n=new Vector3(),s=new Vector3(),q=new Quaternion(),arm=new Quaternion();
  const base=new Vector3(),pad=padContact(),pointing=new Vector3(),matrix=new Matrix4();
  const align=q.clone().setFromAxisAngle(unit,-rollGrip);
  const pole=contour(rows.length-1,1,0).depth;
  function write(i,blend){
    p.multiplyScalar(.001).applyQuaternion(basis).add(rest);
    position.setXYZ(i,p.x,p.y,p.z);
    if(blend){
      n.applyQuaternion(basis);
      attrs.normal.setXYZ(i,n.x,n.y,n.z);
    }
  }
  function pose(reach,turn,light=true){
    const force=-turn/stroke;
    if(reach>.76)pad.align(turn);
    poseThumb(reach,force);
    // Fit the moving web to the first sewn ring. Its normal and
    // centre both differ from the joint axis as the thumb rotates.
    const rim=section(rows[0]);
    pointing.crossVectors(rim.across,rim.dorsal);
    base.copy(rim.p).addScaledVector(pointing,-rows[0]).addScaledVector(unit,-1000*slide(reach)).applyQuaternion(align);
    arm.setFromRotationMatrix(matrix.makeBasis(s.copy(rim.dorsal).negate(),pointing.negate(),rim.across));
    arm.premultiply(align);
    for(const e of entries){
      p.copy(e.point);
      p.x+=e.grasp*reach;
      if(e.root){
        p.add(s.copy(e.out).applyQuaternion(arm)).addScaledVector(base,e.root);
      }
      if(light&&e.shade<1){
        n.copy(e.normal);
        if(e.root)n.applyQuaternion(q.identity().slerp(arm,e.root));
      }
      write(e.i,light&&e.shade<1);
    }
    for(let j=0;j<samples.length;j++){
      const {p:o,across,dorsal}=section(rows[j]);
      for(const {i,c,side,depth} of samples[j]){
        p.copy(o).addScaledVector(dorsal,depth).addScaledVector(across,side);
        if(reach>.76&&rows[j]>32&&c<.05)pad.compress(p);
        p.addScaledVector(unit,-1000*slide(reach)).applyQuaternion(align);
        write(i);
      }
    }
    const cap=section(rows.at(-1));
    p.copy(cap.p).addScaledVector(cap.dorsal,pole).addScaledVector(unit,-1000*slide(reach)).applyQuaternion(align);
    write(end);
    if(light)shade();
  }
  yield* cutGusset(attrs,index,entries,samples[0],reach=>pose(reach,-stroke*reach,false));
  pose(0,0);
  let previous=0,pressed=0;
  return function articulate({reach,turn}){
    if(reach===previous&&turn===pressed)return;
    previous=reach;pressed=turn;
    pose(reach,turn);
    for(const a of [position,attrs.normal]){
      a.clearUpdateRanges();
      for(const {start,end} of ranges)a.addUpdateRange(start*3,(end-start)*3);
      a.needsUpdate=true;
    }
  };
}

// Average the geometric normals across chart seams. Use the same
// smooth field in the main, directional shadow and close cockpit views.
function surfaceNormals(attrs,index,entries,samples,end){
  const slots=new Int32Array(attrs.position.count),merged=new Map(),vertices=[];
  function add(i,w){
    const key=attrs.lids.getX(i)+' '+attrs.lids.getY(i)+' '+attrs.lids.getZ(i);
    if(!merged.has(key))merged.set(key,merged.size+1);
    slots[i]=merged.get(key);
    vertices.push({i,w,k:3*slots[i]});
  }
  for(const e of entries){
    e.shade=smooth(.001,.105,e.root+e.heel);
    if(e.shade)add(e.i,e.shade);
  }
  for(const ring of samples)for(const e of ring)add(e.i,1);
  add(end,1);
  const f=index.array,faces=[];
  for(let j=0;j<f.length;j+=3){
    const a=f[j],b=f[j+1],c=f[j+2];
    if(slots[a]||slots[b]||slots[c])faces.push(a,b,c);
  }
  const sums=new Float32Array((merged.size+1)*3);
  const p=new Vector3(),b=new Vector3(),c=new Vector3();
  return function(){
    sums.fill(0);
    const {normal,position}=attrs;
    for(let j=0;j<faces.length;j+=3){
      p.fromBufferAttribute(position,faces[j]);
      b.fromBufferAttribute(position,faces[j+1]).sub(p);
      c.fromBufferAttribute(position,faces[j+2]).sub(p);
      b.cross(c);
      for(let k=j;k<j+3;k++){
        const id=3*slots[faces[k]];
        sums[id]+=b.x;sums[id+1]+=b.y;sums[id+2]+=b.z;
      }
    }
    for(const {i,k,w} of vertices){
      b.fromArray(sums,k).normalize();
      if(w<1)b.lerp(p.fromBufferAttribute(normal,i),1-w).normalize();
      normal.setXYZ(i,b.x,b.y,b.z);
    }
  };
}
