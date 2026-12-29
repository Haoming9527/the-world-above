import * as T from 'three';
import {mix,TAU,upAt,toSHZ} from '../base/space.js';
import {pi,half,signs} from './site.js';

function seat(k,id,label,x,y,z,eye,target){
  const point=k.point(x,y,z),e=k.point(...eye),focus=k.point(...target);
  const aim=toSHZ(point),up=upAt(aim.x);
  k.app.actions.add({id,label,point,fixed:true,radius:.344,reach:2.287,
    inspect:{eye:e,target:focus,up,vertical:58,horizontal:77,turn:1.458,lean:1.064,back:'Stand up'}});
}

function bench(k,occupant=false){
  const p=k.p,length=2.174;
  k.block(0,-.017,length+.072,.681,-.011,1.047);
  k.box(p.walnut,0,.346,0,length,.087,.477);
  k.box(p.teak,0,.738,-.298,length,.206,.049,{rot:[-.127,0,0]});
  k.detail(1,()=>{
    for(let j=0;j<5;j++)k.box(p.teak,0,.426,.109*(j-2),length,.048,.093,{step:.443,tone:k.rng(.781,1.056)});
    for(const y of [.546,.917])k.box(p.teak,0,y,-.291-.125*(y-.717),length,.125,.052,{rot:[-.127,0,0]});
    for(const side of signs){
      const x=.849*side;
      for(const dir of signs){
        k.box(p.patina,x,.038,.231*dir,.154,.069,.142);
        k.line(p.green2,[x,.064,.231*dir],[x,.336,.159*dir],.071,.076);
      }
      k.box(p.green,x,.282,0,.081,.107,.563);
      k.line(p.green,[x,.281,-.282],[x,.946,-.359],.077,.073);
      k.tube(p.green,[[x,.872,-.354],[x,.737,-.194],[x,.713,.183],
        [x,.669,.307],[x,.559,.317],[x,.304,.166]],.027,{seg:6,segs:8});
      k.box(p.teak,x,.744,.022,.097,.037,.418,{step:.217});
      k.detail(2,()=>{
        for(const y of [.546,.738,.917])
          k.rod(p.etched,[x,y,-.294],[x,y,-.242-.125*(y-.717)],.012,{seg:6});
      });
    }
  });
  if(occupant)k.visitor(-.14,0,-.004,.053,true);
}

function sling(k,m,lean){
  const p=k.p;
  k.block(0,0,.836,2.001,-.08,1.062);
  const points=[[-.958,.954+lean],[-.677,.672+.56*lean],[-.279,.414],[-.094,.369],
    [.123,.364],[.479,.392],[.96,.472]];
  const shape=new T.CatmullRomCurve3(points.map(([z,y])=>new T.Vector3(0,y,z)).reverse());
  const w=.752;
  const band=(material,x0,x1,nu)=>{
    k.grid(material,nu,14,(u,v)=>{
      const x=mix(x0,x1,u),q=shape.getPointAt(v),d=shape.getTangentAt(v);
      const sag=(1-4*x*x/(w*w))*.034*Math.sin(v*pi);
      return [[x,q.y-sag,q.z],[-.439*x,-d.z,d.y],[x,2.12*v]];
    },{ys:4,xs:nu});
  };
  band(m,-.284,.284,4);
  for(const side of signs){
    const sign=(a,b)=>side>0?[a,b]:[-b,-a];
    band(p.unbleached,...sign(.284,.318),1);band(m,...sign(.318,w*.5),1);
  }
  k.detail(1,()=>{
    for(const s of signs){
      const x=.392*s,brace=[x,.456,.943],top=[x,.962+lean,-.959];
      const hinge=[x,.438,-.294];
      k.line(p.teak,hinge,top,.048,.061);
      k.line(p.teak,hinge,brace,.048,.061);
      k.line(p.teak,[x,.041,-.77],[x,.435,.464],.054,.057);
      k.line(p.teak,[x+.043*s,.043,.73],[x+.043*s,.403,-.262],.043,.058);
      k.line(p.green,[x,.126,-.536],[x,.789+lean,-.784],.033,.031);
      k.box(p.rubber,x,.027,-.758,.082,.054,.118);
      k.box(p.rubber,x+.043*s,.027,.729,.068,.054,.109);
      for(const [y,z] of [[.212,-.04],[.449,-.31],[.79+lean,-.778]]){
        k.rod(p.etched,[x-.069,y,z],[x+.073,y,z],.027,{seg:7});
      }
    }
    for(const [z,y] of [[-.955,.938+lean],[.947,.451],[-.753,.067],[.731,.049]])
      k.rod(p.teak,[-.401,y,z],[.401,y,z],.027,{seg:9});
    k.rod(p.unbleached,[-.312,.881+lean,-.847],[.312,.881+lean,-.847],.071,{seg:13});
  });
}
function umbrella(k,tone,r,lean){
  const p=k.p,high=2.997+lean,fall=.615;
  k.circle(0,0,.301,-.017,3.254);
  k.rod(p.pearl,[0,0,0],[0,.114,0],.318,{seg:12,rows:1,taper:.867});
  k.rod(p.teak,[0,.089,0],[0,high+.07,0],.029,{seg:8,rows:4});
  for(let j=0;j<10;j++)k.frame(0,0,0,TAU*j/10,()=>{
    const side=Math.tan(pi*.1);
    function panel(m,v0,v1,n){
      k.grid(m,5,n,(u,t)=>{
        const v=mix(v0,v1,t),x=r*v*side*(u*2-1),z=r*v;
        const dip=.074*v*(1-(u*2-1)**2),y=high-fall*Math.pow(v,1.271)-dip;
        return [[x,y,z],[.063*(1-2*u),.931,.359],[x,z]];
      },{flip:true,xs:5,ys:n});
    }
    panel(p.unbleached,0,.852,4);panel(tone,.852,.94,1);panel(p.unbleached,.94,1,1);
    k.detail(1,()=>{
      const end=[r*side,high-fall-.032,r];
      k.line(p.etched,[0,high-.036,0],end,.023,.024);
      k.line(p.teak,[0,high-.541,0],[end[0]*.564,high-.36,r*.564],.017,.024);
      k.grid(tone,5,1,(u,v)=>{
        const x=r*side*(u*2-1),drop=.104+.071*Math.sin(u*pi);
        return [[x,high-fall-.074*(1-(u*2-1)**2)-drop*(1-v),r+.012*(1-v)],
          [0,.083,.996],[x,v*drop]];
      });
    });
  });
  k.detail(1,()=>{
    k.rod(p.etched,[0,high-.631,0],[0,high-.508,0],.057,{seg:9});
    k.orb(p.brass,0,high+.068,0,.057,{seg:9,rows:5});
  });
}
function table(k,book=false){
  const p=k.p;
  k.circle(0,0,.35,0,.798);
  k.rod(p.green,[0,.531,0],[0,.574,0],.339,{seg:16,rows:1});
  k.detail(1,()=>{
    k.ring(p.etched,0,.574,0,.338,.008,{seg:20,cross:5,rot:[half,0,0]});
    for(let j=0;j<3;j++)k.frame(0,0,0,j*TAU/3,()=>{
      k.rod(p.green,[0,.035,.289],[0,.531,.223],.016,{seg:7});
      k.line(p.green,[0,.066,.278],[0,.138,0],.017,.017);
      k.rod(p.rubber,[0,.001,.289],[0,.053,.289],.021,{seg:7});
    });
    if(book){
      k.box(p.green2,-.105,.582,-.039,.196,.012,.274,{rot:[0,.254,0]});
      k.box(p.unbleached,-.105,.6,-.039,.188,.027,.269,{rot:[0,.254,0]});
      k.box(p.green2,-.105,.618,-.039,.196,.014,.274,{rot:[0,.254,0]});
    }
    const x=.17,z=.081;
    k.rod(p.oxide,[x,.578,z],[x,.769,z],.043,{seg:13,rows:3});
    k.rod(p.silver,[x,.739,z],[x,.799,z],.044,{seg:13,rows:1,taper:.68});
    k.rod(p.teak,[x,.79,z],[x,.83,z],.034,{seg:13,rows:1});
    k.ring(p.bronze,x,.823,z,.031,.005,{seg:14,cross:5,rot:[0,.192,0]});
  });
}
const couches=[[-11.141,-17.821,.548,.019],[-9.967,-18.436,.477,-.073],
  [-6.142,-18.844,.116,-.06],[-4.399,-18.822,-.052,.094],
  [4.006,-18.331,-.126,-.029],[6.196,-18.041,-.257,-.084],
  [9.408,-17.423,-.421,.051],[10.779,-16.773,-.551,.077]];
