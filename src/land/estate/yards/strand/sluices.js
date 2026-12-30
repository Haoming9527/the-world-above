import {fitOut} from './distribution.js';
import {meter} from './meter.js';
import {cutStone} from '../../../../quay/masonry.js';
import {filterPlan} from './conduit.js';

const pair=[-1,1];
const returnDepth=.467;
function register(app,p,exclude){
  const {frame,width,depth,h,bottom}=p;
  const slope=frame.intrinsic(0,bottom,-depth*.5);
  const foot=frame.intrinsic(0,0,-depth*.5);
  const centre=frame.intrinsic(0,0,.14-depth*.5);
  const [s,z]=[centre.x,centre.z];
  const box=app.barriers.box(s,z,width+.189,depth+.464,slope.y-.223,foot.y+h+.481,p.angle);
  exclude.push({s,z,width:width+.189,depth:depth+.464,angle:p.angle,pad:.148});
  return box;
}

function shutters({m,b,arc},p,index,x){
  const {frame,sill,spring,span,bay,h,style}=p;
  const brick=style===1||style===3||style===0;
  const sillY=sill+(style===4?.316:style===2?.529:.247);
  const trim=style===1||style===4?m.steelBlue:m.powder;
  const wall=brick?m.brick:m.limestone;
  const dy=style===4?.391:.29;
  const top=h-dy;
  const interior=returnDepth-.012;
  const axes=frame.offset(x,0,0);
  b.set(axes);
  const tone=brick?.829:style===4?.642:.796;
  const shape=arc.arch(axes.offset(0,spring,0),{span,rise:p.rise,head:top-spring,
    cap:style===2?.36:.243,depth:returnDepth,segments:27,wall,tone,uv:[x+.5*p.width,spring]});
  const block=(...args)=>b.box(...args);
  block(m.limestone,0,sillY-.106,-.106,span+.421,.212,.798,{tone:.674});
  block(m.seal,0,sillY-.014,.281,span+.174,.027,.077,{level:2,tone:.53});
  const peak=spring+p.rise;
  const strip=peak-sillY;
  block(m.seal,0,sillY+strip*.5,-interior-.063,span+.019,strip+.03,.121,{tone:.344});
  for(const sign of pair){
    const q=sign*(span*.5-.044);
    block(trim,q,sillY+.5*(spring-sillY),-interior+.012,.094,spring-sillY,.099);
    block(m.limestone,q+sign*.126,sillY+.5*(spring-sillY),-.042,.188,spring-sillY,.197,{level:2,tone:.719});
  }
  const vents=(style===1&&index!==1)||(style===3&&index!==2&&index!==3)||style===4||style===0;
  if(vents){
    // Riveted rain louvres. The opening behind them remains in shade.
    const pitch=style===3?.162:.127,depth=.193;
    const slat=style===3?m.steelBlue:style===1?m.oil:style===0?m.rail:m.powder;
    for(let i=1;;i++){
      const y=sillY+i*pitch;
      if(y>peak-.096)break;
      const hw=Math.min(span*.5,Math.sqrt(Math.max(0,shape.R**2-
        Math.max(0,y-spring-p.rise+shape.R+.072)**2)));
      if(hw<.1)continue;
      block(slat,0,y,-.332,hw*2-.062,.018,depth,{level:2,rot:[.738,0,0],
        tone:style===0?.391:style===3&&index===1?1.217:.713});
      block(m.rail,0,y-.048,-.255,hw*2-.068,.022,.02,{level:3,tone:.473});
    }
  }else{
    // Old bronze screens out in front of the service intake grilles.
    const struts=style===2?30:20;
    for(let i=1;i<struts;i++){
      const u=(i/struts-.5)*(span-.138);
      const a=spring+shape.soffit(u)-sillY-.013;
      block(m.guard,u,sillY+a*.5,-.297,.031,a,.057,{level:2});
    }
    for(const y of [sillY+.138,spring-.106]){
      block(m.rail,0,y,-.348,span-.144,.079,.074,{level:2,tone:.64});
    }
  }
  const count=style===2?4:style===1||style===4?3:2;
  for(let i=0;i<=count;i++){
    const u=(i/count-.5)*(span-.111);
    const len=spring+shape.soffit(u)-sillY-.015;
    block(trim,u,sillY+len*.5,-.187,.096,len,.131);
    for(const y of [sillY+.097,spring-.098]){
      block(m.oil,u,y,-.119,.134,.187,.031,{level:2});
      b.post(m.champagne,u,y,-.1,.024,.028,{level:3,seg:6,rot:[Math.PI*.5,0,0]});
    }
  }
  block(trim,0,spring-.018,-.188,span-.099,.114,.137);
  block(trim,0,sillY+.081,-.176,span-.099,.162,.123);
  block(m.rail,0,sillY+.157,-.104,span-.112,.042,.029,{level:2,tone:.739});
  if(!vents){
    const y=sillY+.385*(spring-sillY);
    block(m.rail,0,y,-.164,span-.092,.161,.114,{tone:.352});
    block(m.guard,0,y-.037,-.094,span-.092,.067,.052,{level:2,tone:.871});
    for(const s of pair){
      const x=(span*.5-.089)*s;
      block(m.oil,x,y,-.149,.112,.338,.179,{level:2});
      for(const u of pair)b.post(m.champagne,x,y+.121*u,-.054,.021,.025,{level:3,seg:6,rot:[Math.PI*.5,0,0]});
    }
  }
  block(wall,0,(sillY+p.bottom)*.5,-.246,span+.003,sillY-p.bottom,.503,{tone:tone*.733});
  // A through-bar and cast eyes restrain each guard against the jambs.
  if(style===1||style===3){
    for(const sign of pair){
      const u=sign*(span*.5+.178);
      block(m.oil,u,spring-.113,.049,.149,.293,.199,{level:2});
      b.post(m.satin,u,spring-.094,.143,.043,.031,{level:2,seg:6,rot:[Math.PI*.5,0,0]});
    }
  }
  b.set(frame);
}

