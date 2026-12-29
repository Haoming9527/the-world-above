import * as T from 'three';
import {HOME,L,SUN_RADIUS,TAU,X,Y,Z,smooth,mod} from '../base/space.js';
import {DAWN,aperture} from '../base/day.js';
import {Yard,rotate,P} from './alloy.js';

const V=(...a)=>new T.Vector3(...a);
const zero=V(0,HOME+1.6,0);
const spans=146;
const rise=Y.clone().applyAxisAngle(Z,.41);

// A projecting image travels below a fixed optical feed. For the two
// inclined branches the centre of the image and the running rail have
// separate paths. Indexing by z gives unambiguous hanger positions.
function joint(i){
  const f=1-Math.abs(1-2*i/spans);
  const h=DAWN+2*Math.asin(f**(1/.9))*(12-DAWN)/Math.PI;
  const hour=i<=spans/2?h:24-h;
  const image=aperture(hour);
  const r=image.distanceTo(zero)*SUN_RADIUS;
  const a=image.clone().addScaledVector(rise,r+26);
  const tangent=aperture(hour+.013).sub(aperture(hour-.013)).normalize();
  if(tangent.lengthSq()<.001)tangent.copy(Z);
  const right=rise.clone().cross(tangent).normalize();
  const up=tangent.clone().cross(right).normalize();
  const pt=(x=0,y=0)=>a.clone().addScaledVector(right,x).addScaledVector(up,y);
  const w=r*.32+3.24;
  return {a,r,image,tangent,right,up,pt,w,top:pt(0,w+11),left:pt(-w,10),side:pt(w,10)};
}

// The collector facets turn across the curve. Their eccentric pivots sit
// on the outer chord, so neither the rising branch nor the aperture cuts
// a facet. Leave room for the projected half-width of each folded vane.
function mirrors(kit,p,q){
  const beam=q.image.clone().sub(p.image);
  const theta=Math.atan2(-beam.x,beam.z);
  const o=rotate(theta,Y).multiply(rotate(.41,Z));
  const facing=Y.clone().applyQuaternion(o);
  const across=rise.clone().cross(beam).normalize();
  const width=p.r*.55+3,depth=beam.length()*.284;
  const extent=(axis,l)=>Math.abs(axis.clone().applyQuaternion(o).dot(across))*l*.5;
  const arm=extent(X,width)+extent(Y,1.83)+extent(Z,depth)+5;
  for(let k=0;k<3;k++){
    const f=(k+.5)/3;
    const base=p.side.clone().lerp(q.side,f);
    const panel=base.clone().addScaledVector(across,arm);
    const pivot=panel.clone().addScaledVector(facing,3.17);
    const heel=base.clone().addScaledVector(facing,3.17+arm*across.dot(facing));
    if(heel.distanceToSquared(base)>.16)kit.rod(base,heel,1.27,P.dark,0,6);
    kit.rod(heel,pivot,1.04,P.steel,0,6);
    kit.rod(panel,pivot,1.82,P.warm,0,8);
    kit.box(panel,width,1.83,depth,o,P.zinc,5);
  }
}
// Keep the real mirror plates through both levels. Distant support tubes
// keep their centres and end joints, but their roundness is subpixel.
// A single open web batch replaces the separately capped tube families.
function guide(kit,parent,rig,path){
  const plates=new Yard(kit.name),low=new Yard('Sunline • distant steel');
  const web={g:new T.CylinderGeometry(.5,.5,1,4,1,true),m:[],color:[],use:[]};
  for(const [tag,b] of kit.groups){
    if(tag==='box'||tag==='rod18_1'){
      plates.groups.set(tag,b);
      kit.groups.delete(tag);
    }else{
      web.m.push(...b.m);web.color.push(...b.color);web.use.push(...b.use);
    }
  }
  low.groups.set('web',web);
  const rail=plates.finish(parent,rig);
  const fine=kit.finish(rail,rig),coarse=low.finish(rail,rig);
  coarse.visible=false;
  function detail(eye,focal){
    // The largest tube has a 1.06 m chord error on the square section.
    // Include half a span when testing the nearest joint. A separate
    // exit distance prevents flicker during automatic resolution changes.
    const range=82+focal*(fine.visible?2.35:2.10);
    let close=false;
    for(const p of path)if(p.a.distanceToSquared(eye)<range*range){close=true;break;}
    fine.visible=close;coarse.visible=!close;
  }
  return {rail,detail};
}
export function optics(parent,rig){
  const kit=new Yard('Sunline • waveguide and optical track');
  const path=Array.from({length:spans+1},(_,i)=>joint(i));
  for(let i=1;i<=spans;i++){
    const p=path[i-1],q=path[i];
    kit.rod(p.top,q.top,3.62,P.zinc,2,10);
    kit.rod(p.left,q.left,2.20,P.warm,0,8);
    kit.rod(p.side,q.side,1.62,P.cable,0,8);
    kit.rod(i%2===0?p.left:p.side,i%2===0?q.side:q.left,1.16,P.steel);
    kit.rod(p.a,q.a,3.12,P.zinc,0,12);
    mirrors(kit,p,q);
  }
  for(const [i,p] of path.entries()){
    kit.strut(p.top,p.left,2,2,P.dark);kit.strut(p.top,p.side,2,2,P.dark);
    kit.rod(p.left,p.side,1.99,P.lip);
    kit.rod(p.a,p.pt(0,10),2.35,P.steel,0,8);
    kit.rod(p.a.clone().addScaledVector(p.tangent,-1.6),
      p.a.clone().addScaledVector(p.tangent,1.6),3.3,P.cable,0,12);
    if(i%4===1||!i||i===spans){
      const a=p.top.clone().addScaledVector(p.tangent,-9.5);
      const b=p.top.clone().addScaledVector(p.tangent,9.5);
      kit.rod(a,b,p.w*.62,P.lip,0,18);
      kit.rod(a.clone().addScaledVector(p.tangent,5),b.clone().addScaledVector(p.tangent,-5),p.w*.68,P.glass,1,18);
    }
  }
  for(const side of [-1,1]){
    const end=path[side<0?0:spans];
    for(const p of [end.a,end.top,end.left,end.side]){
      const tail=p.clone().addScaledVector(Z,side*68);
      kit.rod(p,tail,3.46,P.zinc,0,12);
      kit.rod(tail.clone().addScaledVector(Z,-side*21),tail,6.1,P.warm,2,12);
    }
  }
  const {rail,detail}=guide(kit,parent,rig,path);
  const feed=projector(rail,rig,path);
  return {rail,feed,detail};
}

