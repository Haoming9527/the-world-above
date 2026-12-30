import {bays,cladding as F,moduleHeight} from '../plans.js';
import {sliding} from '../housing.js';
import {veranda} from '../galleries.js';
import {roofPlant} from './plant.js';
import {terraceGarden} from './gardens.js';

const steel=0x495350,stone=0xbfb59e,copper=0x835638;

// Keep the underlying municipal batch, material, caster and tenant key.
// Only the origin moves from the lease centre to this wing's centre.
function shift(b,x,z){
  return {part(kind,tone,w,h,d,u=0,y=0,v=0,...tail){
    b.part(kind,tone,w,h,d,u+x,y,v+z,...tail);
  }};
}

function upper(w,d,retreat){
  if(!retreat)return {x:0,z:0,w,d};
  const {side,depth}=retreat;
  const cut=(side<2?-1:1)*.5*depth;
  return side&1?{x:cut,z:0,w:w-depth,d}:{x:0,z:cut,w,d:d-depth};
}

// Place in the frame of the front of the upper wing. Positive v crosses
// the terrace towards the railing. Left/right are from outside the wall.
function terrace(side,wing){
  const sign=side<2?1:-1,turn=side&1;
  const edge=.5*(turn?wing.w:wing.d);
  return (b,kind,tone,u,y,v,w,h,d,element,level=0,style=0)=>{
    const along=sign*u,out=sign*(edge+v);
    b.part(kind,tone,turn?d:w,h,turn?w:d,turn?out:along,y,turn?-along:out,
      0,0,0,level,{element,style,tile:element==='soil'?16:0});
  };
}

function guard(b,a,wing,y){
  const {side,depth}=a.wharf.retreat;
  const at=terrace(side,wing);
  const width=side&1?wing.d:wing.w;
  const outer=depth+.062,reach=.5*width+.062;
  const enamel=a.wharf.gallery?.section==='bronze'?0x694b3a:0x556a69;
  const toe=y+.008;
  // A solid toe, continuous infill and mitred coping. The returns run
  // back into the cladding on each side of the new upper storeys.
  for(const [kind,tone,low,h,thickness,name] of [
    [F.strake,enamel,-.081,.663,.164,'upstand'],
    [F.railing,0xb1bdb6,.554,.594,.076,'windbreak'],
    [F.seam,steel,1.119,.085,.186,'grip']
  ]){
    at(b,kind,tone,0,toe+low,outer,2*reach+thickness,h,thickness,name,0,kind===F.railing?1:0);
    for(const s of [-1,1]){
      const length=outer-.5*thickness+.056;
      at(b,kind,tone,s*reach,toe+low,length*.5-.065,
        thickness+.022,h,length+.018,name,0,kind===F.railing?1:0);
    }
  }
  const count=Math.ceil(2*reach/1.39);
  for(let j=0;j<=count;j++){
    at(b,F.bronze,steel,(2*j/count-1)*reach,toe+.48,outer,.068,.692,.104,'post',1);
  }
  const n=Math.ceil(outer/1.39);
  for(let j=1;j<n;j++)for(const dir of [-1,1]){
    at(b,F.bronze,steel,dir*reach,toe+.48,j*outer/n,.113,.698,.064,'post',1);
  }
}

// A communal stair faces the inn. Beside it a two-storey winter room
// occupies two further bays below the gable of the old bottling hall.
function hall(b,a,wing,y){
  const {side}=a.wharf.retreat;
  const unit=wing.d/bays(wing.d,F.brick),centre=-unit;
  const at=terrace(side,wing),rise=a.h-y;
  const frame=0x435351;
  at(b,F.clerestory,0x486064,centre,y-.02,.379,unit-.119,rise+.034,.868,'stair',0,8+side);
  for(const dir of [-1,0,1]){
    at(b,F.flute,frame,centre+dir*.5*(unit-.207),y-.056,.433,
      dir?.153:.118,rise+.194,.872,'pier');
  }
  for(let i=a.wharf.base;i<=a.floors;i++){
    at(b,F.white,stone,centre,i*3.2-.182,.5,unit-.061,.334,.888,'landing');
    at(b,F.seam,copper,centre,i*3.2+.11,.729,unit-.039,.066,.55,'drip',1);
  }
  const pos=.5*unit,w=2*unit-.281;
  const porch=0x835232;
  b.part(F.loft,porch,1.514,rise,w,.5*wing.w+.701,y,-pos,0,0,0,0,
    {site:a.id,style:side,inlay:1,tenant:(a.seed+.392)%1,floors:a.floors-a.wharf.base,levels:a.floors});
  for(const s of [-1,1])at(b,F.flute,porch,pos+s*(.5*w+.014),y-.018,.772,.168,rise+.132,1.575,'frame');
  for(let i=a.wharf.base;i<=a.floors;i++){
    at(b,F.strake,i===a.floors?steel:frame,pos,i*3.2-.141,.794,w+.239,.259,1.68,'sill');
    at(b,F.seam,copper,pos,i*3.2+.083,1.607,w+.308,.062,.17,'drip',1);
  }
}

