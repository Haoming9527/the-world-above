import * as T from 'three';
import {Bench,F,TAU,X,shift,sides} from '../cycles/workshop.js';
import {BB,FRONT,REAR,CENTER,PITCH,DRIVE_LINE,BELT_TEETH} from '../cycles/drive.js';
import {HUB,WHEELBASE} from '../cycles/wheels.js';
import {joints} from '../civic/articulation.js';
import {hardware,pedals} from './hardware.js';
import {closeSaddle,lowerSeat,springShare} from './saddle.js';
import {bellHardware} from './bell.js';
import {trim,basketTrim} from './trim.js';
import {downTube,steeringCurves,marketCurves,hoseShare} from './curves.js';

// Retain the city's hub drive dimensions. A replaceable roller cassette
// uses the same pitch, 50:22 ratio and closed pitch path as the fleet.
const rear=[0,HUB,WHEELBASE];
const delta=FRONT-REAR,alpha=Math.asin(delta/CENTER);
const top=alpha-Math.asin((HUB-BB[1])/CENTER),bottom=top+Math.PI-2*alpha;
const run=Math.sqrt(CENTER*CENTER-delta*delta),arc=REAR*(bottom-top);
const length=PITCH*BELT_TEETH;
const advance=50*PITCH/TAU;
const frontExit=shift(BB,DRIVE_LINE,FRONT*Math.cos(top),FRONT*Math.sin(top));
const rearExit=shift(rear,DRIVE_LINE,REAR*Math.cos(bottom),REAR*Math.sin(bottom));
const firstLink=Object.keys(joints).length+5;

function pinAt(d,v){
  if(d<run)return v.set(DRIVE_LINE,frontExit[1]-d*Math.sin(top),frontExit[2]+d*Math.cos(top));
  d-=run;
  if(d<arc)return v.set(DRIVE_LINE,HUB+REAR*Math.cos(top+d/REAR),WHEELBASE+REAR*Math.sin(top+d/REAR));
  d-=arc;
  if(d<run)return v.set(DRIVE_LINE,rearExit[1]-d*Math.sin(bottom),rearExit[2]+d*Math.cos(bottom));
  const a=bottom+(d-run)/FRONT;
  return v.set(DRIVE_LINE,BB[1]+FRONT*Math.cos(a),BB[2]+FRONT*Math.sin(a));
}

// One rigid transform per stamped plate pair. Each pair shares its end
// pin with the next pair. The return arc is sampled along its own radius.
export function driveChain(skeleton){
  const a=new T.Vector3(),b=new T.Vector3();
  const bones=skeleton.bones;
  if(bones.length!==firstLink)throw Error('Cycle control joints missing');
  for(let i=0;i<BELT_TEETH;i++){
    const link=new T.Bone();
    link.name='link '+i;
    bones.push(link);skeleton.boneInverses.push(new T.Matrix4());
  }
  skeleton.init();
  let last;
  return function roll(turn){
    if(turn===last)return;
    last=turn;
    const offset=T.MathUtils.euclideanModulo(turn*advance,length);
    pinAt(offset,a);
    for(let i=0;i<BELT_TEETH;i++){
      let d=offset+(i+1)*PITCH;
      if(d>=length)d-=length;
      pinAt(d,b);
      const u=(b.y-a.y)/PITCH,v=(b.z-a.z)/PITCH;
      const k=1/Math.sqrt(u*u+v*v);
      bones[firstLink+i].matrixWorld.set(
        1,0,0,DRIVE_LINE,
        0,v*k,u,a.y,
        0,-u*k,v,a.z,
        0,0,0,1
      );
      a.copy(b);
    }
  };
}

