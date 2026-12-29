import * as T from 'three';
import {mix,rng,clamp,R,toXYZ,toSHZ} from '../base/space.js';
import {COURT} from '../quay/address.js';
import {FLOOR,INBOARD,stair,ramp,deck,metric,height,descent,segments,half,both,BANK} from './plan.js';
import {coping} from './dock.js';

function stairs(K,m){
  const {a,b,z0,z1,n}=stair;
  const width=b-a,centre=(a+b)*.5;
  const h=(COURT-FLOOR)/n,d=(z0-z1)/n;
  K.set(deck(centre,0,0,0));
  K.box(m.tread,0,COURT-.077,(BANK+z0)/2,width,.154,BANK-z0+.004);
  for(let j=0;j<n;j++){
    const z=z0-(j+.5)*d,h0=COURT-j*h-h*.5;
    K.box(m.concrete,0,h0-.163,z,width,.243,d+.014,{tone:.644});
    K.box(m.limestone,0,h0-.049,z,width+.012,.098,d-.002,{tone:j===6?.959:.85});
    K.box(m.ochre,0,h0+.0012,z-d*.392,width-.23,.0033,.048,{level:2,tone:j===0||j===9?.985:.432});
    for(let i=0;i<3;i++)K.box(m.sable,0,h0+.001,z-.081+i*.013,width-.42,.0029,.006,{level:3});
  }
  for(const s of both){
    const x=(width*.5-.098)*s;
    const span=Math.hypot(z0-z1,COURT-FLOOR);
    const slope=Math.atan2(COURT-FLOOR,z0-z1);
    K.box(m.concrete,x,(COURT+FLOOR)*.5-.236,(z1+z0)*.5,.287,.607,span+.361,{rot:[-slope,0,0]});
    K.box(m.cinder,x,(COURT+FLOOR)*.5+.087,(z1+z0)*.5,.253,.093,span+.089,{level:2,rot:[-slope,0,0]});
    for(let j=0;j<=3;j++){
      const z=mix(z1,z0,j/3),y=descent(0,z);
      K.box(m.steelBlue,x,y+.605,z,.069,1.011,.063,{level:2});
      K.box(m.oil,x,y+.212,z,.093,.194,.091,{level:3});
      K.peg(m.rail,[x,y+.898,z],[x-s*.13,y+.918,z],.017,{level:3,seg:8});
    }
    K.peg(m.powder,[x,FLOOR+1.14,z1],[x,COURT+1.14,z0],.036,{level:1});
    const u=x-s*.137;
    K.peg(m.champagne,[u,FLOOR+.931,z1],[u,COURT+.931,z0],.026,{level:2});
    for(const v of [[1,z0,COURT],[-1,z1,FLOOR]]){
      const [sign,z,h]=v;
      K.peg(m.champagne,[u,h+.931,z],[u,h+.931,z+.273*sign],.026,{level:2});
      K.peg(m.steelBlue,[u,h+.932,z+.271*sign],[x,h+.873,z+.276*sign],.023,{level:2,seg:12});
    }
    for(let i=0;i<4;i++){
      const y=.33+i*.173;
      K.peg(m.rail,[x,FLOOR+y,z1],[x,COURT+y,z0],.009,{level:3,seg:6});
    }
    K.box(m.steelBlue,x,-1.05,-135.666,.187,1.463,.182,{level:1});
    K.box(m.lamp,x,FLOOR+1.014,z1,.073,.109,.081,{level:3});
  }
  K.box(m.ochre,0,COURT+.0005,z0+.164,width-.511,.003,.182,{tone:.762,level:2});
}