// Land the two forks of each stay on real truss nodes. The lower leg on
// each branch runs away from the swept solar beam, toward the inner bank.
export function stays(kit,z,r,spot){
  const nearest=Math.round((z/L+.5)*spans);
  const sign=Math.sign(z);
  for(const a of [sign*TAU/6,-sign*TAU/4,TAU/2]){
    const back=spot(a,r-5);
    const rays=[-1,1].map(shift=>{
      const p=joint(nearest+shift).top;
      return {p,v:p.clone().sub(back).normalize()};
    });
    // The two centerlines coincide at the seating. Enclose them in a
    // common barrel until the two glands can be serviced independently.
    // Keep the principal rays and all four endpoint positions intact.
    const [a0,a1]=rays.map(s=>s.v);
    const delta=a0.distanceTo(a1);
    const steep=delta>.2;
    const run=(steep?3.56:3.04)/delta;
    const throat=steep?3.322:3.032;
    const middle=a0.clone().lerp(a1,.5);
    const neck=back.clone().addScaledVector(middle,run);
    middle.normalize();
    const at=d=>neck.clone().addScaledVector(middle,d);
    kit.rod(back,neck,throat,P.dark,0,28);
    kit.rod(at(-.828),at(-.647),throat+.049,P.steel,0,28);
    kit.rod(at(-.332),at(.075),throat+.11,P.lip,0,28);
    for(const {p,v} of rays){
      const along=d=>back.clone().addScaledVector(v,run+d);
      kit.rod(p,back,1.17,P.zinc,0,28);
      kit.rod(p,p.clone().addScaledVector(v,-14),2.29,P.lip,0,28);
      kit.rod(along(-.32),along(1.92),1.367,P.steel,0,28);
      kit.rod(along(.249),along(.533),1.429,P.lip,0,28);
      kit.rod(along(1.68),along(1.838),1.392,P.dark,0,28);
    }
  }
}

