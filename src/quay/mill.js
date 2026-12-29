import * as T from 'three';
import {group,box,material,luminary} from '../base/form.js';
import {COURT} from './address.js';
import {Frame,works} from './works.js';
import {cutStone} from './masonry.js';
import {plaque,paint,label,flower,line,disk} from './wayfinding.js';
import {join,sides} from './finish.js';
import {cafeOrigin} from './shop.js';
import {rng,TAU,Y} from '../base/space.js';

const half=Math.PI/2,turn=Math.PI;
export const archiveOrigin=new Frame(13.6,COURT,-23.5,-half);

// +Z faces the street. The first modern pier of each annex retains a
// foundation mark so both buildings have a common surveyed datum.
const wings=[
  {origin:cafeOrigin,width:24,w:12,d:12.8,ledge:4.096,pitch:3.93,floors:2,count:8,door:6,west:true},
  {origin:archiveOrigin,width:25,w:12.5,d:13.54,ledge:4.28,pitch:3.98,floors:1,count:7,door:7.5,west:false}
];

function sash(ctx,span,sill,head,rise,to,back,lights=5,options={}){
  const {m,kit:K,cut,rand}=ctx;
  const trim=options.paint||m.steelBlue;
  const wall=options.wall||m.brick;
  const f=K.frame;
  const high=head+rise-sill;
  const z=.336,skin=z-back;
  const ledge=options.sill!==false;
  const curve=cut.arch(K.at(0,head,0),{span,rise,head:to-head,faceZ:z,depth:back,
     uv:[options.x??0,head],wall,tone:options.tone||1,cap:options.cap??.214,segments:lights>4?31:23});
  K.pane(m.window,0,sill+high/2,skin,span+.026,high+.004,0,{tone:rand(.54,1.07)});
  if(ledge){
    K.box(m.limestone,0,sill-.064,z-back*.35,span+.344,.128,back+.292,{tone:.869,level:1});
    K.box(m.oil,0,sill-.025,z+.111,span+.319,.033,.04,{level:2});
  }
  for(const side of sides){
    K.box(wall,side*(span/2+.061),.5*(head+sill),z-back*.493,.122,head-sill,back*.958,{level:1,tone:.76});
  }
  const full=options.door;
  const offset=full?.5:.16;
  const door=full?Math.max(1.36,span*.47):.0;
  const count=lights;
  for(let j=0;j<=count;j++){
    const x=(j/count-.5)*(span-.088),top=head+curve.soffit(x)-.012;
    const jamb=j===0||j===count;
    const ht=full&&Math.abs(x)<door*.5?top-2.316:top-sill;
    K.box(trim,x,top-ht*.5,skin+.044,jamb?.107:(j%2?.032:.052),ht,.086,{level:jamb?1:2});
    if(!jamb&&rand()>.772){
      K.box(m.rail,x,sill+offset+.744,skin+.091,.038,.39,.015,{level:3});
    }
  }
  for(let j=0;j<3;j++){
    const y=j===0?sill+.044:j===1?(full?2.316:sill+(head-sill)*.54):head-.036;
    if(y<sill||y>head)continue;
    const h=j===0?.094:j===1?.061:.082;
    if(full&&j===0)continue;
    K.box(trim,0,y,skin+.096,span-.103,h,.046,{level:2});
  }
  if(full){
    K.box(m.champagne,0,.013,skin+.169,door+.082,.024,.285,{level:2});
    for(const i of [-1,0,1]){
      K.box(trim,i*door*.5,1.146,skin+.115,.092,2.292,.13,{level:1});
      if(i!==0){
        K.box(m.powder,i*door*.25,.253,skin+.116,door*.5-.094,.488,.084,{level:2});
        K.box(m.copper,i*door*.25,.183,skin+.164,door*.5-.09,.304,.021,{level:3,tone:.639});
        K.box(trim,i*door*.25,.517,skin+.124,door*.5-.09,.06,.098,{level:2});
        for(const y of [.927,1.313])K.peg(m.champagne,[i*.119,y,skin+.158],[i*.119,y,skin+.248],.015,{level:3});
        K.post(m.brass,i*.119,1.12,skin+.258,.016,.423,{level:3});
      }
    }
  }
  K.set(f);
}

