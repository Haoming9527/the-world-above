import {side,half} from './paving.js';
import {plantAt} from '../quay/street.js';

// Fittings are attached to the slab. The model is local to the set-back
// wall behind it. y is finished floor and positive z faces out.
export function gallery(ctx,L,p,cell){
  const {K,m,app}=ctx;
  const {rand,metal,trim}=p;
  const {x,y,pitch,storey,aperture,exposed,index,last,screen,broad,depth:z}=cell;
  const fly=screen||broad;
  const w=fly?pitch-.032:Math.min(pitch-.743,aperture+.634);
  const ground=y+.025,t=ground+1.075;
  const frame=K.frame;
  const c=ground+.535;
  const backing=L.family==='store'?.481:.218;
  const tint=rand(.734,1.003);
  // Cantilevered galleries have their own plate and tie bars. On the
  // longer cooperative houses the whole run rests on piers at each bay.
  if(!fly){
    K.box(m.cinder,x,y-.075,z*.5-.064,w+.071,.191,z+.173,{level:1,tone:.82});
    K.box(metal,x,y-.068,z-.057,w+.098,.231,.137,{level:1,tone:tint});
    for(const s of side){
      const bx=x+s*(w*.5-.081);
      K.peg(metal,[bx,y-.633,-.011],[bx,y-.147,z-.169],.035,{level:2,seg:9});
      K.box(metal,bx,y-.34,.027,.12,.681,.069,{level:3});
      K.box(metal,bx,t-.025,z*.5,.045,.048,z,{level:2});
      for(let j=.15;j<z-.01;j+=.182)K.box(trim,bx,c,j,.021,1.062,.022,{level:3});
      if(backing>.27)K.box(trim,bx,c-.288,z*.5,.049,.535,z,{level:2});
    }
  }
  const rail=fly?z-.125:z-.059;
  const hasTub=rand()<.326;
  const solid=(!fly&&L.family==='store')||rand()<.084;
  if(solid){
    K.box(p.metal,x,c-.103,rail,w,.841,.095,{level:1,tone:tint});
    for(let j=0;j<Math.floor(w/.159);j++)
      K.box(trim,x-w*.5+.083+j*.159,c-.103,rail+.053,.032,.837,.028,{level:3});
  }
  // Vertical ironwork stops short of the galvanized brackets. Centre
  // stanchion carries the weight of window boxes when present.
  for(let j=-1;j<=1;j++){
    const u=x+j*(w*.5-.078);
    K.box(metal,u,c,rail,.037,1.076,.043,{level:2});
    K.box(m.satin,u,ground+.076,rail,.085,.149,.081,{level:3,tone:.765});
  }
  K.box(trim,x,t,rail,w,.059,.067,{level:1});
  K.box(metal,x,ground+.158,rail,w,.041,.026,{level:2});
  if(!solid){
    const n=Math.max(2,Math.round(w/.135));
    for(let j=1;j<n;j++){
      if(Math.abs(n*.5-j)<.51)continue;
      K.box(metal,x+(j/n-.5)*(w-.159),ground+.597,rail,.016,.869,.018,{level:2});
    }
  }
  if(fly&&index!==last){
    const opaque=rand()<.274;
    K.box(opaque?m.fumed:m.stucco,x+pitch*.5,ground+(storey-.206)*.5,z*.273,.085,storey-.204,z*.667,
      {level:1,tone:opaque?.712:.59});
    K.box(trim,x+pitch*.5,c,z*.741,.067,1.073,z*.347,{level:2});
  }
  if(hasTub){
    const u=x+rand(-.334,.334)*w;
    const W=rand(.836,1.21);
    const mat=rand()>.491?m.clay:m.steelBlue;
    K.box(mat,u,t-.185,rail-.239,W,.351,.372,{level:2,tone:tint});
    K.box(m.seal,u,t-.015,rail-.239,W-.059,.026,.322,{level:3});
    for(const s of side){
      K.box(m.guard,u+s*W*.343,t-.249,rail-.029,.054,.473,.064,{level:3});
      plantAt(app,frame,u+s*W*.231,t-.034,rail-.217,'grass',rand(.249,.465),rand(0,6.27),-1,rand(.636,1));
    }
    if(rand()<.42)plantAt(app,frame,u,t-.017,rail-.112,'ivy',rand(.254,.584),rand(-.18,.18),-1,rand(.717,.913));
  }
  if(rand()<.212){
    const seatX=x-w*.251;
    const backZ=z*.486;
    const mat=rand()<.18?m.cream:m.walnut;
    K.box(mat,seatX,ground+.456,backZ,.502,.046,.478,{level:2,tone:tint});
    K.box(mat,seatX,ground+.767,backZ-.234,.494,.294,.045,{level:2,tone:tint,rot:[-.161,0,0]});
    for(const side of [-1,1]){
      const u=seatX+side*.211;
      K.peg(metal,[u,ground,backZ-.176],[u,ground+.917,backZ-.249],.016,{seg:8,level:3});
      K.peg(metal,[u,ground,backZ+.189],[u,ground+.436,backZ+.173],.016,{seg:8,level:3});
    }
    if(fly){
      K.post(trim,seatX+.71,ground+.692,backZ,.312,.037,{seg:16,level:2});
      K.post(metal,seatX+.71,ground+.356,backZ,.035,.692,{seg:9,level:2});
      K.post(metal,seatX+.71,ground+.032,backZ,.225,.055,{seg:12,level:2});
      if(rand()>.4)K.post(m.cream,seatX+.579,ground+.777,backZ,.059,.129,{seg:12,level:3});
    }
  }
  if(fly&&rand()<.314){
    const u=x+w*.348;
    const mat=rand()<.51?m.clay:m.tread;
    K.post(mat,u,ground+.253,z*.464,.208,.514,{seg:13,taper:1.214,level:2});
    K.post(m.seal,u,ground+.516,z*.464,.226,.036,{seg:13,level:2});
    plantAt(app,frame,u,ground+.496,z*.464,'shrub',rand(.331,.821),rand(0,6.276),-1,.791);
  }
  if(!screen)return;
  const R=cell.screenPosition;
  const e=y+storey-.275;
  const d=z-.244;
  const skew=rand(-.054,.016);
  if(R<.047){
    K.box(m.oak,x,e-.071,d,w-.235,.139,.151,{level:2,tone:.61,swap:true});
    return;
  }
  const halfScreen=rand()<.46;
  const offset=halfScreen?(rand()<.5?1:-1)*w*.238:0;
  const span=halfScreen?w*.446:w-.326;
  const u=x+offset;
  const fall=Math.max(.174,(storey-.529)*R);
  const mid=e-fall*.5;
  const density=rand(.539,.894);
  // Narrow chestnut slats are threaded on flax tapes and wind up
  // about a lower roller. The back is darker in the overlap.
  K.box(p.blind,u,mid,d,span,fall,.021,{level:1,tone:density,swap:true});
  const rows=Math.round(fall/.077);
  const row=fall/rows;
  for(let i=0;i<rows;i++){
    K.box(p.blind,u,e-(i+.5)*row,d+.018,span,row*.846,.026,
      {level:3,tone:rand(1.047,1.29)*density,swap:true,rot:[-.173+skew,0,0]});
  }
  for(const s of side)K.box(m.bloodstone,u+s*span*.359,mid,d+.039,.029,fall,.009,{level:2});
  K.peg(p.blind,[u-span*.5-.024,e-fall,d+.046],[u+span*.5+.024,e-fall,d+.046],.099-.047*R,{level:2,seg:12,tone:density});
}

