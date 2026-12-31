import * as T from 'three';
import {rng,Y,TAU} from '../base/space.js';
import {group,material,luminary} from '../base/form.js';
import {works,Frame} from './works.js';
import {COURT} from './address.js';
import {paint,plaque,label,arrow,line,disk,flower} from './wayfinding.js';
import {join} from './finish.js';
import {rainBed} from './rainbeds.js';
import {GROVE} from '../grove/index.js';
import {createCycles} from '../cycles/index.js';

const half=Math.PI/2, pi=Math.PI;
const sides=[-1,1];
const norm=new T.Vector3();
export function plantAt(app,frame,x,y,z,type,size=1,theta=0,variant=-1,shade=1,solid=false,retain=0){
  const p=frame.point(x,y,z);
  const q=frame.q.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,theta));
  app.woods.grove.add(type,p,q,size,variant,shade,1,retain);
  if(solid){
    const a=frame.intrinsic(x,y,z);
    const spec=GROVE[type];
    app.barriers.post(a.x,a.z,spec.trunk*size+.018,a.y-.031,a.y+size*spec.height*.55);
  }
}

export function avenue(app,pad,seed,name){
  const {m}=app.quay;
  const K=works(app,{name});
  const rand=rng(seed);
  const benches=[],shade=[],people=[],anchors=[];
  const letters=group(app.scene,name+' • signs'),points=[];
  const frosted=luminary(0xffca94,9.67,0xeedcc4);
  frosted.name='Public lantern • opal glass';
  frosted.userData.lantern=.018;frosted.userData.bakePower=11.9;
  const lens=luminary(0xffcb89,18.26,0xfff0d2);
  lens.name='Public lantern • downlight';
  lens.userData.lantern=.016; lens.userData.bakePower=37.45;
  const soil=app.depot.field('bank',{color:0x8e664a});
  const humus=app.depot.field('bank',{color:0x877259,roughness:1.621});
  // Planting beds double as low seating walls and as storage in the
  // rainwater loop. The tops are split at the precast section joints.
  function bed(frame,w,d,spec=null,high=.38,color=0xfefcf4){
    K.set(frame);const y=high-.116;
    // A capped bed and its dark soil must survive as long as its concrete
    // base is visible from the residential decks above the promenade.
    const schedule=spec?.[5];
    const rain=schedule==null?null:rainBed(K,m,w,d,high,color,humus,schedule,spec[0],spec[1]);
    const cap=rain||frame.p.z< -118?1:2;
    K.block(0,.3,0,w+.082,.559,d+.082);
    if(!rain){
      K.box(m.cinder,0,.102,0,w-.064,.36,d-.064,{tone:.631});
      K.box(m.concrete,0,y*.5+.027,0,w,y+.054,d,{tone:.827,color});
      for(const s of sides){
        K.box(m.limestone,0,high-.052,s*(d*.5-.084),w+.069,.105,.236,{tone:.79,level:cap});
        K.box(m.oil,0,high-.121,s*(d*.5+.015),w+.033,.032,.034,{level:3});
        const n=Math.ceil(d/2.32);
        for(let k=0;k<n;k++){
          const L=(d-.406)/n;
          const z=(k-(n-1)*.5)*L;
          K.box(m.limestone,s*(w*.5-.083),high-.052,z,.237,.105,L-.003,{tone:.804,level:cap});
        }
      }
      K.box(cap===1?humus:soil,0,high-.066,0,w-.354,.076,d-.354,{tone:.913,level:cap});
    }
    if(spec){
      const [type,k,variant=-1,lean=rand(-.26,.27),turn]=spec;
      const angle=rand(0,TAU);
      plantAt(app,frame,.0,high-.082,lean,type,k,turn??angle,variant,1,true,cap===1?190:0);
      shade.push({frame,type,size:k,x:0,h:high-.082,z:lean});
    }
    // Lush patches separated by the tree's root flare. New plantings
    // mix ground orchids, low evergreen and grasses in the shade.
    const rows=Math.max(1,Math.round((w-.54)/.587));
    const cols=Math.max(1,Math.round((d-.56)/.511));
    const u=rows>1?(w-.887)/(rows-1):.0;
    const v=cols>1?(d-.882)/(cols-1):.0;
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const x=(i-.5*(rows-1))*u+rand(-.114,.139);
      const z=(j-.5*(cols-1))*v+rand(-.089,.116);
      if(spec&&x*x+z*z<.466)continue;
      const grass=rand()<.529;
      const size=grass?rand(.478,.818):rand(.281,.503);
      const angle=rand(0,TAU),variant=rand()<.56?0:1,tone=rand(.694,.973);
      if(rain){
        const p=rain(x,z,grass,size,angle,variant,tone);
        if(p)plantAt(app,frame,p.x,high-.059,p.z,p.type,p.size,p.turn,p.variant,p.shade,false,190);
      }else plantAt(app,frame,x,high-.059,z,grass?'grass':'shrub',
        size,angle,variant,tone,false,cap===1?190:0);
    }
    return frame;
  }
  function bench(frame,length=2.37,seat=''){
    K.set(frame);
    const a=length/2-.193;
    for(const s of sides){
      K.box(m.steelBlue,s*a,.209,-.036,.091,.411,.142,{level:2});
      K.box(m.sable,s*a,.031,0,.166,.062,.491,{level:2});
      K.box(m.steelBlue,s*a,.369,0,.089,.061,.503,{level:2});
      K.box(m.steelBlue,s*a,.599,-.279,.081,.532,.054,{level:2,rot:[-.116,0,0]});
      K.box(m.steelBlue,s*a,.523,.159,.052,.263,.073,{level:3});
      K.box(m.fumed,s*a,.666,-.012,.063,.048,.442,{level:3});
      for(const j of sides)K.post(m.rail,s*a,.067,.201*j,.011,.013,{level:3,seg:6});
    }
    for(let i=0;i<7;i++){
      const z=(i-3)*.074;
      K.box(m.fumed,0,.426,z,length,.048,.066,{tone:rand(.637,.934),level:1,swap:true});
      for(const s of sides)K.post(m.champagne,s*a,.45,z,.0057,.0013,{level:3});
    }
    for(let i=0;i<3;i++)K.box(m.fumed,0,.662+i*.083,-.241-i*.0096,length,.078,.041,{swap:true,rot:[-.116,0,0],level:1,tone:.757});
    K.block(0,.426,-.027,length,.709,.567);
    const data={frame,length};
    benches.push(data);
    if(seat){
      const eye=frame.point(.38,1.187,.03),target=frame.point(-1.241,1.492,6.445);
      const up=Y.clone().applyQuaternion(frame.q);
      app.actions.add({id:seat,label:'Rest on the bench',point:frame.point(.23,.56,.03),
        radius:.873,reach:2.42,inspect:{eye,target,up,vertical:61,horizontal:53,back:'Stand up',turn:1.46,lean:.772}});
    }
    return data;
  }
  function locking(frame,count,occupied,cycles){
    const row=cycles.rack(count);
    const wheels=[],bikes=[];
    row.userData.slots.forEach((slot,i)=>{
      const kind=occupied[i];
      if(kind==null||kind<0)return;
      const bicycle=cycles.bicycle(kind);
      bicycle.position.fromArray(slot);
      row.add(bicycle);wheels.push(slot);
      bikes.push({bicycle,index:kind,slot});
    });
    frame.align(row);row.name='LOOP • '+wheels.length+' parked cycles';
    app.scene.add(row);
    app.quay.light.decorate(row);
    K.set(frame);
    const p=frame.intrinsic(0,.491,.546);
    const barrier=app.barriers.box(p.x,p.z,.82*count,1.99,p.y-.58,p.y+.58,frame.a);
    for(const s of sides){
      K.box(m.cinder,s*(.41*count-.04),.009,.552,.068,.019,1.938,{level:3});
    }
    anchors.push({frame,row,wheels,bikes,barrier});
    return row;
  }
  function litter(frame){
    K.set(frame);
    const radius=.207;
    K.solidPost(0,.434,0,.254,.937);
    K.post(m.powder,0,.323,0,radius,.641,{seg:24,level:2});
    K.post(m.oil,0,.094,0,.228,.156,{seg:24,level:2});
    K.post(m.guard,0,.653,0,.223,.089,{seg:24,level:2});
    K.post(m.seal,0,.674,0,.171,.064,{seg:24,level:2});
    K.post(m.cinder,0,.838,0,.254,.057,{seg:24,level:2});
    K.post(m.ribbed,0,.883,0,.244,.074,{seg:24,taper:.593,level:2});
    for(const s of sides)K.post(m.satin,.209*s,.736,0,.011,.185,{level:3});
    for(let i=0;i<21;i++){
      const a=i*TAU/21;
      K.box(m.walnut,.211*Math.sin(a),.385,.211*Math.cos(a),.051,.446,.024,{yaw:a,level:3,tone:rand(.863,.999)});
    }
  }
  function glow(frame,h=4.11){
    K.set(frame);
    K.post(m.cinder,0,.135,0,.143,.581,{level:1,seg:18});
    K.post(m.guard,0,.817,0,.094,.963,{level:1,taper:.814});
    K.post(m.steelBlue,0,(1.25+h)*.5,0,.063,h-1.25,{level:1,taper:.847});
    K.solidPost(0,.583,0,.132,1.31);
    for(const y of [1.31,.396,.477,h-.398])K.post(m.champagne,0,y,0,y>.54?.081:.119,.037,{level:2});
    K.box(m.powder,0,h-.321,.264,.053,.078,.571,{level:1});
    K.peg(m.powder,[0,h-.677,0],[0,h-.331,.426],.018,{level:2});
    K.post(frosted,0,h-.132,.521,.165,.376,{seg:16,level:1});
    K.post(m.copper,0,h+.111,.521,.272,.186,{seg:24,taper:.274,level:1,tone:.613});
    K.post(m.powder,0,h-.312,.521,.186,.086,{seg:20,level:1});
    K.post(lens,0,h-.358,.521,.156,.008,{seg:20,level:1});
    for(const dx of sides)for(const dz of sides)K.post(m.powder,dx*.124,h-.123,.521+dz*.12,.011,.367,{seg:10,level:2});
    K.post(m.brass,0,h+.209,.521,.054,.036,{level:2});
    points.push(frame.point(0,h-.131,.521));
  }
  function finish(){
    K.commit();join(letters);app.quay.light.decorate(letters);
    const limit=new T.Box3().setFromObject(letters);
    return {kit:K,letters,anchors,benches,people,shade,points,update(camera){
      K.update(camera);
      letters.visible=limit.distanceToPoint(camera.position)<126;
      for(const {row} of anchors)row.visible=camera.position.distanceToSquared(row.position)<98**2;
    },setQuality:K.setQuality};
  }
  return {bed,bench,litter,glow,locking,finish,frame:pad,letters,kit:K,anchors,people,benches,points,shade};
}