function meter(ctx,local,x,y,z,top,direction=-1){
  const {m,kit:K}=ctx;
  K.set(local);
  K.post(m.copper,x,(top+.254)/2,z,.061,top-.254,{seg:16,level:2,tone:.658});
  for(const k of [1.829,5.394,8.676,11.321]){
    if(k>=top-.31)continue;
    K.box(m.powder,x,k,z-.104,.094,.041,.152,{level:3});
    K.post(m.guard,x,k,z,.078,.063,{level:3});
  }
  K.post(m.guard,x,.568,z,.082,.659,{level:2});
  K.post(m.ribbed,x,.264,z,.128,.529,{level:2});
  K.post(m.steelBlue,x,top+.036,z,.135,.211,{level:2,taper:1.25});
  const row=x+.216*direction;
  K.box(m.satin,row,y-.238,z-.147,.043,.918,.045,{level:3});
  K.box(m.steelBlue,row,y,z-.073,.198,.266,.145,{level:3});
  K.box(m.ribbed,row,y,z,.171,.251,.035,{level:3});
  for(const i of [0,1,2,3])K.box(m.seal,row,y-.073+i*.017,z+.026,.129,.009,.031,{rot:[.071,0,0],level:3});
  K.post(m.cornerGlow,row-.036,y+.068,z+.026,.012,.017,{rot:[half,0,0],level:3});
}

function facade(ctx,frame,span,n,bottom,height,floors,main,accent=false){
  const {m,kit:K,rand}=ctx;
  K.set(frame);
  const gap=span/n;
  const spanW=gap-.892;
  const rise=Math.min(.664,spanW*.203);
  for(let level=0;level<floors;level++){
    const low=bottom+height*level;
    const top=low+height;
    const head=top-rise-.512,sill=low+.693;
    const base=rand(.81,.93)*(accent?.947:1);
    K.box(m.brick,0,(low+sill)*.5,.038,span,sill-low,.596,{u:-span/2,v:low,tone:base});
    K.box(level===0&&main?m.limestone:m.brick,0,low+.098,.224,span+.05,.198,.373,{tone:.847});
    for(let j=0;j<=n;j++){
      // Recessed jambs let the upper arch cast a shadow right across
      // the glass, independently of the fake rooms beyond.
      const corner=j===0||j===n;
      const x=-span/2+j*gap;
      const t=corner?(j===0?1:-1):0;
      const w=corner?.446:.892;
      const c=x+t*w*.5;
      K.box(m.brick,c,(top+sill)*.5,.038,w,top-sill,.596,{u:c-w/2,v:sill,tone:base});
      if(j===0||j===n||j%2===0){
        const h=corner?x+t*.228:x;
        K.box(m.brick,h,low+.5*height,.348,corner?.429:.382,height,.141,{level:1,tone:.769,u:x,v:low});
        K.box(m.limestone,h,top-.131,.373,.456,.136,.243,{level:2,tone:.669});
      }
      if(j<n){
        const x1=x+gap/2;
        K.set(frame.offset(x1,0,0));
        sash(ctx,spanW,sill,head,rise,top,.373,4,
          {x:x1,tone:base,paint:main?m.steelBlue:m.sable});
        if(main&&rand()<.497){
          const wide=.951*spanW;
          K.box(m.limestone,0,sill+.073,.337,wide,.235,.442,{level:2,tone:.654});
          K.box(m.resin,0,sill+.195,.334,wide-.092,.028,.346,{level:2});
          const pf=K.frame;
          for(let i=0;i<4;i++){
            const a=pf.point((i-1.5)*.23*wide,sill+.161,.378);
            const q=pf.q.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,rand(0,TAU)));
            ctx.woods.grove.add('shrub',a,q,rand(.294,.577),i%2,rand(.768,.99));
          }
          if(rand()>.39)ctx.woods.grove.add('ivy',pf.point(.269,sill+.187,.558),pf.q,rand(.348,.617),0,.78);
        }
        K.set(frame);
      }
    }
  }
  const top=bottom+height*floors;
  K.box(m.limestone,0,top+.109,.083,span+.254,.236,.856,{tone:.789});
  K.box(m.powder,0,top+.247,.177,span+.268,.071,.785,{level:1});
  K.box(m.copper,0,top+.299,.256,span+.291,.052,.649,{level:2,tone:.658});
  for(const side of sides)meter(ctx,frame,side*(span*.5-1.06),1.672,.617,top+.108,side);
}


