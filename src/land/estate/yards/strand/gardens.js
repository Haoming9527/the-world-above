import {Frame} from '../../../../quay/works.js';
import {Y,rng} from '../../../../base/space.js';
import * as T from 'three';

// The old landing shed on the training walk remains open on both ends.
// The long western parterre has a hand-watered table of cuttings, to
// keep the salt-laden spray and occasional floods out of the soil.
export function plantBeds(survey,plan){
  const {panel}=plan;
  const market=new Frame(-253.298,survey.height(-253.298,-400.631),-400.631,-.117);
  const banks=[];
  function bed(frame,width,depth,height,lattice=0,section=''){
    const {x:s,z}=frame.intrinsic(0,0,0);
    panel(8+height,s,z,width,depth,frame.a);
    panel(6,s,z,width,depth,frame.a);
    banks.push({frame,width,depth,height,lattice,section});
  }
  const slope=(s,z,yaw)=>new Frame(s,survey.height(s,z),z,yaw);
  panel(104.372,-253.298,-400.631,6.741,10.658,-.117);
  const west=slope(-242.181,-355.167,-.617);
  bed(west.offset(-4.316,0,-2.871),5.716,1.442,.513,2.371);
  bed(west.offset(2.169,0,-2.864),5.117,1.441,.518,2.369);
  bed(west.offset(.14,0,-.319),4.807,1.118,.372);
  bed(slope(117.468,-344.415,-.048),8.201,1.341,.453);
  bed(slope(133.089,-344.355,-.017),3.671,1.259,.442);
  for(const {s,z,angle,w,d,h,tower,section} of plan.plots)
    bed(slope(s,z,angle),w,d,h,tower,section);
  if(plan.orchard)for(const side of [-1,1])
    bed(plan.orchard.offset(2.928*side,0,.642),2.019,.738,.282,0,'gate');
  return {market,banks};
}

function produceBeds(app,b,list){
  const m=app.quay.m,rand=rng(705917);
  const p=new T.Vector3(),q=new T.Quaternion(),spin=new T.Quaternion();
  function sprig(id,x,y,z,size){
    const f=b.frame;
    f.point(x,y,z,p);
    q.copy(f.q).multiply(spin.setFromAxisAngle(Y,rand(-Math.PI,Math.PI)));
    app.woods.grove.add(id,p,q,size,-1,rand(.771,.985),1,56);
  }
  for(const {frame,width:w,depth:d,height:h,lattice:l,section:type} of list){
    b.set(frame).detail(1);
    const y=h*.5-.205;
    b.box(m.limestone,0,y,0,w,h+.41,d,{tone:.864});
    b.box(m.rail,0,h+.011,0,w+.024,.033,d+.024,{color:0x646555});
    b.box(m.dark,0,h+.036,0,w-.122,.046,d-.13,{tone:.331});
    b.block(0,y,0,w,h+.47,d);
    for(const t of [-1,1]){
      b.box(m.oak,0,h+.073,t*(d-.157)*.5,w+.073,.099,.195,{tone:.744});
      b.box(m.oak,t*(w-.141)*.5,h+.073,0,.148,.099,d-.352,{tone:.863});
      b.box(m.steel,0,h-.128,t*d*.5,w+.003,.025,.019,{color:0x817461,level:3});
    }
    if(l>0){
      for(let j=-1;j<=1;j++){
        const x=j*(w-.31)*.5;
        b.box(m.oak,x,(l+h)*.5,-.357,.132,l-h,.138,{tone:.83});
        b.box(m.steel,x,h+.17,-.357,.17,.237,.169,{color:0x524739});
      }
      b.box(m.oak,0,l+.057,-.357,w+.22,.171,.181);
      for(let j=0;j<6;j++)b.box(m.oil,0,h+.251+j*.279,-.439,w-.1,.02,.024,{level:3});
      for(let j=0;j<14;j++){
        const x=(j-6.5)*w/14;
        b.box(m.oak,x,l+.196,-.135,.079,.128,1.262,{tone:.861});
        if((j&1)===0)sprig('ivy',x,l+.211,-.43,rand(.521,.749));
      }
    }
    const structure=['warm','melon','open'].includes(type);
    if(structure)coldFrame(app,b,w,d,h,type);
    const n=Math.round(w/(structure?.543:.498));
    for(let j=0;j<n;j++){
      const x=(j+.5-n*.5)*(w-.53)/n;
      sprig('shrub',x,h+.046,rand(-.171,.162),structure?rand(.25,.343):rand(.326,.591));
      sprig('grass',x+.085,h+.041,d*.29,structure?rand(.29,.402):rand(.405,.728));
    }
  }
}