function wayside(app,street,f){
  const {letters,kit:K}=street;
  const {m}=app.quay;
  K.set(f);
  K.box(m.oil,0,.098,0,.655,.211,.311,{level:1});
  K.box(m.ribbed,0,1.227,0,.594,2.077,.22,{level:1});
  K.box(m.guard,0,2.303,0,.623,.094,.248,{level:1});
  K.block(0,1.091,0,.631,2.253,.278);
  for(const s of sides){
    const p=f.offset(0,0,.121*s,s>0?0:pi);
    const holder=p.align(group(letters,'Direction of spin'));
    plaque(holder,m,[0,1.261,.004],[.539,1.961],(g,w,h)=>{
      g.fillStyle=paint.enamel;g.fillRect(0,0,w,h);
      const row=h*.105;
      flower(g,118,row*.458,123,paint.brass);
      label(g,'ASTER VIII',w-87,row*.587,66,paint.ivory,'right',400,'Newsreader');
      line(g,paint.brass,3,68,row,w-68,row);
      label(g,'Tamarind',65,row*1.612,151,paint.ivory,'left',430,'Newsreader',w-130);
      label(g,'Quay',65,row*2.071,151,paint.ivory,'left',430,'Newsreader',w-130);
      const rows=s>0?[
        ['Rim Line','Tamarind station',-half,paint.local],
        ['Orchard','East gate',-.66,'#a7ab74'],
        ['Ferry','Pier 2',-half,'#6fafd1'],
        ['Quay Archive','Rain cards',0,'#bd794f']
      ]:[
        ['Garden flats','Tamarind Court',-half,paint.brass],
        ['Market','Second Bloom',0,'#bd794f'],
        ['East bridge','Meridian line',pi,paint.ligne],
        ['Cistern','The old intake',.585,'#6fafd1']
      ];
      rows.forEach(([title,sub,angle,color],j)=>{
        const top=(2.65+1.283*j)*row;
        line(g,'#638077',2,71,top,w-71,top);
        disk(g,131,top+row*.636,68,color);
        arrow(g,131,top+row*.636,72,angle);
        label(g,title,239,top+row*.593,74,paint.ivory,'left',540,'Manrope',w-309);
        label(g,sub,239,top+row*.87,45,'#dedccb','left',440,'Manrope',w-309);
      });
      const top=row*8.15;
      line(g,paint.brass,3,68,top,w-68,top);
      label(g,s>0?'DAWNWARD':'DUSKWARD',78,top+128,48,paint.brass);
      label(g,'17   ·   06',w-68,top+261,59,paint.ivory,'right',436);
    },0,{resolution:768,thick:.018,plate:m.champagne,emissive:.317});
    const target=p.point(0,1.241,.014),eye=p.point(0,1.281,1.907);
    const up=Y.clone().applyQuaternion(p.q);
    app.actions.add({id:'ways'+s,label:'Read the wayfinder',point:target,radius:.59,reach:2.525,
      enabled:()=>norm.subVectors(app.camera.position,target).dot(new T.Vector3(0,0,1).applyQuaternion(p.q))>.076,
      inspect:{eye,target,up,vertical:58,horizontal:28,back:'Step away'}});
  }
}

