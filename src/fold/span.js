import * as T from 'three';
import {mix} from '../base/space.js';
import {S,Z,grade,sides,arcStart,arcEnd,absolute,stations} from './route.js';
import {edge} from './deck.js';
import {section} from './form.js';
import {paint} from './finishes.js';

const root=grade(arcStart)+.199;
const archRise=11.24;
export const ribHeight=t=>root+4*archRise*(t-arcStart)*(arcEnd-t)/(arcEnd-arcStart)**2;
export const ribOffset=h=>edge-.074*(h-root);
const clear=.071;
const axisH=(t,d)=>ribHeight(t)+d;
const profile=(detailed,t,side)=>{
  const base=ribHeight(t);
  const form=detailed?
    [[-.226,-.257],[-.226,.191],[-.209,.242],[-.137,.298],
      [.154,.298],[.227,.235],[.25,.177],[.25,-.187],[.225,-.257],
      [.14,-.313],[-.158,-.313],[-.226,-.257]]:
    [[-.224,-.302],[-.224,.285],[.242,.285],[.242,-.302],[-.224,-.302]];
  return section(form.map(([x,y])=>[side*(ribOffset(base+y)+x),base+y]));
};

// Members on opposite diagonals live in separate inclined planes. Solve
// the hanger's gradient against the rib instead of stretching a pattern
// over the tapered end bays.
export function cableNodes(){
  const pairs=[];
  for(const side of sides){
    for(let i=1;i<20;i++){
      const toe=mix(arcStart,arcEnd,i/20),base=grade(toe)+.532;
      for(const sign of sides){
        let station=toe;
        for(let j=0;j<18;j++)station=toe+sign*.832*(axisH(station,-.406)-base);
        const head=axisH(station,-.406);
        const leg=(t,h)=>({t,h,x:side*(ribOffset(h)+sign*clear)});
        pairs.push({base:leg(toe,base),head:leg(station,head),side,sign});
      }
    }
  }
  return pairs;
}

function tendons(k,f){
  const a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3();
  for(const {base,head} of cableNodes()){
    absolute(base.t,base.x,base.h,a);
    absolute(head.t,head.x,head.h,b);
    d.subVectors(b,a);
    const len=d.length();
    d.multiplyScalar(1/len);
    const pt=u=>[a.x+d.x*u,a.y+d.y*u,a.z+d.z*u];
    const part=(mat,start,end,radius,level,taper=1)=>
      k.peg(mat,pt(start),pt(end),radius,{level,seg:8,taper});
    k.origin();
    part(f.rope,-.156,len+.189,.022,1);
    for(const low of [true,false]){
      const at=u=>low?u:len-u;
      part(f.zinc,at(.048),at(.273),.053,3);
      part(f.nickel,at(.274),at(.392),.053,3,.54);
      part(f.bronze,at(.264),at(.293),.058,4);
      part(f.black,at(.384),at(.418),.035,4);
    }
    for(const {t,h,x} of [base,head]){
      const bottom=t===base.t;
      const s=bottom?-1:1;
      k.origin(S+x,h,Z(t));
      // Parallel cheeks carry one pin. Its peened end and retaining collar
      // sit just clear of the cranked eye of the swaged rope.
      k.box(bottom?f.oxide:f.graphite,0,.113*s,0,.123,.056,.272,{level:3});
      k.post(f.flange,0,0,0,.071,.094,{rot:[0,0,Math.PI*.5],seg:8,level:4});
      k.post(f.bronze,0,0,0,.041,.139,{rot:[0,0,Math.PI*.5],seg:8,level:4});
      for(const dir of sides)k.box(bottom?f.brick:f.pale,dir*.053,.043*s,0,.018,.178,.134,{level:3});
    }
  }
}

function braces(k,f){
  for(const t of [64,82,100,118,136]){
    const h=ribHeight(t)-.048;
    const width=ribOffset(h);
    k.origin(S,h,Z(t));
    k.box(f.pale,0,0,0,width*2-.308,.233,.336,{level:0});
    k.box(f.nickel,0,-.132,0,width*2-.442,.031,.29,{level:2});
    for(const side of sides){
      k.box(f.pale,side*(width-.6),-.18,0,1.108,.129,.304,
        {rot:[0,0,-side*.249],level:1});
      k.box(f.oxide,side*(width-.256),0,0,.108,.438,.447,{level:1});
      k.box(f.brick,side*(width-.306),0,0,.041,.415,.421,{level:2});
    }
  }
  for(const side of sides){
    for(const sign of sides){
      const far=sign>0;
      const t=far?arcEnd:arcStart;
      const y=grade(t);
      k.origin(S+side*edge,y,Z(t));
      // Through-tie diaphragm, gusset and accessible outboard bearing pin.
      k.box(f.oxide,0,.046,0,.615,.552,1.439,{level:0});
      k.box(f.brick,0,.139,0,.667,.411,1.245,{level:1});
      const axis={rot:[0,0,Math.PI*.5],seg:20};
      k.post(f.graphite,side*.334,.129,0,.19,.041,{...axis,level:2});
      k.post(f.bronze,side*.363,.129,0,.146,.056,{...axis,level:2});
      k.post(f.nickel,side*.399,.129,0,.093,.049,{...axis,level:3});
      for(let i=0;i<8;i++){
        const a=i*Math.PI*.25;
        k.post(f.oxide,side*.396,.129+.121*Math.sin(a),.121*Math.cos(a),.012,.02,
          {rot:axis.rot,seg:6,level:4});
      }
    }
  }
}

export function mainSpan({low,plates,k,f}){
  const near=stations(arcStart,arcEnd,.871),far=stations(arcStart,arcEnd,2.7);
  for(const side of sides){
    const edges={reverse:side<0,caps:paint.under};
    low.sweep(far,t=>profile(false,t,side),[paint.chalk,paint.red,paint.red,paint.chalk],edges);
    plates.sweep(near,t=>profile(true,t,side),
      [paint.chalk,paint.chalk,paint.edge,paint.red,paint.red,paint.red,paint.red,
        paint.under,paint.under,paint.chalk,paint.chalk],edges);
    // Fine drip moulding at the rolled corner, set off the adjacent paint.
    plates.sweep(near,t=>{
      const n=ribHeight(t);
      return [[side*(ribOffset(n-.139)+.25),n-.139,0],
        [side*(ribOffset(n-.14)+.261),n-.14,.011],
        [side*(ribOffset(n-.178)+.26),n-.178,.049],
        [side*(ribOffset(n-.179)+.25),n-.179,.06]];
    },[paint.cap,paint.brass,paint.under],edges);
  }
  braces(k,f);
  tendons(k,f);
}