// Paired shoes on the underside of the feed pipe carry the prism housing.
// Its last optic forms an image in the air beyond the polished exit pupil.
// At night return the unlit carriage to the east without a cut at midnight.
function projector(parent,rig,path){
  const kit=new Yard('Sunline • tracking head');
  const runner=new Yard('Sunline • roller saddle');
  const drum=(radius,a,b,color,k=0)=>kit.rod(V(0,a,0),V(0,b,0),radius,color,k,24);
  for(const s of [-1,1]){
    runner.box(V(s*3.52,-1.76,0),1.1,4.21,12.45,rotate(0),P.dark,2);
    runner.box(V(s*4.12,-1.79,0),.27,2.43,11.82,rotate(0),P.warm);
    for(const t of [-1,1]){
      const z=t*4.3;
      const at=x=>V(s*x,-.24,z);
      runner.rod(at(2.99),at(4.86),1.31,P.lip,0,16);
      runner.rod(at(4.78),at(5.02),.78,P.cable,0,16);
      runner.rod(at(4.91),at(5.1),.34,P.oxide,0,16);
      kit.rod(V(s*2.73,-7.68,t*1.94),V(s*2.4,-11,t*1.93),.49,P.lip,0,8);
      kit.rod(V(s*2.81,-11,t*1.81),V(s*3.76,-19.7,t*2.87),.37,P.warm,0,8);
      runner.box(V(s*3.69,-3.78,z+1.81*t),.82,.6,.52,rotate(0),P.oxide,3);
    }
  }
  runner.box(V(0,-4,0),8.4,1.22,12.7,rotate(0),P.zinc);
  kit.batch('swivel',()=>new T.SphereGeometry(1,20,12),
    V(0,-6.42,0),V(2.83,2.83,2.83),rotate(0),P.cable,2);
  drum(3.69,-7.32,-8.77,P.dark,2);
  drum(2.97,-8.61,-10.51,P.steel);
  drum(3.79,-10.34,-11.74,P.lip);
  drum(2.87,-11.56,-16.74,P.cable,2);
  drum(3.55,-16.45,-18.68,P.steel);
  drum(4.94,-18.64,-20.52,P.zinc);
  drum(4.73,-20.5,-22.76,P.dark,2);
  drum(4.98,-22.61,-23.73,P.warm);
  drum(4.61,-23.6,-24.19,P.cable);
  drum(4.26,-24.05,-24.27,P.glass,5);
  for(let i=0;i<16;i++){
    const a=TAU*i/16;
    const pt=r=>V(r*Math.sin(a),0,r*Math.cos(a));
    kit.box(pt(4.92).setY(-21.55),.54,2.7,.63,rotate(a,Y),P.steel);
    kit.box(pt(3.06).setY(-14.05),.63,5.06,.54,rotate(a,Y),P.zinc);
  }
  const group=kit.finish(parent,rig),truck=runner.finish(parent,rig);
  const shell=new Yard('Sunline • distant projector');
  for(const [r,a,b,c,k] of [[5.1,0,-4.6,P.steel,0],[3.45,-4.6,-18.6,P.cable,0],
    [4.98,-18.6,-23.9,P.warm,0],[4.26,-23.9,-24.27,P.glass,5]]){
    shell.rod(V(0,a,0),V(0,b,0),r,c,k,8);
  }
  const distant=shell.finish(parent,rig);
  distant.visible=false;
  const origin=V(),reach=V(),x=V(),y=V(),z=V(),m=new T.Matrix4();
  function update(camera,focal){
    const h=mod(rig.uniforms.uHour.value-18.25,24);
    if(h<11.5)aperture(24-DAWN-2*(12-DAWN)*smooth(0,11.5,h),origin);
    else origin.copy(rig.uniforms.uAperture.value);
    const t=(origin.z/L+.5)*spans;
    const i=Math.max(0,Math.min(spans-1,Math.floor(t)));
    const a=path[i],b=path[i+1],f=t-i;
    group.position.lerpVectors(a.a,b.a,f);
    y.subVectors(group.position,origin).normalize();
    reach.lerpVectors(a.tangent,b.tangent,f).normalize();
    x.crossVectors(y,reach).normalize();
    z.crossVectors(x,y).normalize();
    group.quaternion.setFromRotationMatrix(m.makeBasis(x,y,z));
    // The saddle follows the grade. A ball bearing lets the projection
    // tube independently track the image below the inclined branches.
    truck.position.copy(group.position);
    y.crossVectors(reach,x).normalize();
    truck.quaternion.setFromRotationMatrix(m.makeBasis(x,y,reach));
    distant.position.copy(group.position);
    distant.quaternion.copy(group.quaternion);
    if(camera){
      const range=focal*(group.visible?1.86:1.62);
      group.visible=truck.visible=group.position.distanceToSquared(camera.position)<range*range;
      distant.visible=!group.visible;
    }
  }
  return {group,truck,distant,update};
}
