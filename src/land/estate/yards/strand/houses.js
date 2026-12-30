import {cistern} from './cistern.js';
import {exchange} from './exchange.js';
import {clockPost} from './watchpost.js';
import {spillway} from './spillway.js';
import {pergola} from './pergola.js';
import {winders} from './cable.js';
import {attachService} from '../../../../peninsula/houses.js';
import {sedges} from './sedges.js';
import {drainage} from './drainage.js';
import {conduitStairs,spillwaySteps} from './stair.js';
import {buildConduit} from './sluices.js';
import {currentMarker} from './sleeve.js';
import {displayGate} from './wicket.js';
import {canoes} from './wherry.js';
import {roofs} from './courtyard.js';
import {details} from './detail.js';
import {lightCounters} from './lamps.js';
import {gardens} from './gardens.js';
import {provisions} from './stock.js';
import {shopLetters} from './lettering.js';
import {cloth} from './canvas.js';
import {works,Frame} from '../../../../quay/works.js';
import {R} from '../../../../base/space.js';

// An inserted shopfront has a narrower lobby than the old windows. Its
// insulated returns and outer canopy are set out in the original building
// frame. The two houses already entered on this side get an open arcade.
const fittings={
  // fascia, screen frame, leaf, accent, height, finish floor wrt original
  table:   [0x39746c,0x40453c,0x872e20,0xf3e7c7,2.89,-.191],
  mill:    [0x83432c,0x4c5653,0x345950,0xf4d798,4.58,-.044],
  inn:     [0xb3622c,0x36382c,0x2c4941,0xede3c9,2.826,-.031],
  tea:     [0x882f1d,0x786648,0x632c1e,0xe5dfc3,2.77,-.034],
  studio:  [0x426468,0xa3875a,0x41645f,0xfcf1db,2.86,-.103],
  winter:  [0x879b8b,0x56493b,0x704535,0xf4eed6,2.952,-.028],
  sail:    [0x2d4c5b,0x495354,0xb45b26,0xeadcc4,2.835,-.017],
  grocer:  [0x5e6c37,0x4b402c,0x4d552b,0xf6cc7d,2.818,0],
  workroom:[0x976747,0x2d494b,0x324954,0xe6e2db,2.84,0]
};
const both=[-1,1],brass=0xb3864c,slate=0x47443b;

function frameOf(row){
  const {a,shift,side,lease:{x,z,level,sw,sd}}=row;
  return new Frame(x,level,z,a).offset(shift,0,.5*(side&1?sw:sd));
}
function platform(app,b,row,y){
  const {lease,side,shift,sill,w,d,a}=row;
  const {x,z,sw,sd,level}=lease,co=Math.cos(a),sn=Math.sin(a);
  const front=(side&1?sw:sd)*.5;
  const r=R-level-y;
  // Recover the exact tangent-plane intercept. A projection at the
  // outside corner of the old mill differs by 36 mm from the radial.
  const top=(s,j)=>{
    const q=(s-x)/R;
    const u=r*Math.tan(q)*co-(j-z)*sn-shift;
    const v=r*Math.tan(q)*sn+(j-z)*co-front;
    if(Math.abs(u)>w*.5+.01||v<-.01||v>d+.205)return -Infinity;
    return R-r/Math.cos(q);
  };
  const bounds=[-w*.5,w*.5].flatMap(u=>[0,d+.21].map(v=>b.frame.intrinsic(u,y,v)));
  const S=bounds.map(p=>p.x),Z=bounds.map(p=>p.z);
  app.ward.access.register(Math.min(...S)-.01,Math.max(...S)+.01,Math.min(...Z)-.01,Math.max(...Z)+.01,
    top,row.type==='mill'?'Market Hall':'Shop lobby','tile',2);
  const threshold=b.frame.intrinsic(0,y,d+.2);
  row.doorway={s:threshold.x,z:threshold.z,h:threshold.y,
    rise:threshold.y-app.land.height(threshold.x,threshold.z),target:sill};
}