export function seating(k){
  const p=k.p;
  const colors=[p.stripe,p.stripe,p.sun,p.salmon,p.stripe,p.shadowBlue,p.salmon,p.unbleached];
  for(const [i,[x,z,a,t]] of couches.entries())k.frame(x,0,z,a,()=>{
    sling(k,colors[i],t);
    if([1,2,4,6].includes(i)){
      seat(k,'lidoCouch'+i,'Stretch out on the deckchair',0,.596,.161,[0,1.022+t,-.721],[0,10.097,6.131]);
    }
  });
  k.frame(-5.241,0,-18.383,.524,()=>table(k,true));
  k.frame(5.053,0,-18.164,-.212,()=>table(k));
  k.frame(10.143,0,-17.183,-.526,()=>table(k));
  k.frame(-10.911,0,-19.607,.174,()=>umbrella(k,p.stripe,1.536,.058));
  k.frame(-3.531,0,-19.071,-.191,()=>umbrella(k,p.salmon,1.264,-.074));
  k.frame(10.166,0,-19.038,.183,()=>umbrella(k,p.stripe,1.691,.034));
  const gallery=[-12.356,-4.792,4.652,12.206];
  for(const [i,z] of gallery.entries())k.frame(19.868,0,z,-half,()=>{
    bench(k,i===0||i===2);
    if(i===3||i===1)seat(k,'lidoBench'+i,'Sit under the arcade',0,.675,.131,[0,1.171,.076],[-1.819,1.509,11.347]);
  });
  for(const side of signs)k.frame(8.638*side,0,-21.148,0,()=>bench(k,side<0));
  k.shot('chair',3.213,0,-17.18,4.031,.63,-18.363);
  k.shot('club',8.057,0,-19.961,-7.645,1.18,-16.259);
  k.shot('tea',-7.106,0,-16.342,-4.561,.868,-18.726);
  k.shot('rest',-8.836,0,-16.973,8.553,1.479,2.965);
  k.shot('bench',18.208,0,-4.882,19.884,.723,-4.841);
}

export function visitors(k){
  k.visitor(-17.131,.007,-9.513,1.698);
  k.visitor(-17.281,.007,9.011,.649);
  k.visitor(-16.713,.007,9.866,-2.588);
  k.visitor(16.317,.007,-7.536,-1.184);
  k.visitor(12.974,.006,20.54,-1.976);
  k.visitor(-8.709,0,-12.153,.663);
}
