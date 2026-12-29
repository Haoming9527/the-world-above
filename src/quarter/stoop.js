import {pi,half,side,shz,westRail,crossZ,mainAxis} from './paving.js';
import {rng,TAU,clamp} from '../base/space.js';
import {plantAt} from '../quay/street.js';

// Modest yellow clay planters reappear at the co-op gates. Each sits on
// its own saucer, drained through the gap between inner and outer rings.
function pots(ctx,f,r,rand,large=false){
  const {K,m,app,set}=ctx;
  const enamel=rand()>.62;
  const pot=enamel?rand()>.5?m.teal:m.tread:m.clay;
  const h=rand(1.412,2.092)*r;
  const tone=rand(.651,1.019);
  const mat=(v=1)=>({level:2,seg:15,tone:tone*v});
  K.set(f);
  K.post(m.cinder,0,.027,0,r*.962,.046,mat(.696));
  K.post(pot,0,h*.5+.018,0,r*.764,h-.037,{...mat(),taper:1.29});
  K.post(pot,0,h-.039,0,r*1.029,.091,mat(1.03));
  K.post(m.seal,0,h+.011,0,r*.892,.021,mat(1.19));
  if(!enamel)K.post(m.ochre,0,h-.128,0,r*.944,.023,{level:3,seg:15,tone:.687});
  K.solidPost(0,h*.5,0,r*.929,h+.167);
  const size=(large?rand(1.83,2.311):rand(1.22,1.979))*r;
  plantAt(app,f,0,h,0,rand()>(large?.36:.711)?'shrub':'grass',size,rand(0,TAU),-1,rand(.727,1.013));
  set.reserve(f,r*2,r*2,'urn');
}
function vestibule(ctx,l){
  const {m,K,set,app}=ctx;
  const rand=rng(97531+l.index*199);
  const screen=l.projection>.08;
  const f=l.entry.frame;
  const n=l.n;
  const front=ctx.press;
  const origin=l.entry.x;
  const heritage=l.family==='store';
  const spare=rand()<.623?-1:1;
  const k=screen?1.202:.648;
  const seatBay=spare*(n-1)*l.pitch*.5;
  const flowerBay=spare*(n-3)*l.pitch*.5;
  const tilted=rand(-.108,.108);
  const sign=rand()<.5?1:-1;
  if(screen&&(l.index%5===0||l.index%5===3||l.index===23)){
    set.fixture('bench',f.offset(seatBay,0,.685),'porch-'+l.index);
  }else if(screen&&l.index%3===1){
    set.fixture('cafe',f.offset(seatBay,0,.856),'balcony-table-'+l.index);
  }else if(screen||l.index%4===2){
    set.fixture('bicycle',f.offset(seatBay,0,screen?.736:.516,screen?tilted:.026*sign));
  }else{
    pots(ctx,f.offset(seatBay+.687,0,.521),.236,rand,true);
    if(l.addr%3)pots(ctx,f.offset(seatBay+.093,0,.468),.176,rand);
  }
  if(Math.abs(flowerBay-origin)>1.31){
    const outer=l.name==='Kite Exchange'?-1.76:l.name==='Salt Box'?2.79:0;
    const slot=f.offset(flowerBay-.511+outer,0,screen?.82:.507);
    if(l.index%4===1)set.fixture('cart',slot);
    else{
      pots(ctx,slot,.262,rand,true);
      if(rand()<.233)pots(ctx,slot.offset(.573,0,.168),.16,rand);
    }
  }
  // Put a service cupboard behind the outer column of the return bay.
  // Its drilled bronze catches the first light from the gap at the eaves.
  const x=-seatBay;
  if(screen&&l.index%2===0){
    set.fixture('parcel',f.offset(x,0,.519),'collect-'+l.addr);
  }else{
    const s=f.offset(x+sign*.486,0,.485,tilted*.5);
    pots(ctx,s,.264,rand,true);
    pots(ctx,s.offset(-sign*.661,0,.095),.191,rand);
  }
  if(l.levels>3&&l.family!=='loft'){
    const mount=f.offset(origin-1.697,0,.044);
    K.set(mount);
    K.box(m.steelBlue,0,1.379,.077,.589,1.114,.181,{level:2});
    for(let j=0;j<8;j++){
      const Y=.952+j*.127;
      K.box(m.oil,0,Y,.176,.525,.12,.037,{level:3,tone:rand(.657,1.033)});
      K.box(m.seal,0,Y+.024,.195,.355,.019,.008,{level:3});
      K.box(m.champagne,-.11,Y-.022,.194,.119,.033,.008,{level:4});
      K.peg(m.brass,[.198,Y-.019,.187],[.198,Y-.019,.209],.012,{level:4,seg:8});
    }
    K.box(m.copper,0,1.95,.105,.651,.055,.29,{level:3,rot:[.136,0,0]});
  }
  // Lights are set beside the door yet outside the shared walk-through.
  const step=ctx.lanes.connections[l.index];
  const offset=step.access.width*.5+.64;
  if(step.access.length>1.047&&l.index%4!==1){
    const a=l.step.intrinsic(-sign*offset,0,Math.min(1.148,step.access.length*.484));
    if(!set.paved(a.x,a.z,.259)&&set.measure(a.x,a.z,3,set.hard)>.38){
      set.lamp(shz(a.x,a.z,l.yaw+sign*half,set.floor(a.x,a.z)),rand(2.791,3.393));
    }
  }
}

