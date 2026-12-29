import {Quaternion,Vector3} from 'three';
import {X,Y,TAU,groundQuat,toXYZ,rng,smooth,clamp} from '../base/space.js';
import {shelfRoom} from '../land/riverpark.js';
import {bays,terracing} from './berms.js';
import {ladders} from './deposits.js';

// Shrubs are concentrated on the higher, drier gravel behind the
// retaining sill. The lower row of reedmace is regularly inundated.
export function channelGardens(app,{root,spacing,outside}){
  const started=performance.now();
  const beds=bays.map(terracing);
  const shrubs=[],reeds=[],vines=[],margin=[];
  const rotation=new Quaternion(),turn=new Quaternion();
  const space=spacing();
  const grove=app.woods.grove;
  for(const bed of beds){
    const rand=rng(7538+bed.index*1237);
    const pigment=rand(.75,1.06);
    const tall=rand(.88,1.25);
    const near=bed.start,far=bed.end;
    const start=shrubs.length;
    for(let i=0;i<bed.area*1.05;i++){
      const site=bed.sample(rand(near+.5,far-.5),rand(.277,.85));
      const {s,h,z,scrub,width,d}=site;
      const density=1-.35*site.v;
      const size=Math.min(2.51,tall*scrub*rand(.61,1.18)*density);
      if(size<.41||width-d<.24*size||d<.84+.137*size)continue;
      const broad=size*rand(.69,1.06);
      if(!space(s,z,.547*broad))continue;
      const scale=new Vector3(broad,size,broad*rand(.68,.98));
      const theta=rand(0,TAU);
      groundQuat(s,rotation).multiply(turn.setFromAxisAngle(Y,theta));
      const seat=h-.07-.109*size;
      const p=toXYZ(s,seat,z);
      const shade=pigment*rand(.72,1.09);
      const span=Math.max(...scale.toArray());
      grove.add('shrub',p,rotation,scale,-1,shade,(size>.71?11.72:7.7)/span);
      shrubs.push({s,z,seat,size,broad,theta,scale,bed:bed.index});
    }
    const dew=rand(.71,1.02),spent=rand(.057,.353),hue=rand(.88,1.16);
    for(let i=0;i<bed.area*3.91;i++){
      const site=bed.sample(rand(near+.27,far-.27),rand(.27,.97));
      const {s,h,z,d,width,u}=site;
      const apron=width-d;
      if(apron<.231||d<.79)continue;
      const cluster=.67+.24*Math.sin(.744*u+.539*d)+.13*Math.sin(u*2.11-d);
      if(rand()>cluster+.15)continue;
      const outline=rand(.68,1.16);
      if(!space(s,z,.135*outline))continue;
      let shade=1;
      for(let i=start;i<shrubs.length;i++){
        const p=shrubs[i];
        const distance=Math.hypot(p.s-s,p.z-z);
        shade=Math.min(shade,.64+.36*smooth(.28,1.04,distance/p.broad));
      }
      const height=hue*rand(.61,1.31)*(.69+.89*cluster)*(.61+.39*smooth(.27,.91,apron));
      const kind=rand()<spent?10:rand()<.36?9:8;
      const plant=root(kind,s,h-.061,z,outline,height,outline,rand(0,TAU),0,0,dew*shade*rand(.85,1.13),rand());
      plant.bed=bed.index;
      reeds.push(plant);
    }
    // Fragments of the gravel packing break the soil between the new
    // shoots. Fine sedge clumps follow the outer, repeatedly wet lip.
    const edge=rng(71895+bed.index*83);
    const emit=(id,site,y,w,height,length,dye)=>{
      const q=root(id,site.s,site.h+y,site.z,w,height,length,edge(0,TAU),0,0,dye,edge());
      q.bed=bed.index;
      margin.push(q);
    };
    for(let t=near+.4;t<far-.3;t+=edge(.435,1.85)){
      const start=edge(.36,.96),radius=edge(.31,1.28);
      const stone=edge()<.63;
      for(let j=0;j<radius*(stone?12.5:9.3);j++){
        const u=t+edge(-radius,radius);
        if(u<near+.23||u>far-.23)continue;
        const site=bed.sample(u,clamp(start+edge(-.21,.21),.24,.893));
        if(site.d<.82||site.width-site.d<.217)continue;
        const gravel=edge()<.24||stone&&edge()<.82;
        const size=gravel?edge(.161,.455)*(1-.44*j/(radius*12.5)):edge(.361,.781);
        if(!space(site.s,site.z,size*(gravel?.354:.154)))continue;
        if(gravel)emit(Math.floor(edge(0,8)),site,-size*.024,size,size*edge(.68,1.16),size*edge(.72,1.11),edge(.73,1.38));
        else emit(11,site,-.055,size,size*edge(.85,1.35),size,edge(.68,1.18));
      }
    }
    for(let u=near+.27;u<far-.27;u+=edge(.193,.421)){
      const site=bed.sample(u,edge(.815,.91));
      if(site.width-site.d<.198||!space(site.s,site.z,.077))continue;
      const size=edge(.393,.818);
      emit(11,site,-.045,size,size*edge(.74,1.27),size,edge(.71,1.22));
    }
  }
  // Trailing ivy rooted under the coping is additional to the older,
  // shorter shoots. Long drapes grow toward the end of a wetter reach.
  const rand=rng(629323);
  for(const [a,b,size] of [
    [-207,-200,1.14],[-194,-190,.79],[-183,-178,1.07],[-163,-154,.96],[-151,-146,.62],
    [-138,-123,1.09],[-116,-112,1.02],[-96,-87,1.12],[-85,-79,1.04],
    [-68,-59,.88],[-55,-51,.54],[-49,-39,.94],[-34,-24,1.16],[-13,-5,1.14],
    [1,5,.97],[8,16,.74],[31,36,.87],[39,43,1.11],[47,53,.91],[56,59,.54],[95,101,1.06]
  ]){
    const centre=rand(.3,.79),tint=rand(.74,1.08);
    for(let s=a;s<b;){
      const profile=1-.77*Math.abs((s-a)/(b-a)-centre);
      const scale=new Vector3(rand(.67,1.49),size*profile*rand(.71,1.27),rand(.81,1.33));
      const span=Math.max(scale.x,scale.y,scale.z);
      if(outside(app,s,-332,.915*scale.x+.172,shelfRoom)){
        groundQuat(s,rotation).multiply(turn.setFromAxisAngle(X,-Math.atan(1/5.5)));
        grove.add('ivy',toXYZ(s,-.047,-332),rotation,scale,-1,tint*rand(.82,1.04),11.7/span);
        vines.push({s,scale});
      }
      s+=rand(.57,1.547)*scale.x;
    }
  }
  // Taller seed grass along the unmown side of the walk. Keep the
  // landward foot and all furniture envelopes free at their true sizes.
  const grasses=[];
  for(let centre=-205;centre<98;centre+=rand(3.2,13.9)){
    const spread=rand(.63,3.2),u=rand(.65,2.85);
    const stature=rand(.39,.94),dye=rand(.81,1.13);
    for(let i=0;i<spread*6.1;i++){
      const s=centre+rand(-spread,spread);
      const z=-332-Math.max(.629,u+rand(-1.21,1.09));
      const size=stature*rand(.61,1.191);
      const r=.651*size;
      if(ladders.some(x=>Math.abs(s-x)<.69+r&&z> -334.16))continue;
      if(!outside(app,s,z,r,shelfRoom)||app.woods.forest.query(s,z,.18*size)>0)continue;
      if(!space(s,z,.188*size))continue;
      const theta=rand(0,TAU),seat=-.028*size;
      groundQuat(s,rotation).multiply(turn.setFromAxisAngle(Y,theta));
      grove.add('grass',toXYZ(s,seat,z),rotation,size,-1,dye*rand(.73,1.12));
      grasses.push({s,z,seat,theta,size,r});
    }
  }
  const stats={area:beds.reduce((n,b)=>n+b.area,0),shrubs:shrubs.length,reeds:reeds.length,vines:vines.length,
    grasses:grasses.length,
    margin:margin.length,ms:performance.now()-started};
  return {beds,shrubs,reeds,margin,vines,grasses,stats};
}

