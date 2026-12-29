import * as T from 'three';
import {Y,rng,mix,clamp} from '../base/space.js';
import {A,B,FLOOR,FRONT,INBOARD,half,both,deck,metric,segments} from './plan.js';

const columns=[-3.674,3.64,8.945,15.77,21.016,26.269];
const axis=INBOARD-.557;
const lip=-4.122,back=.996;
// 1:16 fall towards the enclosed gutter. Hold the water-facing edge
// fixed so the rear fascia clears the rising passenger gangway.
const slope=1/16,roll=Math.atan(slope);
const head=z=>3.6295-slope*(z-lip);
const width=(back-lip)/Math.cos(roll);
const mid=(back+lip)*.5;
// A blade turned across the landing needs two unequal hangers. The
// ceiling datum belongs to the roof, not to either direction board.
export function hang(K,m,frame,kind){
  const band=kind==='band';
  const lo=band?2.8665:2.821;
  for(const s of both){
    const x=(band?1.049:.863)*s;
    const top=head(frame.point(x,0,0).z-axis)+.037;
    K.post(band?m.steelBlue:m.rail,x,(lo+top)*.5,0,band?.025:.023,top-lo,{seg:12,level:2});
    K.box(m.sable,x,top-.077,0,.093,.133,.121,{level:2});
    if(band)K.box(m.rail,x,2.97,0,.141,.071,.081,{level:2});
    else K.box(m.steelBlue,x,2.887,0,.138,.085,.086,{level:2});
  }
}
function support(K,m,x){
  K.set(deck(x,axis));
  K.box(m.oil,0,.057,0,.595,.114,.573,{level:1});
  K.post(m.cinder,0,.172,0,.231,.188,{seg:16});
  K.post(m.rail,0,.279,0,.215,.043,{seg:16,level:2});
  K.post(m.ochre,0,1.015,0,.143,1.517,{seg:16,taper:.84});
  K.post(m.rail,0,1.802,0,.151,.181,{seg:16,level:2});
  K.solidPost(0,1.047,0,.205,2.097);
  K.peg(m.ochre,[0,1.742,0],[0,head(.613)-.17,.613],.103,{seg:16});
  K.peg(m.ochre,[0,.577,0],[0,head(-2.1)-.171,-2.1],.085,{seg:16});
  K.peg(m.rail,[0,1.66,0],[0,head(-1.063)-.221,-1.063],.045,{seg:16,level:2});
  K.box(m.ribbed,0,.639,-.068,.268,.307,.246,{level:2});
  K.box(m.sable,0,head(mid)-.153,mid,.156,.289,width-.037,{rot:[roll,0,0]});
  K.box(m.rail,0,head(mid)-.285,mid,.239,.031,width-.038,{rot:[roll,0,0],level:2});
  K.box(m.steelBlue,0,head(mid)-.016,mid,.214,.043,width-.039,{rot:[roll,0,0],level:2});
  K.peg(m.powder,[0,.322,-.194],[0,2.798,-.194],.029,{level:2,seg:12});
  K.peg(m.powder,[0,2.798,-.194],[0,head(.872),.872],.029,{level:2,seg:12});
  for(const q of both){
    K.box(m.oil,q*.111,head(-2.069)-.154,-2.069,.032,.232,.252,{rot:[roll,0,0],level:3});
    for(const s of both){
      K.post(m.rail,q*.229,.118,s*.223,.027,.051,{level:4,seg:6});
      K.peg(m.satin,[q*.118,head(-2)-.152,-2.061+s*.085],[q*.147,head(-2)-.152,-2.061+s*.085],.021,{level:3,seg:6});
    }
  }
  // Keep the diagonal member outside shoulder/head clearance.
  for(const [z,d,r] of [[-.244,.517,.162],[-.736,.354,.147],[-1.176,.391,.115]]){
    K.block(0,1.144,z,r*2,2.287,d);
  }
}
function span(K,m,a,b,i,rand){
  const len=(b-a)*metric(FLOOR);
  const w=len-.009;
  K.set(deck((a+b)*.5,axis));
  const opt={rot:[roll,0,0]};
  // The back third receives rain from both ridges. Wider bronze flashings
  // separate the individual soffit panels from the folded baffle at the edge.
  K.box(m.cream,0,head(mid)+.129,mid,len+.012,.233,width,{...opt,tone:.87});
  K.box(m.ribbed,0,head(mid)+.287,mid,len-.004,.078,width+.061,{...opt,tone:.683,level:1});
  for(const z of [lip,back]){
    K.box(m.powder,0,head(z)+.073,z,len+.007,.452,.11,{level:1});
    K.box(m.rail,0,head(z)+.299,z,len+.009,.079,.15,{level:2,tone:.641});
    K.box(m.champagne,0,head(z)-.146,z,len+.007,.027,.153,{level:2});
    K.box(m.lamp,0,head(z)-.163,z,len-.319,.01,.063,{level:2});
  }
  const run=23,d=(back-lip-.225)/run;
  for(let j=0;j<run;j++){
    const z=lip+.111+d*(j+.5);
    K.box(j>18?m.soffit:m.fumed,0,head(z)-.018,z,w-.211,.049,d/Math.cos(roll)-.008,
      {...opt,level:2,swap:true,u:rand(-1,3),v:rand(-.5,3.7),tone:j>18?1:rand(.731,1.159)});
  }
  for(const j of [-1,1]){
    K.box(m.powder,w*.294*j,head(mid)-.079,mid,.099,.093,width-.213,{...opt,level:2});
    K.box(m.lamp,w*.294*j,head(mid)-.119,mid,.052,.016,width-.832,{...opt,level:2});
  }
  K.box(m.oil,0,head(back)-.135,back+.062,w,.326,.196,{tone:.758,level:1});
  K.box(m.sable,0,head(back)-.3,back+.073,w,.029,.221,{level:2});
}
function seat(app,K,m,f,l,id){
  K.set(f);
  const {actions}=app;
  const supports=l<3?[-1,1]:[-1,0,1];
  for(const s of supports){
    const x=s*(.5*l-.196);
    K.box(m.steelBlue,x,.201,0,.118,.402,.419,{level:1});
    K.box(m.rail,x,.034,-.024,.271,.065,.525,{level:2});
    K.box(m.powder,x,.371,0,.143,.072,.543,{level:2});
    K.box(m.rail,x,.672,-.256,.068,.597,.061,{level:2,rot:[-.129,0,0]});
    K.box(m.rail,x,.521,.173,.052,.189,.059,{level:2});
    K.box(m.rail,x,.624,-.024,.055,.094,.441,{level:2});
    K.box(m.fumed,x,.662,-.021,.077,.048,.463,{level:2});
    for(const s of both)K.post(m.satin,x,.074,s*.186,.021,.028,{level:4,seg:6});
  }
  for(let i=0;i<6;i++){
    K.box(m.walnut,0,.429,.219-.087*i,l,.042,.078,{level:1,swap:true,u:.57*i,v:.45+.086*i,tone:.911+.143*Math.cos(i)});
  }
  for(let i=0;i<5;i++){
    K.box(m.walnut,0,.534+.088*i,-.191-i*.012,l,.079,.043,
      {level:1,swap:true,rot:[-.135,0,0],u:.117*i,tone:.947+.086*Math.sin(i)});
  }
  K.block(0,.516,-.02,l,.871,.624);
  const eye=f.point(.65,1.188,.038);
  const target=f.point(-2.14,1.48,9.834);
  actions.add({id:'pontoon-'+id,label:'Sit by the water',point:f.point(.65,.492,.112),
    radius:.627,reach:2.293,inspect:{eye,target,up:Y.clone().applyQuaternion(f.q),
      vertical:59,horizontal:61,back:'Get up',turn:1.883,lean:.83}});
  return {frame:f,pose:[-.581,.45,.022,.041],seated:true};
}

export function shelter(app,K,m){
  const rand=rng(61307518);
  for(let i=0;i<columns.length;i++){
    const x=columns[i];
    support(K,m,x);
    if(i)span(K,m,columns[i-1],x,i,rand);
  }
  const visitors=[];
  for(const index of [1,3,4]){
    const a=columns[index],b=columns[index+1];
    const h=deck((a+b)*.5,axis-.426,Math.PI);
    visitors.push(seat(app,K,m,h,b-a-1.074,index));
  }
  return visitors;
}