function lodge(ctx,frame,{span,high,sign,small,front}){
  const {m,kit:K,word,rand}=ctx;
  const w=span-.902,x=span*.5-.225;
  const i=sign||1;
  K.set(frame);
  const tint=rand(.867,.986);
  for(const s of sides){
    const dx=s*x;
    K.box(m.brick,dx,high/2-.07,.036,.452,high+.14,.6,{tone:tint,u:dx,v:0});
    K.box(m.cinder,dx,.211,.109,.516,.605,.745,{tone:.824});
    K.box(m.limestone,dx,.611,.271,.586,.153,.584,{level:2,tone:.78});
    K.box(m.copper,dx,.697,.327,.586,.029,.454,{level:2,tone:.61});
  }
  K.box(m.limestone,0,high-.074,.206,span,.151,.575,{tone:.84});
  const head=high-.529-.682;
  const reveal=.377;
  sash(ctx,w,.048,head,.694,high-.151,reveal,6,{door:true,x:-span,cap:.236,tone:tint});
  K.block(0,1.862,.029,span,4.15,.354);
  if(high>3.897){
    const cap=K.at(0,2.591,.111);
    const plate=frame.align(group(word,'Trading plate'));
    const typ=front&&!small;
    const tone=typ?sign>0?'#1d4644':'#542922':sign>0?'#493835':'#283a38';
    const name=typ?sign>0?'LOOP    •    Cycle repairs':'The grafting room':sign>0?'Meters   /   South':'Pump No. 6';
    const sub=typ?(sign>0?'TAMARIND SERVICE CO-OP':'THE  GARDEN  COMMITTEE'):'QUAY   WATER   AUTHORITY';
    plaque(plate,m,[0,2.579,.112],[w*.751,.497],(g,ww,h)=>{
      g.fillStyle=tone;g.fillRect(0,0,ww,h);
      label(g,name,ww*.5,h*.615,h*.447,paint.ivory,'center',470,'Newsreader',ww*.87);
      label(g,sub,ww*.5,h*.853,h*.145,paint.brass,'center',570);
      for(const a of sides)for(const b of sides)disk(g,ww*.5+a*(ww*.5-16),h*.5+b*(h*.5-14),3.9,paint.brass);
    },0,{resolution:1024,plate:m.champagne,thick:.066,emissive:.193});
    K.box(m.guard,0,2.878,.361,w-.219,.066,.468,{level:2});
    K.box(m.cornerGlow,0,2.842,.512,w-.386,.02,.06,{level:2});
    for(const j of sides)K.box(m.steelBlue,j*(w/2-.286),2.964,.259,.064,.151,.293,{level:2});
    const tint2=(typ&&sign<0)?0xc7c3aa:0x95645c;
    if(!typ){
      K.box(m.powder,0,1.211,.005,w-.184,2.321,.051,{color:tint2});
      for(let j=-7;j<9;j++){
        K.box(m.steelBlue,.0,1.171+j*.142,.046,w-.23,.117,.038,{level:2,tone:rand(.854,1.06)});
      }
    }else{
      // Short half blinds on spring carriers inside the staff rooms.
      for(const s of sides){
        const spanBlind=(w-.08)*.224;
        const height=rand(.42,1.294);
        K.box(m.ash,(w*.5-spanBlind*.5-.043)*s,2.296-height*.5,-.013,spanBlind,height,.011,{level:2,color:0xd1bd9e});
      }
      plaque(plate,m,[.303,1.476,.124],[.301,.179],(g,ww,h)=>{
        g.fillStyle=paint.ivory;g.fillRect(0,0,ww,h);
        label(g,'SERVICE HOURS',ww*.5,h*.285,h*.129,paint.ink,'center',700);
        label(g,sign>0?'07.00 – 18.00':'By arrangement',ww*.5,h*.621,h*.213,tone,'center',620);
        label(g,'SIDE ENTRANCE     →',ww*.5,h*.858,h*.107,paint.ink,'center',650);
      },0,{thick:.012,resolution:256});
    }
  }
  K.set(frame);
}

