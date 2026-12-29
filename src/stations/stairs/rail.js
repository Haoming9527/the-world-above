import {sides,back} from '../axis.js';
import {grip,screen,axis} from './plan.js';
import {chord} from './fabric.js';
import {brassBend} from './returns.js';

const high=.927,low=.656;
function saddle(K,m,s,y,z){
  const dx=s*grip,x=s*screen;
  for(const h of [high,low]){
    K.box(m.powder,dx+s*.079,y+h-.087,z,.191,.029,.037,{level:3});
    K.box(m.powder,dx,y+h-.056,z,.036,.083,.039,{level:3});
    K.box(m.rail,dx,y+h-.026,z,.04,.019,.067,{level:3});
    K.box(m.powder,x-s*.033,y+h-.071,z,.039,.109,.052,{level:3});
    // One exposed cap above the bracket, the second fixing protected
    // under the folded tab. Keep the caps out of the grasp clearance.
    K.peg(m.champagne,[x-s*.05,y+h-.041,z],[x-s*.057,y+h-.041,z],.0115,{level:4,seg:6,tone:.796});
  }
}

function loop(K,m,p,u,y,s,end){
  K.set(p.frame(u,y));
  if(end>0)saddle(K,m,s,0,0);
  const x=s*grip,z=end*.249;
  for(const h of [high,low]){
    K.peg(h===high?m.brass:m.steelBlue,[x,h,-end*.007],[x,h,z],.023,{level:2});
    // Service joint between the bent return and each straight tube.
    K.peg(m.oil,[x,h,end*.226],[x,h,end*.269],.0248,{level:3});
    K.peg(m.brass,[x,h,end*.229],[x,h,end*.265],.0259,{level:3,tone:.832});
  }
  brassBend(K,m.brass,x,end,high,low);
}

function screenSpan(K,m,c,s,n,start,stop,grasp,lights){
  const {beam,at,pane,len}=c,x=s*screen;
  for(let k=0;k<n;k++){
    const a=k/n,b=(k+1)/n;
    pane(m.glass,x,.649,1.097,a+.014/len,b-.014/len,{level:2});
  }
  beam(m.steelBlue,x,1.212,.067,.069,{level:1},.015,.016);
  beam(m.rail,x,1.247,.079,.021,{level:2},.013,.023);
  beam(m.steelBlue,x,.172,.084,.087,{level:2},.013,.018);
  if(lights){
    beam(m.powder,x-s*.057,.189,.065,.063,{level:2},.013,.008);
    beam(m.lamp,x-s*.088,.162,.024,.018,{level:3});
  }
  if(grasp){
    for(const h of [high,low]){
      const a=at(s*grip,h,-.014/len),b=at(s*grip,h,1+.014/len);
      K.peg(h===high?m.brass:m.steelBlue,a,b,.023,{level:2});
    }
  }
  for(let k=0;k<=n;k++){
    if((k===0&&!start)||(k===n&&!stop))continue;
    const [,y,z]=at(0,0,k/n);
    K.box(m.steelBlue,x,y+.649,z,.068,1.163,.053,{level:1});
    K.box(m.champagne,x,y+.226,z,.077,.091,.083,{level:3});
    if(grasp)saddle(K,m,s,y,z);
  }
}

function across(K,m,p,a,b,u,near){
  K.set(p.frame(u,p.H));
  const x=p.q*(a+b)*.5,w=b-a,n=near?1:3;
  K.box(m.steelBlue,x,.168,0,w,.103,.09,{level:1});
  K.box(m.steelBlue,x,1.206,0,w,.073,.076,{level:1});
  K.box(m.rail,x,1.248,0,w,.023,.086,{level:2});
  for(let i=0;i<n;i++){
    K.pane(m.glass,x+w*((i+.5)/n-.5),.646,0,w/n-.021,1.063,0,{level:2});
  }
  for(let i=0;i<=n;i++){
    const pos=x+w*(i/n-.5);
    K.box(m.steelBlue,pos,.659,0,.061,1.145,.069,{level:1});
  }
}

export function rail(K,m,p){
  const {q,legs,foot,summit,tail,H,scale}=p;
  const base=foot-.281/scale(legs[0].low);
  for(const s of sides){
    const low=legs[0].low;
    const front=chord(K,p,base-.334/scale(low),low,base,low);
    screenSpan(K,m,front,s,1,true,false,false,false);
    const x=s*screen;
    K.box(m.steelBlue,x,.092,0,.102,.229,.391,{level:1});
    K.box(m.rail,x,.03,-.139,.185,.051,.17,{level:2});
    for(const direction of sides)
      K.post(m.champagne,x-s*.067,.058,-.139+direction*.054,.012,.011,{seg:6,level:4});
    loop(K,m,p,base,low,s,-1);
    for(const f of legs){
      const last=f===legs.at(-1);
      const c=chord(K,p,f.first-.281/scale(f.low),f.low,f.last,f.high);
      screenSpan(K,m,c,s,3,true,false,true,true);
      const land=chord(K,p,f.last,f.high,last?f.to:f.to-.281/scale(f.high),f.high);
      if(!last||s===q)screenSpan(K,m,land,s,last?2:1,true,last,!last,true);
      else {
        K.set(p.frame(summit,H));
        K.box(m.steelBlue,x,.662,0,.069,1.156,.071,{level:1});
      }
    }
    loop(K,m,p,summit,H,s,1);
  }
  across(K,m,p,back-axis-.105,-screen,summit+.035,true);
  across(K,m,p,back-axis-.105,screen,tail-.045,false);
}