function vestibule(app,b,row,palette,goods){
  const {w,d,type}=row,m=app.quay.m;
  const [trim,frame,leaf,canvas,h,y]=palette;
  const mill=type==='mill', lobby=mill?3.206:Math.min(2.272,w*.37);
  const paneHeight=mill?2.789:2.357;
  const inside=d-(mill?2.065:type==='table'?1.736:1.056);
  const offset=(w+lobby)*.25,wing=(w-lobby)*.5;
  platform(app,b,row,y);
  b.set(b.frame.offset(0,y,0));
  const block=b.box;
  block(m.limestone,0,-.272,(d+.2)*.5,w,.544,d+.2,{tone:.727});
  block(m.seal,0,.023,d+.082,lobby-.13,.046,.135);
  block(m.satin,0,.049,d+.135,lobby-.141,.009,.024,{level:3});
  const rear=.367;
  // Continuous insulated return conceals the old shutter rebates.
  block(m.oak,0,h*.5,rear,w-.146,h,.147,{color:0x726558});
  b.block(0,h*.5,inside*.5,w,h,inside);
  const split=mill?2:1,spacing=lobby/split;
  for(let i=0;i<split;i++){
    const x=(i+.5-split*.5)*spacing;
    const width=mill?1.481:Math.min(1.29,spacing-.245);
    const open=mill?2.502:2.282;
    block(m.powder,x,open*.5,inside-.073,spacing,open,.145);
    block(m.oak,x,open*.5,inside+.029,width,open-.044,.054,{color:leaf,tone:1.8});
    block(m.steel,x,open*.5,inside+.064,width-.13,open-.252,.021,{color:leaf});
    block(m.sable,x,open*.64,inside+.09,width-.218,open*.499,.027);
    b.pane(m.glass,x,open*.64,inside+.111,width-.264,open*.472);
    block(m.rail,x,.100,inside+.082,width-.076,.129,.021,{tone:.707});
    const hand=x+(i%2===0?1:-1)*(width*.5-.194);
    block(m.brass,hand,1.007,inside+.18,.028,.571,.031,{level:3});
    for(const t of [-1,1])block(m.brass,hand,1.007+t*.235,inside+.129,.027,.03,.101,{level:3});
    for(const t of [-1,1])block(m.steel,x+t*(width*.5+.034),open*.5,inside+.056,.051,open,.087,{color:frame});
  }
  block(m.plaster,0,(h+paneHeight)*.5,inside-.073,lobby,h-paneHeight,.144,{color:0xaf9577});
  block(m.steel,0,paneHeight,inside+.047,lobby,.143,.168,{color:frame});
  block(m.seal,0,paneHeight+.063,inside+.293,.704,.082,.281,{level:3});
  block(m.lamp,0,paneHeight+.012,inside+.293,.616,.027,.198);
  // Low cabinets, a return bench, shop shelving and a visible glazing
  // rebate. Dense parts retire before the court frame or window lands.
  for(const side of both){
    const mid=side*offset;
    b.block(mid,h*.5,(d+inside)*.5,wing,h,d-inside);
    const unit=wing/Math.max(1,Math.round(wing/(mill?2.765:1.653)));
    const count=Math.round(wing/unit),low=type==='studio'?.64:mill?.282:.417;
    for(const x of [lobby*.5,w*.5]){
      const j=(d+rear)*.5;
      const outer=x>w*.37;
      if(outer&&type!=='mill'){
        block(m.oak,side*(x-.075),h*.5,j,.148,h,d-rear,{color:frame,tone:1.19});
        if(type==='table'||type==='winter'||type==='inn'){
          for(let t=0;t<12;t++)
            block(m.steel,side*(x+.012),h*.485,rear+.045+(t+.5)*(d-rear-.09)/12,.054,h*.925,.053,{level:3,color:trim});
        }
      }else block(m.oak,side*x,h*.5,j,.135,h,d-rear,{color:0x766452,tone:.97});
    }
    block(m.oak,mid,low*.5,d-.094,wing,low,.177,{color:frame,tone:1.43});
    block(m.steel,mid,low,d-.026,wing,.064,.193,{color:trim});
    block(m.steel,mid,paneHeight,d-.037,wing,.089,.179,{color:frame});
    block(m.plaster,mid,(paneHeight+h)*.5,d-.142,wing-.026,h-paneHeight,.149,{color:0xb89c77,tone:.425});
    for(let p=0;p<=count;p++){
      const u=side*(lobby*.5+p*unit);
      block(m.steel,u,h*.5,d-.063,p===0||p===count?.132:.089,h,.131,{color:frame});
      block(m.brass,u,h*.5,d+.009,.011,h,.019,{level:3,tone:.742});
      if(p===count)continue;
      const centre=u+side*unit*.5;
      b.pane(m.glass,centre,.5*(low+paneHeight),d-.068,unit-.044,paneHeight-low);
      if(type==='studio'||type==='winter'||mill){
        block(m.steel,centre,(low+paneHeight)*.5,d-.06,.039,paneHeight-low,.098,{color:frame});
        block(m.steel,centre,paneHeight-.492,d-.062,unit,.044,.086,{color:frame});
      }
      block(m.oak,centre,.434,d-.658,unit-.045,.867,.643,{tone:.645});
      block(m.limestone,centre,.877,d-.645,unit-.046,.05,.704,{tone:.579});
      const lamp=p%2===1?.514:.329;
      block(m.bloodstone,centre,paneHeight-.265,d-.869,lamp,.118,.226);
      block(m.brass,centre,paneHeight-.11,d-.869,.019,.24,.019,{level:3});
      block(m.lamp,centre,paneHeight-.336,d-.869,lamp*.874,.043,.195);
      goods.windowBay(row,side,p,centre,unit,paneHeight);
    }

  }
  if(mill){
    // Above the pilasters, iron roof trusses and borrowed-light glazing
    // follow the module inherited from the old traction workshop.
    const n=9,u=w/n;
    const lower=paneHeight+.114,upper=h-.244;
    for(let i=0;i<n;i++){
      const x=(i+.5-n*.5)*u;
      block(m.powder,x,(lower+upper)*.5,d-.039,u-.171,upper-lower,.069);
      b.pane(m.glass,x,(lower+upper)*.5,d+.005,u-.224,upper-lower-.083);
      for(const j of [-1,1])block(m.steel,x+j*u/6,(lower+upper)*.5,d+.021,.064,upper-lower,.093,{color:trim});
    }
  }
  b.set(b.frame.offset(0,-y,0));
}