const stoneSize={rack:[3.21,2.89],recycle:[1.984,1.317],cafe:[2.901,2.416],
  fountain:[1.163,1.377],bench:[2.817,1.823],bicycle:[2.536,1.417],parcel:[2.233,1.451]};

export function flag(ctx,kind,frame,name,extra){
  const {K,m,set,app}=ctx;
  const [w,depth]=stoneSize[kind],d=['mews-cutter','mews-dyer','mews-pollen','mews-wax'].includes(name)?1.446:depth;
  const pos=frame.intrinsic(0,0,0);
  K.set(frame);
  K.box(m.cinder,0,-.112,0,w,.191,d,{level:1,tone:.628});
  K.box(m.limestone,0,-.034,0,w-.002,.068,d-.002,{level:1,tone:.692});
  const count=Math.floor(w/.555);
  for(let j=1;j<count;j++){
    K.box(m.seal,(j/count-.5)*w,.0006,0,.006,.003,d-.009,{level:3,tone:1.078});
  }
  app.ward.access.slab(frame,0,0,0,w,d,extra||'Terrace','tile',3);
  set.pit(pos.x,pos.z,frame.a,w,d);
  set.pads.push({s:pos.x,z:pos.z,w,d,yaw:frame.a,id:name});
  return set.fixture(kind,frame.offset(0,0,kind==='bench'?-.332:kind==='cafe'?0:-.189),name);
}

export function stoops(ctx){
  const {set,residents,K,m,app}=ctx;
  for(const lot of residents.addresses)vestibule(ctx,lot);
  // Public recesses at the pinched ends of the residential lanes. Front
  // edges are designed to meet the raised course of the lane, not grass.
  for(const [kind,s,z,angle,name] of [
    ['bench',-160.71,-16.9925,pi,'dyer'],
    ['cafe',-137.112,-21.9155,0,'cutter'],
    ['bench',-92.236,-28.674,-half,'pollen'],
    ['bench',-97.318,-10.16,half,'wax'],
    ['bicycle',-113.124,-6.838,half,'copper'],
    ['bench',-112.143,34.683,pi,'rain-bird'],
    ['cafe',-151.917,36.044,pi,'post'],
    ['rack',-160.723,29.156,0,'post-parking'],
    ['bench',-115.43,46.053,-half,'elm'],
    ['bench',-109.273,57.672,0,'long'],
    ['bench',-42.59,68.22,pi,'spring'],
    ['fountain',-7.447,67.9965,pi,'garden-spout'],
    ['cafe',-50.041,100.336,pi,'chestnut'],
    ['bench',-63.721,100.039,pi,'chestnut-end'],
    ['rack',-80.51,87.406,half,'chestnut-parking'],
    ['bench',-11.137,124.621,-half,'court-south'],
    ['bench',-46.557,57.672,0,'jasmine'],
    ['bench',-17.13,57.672,0,'lemon'],
    ['parcel',-28.119,19.574,pi,'tamarind-collect'],
    ['fountain',18.476,19.536,pi,'tamarind-spout'],
    ['cafe',9.565,30.226,-half,'olive'],
    ['rack',-1.801,29.192,half,'myrtle-parking'],
    ['bench',10.651,57.672,0,'upper'],
    ['bench',8.2925,90.021,half,'lower'],
    ['rack',26.719,68.753,pi,'seed-parking'],
    ['cafe',42.849,90.824,0,'field'],
    ['bench',62.243,97.171,pi,'almond'],
    ['bicycle',70.616,96.969,pi,'honey'],
    ['bench',109.736,100.974,0,'apple'],
    ['parcel',99.9065,78.391,half,'cloud-collect'],
    ['bench',33.877,38.559,pi,'lever'],
    ['bench',61.943,57.672,0,'thimble'],
    ['bench',57.291,8.438,pi,'elm-east'],
    ['cafe',62.515,8.7345,pi,'east-end'],
    ['bench',57.2865,-6.971,half,'cedar'],
    ['bicycle',64.452,-22.054,-half,'cedar-moor'],
    ['bicycle',87.53516667,-9.118,-half,'ink-bike'],
    ['bench',77.59516667,-26.834,half,'spindle'],
    ['rack',102.633,-61.457,pi,'marker'],
    ['bench',108.803,-92.19,pi,'lamp'],
    ['cafe',90.847,-97.472,0,'tern'],
    ['bench',77.59516667,-72.041,half,'gate'],
    ['bench',-75.802,-89.145,half,'cistern'],
    ['bench',-67.833,-70.406,-half,'landing'],
    ['rack',-168.832,-78.531,-half,'inlet'],
    ['bench',-198.523,-86.711,pi,'wren'],
    ['bench',-177.5395,-12.375,half,'ribbon'],
    ['bench',-177.5395,24.416,half,'wilder'],
    ['bench',-186.524,8.438,pi,'elm-west'],
    ['cafe',-183.225,57.376,0,'mill']
  ])flag(ctx,kind,shz(s,z,angle),'mews-'+name);
}