export function verandah(ctx,L,p,face){
  const {K,m}=ctx;
  const {x,y,pitch,n,screen,broad,depth:d}=face;
  const H=L.high+.236;
  const w=n*pitch+.273;
  const over=screen?.18:.099;
  for(let i=0;i<L.levels;i++){
    const top=L.floor+i*L.rise;
    const end=i===L.levels-1;
    K.box(m.concrete,0,top-.081,d*.5-.071,w,.211,d+.209,{tone:end?.773:.819,level:0});
    K.box(end?m.rail:m.limestone,0,top-.064,d+.011,w+.019,end?.273:.173,.111,{level:1,tone:.816});
    K.box(m.oil,0,top-.195,d-.049,w,.048,.055,{level:2});
  }
  for(let j=0;j<=n;j++){
    const x=(j-n*.5)*pitch;
    K.box(screen?p.wall:m.concrete,x,(H-.041)*.5-.084,d-.157,screen?.211:.254,H-.038,.264,
       {level:0,tone:p.skin.tone,color:p.skin.color});
    K.block(x,1.488,d-.157,.225,3.35,.266);
    K.box(m.cinder,x,.156,d-.157,.254,.314,.308,{level:2});
    for(const y of [.357,.41])K.box(p.metal,x,y,d-.157,.226,.044,.292,{level:3});
    if(j===0||j===n){
      const sign=j===0?-1:1;
      K.box(p.wall,x,H*.5-.233,d*.351,.197,H-.632,d*.887,p.skin);
    }
  }
}

