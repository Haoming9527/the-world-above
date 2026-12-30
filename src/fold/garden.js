import * as T from 'three';
import {boxGeo} from '../base/form.js';
import {rng,TAU} from '../base/space.js';
import {S,Z,sides,absolute} from './route.js';
import {Shell,coat} from './form.js';

export const plots=[
  {x:-5.618,seat:203.918,bed:206.43,size:.96},
  {x:5.807,seat:204.981,bed:207.521,size:1.104}
];
export const bedWidth=3.569,bedDepth=3.743,footX=.991;
export const lantern=bedWidth/2-.073;
const rest=.119;

// Reuse the same rounded timber profiles with continuous grain along x.
// Transform their authored corner normals into the local gravity frame.
function joiner(){
  const wood=new Shell(),profiles=new Map(),rand=rng(1998);
  const p=new T.Vector3(),n=new T.Vector3();
  const local=new T.Matrix4(),world=new T.Matrix4();
  wood.normals=[];
  function plank(frame,x,y,z,width,height,depth,r,angle,shade){
    const code=[width,height,depth,r].join('/');
    if(!profiles.has(code))profiles.set(code,boxGeo([width,height,depth],r,{swap:'x',detail:1}));
    const g=profiles.get(code),base=wood.positions.length/3;
    const ink=coat(0xa89b90,shade);
    const offset=rand(-1.28,.99),start=rand(-.44,1.5);
    local.makeRotationX(angle);local.setPosition(x,y,z);
    world.multiplyMatrices(frame.mat,local);
    const {position,normal,uv}=g.attributes;
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(world);
      n.fromBufferAttribute(normal,i).transformDirection(world);
      wood.normals.push(n.x,n.y,n.z);
      wood.vertex(p,uv.getX(i)+offset,uv.getY(i)+start,ink);
    }
    for(const ix of g.index.array)wood.indices.push(base+ix);
  }
  return {wood,plank};
}

function seating({app,k,f,m},{x,seat:t},plank){
  k.origin(S+x,rest,Z(t));
  const frame=k.frame;
  const width=2.7,tilt=-Math.atan(.067),lean=-Math.atan(.245);
  // The round tubes share the 20-sided stock of the girder bearing pins.
  // Each support has two spreading legs on a common bolted foot. Sit
  // the saddle directly against the lower plane of all seven boards.
  for(const side of sides){
    const a=side*footX;
    k.box(f.graphite,a,.027,0,.142,.054,.596,{level:2});
    k.box(f.flange,a,.055,0,.13,.012,.569,{level:3});
    for(const sign of sides){
      k.peg(f.zinc,[a,.051,.209*sign],[a,.366,.157*sign],.049,{seg:20,level:2});
      k.post(f.bronze,a,.061,.269*sign,.013,.011,{level:3,seg:6});
    }
    k.box(f.graphite,a,.367,0,.126,.081,.552,{rot:[tilt,0,0],level:2});
    k.peg(f.graphite,[a,.326,-.24],[a,.818,-.361],.043,{seg:20,level:2});
    k.peg(f.bronze,[a,.447,.145],[a,.651,.175],.021,{seg:20,level:2});
    k.peg(f.graphite,[a,.461,.147],[a,.487,.15],.031,{seg:8,level:3});
    k.box(f.zinc,a,.664,-.267,.076,.053,.061,{level:3});
    plank(frame,a,.663,-.031,.078,.047,.461,.013,0,.886);
  }
  k.box(f.brick,0,.327,0,2.042,.103,.082,{level:2});
  k.box(f.flange,0,.345,.135,1.869,.071,.087,{level:2});
  k.box(m.lamp,0,.305,.135,1.788,.016,.039,{level:2});
  for(let i=-3;i<=3;i++){
    const z=i*.076,y=.432+.067*z;
    plank(frame,0,y,z,width,.054,.067,.009,tilt,.762+.02*(i+3));
    for(const sign of sides){
      k.post(f.bronze,footX*sign,y+.027,z-.0018,.006,.003,{seg:6,level:4,rot:[tilt,0,0]});
    }
  }
  for(let i=0;i<4;i++){
    const y=.541+i*.094,z=-.245-.245*(y-.557);
    plank(frame,0,y,z,width,.089,.051,.0085,lean,.816+i*.031);
    for(const sign of sides){
      k.peg(f.bronze,[footX*sign,y,z],[footX*sign,y+.0067,z+.0268],.007,{seg:6,level:4});
    }
  }
  app.barriers.box(S+x,Z(t)-.067,width,.684,rest-.08,rest+.877);
}