function roof(ctx,wing){
  const {kit:K,m,cut,woods,rand}=ctx;
  const {w,d,origin,width,ledge,pitch,floors,west}=wing;
  K.set(origin);
  const top=ledge+pitch*floors;
  K.box(m.concrete,0,top+.108,-d*.5,width,.271,d,{tone:.722});
  const halfd=d*.5,h=west?2.89:1.975;
  const metal=west?m.ribbed:m.copper;
  const base=top+.286;
  const a=Math.atan2(h,halfd),span=Math.hypot(h,halfd);
  const n=west?32:29;
  for(const s of sides){
    const z=-halfd+s*halfd*.5;
    const z0=-halfd+s*halfd;
    const f=K.at(0,base+h*.5,z);
    const r=[s*a,0,0];
    K.box(m.sable,0,base+h*.5-.073,z,width+.296,.194,span+.322,{rot:r,tone:.623});
    K.box(metal,0,base+h*.5,z,width+.365,.103,span+.338,{rot:r,tone:west?.927:.452});
    const part=width/n;
    for(let j=0;j<n+1;j++){
      const x=j*part-w;
      K.box(m.guard,x,base+h*.5+.079,z,.032,.072,span+.293,{rot:r,level:2});
    }
    K.box(m.copper,0,top+.31,z0+.231*s,width+.31,.178,.156,{tone:.507});
    K.box(m.powder,0,top+.369,z0+.226*s,width+.382,.035,.175,{level:2});
    const x=s*w;
    // End brickwork in the pitched attic.
    const points=[[x,top+.17,.0],[x,top+.184,-d],[x,base+h-.102,-halfd]];
    const ordered=s>0?points:[...points].reverse();
    cut.face(m.brick,ordered,ordered.map(p=>[-p[2]+.063,p[1]]),.829);
    for(const dir of sides){
      K.peg(m.ribbed,[x+s*.039,base-.14,dir>0?.16:-d-.16],[x+s*.039,base+h,-halfd],.144,{level:1,seg:8});
    }
    for(let j=-4;j<=4;j++){
      const hh=h*.421-Math.abs(j)*.068;
      K.box(m.powder,x+s*.061,base+hh*.5+.32,-halfd+j*.244,.084,hh,.226,{level:1});
      for(let a=0;a<7;a++)K.box(m.steelBlue,x+s*.098,base+.413+hh*a/7,-halfd+j*.244,.083,.023,.194,{rot:[0,0,s*.194],level:3});
    }
  }
  // A continuous high-level vent admits light behind standing-seam caps.
  K.box(m.powder,0,base+h+.084,-halfd,width-.359,.446,1.126,{tone:.83});
  K.box(m.copper,0,base+h+.363,-halfd,width-.112,.176,1.386,{tone:.56});
  for(const s of sides){
    for(let i=0;i<9;i++){
      const x=(width-.386)*(i/9-4/9);
      K.pane(m.window,x,base+h+.134,-halfd+s*.566,(width-.386)/9-.098,.237,s<0?turn:0,{level:1,tone:1.5});
    }
    // Flush-mounted roof access hatches and fall-arrest anchors.
    for(const i of [-2,-1,1,2]){
      const x=(width-.3)*i*.186;
      const z=-halfd+s*halfd*.417;
      const y=base+h*.583+.136;
      K.box(m.powder,x,y,z,2.112,.146,2.264,{rot:[s*a,0,0],level:1});
      K.box(m.window,x,y+.089,z+.032*s,1.983,.052,2.117,{rot:[s*a,0,0],level:1});
      K.box(m.steelBlue,x,y+.126,z+.045*s,.059,.065,2.116,{rot:[s*a,0,0],level:2});
    }
  }
}

