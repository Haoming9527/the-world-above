import * as T from 'three';
import {mix,rng,R} from '../base/space.js';
import {group,box,ring,cyl,wire,peg} from '../base/form.js';
import {A,B,deck,metric,FLOOR,TIDE,INBOARD,FRONT,stair,ramp,FLOAT,half,both,segments} from './plan.js';

// Pontoon bulkheads are bolted together on a short enough pitch to follow
// the different radius at the waterline. Moulding depth includes the
// submerged portion. Two parallel rubbing strips take the hull loads.
function tubs(K,m){
  const w=INBOARD-FLOAT,mid=(INBOARD+FLOAT)*.5;
  segments(A,B,4.08,(x,L,j,n)=>{
    const length=metric(FLOOR)*L;
    K.set(deck(x,mid));
    K.box(m.powder,0,-1.197,0,length-.011,1.93,w-.229,{tone:.84});
    K.box(m.steelBlue,0,-.684,0,length-.016,.814,w-.147,{tone:.66});
    K.box(m.oil,0,-.194,0,length-.003,.172,w-.196,{tone:.793});
    K.box(m.rail,0,-.114,0,length-.003,.128,w-.064,{level:1,tone:.634});
    // Green tidal band is confined to the exposed, wetted steel.
    K.box(m.concrete,0,-1.056,0,length-.014,.267,w-.136,{color:0x4d5646,level:1});
    for(const s of both){
      const z=s*w*.5;
      K.box(m.seal,0,-.483,z-s*.029,length-.008,.312,.139,{tone:.83});
      K.box(m.rubber,0,-.497,z+s*.038,length-.011,.198,.048,{level:2});
      K.box(m.powder,0,-.283,z-s*.003,length-.026,.057,.09,{level:2});
      K.box(m.ochre,0,-.121,z-s*.021,length-.023,.079,.051,{level:2,tone:.713});
      const x=s*(.5*length-.081);
      K.box(m.steelBlue,x,-.67,0,.081,1.103,w-.128,{level:1});
      if((s<0&&j===0)||(s>0&&j===n-1)){
        K.box(m.rubber,x+s*.092,-.492,0,.119,.298,w-.117);
        K.box(m.ochre,x+s*.075,-.093,0,.107,.068,w-.086,{tone:.712});
      }
    }
    for(let i=0;i<8;i++){
      const x=(i-3.5)*length/8;
      K.box(m.rail,x,-.076,0,.054,.055,w-.125,{level:3});
      for(const s of both)K.peg(m.satin,[x,-.532,s*(w*.5+.015)],[x,-.532,s*(w*.5+.071)],.029,{level:3,seg:6,tone:.78});
    }
  });
}
function boards(K,m,rand){
  const w=INBOARD-FLOAT-.356,n=31,pitch=w/n;
  segments(A,B,4.08,(x,L,j,N)=>{
    const l=metric(FLOOR)*L;
    K.set(deck(x,(INBOARD+FLOAT)/2));
    K.box(m.seal,0,-.055,0,l+.001,.027,w+.063);
    for(let i=0;i<n;i++){
      const z=pitch*(.5+i)-w*.5;
      // Board ends break over a batten, with a seam that falls on the
      // other side of the centreline every other course.
      const cut=i%3===1&&j%2===1;
      const spans=cut?[[-l*.32,.36],[l*.18,.64]]:[[0,1]];
      for(const [offset,f] of spans){
        const dx=l*f-.005;
        K.box(j===5&&i===7||j===2&&i===19?m.oak:m.fumed,offset,-.026,z,dx,.052,pitch-.005,
          {tone:rand(.767,1.08),swap:true,level:1,u:rand(0,2),v:rand(0,4)});
        // The wet boarding edge gets two replaceable mineral strips.
        // A continuous piece cannot bridge an independently moving joint.
        if(i<7||j===4||i>=n-4)for(const side of both){
          K.box(m.concrete,offset,-.00115,z+side*.0347,dx-.181,.0044,.027,
            {tone:.891+.131*Math.cos((i+j)*30.5),color:0x827565,level:3,u:j*.734,v:i*.081});
        }
        for(const s of both)K.post(m.rail,offset+s*(dx*.5-.062),.00028,z,.0062,.0017,
          {level:4,seg:6,tone:.63});
      }
    }
    for(const s of both){
      const z=s*(w+.169)*.5;
      K.box(m.cinder,0,-.045,z,l-.003,.088,.166);
      K.box(m.satin,0,-.003,z+s*.072,l-.006,.017,.025,{level:2});
      K.box(m.ochre,0,.0013,z,l-.005,.006,.097,{level:2,tone:.961});
    }
    for(const s of both)K.box(m.ribbed,s*(l-.026)*.5,-.003,0,.018,.009,w-.016,{level:3,tone:.743});
  });
}
export function coping(K,m,base,length,glass=false,light=false){
  const n=Math.ceil(length/1.929);
  K.set(base);
  const pitch=length/n;
  K.box(m.powder,0,.066,0,length,.126,.074,{level:1});
  K.box(m.rail,0,1.086,0,length,.048,.064,{level:1});
  for(let i=0;i<n;i++){
    const x=(i+.5)*pitch-length*.5;
    if(glass){
      K.pane(m.glass,x,.59,0,pitch-.072,.917,0,{level:1});
      K.box(m.steelBlue,x,.96,0,pitch-.048,.034,.037,{level:2});
    }else{
      for(let j=0;j<5;j++)K.box(m.rail,x,.249+j*.156,0,pitch-.032,.012,.012,{level:2,tone:.813});
    }
    K.peg(m.champagne,[x-.5*pitch,1.165,0],[x+.5*pitch,1.165,0],.036,{level:2,seg:12});
    if(light)K.box(m.lamp,x,1.059,.009,pitch-.132,.009,.016,{level:2,tone:.98});
  }
  for(let i=0;i<=n;i++){
    const x=i*pitch-length*.5;
    K.box(m.steelBlue,x,.593,0,.052,1.146,.066);
    K.box(m.rail,x,.071,0,.098,.119,.137,{level:3,tone:.771});
    K.box(m.powder,x,.014,0,.144,.025,.196,{level:2});
    for(const s of both)K.post(m.rail,x,.031,s*.078,.0124,.017,{level:4,seg:6});
  }
}
function finger(K,m){
  for(const [a,b] of [[A+.097,11.684],[14.316,B-.097]]){
    segments(a,b,6.408,(x,l)=>coping(K,m,deck(x,FRONT+.087),metric(FLOOR)*l-.073,true,true));
  }
  for(const [a,b] of [[A+.106,stair.a+.083],[stair.b-.083,ramp.f+.087],[ramp.a-.052,B-.12]]){
    segments(a,b,6.551,(x,l)=>coping(K,m,deck(x,INBOARD-.116,Math.PI),metric(FLOOR)*l-.063));
  }
  for(const s of both){
    const x=s<0?A+.097:B-.097;
    coping(K,m,deck(x,(FRONT+INBOARD)/2,-half*s),INBOARD-FRONT-.274,false,true);
  }
  // Continuous draw stops short of the folding plate. The brittle amber
  // strips flag where the boarding shoes land on hard bronze.
  for(const s of both){
    const x=13+s*1.271;
    K.set(deck(x,-140.774));
    K.box(m.steelBlue,0,.601,0,.163,1.196,.273,{level:1});
    K.box(m.ribbed,0,.401,0,.174,.799,.287,{level:2});
    K.box(m.lamp,0,1.168,0,.176,.042,.291,{level:2});
    K.box(m.powder,0,1.222,0,.19,.062,.296,{level:2});
    K.box(m.ochre,-s*.094,.949,.053,.052,.342,.145,{level:2});
    K.solidPost(0,.613,0,.158,1.258);
    K.box(m.cream,s*.007,.0021,.602,.092,.005,.865,{level:3});
  }
  K.set(deck(13,-140.696));
  K.box(m.champagne,0,.006,0,2.289,.012,.602,{level:2,tone:.642});
  for(let i=-18;i<=18;i++)K.box(m.ochre,i*.061,.014,.245,.022,.005,.114,{level:3,yaw:.423});
  K.box(m.ochre,0,.003,.826,2.646,.006,.061,{level:2});
  for(const j of [-1,1]){
    K.box(m.cream,.119*j,.0035,1.201,.332,.0061,.062,{level:3,yaw:-.72*j});
  }
}