function arcade(app,b,row,palette){
  const {w,d,type,door}=row,m=app.quay.m;
  const [trim,frame,leaf,canvas,h,y]=palette;
  const mill=type==='mill',open=type==='grocer'||type==='workroom'||mill;
  const width=w+(mill?1.48:.486),depth=d+(mill?.824:.472),bottom=h+y;
  const n=mill?9:(type==='tea'?1:3),gap=(w-.38)/n;
  const z0=.245;
  b.box(m.steel,0,bottom+.076,(depth+z0)*.5,width,.152,depth-z0,{color:trim});
  b.box(m.oak,0,bottom-.029,(depth+z0)*.5,width-.096,.058,depth-z0-.058,{tone:.76});
  b.box(m.steel,0,bottom+.166,depth*.5,width+.015,.053,depth+.084,{color:0x6a685e});
  b.box(m.steel,0,bottom+.074,depth+.023,width+.049,.234,.074,{color:trim});
  b.box(m.steel,0,bottom+.148,depth+.066,width+.063,.04,.023,{color:0xe6d3a7});
  for(const sign of both){
    b.box(m.steel,sign*(width*.5+.014),bottom+.072,depth*.5,.068,.244,depth+.039,{color:trim});
    b.box(m.steel,sign*(width*.5+.014),bottom+.182,depth*.5,.096,.037,depth+.039,{color:0xaca18c});
    // Outside down stand and rainwater shoe.
    const x=sign*(w*.5-.096),base=door?.895:.506;
    b.box(m.steel,x,bottom*.5-.145,base,.084,bottom+.291,.089,{color:frame});
    b.box(m.sable,x,-.04,base,.104,.232,.111,{level:3});
    for(const h of [.325,1.92])b.box(m.brass,x,h,base,.105,.023,.106,{level:3});
  }
  for(let i=0;i<=n;i++){
    const x=(i-.5*n)*gap;
    const width=mill?.238:.125,here=d+(open?.211:.09);
    if((open&&!door)||i===0||i===n){
      b.box(m.steel,x,bottom*.5-.176,here,width,bottom+.344,width,{color:frame});
      b.box(m.steel,x,.143,here,width+.047,.271,width+.047,{color:trim});
      b.box(m.steel,x,bottom-.201,here,width+.033,.039,width+.037,{color:brass});
      b.box(m.steel,x,bottom-.156,(here+.282)*.5,width,.197,here-.237,{color:frame});
      b.block(x,bottom*.5-.131,here,width+.028,bottom+.292,width+.028);
      for(const t of both) b.box(m.steel,x+t*.5*width,bottom*.5+.07,here,.028,bottom-.278,width+.036,{color:trim,level:3});
    }
    if(i<n){
      b.box(m.oak,x+.5*gap,bottom-.114,(d+.283)*.5,.089,.12,d-.068,{tone:.661});
      if(door)b.box(m.lamp,x+.5*gap,bottom-.184,d-.348,.201,.028,.127);
    }
  }
  if(!open||door) b.box(m.steel,0,bottom-.113,d+(door?.215:.081),w-.024,door?.246:.165,door?.215:.166,{color:frame});
  b.box(m.steel,0,bottom-.056,.102,width-.014,.177,.214,{color:trim});
}
export function arcades(app,plan,courts,pump){
  const b=works(app,{name:'North strand · porches and shops'});
  const signs=shopLetters(app,b),goods=provisions(app,b,signs);
  for(const row of plan.figures){
    const palette=fittings[row.type];
    b.set(frameOf(row)).detail(1);
    if(!row.door)vestibule(app,b,row,palette,goods);
    arcade(app,b,row,palette);
    goods.outer(row);signs.letter(row,palette);
  }
  gardens(app,b,courts);
  cistern(app,b,plan.works.cistern);
  exchange(app,b,plan.works.shelter,signs);
  const setClock=clockPost(app,b,plan.works.clock);
  winders(app,b,plan.works.winders);
  pergola(app,b,plan.works.shade);
  spillway(app,b,plan.works.bypass);
  displayGate(app,b,plan.orchard,signs);
  roofs(app,b,courts,signs);
  canoes(app,b,courts,plan.works.berth);
  goods.hatch(courts.stall);
  cloth(app,b,plan,courts.curtains,courts.parasols,courts.stall,courts.awning,signs);
  signs.install();goods.finish(courts);
  const settle=currentMarker(app,b);
  const plant=b.plant=works(app,{name:'North strand · filter beds'});
  b.conduit=buildConduit(app,plant);
  b.conduit.exclude.push(...conduitStairs(app,plant),...spillwaySteps(app,b),...plan.works.bypass.reserve);
  plant.commit();
  b.conduit.light=attachService(app.depot,plant,pump);
  plant.lightCount=lightCounters(plant.group.children);
  const nearby=details(plant.parts);
  drainage(app,b,plan.surface,b.conduit.exclude);
  b.conduit.sedges=sedges(app.land.height,plan.surface,b.conduit.exclude,(f,dim,shade)=>{
    app.woods.grove.add('grass',f.p,f.q,dim,-1,shade,1,46);
  });
  b.commit();
  b.lightCount=lightCounters(b.group.children);
  const cull=details(b.parts);
  b.detailUpdate=(camera,n)=>{
    cull(camera,n);settle();setClock();
    plant.setQuality(n);plant.update(camera);nearby(camera,n);b.conduit.update(camera);
  };
  return b;
}