function bank(ctx,p){
  const {b,m}=ctx,{h,width,n,depth,spring,bay,bottom,sill,style}=p;
  b.set(p.frame).detail(1);
  const brick=style===1||style===3||style===0;
  const wall=brick?m.brick:m.limestone;
  const cap=style===4?.391:.29;
  const cover=.114;
  const tone=brick?.829:style===4?.642:.796;
  // A reinforced backing slab follows the cutting down below the soil.
  const deep=depth-returnDepth,dd=-returnDepth-deep*.5;
  b.box(wall,0,(h-cap+bottom)*.5,dd,width,h-cap-bottom,deep,{tone});
  for(let i=0;i<n;i++)shutters(ctx,p,i,(i+.5)*bay-width*.5);
  // Continuous skewbacks have projecting pier pads at each spring line.
  const pier=bay-p.span;
  for(let i=0;i<=n;i++){
    const sign=i===0?-1:i===n?1:0;
    const x=bay*i-width*.5-sign*pier*.25;
    const w=sign?pier*.5:pier;
    const top=h-cap;
    b.box(wall,x,(top+bottom)*.5,-returnDepth*.5,w,top-bottom,returnDepth,
      {tone,u:x+width*.5-w*.5,v:bottom});
    const mass=w*(sign?.846:.641);
    b.box(wall,x,(sill+top)*.5,.086,mass,top-sill,.176,{tone:tone*1.104,u:x+width*.5-mass*.5,v:sill});
    b.box(m.limestone,x,(sill+.157+bottom)*.5,.112,mass+.127,sill+.157-bottom,.324,{tone:.511});
    b.box(m.limestone,x,sill+.173,.09,mass+.157,.119,.43,{level:2,tone:.805});
    b.box(m.limestone,x,spring+.016,.108,mass+.068,.168,.251,{tone:.764});
    b.box(m.limestone,x,top-.125,.121,mass+.087,.25,.257,{tone:.698});
  }
  b.box(m.limestone,0,h-cap*.5,-depth*.5+.103,width+.246,cap,depth+.471,{tone:.643});
  b.box(m.powder,0,h-.037,.303,width+.255,.076,.102,{tone:1.41});
  b.box(m.cinder,0,h+.047,-depth*.5,width-.29,.096,depth-.396);
  for(const sign of pair){
    b.box(m.limestone,sign*(width*.5-.021),h+.141,-depth*.5,width>10?.331:.281,.29,depth+.218,{tone:.773});
  }
  for(const [z,widthZ] of [[.046,.281],[.057-depth,.335]]){
    b.box(m.limestone,0,h+.143,z,width-.321,.308,widthZ,{tone:.657});
  }
  if(style===1||style===3){
    const w0=width-.14;
    for(let i=0;i<n*2;i++){
      const ex=(i/(n*2)-.5)*w0+.25*bay;
      b.box(m.sable,ex,h+.324,.154,.54,.075,.048,{level:2});
    }
  }
}

export function buildConduit(app,b){
  const arc=cutStone(app,b,3748247),ctx={m:app.quay.m,b,arc};
  const plans=filterPlan(app.land.height),exclude=[];
  const initial=b.frame;
  for(const p of plans){
    p.obstacle=register(app,p,exclude);
    bank(ctx,p);
    fitOut(b,ctx.m,p);
  }
  const instrument=meter(app,b,plans[3]);
  b.set(initial);
  arc.commit();
  return {plans,exclude,instrument,update(camera){
    // Share the wall batch's culling decision even at the outermost
    // level. A spandrel without its surrounding piers would hang in air.
    arc.update(camera,b.parts.some(({level,mesh})=>level===1&&mesh.visible));
    plans[2].lettering(camera);
    instrument.update(camera);
  }};
}