// Tubular spuds allow the float to move vertically. The inner body runs
// almost to the bed, with a larger roller guide and rubber isolation ring.
function spuds(K,m){
  for(const s of both){
    const x=s<0?A-.475:B+.475;
    K.set(deck(x,INBOARD-1.441));
    K.post(m.steelBlue,0,-.469,0,.311,8.021,{seg:24});
    K.post(m.cinder,0,-1.184,0,.317,.601,{seg:16,level:2,color:0x7c965d});
    K.post(m.powder,0,.147,0,.462,1.486,{seg:24,level:1});
    K.post(m.rail,0,.897,0,.473,.087,{seg:24,level:2});
    K.post(m.rubber,0,.937,0,.365,.148,{seg:24,level:2});
    K.post(m.cream,0,3.47,0,.316,.181,{seg:28,level:2});
    K.post(m.sable,0,3.616,0,.359,.119,{seg:24,taper:.273,level:1});
    K.post(m.lamp,0,3.748,0,.103,.179,{seg:16,level:1});
    for(const d of both){
      K.box(m.metal,-s*.392,-.263,d*.245,.821,.361,.143,{level:1});
      K.peg(m.powder,[0,.644,.264*d],[-s*.625,.025,.264*d],.083,{seg:8,level:2});
    }
    for(let i=0;i<12;i++){
      const a=i*.5235987756;
      K.post(m.rail,.427*Math.cos(a),.946,.427*Math.sin(a),.026,.043,{level:3,seg:6});
    }
  }
}
export function pontoons(K,m){
  tubs(K,m);
  boards(K,m,rng(11833242));
  finger(K,m);
  spuds(K,m);
}