function approach(K,m){
  const {a,b,c,d,e,f}=ramp;
  const threshold=(u,v,z0,z1,h,far)=>{
    const width=v-u,w=z1-z0;
    K.set(deck((u+v)/2,(z1+z0)/2,0,h));
    K.box(m.steelBlue,0,-.353,0,width-.041,.476,w-.041);
    K.box(m.rail,0,-.124,0,width,.135,w,{level:1});
    K.box(m.tread,0,-.031,0,width-.006,.062,w-.008,{tone:.843});
    if(far){
      K.box(m.concrete,0,-1.027,.028,width-.102,1.538,w-.177,{tone:.633});
    }else{
      for(const s of both){
        K.post(m.concrete,s*(width/2-.426),-2.83,.094,.288,4.811,{seg:18});
        K.post(m.rail,s*(width/2-.426),-.697,.094,.337,.426,{seg:18,level:2});
        K.post(m.cinder,s*(width/2-.426),-2.665,.094,.292,.342,{seg:18,level:2});
        K.peg(m.steelBlue,[s*(width/2-.426),-1.65,.092],[0,-.519,.092],.122,{level:2});
      }
    }
    for(const s of both)K.box(m.ochre,s*(width/2-.041),.002,0,.053,.0056,w-.116,{tone:.69,level:2});
  };
  threshold(f,a,c,d,FLOOR,true);
  threshold(b,e,c,BANK,COURT,false);
  coping(K,m,deck(f+.079,(c+d)*.5,half),d-c-.142,true);
  coping(K,m,deck((f+a)*.5,d-.079,Math.PI),a-f-.126,true);
  coping(K,m,deck(e-.081,(c+BANK)*.5,-half,COURT),BANK-c-.119,true);
  coping(K,m,deck((b+e)*.5,c+.093,0,COURT),e-b-.117,true);
  coping(K,m,deck(b+.067,(d+BANK)*.5,half,COURT),BANK-d-.024,true);
}