function gear(g,back){
  const r=back?REAR:FRONT,n=back?22:50;
  const c=shift(back?rear:BB,DRIVE_LINE);
  const inner=r*(back?.69:.81);
  const point=(a,r,x=0)=>shift(c,x,r*Math.cos(a),r*Math.sin(a));
  const start=back?top-run/REAR:top;
  // Let the roller seats clear each 6.5 mm bush. The shorter
  // burnished crown passes between the inner steel cheeks.
  const cut=[-.00374,-.00303,.00093,.00205,.00093,-.00303];
  const section=[[-.0015,inner],[-.0015,r-.005],[-.00119,0],[.00119,0],[.0015,r-.005],[.0015,inner],[-.0015,inner]];
  g.patch(F.steel,6*n,6,(u,v,i,j)=>{
    const [x,y]=section[j];
    return point(start+u*TAU,y||r+cut[i%6],x);
  },{wrapU:true});
  const count=back?4:5;
  for(let i=0;i<count;i++){
    const a=TAU*i/count;
    g.pipe(F.black,point(a-.09,.014),point(a+.28,inner+.003),back?.005:.008,9,.0057);
    if(!back)g.bolt(point(a+.28,inner-.003,.005),X,.0031,F.steel);
  }
  g.barrel(F.steel,c,X,.019,.018,n);
  if(!back){
    // Rolled guard shields trousers, with a 3 mm gap to the outer pins.
    g.turn(F.enamel,c,X,[[.008,inner],[.008,r+.002],[.010,r+.003],[.012,r+.001],[.012,inner],[.008,inner]],64);
    g.turn(F.nickel,c,X,[[.0121,r-.003],[.0127,r-.003],[.0127,r-.001]],64);
    for(let i=0;i<5;i++){
      const a=TAU*i/5+.28;
      g.barrel(F.black,point(a,inner+.001,.005),X,.0057,.011,9);
      g.bolt(point(a,inner+.001,.012),X,.0035,F.steel);
    }
  }
}

function link(g,outer){
  const r=outer?.00428:.00404,x=outer?.0036:.00256;
  const outline=[];
  for(const s of [0,1]){
    for(let j=0;j<=6;j++){
      const a=Math.PI*(s+j/6);
      outline.push([r*Math.cos(a),PITCH*(1-s)+r*Math.sin(a)]);
    }
    outline.push([s?r*.78:-r*.78,PITCH*.5]);
  }
  // Stamped plates have a slight waist and a narrow edge catching the
  // environment. Alternate the inner and outer leaves along the path.
  for(const side of sides){
    const count=outline.length;
    const start=g.count;
    g.patch(outer?F.steel:F.black,count,2,(u,v,i,j)=>{
      const [y,z]=outline[i%count];
      const k=j===2?.94:1;
      return [side*(x+[-.00044,.00032,.00046][j]),y*k,(z-PITCH*.5)*k+PITCH*.5];
    },{wrapU:true,flip:side<0});
    const base=start+2*(count+1);
    const centre=g.count;
    g.point(outer?F.steel:F.black,side*(x+.00046),0,PITCH*.5,side,0,0,.5,.5);
    for(let i=0;i<count;i++)g.triangle(base+i,base+i+1,centre,side<0);
    // Both cheek interiors can be seen at grazing angles through the
    // next pair of rollers. Close the stamped lip with a flat, oiled face.
    const back=g.count;
    for(const [y,z] of outline)g.point(F.steel,side*(x-.00044),y,z,-side,0,0,
      .5+.45*y/r,.5+.43*(z-PITCH*.5)/(r+PITCH*.5),outer?.38:.23);
    g.point(F.steel,side*(x-.00044),0,PITCH*.5,-side,0,0,.5,.5,.32);
    for(let i=0;i<count;i++)g.triangle(back+i,back+(i+1)%count,back+count,side>0);
  }
  g.pipe(F.steel,[-.00235,0,0],[.00235,0,0],.00325,10);
  const pin=g.count;
  g.turn(F.steel,[0,0,0],X,[[-.00454,.00144,.32],[-.00423,.00187,.53],
    [.00423,.00187,.53],[.00454,.00144,.32]],9);
  for(const side of sides){
    const base=side<0?pin:pin+30,centre=g.count;
    g.point(F.steel,side*.00455,0,0,side,0,0,.5,.5,.27);
    for(let i=0;i<9;i++)g.triangle(base+i,base+i+1,centre,side<0);
  }
}