// Joined glass bell cloches. The hinge pin belongs to the high rear
// mullion. Every open light and its stay share that axis and run.
function coldFrame(app,b,w,d,h,type){
  const m=app.quay.m,colour=type==='warm'?0x495f58:type==='open'?0x8b6547:0x5e625b;
  const n=Math.max(3,Math.round(w/1.063)),pitch=(w-.167)/n;
  const half=.5*(d-.179),floor=h+.092;
  const high=h+(type==='warm'?1.524:type==='melon'?1.121:1.043);
  const low=high-d*.286;
  const falling=Math.atan2(high-low,2*half),length=Math.hypot(2*half,high-low);
  const block=(x,y,z,w,h,d,opt)=>b.box(m.steel,x,y,z,w,h,d,{color:colour,...opt});
  b.block(0,(high+floor)*.5,0,w-.061,high-floor,d-.088);
  for(const side of [-1,1]){
    const z=side*half,a=side>0?low:high,back=side>0?0:Math.PI;
    block(0,a,z,w-.089,.073,.067);
    block(0,floor,z,w-.123,.076,.067);
    b.pane(m.glass,0,.5*(a+floor),z,w-.203,a-floor-.036,back);
    for(let j=0;j<=n;j++)block((j-n*.5)*pitch,.5*(a+floor),z,.058,a-floor,.063);
    const x=.5*(w-.173)*side;
    b.pane(m.glass,x,.5*(low+floor),0,2*half,low-floor,side*Math.PI*.5);
    block(x,low,0,.061,.054,2*half);
    block(x,(high+low)*.5,0,.058,.062,length,{rot:[falling,0,0]});
    for(let j=1;j<=6;j++)block(x,low+.5*(high-low)*j/7,half*(1-2*j/7),.028,(high-low)*j/7,.031,{level:3});
  }
  for(let j=0;j<n;j++){
    const x=(j+.5-.5*n)*pitch;
    const lift=type==='open'&&j%3!==1?.47:type==='warm'&&j===1?.235:0;
    const t=falling-lift,c=Math.cos(t),s=Math.sin(t);
    const y=high+.052-.5*s*length,z=-half+.5*c*length;
    for(const side of [-1,1]){
      block(x+side*(.5*pitch-.022),y,z,.044,.043,length+.028,{rot:[t,0,0]});
      block(x,y-side*s*.5*length,z+side*c*.5*length,pitch-.008,.045,.047,{rot:[t,0,0]});
    }
    b.pane(m.glass,x,y,z,pitch-.044,length-.034,0,{rot:[t-Math.PI*.5,0,0]});
    const latch=x-.5*pitch+.022;
    if(lift>0)b.peg(m.oil,[latch,low,half],[latch,y-.39*s*length,z+.39*c*length],.016,{level:3});
    b.box(m.brass,x,high+.051,-half,.109,.037,.076,{level:3,tone:.75});
  }
}

function landingStore(app,b,f){
  const m=app.quay.m,paint=0x587772,trim=0x6f5140;
  b.set(f).detail(1);
  // Asymmetric paired roofs around a continuous borrowed-light strip.
  for(const sign of [-1,1]){
    const west=sign<0;
    const end=west?-3.367:3.367,split=.296;
    const eave=west?3.423:3.112,ridge=west?4.764:4.033;
    const rise=ridge-eave,span=split-end;
    const x=(split+end)*.5,y=.5*(ridge+eave);
    const rot=[0,0,Math.atan(rise/span)];
    const length=Math.hypot(span,rise),depth=10.658;
    b.box(m.steel,x,y,0,length+.088,.14,depth,{rot,color:paint});
    b.box(m.oak,x,y-.117,0,length-.019,.094,depth-.15,{rot,tone:.91});
    b.box(m.steel,end,eave-.079,0,.128,.267,depth+.024,{color:trim});
    b.box(m.steel,end+.036*sign,eave+.043,0,.114,.063,depth+.039,{color:0xb6a077});
    for(let i=-9;i<=9;i++){
      const t=i*.583;
      b.box(m.steel,x,y+.085,t,length+.109,.074,.037,{rot,color:0x829586});
    }
    for(const j of [-1,1]){
      b.box(m.steel,x,y-.047,j*.5*depth,length+.116,.261,.118,{rot,color:0x7a907d});
      b.box(m.steel,x,y+.063,j*(.5*depth+.063),length+.139,.058,.043,{rot,color:0xdec99c});
    }
    const leg=sign*2.463;
    for(let i=0;i<4;i++){
      const z=(i-1.5)*3.04;
      const h=eave+rise*(leg-end)/span-.2;
      b.box(m.steel,leg,h*.5-.259,z,.229,h+.518,.239,{color:trim});
      b.box(m.limestone,leg,-.031,z,.447,.86,.462,{tone:.716});
      b.box(m.guard,leg,.439,z,.36,.091,.347);
      b.box(m.rail,leg,h-.412,z,.267,.241,.282,{tone:.638});
      b.box(m.oak,x,y-.236,z,length-.029,.176,.161,{rot});
      b.block(leg,h*.5-.174,z,.436,h+.35,.44);
      b.peg(m.oil,[leg,h-.804,z],[leg-sign*1.036,h+.108,z],.061,{seg:10,level:3});
      if(i<3){
        b.box(m.oak,leg,h-.503,z+1.52,.157,.176,3.06);
        b.box(m.oil,leg*.812,h-.238,z+1.52,.147,.149,1.821);
        b.box(m.lamp,leg*.812,h-.327,z+1.52,.087,.055,1.65);
        for(const t of [-1,1])b.box(m.oil,leg*.812,h-.085,z+1.52+t*.734,.031,.241,.033,{level:3});
      }
    }
    for(const side of [-1,1]){
      b.box(m.rail,leg,2.616,4.56*side,.076,.365,.257);
      b.box(m.brass,leg,2.432,4.56*side,.253,.023,.28,{tone:.814});
    }
  }
  for(let j=0;j<=8;j++){
    const z=(j-4)*1.322;
    b.box(m.steel,.289,4.337,z,.123,.813,.087,{color:trim});
    if(j<8)b.pane(m.glass,.29,4.332,z+.661,1.309,.693,Math.PI*.5);
  }
  b.box(m.steel,.287,4.787,0,.211,.169,10.761,{color:paint});
  for(const z of [-4.56,-1.52,1.52,4.56]){
    b.box(m.oak,0,2.808,z,5.117,.198,.156,{tone:.781});
    b.box(m.steel,.288,3.407,z,.143,1.218,.136,{color:trim});
  }
}
export function gardens(app,b,courts){
  landingStore(app,b,courts.market);
  produceBeds(app,b,courts.banks);
}