// Thirty-two planar lights make up the curved laboratory on Reef Lane.
// The round packet already supplies real chord normals, window joinery
// and room addresses to every face on each floor.
function laboratory(b,a,y,w,d){
  const n=a.floors-a.wharf.base,h=(a.h-y)/n;
  b.part(F.seam,steel,w+.456,.373,d+.472,0,y-.345,0);
  b.part(F.terrace,0x6e807c,w-.984,a.h-y,d-.841,0,y,0,3,0,0,0,
    {style:0,floors:n,tenant:(a.seed+.261)%1});
  for(let i=0;i<=n;i++){
    const deck=y+i*h;
    b.part(F.white,0xded8bd,w+.233,.514,d+.291,0,deck-.456,0,3);
    b.part(F.bronze,steel,w+.287,.134,d+.339,0,deck-.464,0,3,0,0,1);
  }
  b.part(F.cap,0x808c86,w+.151,.093,d+.217,0,a.h+.029,0,3);
  // The solid stair projects beyond the drum at the back. Its end
  // lights occupy the half landings, clear of the overhanging slabs.
  const x=-3.426,z=1.9;
  b.part(F.seam,0x89604a,3.61,a.h-y+2.084,3.65,x,y-.023,z);
  for(let i=0;i<n;i++){
    const sill=y+i*h+.983;
    b.part(F.clerestory,steel,1.694,1.814,.186,x,sill,3.757,0,0,0,0,{style:8});
    for(const sign of [-1,1]){
      b.part(F.bronze,steel,.079,1.905,.203,x+sign*.869,sill-.037,3.788,0,0,0,1);
    }
    b.part(F.seam,stone,1.925,.092,.281,x,sill-.06,3.803,0,0,0,1);
    b.part(F.seam,steel,1.943,.068,.249,x,sill+1.779,3.806,0,0,0,1);
    b.part(F.strake,0x655043,3.719,.181,3.768,x,y+i*h-.129,z);
  }
  b.part(F.cap,0x6b766e,3.944,.317,3.994,x,a.h+2.014,z,0,0,0,0,{tile:11});
  roofPlant(b,a,{w,d},0);
}

// The canopies are fixed over existing terrace doors. One side bears
// directly on the wall, the two front sockets are set into the paving.
function canopy(b,wing,cut,y){
  const {side,depth}=cut;
  const at=terrace(side,wing);
  const span=Math.min(4.98,depth-1.3),w=Math.min(5.7,(side&1?wing.d:wing.w)*.66);
  const u=side===1?-.643:.16;
  const end=span-.15;
  for(const s of [-1,1]){
    const x=u+s*(w*.5-.18);
    at(b,F.bronze,steel,x,y-.047,end,.116,2.991,.116,'upright');
    at(b,F.seam,steel,x,y-.011,end,.266,.136,.266,'socket',1);
  }
  at(b,F.strake,steel,u,y+2.816,end,w,.177,.173,'channel');
  at(b,F.seam,copper,u,y+2.937,.5*span-.08,w+.155,.134,span+.16,'visor');
  at(b,F.bronze,steel,u,y+2.764,.034,w,.194,.199,'ledger');
  for(let j=0;j<=8;j++){
    at(b,F.bronze,steel,u+w*(j/8-.5),y+2.853,.5*span,.075,.134,span,'rafter',1);
  }
}

export function wharfHouse(b,a){
  const {sw:w,sd:d,use,style,stone:foot,mass,wharf:order}=a;
  const {base=order.floors,gallery,retreat,passage}=order;
  const y=base*moduleHeight(use);
  a.eaves=y;
  b.part(use,mass,w,y,d,0,0,0,0,0,foot,0,
    {door:a.door,style,floors:base,site:a.id,sliding:sliding.has(a.id),passage,
      levels:order.base?order.floors:0,commercial:order.plant==='drum'});
  if(order.plant==='drum')return laboratory(b,a,y,w,d);

  const wing=upper(w,d,retreat);
  const parts=shift(b,wing.x,wing.z);
  if(retreat){
    b.part(F.cap,stone,w+.486,.234,d+.48,0,y-.215,0,0,0,0,0,
      {tile:12,receiver:wing,element:'court'});
    guard(parts,a,wing,y);
    terraceGarden(parts,a,wing,y,terrace(retreat.side,wing));
    if(order.plant==='hall')hall(parts,a,wing,y);
    if(order.plant==='condenser'||order.plant==='exchange')canopy(parts,wing,retreat,y);
  }
  let drop=.192;
  if(gallery){
    const upperVeranda=veranda(parts,a,{...gallery,w:wing.w,d:wing.d,n:a.floors,
      passage:retreat?.passage,startLevel:base,racks:order.racks});
    drop=upperVeranda.drop;
  }else if(retreat){
    parts.part(F.brick,order.loft,wing.w,a.h-y,wing.d,0,y,0,0,0,0,0,
      {site:a.id,style:7,floors:a.floors-base,passage:retreat.passage,tenant:(a.seed+.3217)%1,levels:a.floors});
  }
  roofPlant(parts,a,wing,drop);
}