// The gangway is a straight element between two movable knuckles. Unlike
// the bank and landing it does not follow the transverse shell curvature.
// Project each abutment into its own normal plane before measuring grade.
export function brow(){
  const {a,b,c,d}=ramp;
  const u=(a+b)*.5,v=(c+d)*.5;
  const base=deck(u,v,0,height(u));
  const inv=base.mat.clone().invert();
  const p=toXYZ(a,FLOOR,v).applyMatrix4(inv),q=toXYZ(b,COURT,v).applyMatrix4(inv);
  const l=p.distanceTo(q),angle=Math.atan2(q.y-p.y,q.x-p.x);
  const j=p.clone().lerp(q,.5);
  const f=base.offset(j.x,j.y,j.z);
  const cross=s=>{
    const theta=(s-u)/R;
    const gradient=Math.tan(angle);
    const c=R-height(u)-j.y+j.x*gradient;
    return R-c/(Math.cos(theta)+gradient*Math.sin(theta));
  };
  return {f,length:l,rise:angle,cross,mid:j.y};
}
export function walkways(K,m,access,note){
  stairs(K,m);
  approach(K,m);
  const {a,b,c,d}=ramp;
  const {f,length:L,rise,cross}=brow();
  // The ~43 mm sagitta at midspan is large enough to change visible
  // contact under a passenger. Use the actual rigid chord for every step.
  access.rect(a,b,c,d,cross,'Pier 2  ·  Gangway','deck',8);
  const w=d-c;
  const rand=rng(620713);
  const frame=f.mat.clone().multiply(new T.Matrix4().makeRotationZ(rise));
  K.set(f.constructor.matrix(frame,f.a));
  K.box(m.powder,0,-.231,0,L-.092,.31,w-.087);
  K.box(m.oil,0,-.091,0,L-.097,.103,w-.112,{level:1});
  // End plates are checker alloy over strip timber. Non-slip battens
  // bridge the caulk gaps across the full clear width of the walkway.
  const n=Math.round((L-.592)/.146);
  const pitch=(L-.592)/n;
  for(let i=0;i<n;i++){
    const u=(i+.5)*pitch-L/2+.296;
    K.box(m.fumed,u,-.027,0,pitch-.0036,.054,w-.254,{level:1,tone:rand(.743,1.045),u:rand(0,2),v:rand(0,3)});
    // Crushed stone in a resin channel covers most of each tread. The
    // rebates stop short of both edges and the fixing lands.
    const grit=i===79||i===128?0x918473:0x72685d;
    K.box(m.concrete,u,-.00145,0,pitch*.731,.0055,w-.331,
      {level:2,color:grit,tone:.913+.124*Math.sin(i*14.78),u:i*.313,v:i*.528});
    if(i%3===0)for(const t of both)K.post(m.rail,u+.417*pitch*t,.00028,t*1.047,.0062,.00154,{level:4,seg:9});
  }
  for(const s of both){
    const x=s*(L*.5-.147);
    K.box(m.ribbed,x,-.021,0,.297,.042,w-.176,{level:2,tone:.747});
    K.box(m.ochre,x,.002,0,.112,.005,w-.31,{level:2});
    for(const d of both){
      K.post(m.steelBlue,x,-.171,d*(w*.5-.059),.173,.425,{level:2,seg:24,rot:[half,0,0]});
      K.post(m.champagne,x,-.171,d*(w*.5+.167),.072,.067,{level:2,seg:16,rot:[half,0,0]});
    }
  }
  for(const s of both){
    const z=s*(w/2-.074);
    K.box(m.sable,0,-.192,z,L-.053,.469,.186);
    K.box(m.rail,0,-.421,z,L-.051,.053,.197,{level:2,tone:.651});
    K.box(m.ochre,0,.081,z,L-.068,.132,.127,{level:2,tone:.653});
    K.box(m.lamp,0,.091,z-.066*s,L-.111,.014,.014,{level:2});
    // The outer truss takes the load. A folded inner upstand protects
    // the safety glass and stops luggage rolling off at the floating end.
    // Its rolled lower edge shares the bolt line with the toe channel.
    // Keep the two facing flanges distinct. Their receiving surfaces
    // change as the observer crosses the gangway.
    note?.(K.frame,1.116,z,s>0?5:6);
    note?.(K.frame,.268,z-s*.089,8);
    note?.(K.frame,.462,z-s*.089,7);
    K.box(m.powder,0,1.116,z,L,.154,.172);
    K.box(m.powder,0,.268,z-s*.089,L-.02,.388,.055);
    K.box(m.steelBlue,0,.462,z-s*.089,L-.013,.051,.087);
    K.box(m.ochre,0,.434,z-s*.119,L-.104,.017,.015,{level:2,tone:.884});
    K.box(m.steelBlue,0,.164,z-s*.118,L-.104,.022,.028,{level:2});
    K.box(m.seal,0,.489,z-s*.077,L-.082,.009,.021,{level:2});
    K.box(m.seal,0,1.039,z-s*.077,L-.082,.017,.021,{level:2});
    K.peg(m.champagne,[-L*.5,.925,z-.177*s],[L*.5,.925,z-.177*s],.029,{level:2,seg:12});
    const bay=L/17;
    for(let i=0;i<=17;i++){
      const u=bay*i-L*.5;
      K.box(m.steelBlue,u,.587,z,.055,1.052,.114,{level:1});
      K.peg(m.rail,[u,.863,z],[u,.925,z-.178*s],.017,{level:3,seg:8});
      K.box(m.oil,u,1.064,z,.173,.104,.118,{level:3});
      if(!i)continue;
      const p=u-bay;
      K.peg(m.ochre,[p,.136,z],[u-.031,1.068,z],.058,{level:1,seg:12,tone:.733});
      K.pane(m.glass,p+bay/2,.762,z-.077*s,bay-.043,.553,0,{level:1});
      K.box(m.rail,p+bay/2,1.046,z-.073*s,bay-.046,.027,.049,{level:2});
      K.box(m.powder,u,.759,z-.078*s,.06,.586,.05,{level:2});
      K.box(m.powder,u,.302,z-.114*s,.084,.272,.014,{level:2});
      for(const h of [.203,.398]){
        K.peg(m.rail,[u,h,z-.119*s],[u,h,z-.129*s],.0124,{level:3,seg:8});
      }
      if(i%2===0)K.box(m.ribbed,p,-.217,0,.116,.347,w+.067,{level:2});
    }
  }
}