function edge(ctx,frame,span,n,height,small=false,pressed=false){
  const {m,kit:K,rand}=ctx;
  K.set(frame);
  const slot=span/n;
  K.box(m.brick,0,(height-.17)*.5,pressed?.02:-.151,span,height+.17,pressed?.2:.542);
  K.box(m.cinder,0,.238,.061,span,.719,.265,{tone:.891});
  K.box(m.limestone,0,.673,.101,span,.151,.292,{tone:.76});
  K.box(m.limestone,0,height-.063,.146,span,.147,.35,{tone:.715});
  for(let j=0;j<=n;j++){
    const boundary=slot*j-.5*span;
    if(j===n)continue;
    const x=boundary+slot*.5;
    const w=slot-.622;
    const l=1.164,h=height-.51;
    K.pane(m.window,x,(l+h)/2,.129,w,h-l,0,{tone:rand(.44,.863)});
    for(const side of sides){
      K.box(m.brick,x+side*(w*.5+.149),.5*(height+.531),.191,.302,height-.53,.268,{u:x+side*(w*.5+.149),v:.531,tone:.913});
      K.box(m.steelBlue,x+side*(w*.5-.051),(h+l)/2,.185,.124,h-l,.124,{level:1});
    }
    for(const y of [l,h])K.box(m.limestone,x,y,.212,w+.22,.145,.418,{tone:.742});
    K.box(m.powder,x,h-.611,.201,w,.067,.101,{level:2});
    for(const i of [-1,0,1])K.box(m.powder,x+i*.255*w,.5*(l+h),.178,.037,h-l,.072,{level:2});
    if(j===1&&!small)for(let k=0;k<12;k++)K.box(m.ribbed,x,l+.155+k*.145,.222,w-.171,.114,.103,{level:2,rot:[-.19,0,0]});
  }
  K.block(0,height*.5,.053,span,height,.391);
}


function wing(ctx,description){
  const {kit:K,m}=ctx;
  const {origin,w,width,d,ledge,pitch,floors,count,door,west}=description;
  const top=ledge+pitch*floors;
  K.set(origin);
  const back=origin.offset(0,0,-d,turn);
  // Core lies behind all actual reveals and both open public rooms.
  const inside=west?5.33:10;
  K.box(m.brick,0,ledge*.5-.068,-(inside+d)*.5,width-.12,ledge+.136,d-inside);
  K.block(0,ledge*.5,-(inside+d)*.5,width,ledge,d-inside);
  K.box(m.brick,0,(top+ledge)*.5,-d*.5,width-.49,top-ledge,d-.48);
  K.block(0,(top+ledge)*.5,-d*.5,width,top-ledge,d);
  K.box(m.limestone,0,ledge+.156,-d*.5,width+.431,.293,d+.765,{tone:.786});
  for(const s of sides){
    const x=s*(w+door)/2,along=w-door;
    K.set(origin);
    if(!west){
      K.box(m.brick,x,ledge*.5,-inside*.5-.143,along,ledge,inside-.282);
      K.block(x,ledge*.5,-inside*.5,along,ledge,inside);
      lodge(ctx,origin.offset(x,0,0),{span:along,high:ledge,front:true,sign:s,small:true});
    }
    const end=origin.offset(s*w,0,-d/2,s*half);
    edge(ctx,end,d,4,ledge,false,west);
    facade(ctx,end,d,4,ledge,pitch,floors,false,true);
  }
  edge(ctx,back,width,west?6:7,ledge,true);
  facade(ctx,origin,width,count,ledge,pitch,floors,true);
  facade(ctx,back,width,count,ledge,pitch,floors,false);
  roof(ctx,description);
}

export function mills(app){
  const kit=works(app,{name:'The two gauge halls'});
  const m=app.quay.m,woods=app.woods;
  const rand=rng(7720496),cut=cutStone(app,kit);
  const word=group(app.scene,'The service workshops');
  for(const ref of wings)wing({m,kit,rand,cut,word,woods},ref);
  cut.commit();
  kit.commit();
  join(word);
  app.quay.light.decorate(word);
  const pivot=new T.Vector3(0,3,-22);
  return {kit,word,cut,update(camera){
    kit.update(camera);
    cut.update(camera);
    word.visible=camera.position.distanceToSquared(pivot)<121**2;
  },setQuality:kit.setQuality};
}