// Generate the two link topologies once, then populate a single skinned
// draw. Positions, UVs, normals and per-joint indices are shared by all
// bikes. Only the palette is animated.
let geometry,courierParts;
export function chainGeometry(courier=false){
  if(geometry)return courier?courierParts:geometry;
  const g=new Bench(0);
  // Variant-specific tubes straddle the common parts. Both frames
  // still use one contiguous draw and the same index and vertex buffers.
  downTube(g,true);
  pedals(g,true);
  const marketStart=g.corners;
  g.section(joints.crank);gear(g,false);
  g.section(joints.driven);gear(g,true);
  const first=g.count,firstFace=g.corners,linkRange=g.ranges.length;
  g.section(firstLink);link(g,false);
  g.section(firstLink+1);link(g,true);
  const vertices=g.count-first,indices=g.corners-firstFace;
  for(let i=2;i<BELT_TEETH;i+=2){
    for(let j=0;j<2;j++)g.ranges.push([firstLink+i+j,g.ranges[linkRange+j][1]+vertices*i/2]);
    for(const [arr,width] of [[g.pos,3],[g.nor,3],[g.uv,2],[g.tint,3]])
      arr.copyWithin(g.count*width,first*width,(first+vertices)*width);
    for(let j=0;j<indices;j++)g.faces[g.corners++]=g.faces[firstFace+j]+g.count-first;
    g.count+=vertices;
  }
  hardware(g);
  bellHardware(g,Object.keys(joints).length+2);
  trim(g);
  closeSaddle(g);
  steeringCurves(g);
  const common=g.corners;
  downTube(g,false);
  pedals(g,false);
  basketTrim(g);
  marketCurves(g);
  const result=g.finish();
  geometry=result.geometry;
  geometry.setDrawRange(marketStart,g.corners-marketStart);
  const colors=new Uint16Array(result.tint.length),ids=new Uint8Array(g.count*4),weights=new Uint8Array(ids.length);
  for(let i=0;i<g.ranges.length;i++){
    const [part,a]=g.ranges[i],b=g.ranges[i+1]?.[1]??g.count;
    const id=part===lowerSeat?joints.seat:part;
    // A thin film of oil darkens steel immediately behind the guard.
    const shade=id<firstLink?.86:.73;
    for(let j=a;j<b;j++){
      ids[4*j]=id;weights[4*j]=255;
      if(part===lowerSeat)ids[4*j+2]=springShare(g.pos[3*j+1]);
      if(id===joints.steer&&g.coating[j]===F.matte.tile&&g.pos[3*j+1]<1.071)
        ids[4*j+2]=hoseShare(g.pos[3*j],g.pos[3*j+1],g.pos[3*j+2]);
      // Flags 1–3 are reserved for the fleet belt. The new frame paint
      // and sleeve use 4 and 5, while 6 marks the saddle hide. Flag 8
      // identifies the brushed tube but retains the usual steel tint.
      const tint=result.palette[j];
      if(tint)ids[4*j+3]=tint+3;
      for(let k=3*j;k<3*j+3;k++)colors[k]=Math.min(65535,Math.round(65535*result.tint[k]*(tint&&tint!==5?1:shade)));
    }
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3,true));
  geometry.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
  geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.5,WHEELBASE/2),1.06);
  courierParts=new T.BufferGeometry();
  for(const [key,a] of Object.entries(geometry.attributes))courierParts.setAttribute(key,a);
  courierParts.setIndex(geometry.index);
  courierParts.setDrawRange(0,common);
  courierParts.boundingSphere=geometry.boundingSphere;
  return courier?courierParts:geometry;
}