function sluice(app,K){
  const m=app.quay.m;
  for(const side of sides){
    const f=new Frame(side*5.312,COURT,-8.156);
    K.set(f);
    // Cast in short, removable lengths along the drainage slot. A solid
    // backing stays beneath the openings even at a nearly horizontal view.
    const pitch=29.6/29;
    for(let k=0;k<29;k++){
      const z=-pitch*(k+.5);
      K.box(m.powder,0,.002,z,.121,.004,pitch-.003,{level:2});
      for(let i=0;i<16;i++){
        K.box(m.seal,0,.0051,z+(i-7.5)*.061,.087,.0024,.028,{rot:[0,-.146,0],level:4,tone:.396});
      }
      for(const j of sides)K.post(m.satin,0,.005,z+j*(pitch*.5-.019),.0078,.0028,{level:4,seg:6});
    }
  }
}
export async function streetGarden(app,access){
  const H=COURT;
  const street=avenue(app,access,4447,'Market Avenue');
  const cycles=await createCycles(app.depot,app.quay.m);
  const F=(s,z,a=0)=>new Frame(s,H,z,a);
  street.bed(F(-6.921,-13.891),2.021,5.209,['plane',.718,1,-.12]);
  street.bed(F(-6.918,-24.263),1.873,3.731,['plane',.526,0,.172]);
  street.bed(F(6.866,-17.041),2.143,6.138,['plane',.602,0,.514]);
  street.bed(F(6.939,-28.766),2.227,4.986,['plane',.795,1,-.421]);
  street.bed(F(6.943,-35.802),2.081,3.136,null);
  street.bed(F(-6.944,-36.14),2.081,2.923,null);
  street.bench(F(-6.56,-19.409,half),2.823,'bench-west');
  street.bench(F(6.675,-22.524,-half),2.672,'bench-east');
  street.bench(F(7.533,-22.524,half),2.672);
  street.locking(F(-6.312,-30.447,-half),6,[2,1,-1,0,3,5],cycles);
  street.locking(F(6.189,-10.52,half),4,[5,-1,4,1],cycles);
  street.litter(F(-6.183,-27.461));
  street.litter(F(6.856,-24.586));
  wayside(app,street,F(4.02,-9.684,-.125));
  for(const side of sides){
    street.glow(F(side*5.872,side>0?-8.491:-10.112,-half*side),3.96);
    street.glow(F(side*5.991,-21.535,-half*side),4.09);
    street.glow(F(side*5.952,-33.939,-half*side),3.96);
  }
  sluice(app,street.kit);
  const construction=street.finish();
  return {...construction,cycles};
}