function earth(ground,x,t,plants,rand){
  // Actual uneven planting depth. Keep the roots in contact, with a
  // shallow mound between the masonry courses and the trunk flare.
  const n=24,a=(bedWidth-.288)/2,b=(bedDepth-.288)/2;
  const tone=coat(0xbdaa96);
  const v=new T.Vector3();
  const height=(u,w)=>.266+.056*(1-(u/a)**2)*(1-(w/b)**2)+
    .0065*Math.sin(5.85*u+3.6*w)+.004*Math.cos(w*9.2-u*4.1);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=a*(2*i/n-1),w=b*(2*j/n-1);
    const h=height(u,w)+rand(-.008,.008);
    const base=ground.positions.length/3;
    const dist=Math.min(a-Math.abs(u),b-Math.abs(w));
    let shade=(1-.48*Math.exp(-16*dist))*rand(.88,1.136);
    for(const plant of plants){
      const r=(u-plant.u)**2+(w-plant.v)**2;
      shade*=1-.62*Math.exp(-r/plant.shadow);
    }
    ground.vertex(absolute(t+w,x+u,rest+h,v),x+u,t+w,tone,shade);
    if(i>0&&j>0){
      const prev=base-n-1;
      ground.indices.push(prev-1,prev,base-1,base-1,prev,base);
    }
  }
  return height;
}

function nursery({app,k,f,m},{x,bed:t,size},ground){
  const w=bedWidth,d=bedDepth;
  const rand=rng(2179+Math.round(x*11));
  k.origin(S+x,rest,Z(t));
  k.box(m.limestone,0,.105,0,w-.039,.226,d-.039,{level:2,tone:.567});
  k.box(m.limestone,0,.21,0,w-.012,.047,d-.012,{level:2,tone:.753});
  for(const s of sides){
    // Slip joints break up each long course. A narrow bronze drip bead
    // separates the chamfer of the copings from the plinth below.
    for(let i=-1;i<=1;i++){
      k.box(m.limestone,i*w/3,.294,s*(d-.151)*.5,w/3-.004,.113,.151,{level:2,tone:rand(.728,.822)});
      k.box(m.limestone,s*(w-.151)*.5,.294,i*(d-.302)/3,.151,.113,(d-.302)/3-.004,
        {level:2,tone:rand(.759,.86)});
    }
    k.box(f.bronze,0,.235,s*(d-.054)/2,w-.032,.026,.061,{level:2});
    k.box(f.bronze,s*(w-.054)/2,.235,0,.061,.026,d-.112,{level:2});
    k.box(f.black,0,.236,s*(d-.193)/2,w-.077,.058,.095,{level:2});
    k.box(f.black,s*(w-.193)/2,.236,0,.095,.058,d-.268,{level:2});
  }
  app.barriers.box(S+x,Z(t),w,d,rest-.17,rest+.351);
  // A shield and two louvres conceal each lamp from the bridge.
  const inward=-Math.sign(x),at=inward*lantern;
  k.box(f.graphite,at,.373,0,.144,.058,.596,{level:2});
  k.box(f.brick,at,.66,0,.115,.553,.427,{level:2});
  k.box(f.bronze,at,.946,0,.128,.038,.477,{level:2});
  k.box(f.flange,at,.976,0,.141,.023,.489,{level:2});
  k.box(f.graphite,at+.06*inward,.807,0,.02,.201,.37,{level:2});
  k.box(m.lamp,at+.073*inward,.807,0,.011,.161,.331,{level:2});
  for(const y of [.79,.846,.904]){
    k.box(f.bronze,at+.104*inward,y,0,.089,.012,.367,
      {rot:[0,0,-.31*inward],level:3});
  }
  const plants=[];
  function pit(species,u,v,size){
    const shadow=(species==='pear'?.22:species==='shrub'?.39:.157)*size*size;
    plants.push({species,u,v,size,shadow,theta:rand(0,TAU),shade:rand(.73,1)});
  }
  pit('pear',-.124,.071,size);
  // Sparse below the trunk. Grasses occupy the bright northern edges,
  // with three clumps of evergreen shielding the ends of the bench.
  const delta=rand(-.18,.18);
  for(let i=0;i<16;i++){
    const theta=i*TAU/16+delta;
    const a=Math.sin(theta),b=Math.cos(theta);
    const r=rand(1.08,1.32)/Math.max(Math.abs(a),Math.abs(b));
    const bush=i===5||i===10||i===15;
    pit(bush?'shrub':'grass',a*r,b*r,bush?rand(.432,.616):rand(.368,.631));
  }
  for(let i=0;i<8;i++){
    const theta=i*TAU/8+.27;
    const r=rand(.57,.846);
    pit('grass',Math.sin(theta)*r,Math.cos(theta)*r,rand(.271,.45));
  }
  const height=earth(ground,x,t,plants,rand);
  for(const {species,u,v,size:scale,theta,shade} of plants){
    app.woods.plant(species,S+x+u,Z(t+v),{
      h:rest+height(u,v)-.017,size:scale,theta,shade,solid:false
    });
  }
}

export function furniture(ctx){
  const {wood,plank}=joiner(),soil=new Shell();
  for(const plot of plots){
    seating(ctx,plot,plank);
    nursery(ctx,plot,soil);
  }
  const earthMat=ctx.app.depot.field('bank',{normalScale:1.16,vertexColors:true});
  const timber=ctx.m.oak.clone();
  timber.vertexColors=true;
  timber.roughness=1.387;
  return [
    soil.add(ctx.group,earthMat,'Tree pits',{cast:false,finish:false}),
    wood.add(ctx.group,timber,'Bench slats',{finish:false})
  ];
}
