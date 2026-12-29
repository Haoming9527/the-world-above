import {side,half,tau,oak,ash,walnut,ebony,ivory,pitch,black,brass,silver,wood,lime,ink,paint,tin,glaze} from './bench.js';
import {wall,casework,plinth,picture,tag,slip,ledger,riser} from './joinery.js';

const verdigris=tin(0x325552,.38),red=paint(0xa73921,.386);
export function disc(d,k,x,y,z,r){
  const {use,v,index,count}=d;
  const n=56,rows=Math.max(2,Math.ceil(r/.054)),offset=count();
  use(ink(k));
  v(x,y,z,0,0,1,.5,.5);
  for(let j=1;j<=rows;j++)for(let i=0;i<n;i++){
    const a=tau*i/n,u=j/rows*Math.cos(a),t=j/rows*Math.sin(a);
    const q=count(),b=i+1<n?q+1:q+1-n;
    v(x+r*u,y+r*t,z,0,0,1,.5+.5*u,.5+.5*t);
    if(j===1)index.push(offset,q,b);
    else index.push(q-n,q,b,q-n,b,b-n);
  }
}
function dial(d,x,y,z,r,k,c,active=true){
  const {at,box,peg,cyl,turn,hand}=d;
  const face=z+r*.174;
  at(x,y,z,[half,0,0],()=>{
    turn(c,0,0,0,[[0,0],[r*.942,0],[r,.016],[r,r*.202],
      [r*.976,r*.241],[r*.944,r*.25],[r*.889,r*.246],
      [r*.862,r*.183],[r*.865,r*.129],[0,r*.121]],53);
    turn(brass,0,0,0,[[r*.93,r*.25],[r*.916,r*.253],[r*.899,r*.249]],54);
  });
  disc(d,k,x,y,face,r*.872);
  const pin=face+.001+r*.061;
  peg(brass,[x,y,face],[x,y,pin+.004],r*.041,14);
  if(active){
    hand(x,y,1/12,()=>{
      box(pitch,x,y+r*.209,face+.002,r*.067,r*.623,.0023);
      box(brass,x,y+r*.206,face+.0034,r*.019,r*.524,.00067);
    });
    hand(x,y,1,()=>box(pitch,x,y+r*.286,face+.005,r*.038,r*.827,.0021));
    if(k===0)hand(x,y,60,()=>{
      box(red,x,y+r*.269,pin,r*.014,r*1.058,.0018);
      peg(red,[x,y-r*.203,pin],[x,y-r*.203,pin+.0015],r*.049,11);
    });
  }else{
    at(x,y,face+.003,[0,0,-1.045],()=>box(red,0,r*.282,0,.00391,r*.768,.002));
  }
}
function wheel(d,x,y,z,r,count){
  const {at,box,turn,peg}=d;
  at(x,y,z,[half,0,0],()=>{
    turn(brass,0,0,0,[[r*.817,0],[r,0],[r,.009],[r*.82,.009],[r*.817,0]],count*2);
  });
  peg(brass,[x,y,z],[x,y,z+.021],r*.156,16);
  for(let i=0;i<count;i++)at(x,y,z,[0,0,tau*i/count],()=>{
    box(brass,0,r,.004,r*.098,r*.109,.009);
    if(i%(count/6)===0)box(brass,0,r*.425,.003,r*.096,r*.859,.006);
  });
}
export function clocks(d){
  const {at,box,peg,cyl,turn,ell,hand,rand}=d;
  const base=.418;
  casework(d,base,lime(0x657069),walnut,walnut,1);
  // A salvaged station clock and the signed regulator used to check it.
  dial(d,-.589,1.718,wall+.013,.491,0,verdigris);
  slip(d,25,-.595,1.116,wall,.327,.086);
  const x=.691,z=-.994;
  box(walnut,x,1.349,wall+.021,.767,1.691,.041,.091);
  box(ebony,x,1.371,wall+.046,.679,1.615,.021,.091);
  for(const s of side){
    box(walnut,x+s*.386,1.35,wall+.118,.063,1.676,.235,.127);
    box(oak,x+s*.364,1.356,z+.049,.014,1.585,.016,.091);
    box(walnut,x,.543+s*.029,z-.048,.856,.033,.285,.126);
    box(walnut,x,2.194+s*.024,z-.048,.857,.032,.284,.127);
  }
  box(ebony,x,1.349,z-.051,.765,.05,.196,.103);
  box(brass,x,1.344,z+.052,.708,.007,.006);
  dial(d,x,1.737,wall+.069,.338,23,brass);
  const rodZ=z-.03;
  for(const s of side){
    peg(brass,[x+s*.242,1.343,rodZ-.043],[x+s*.242,.896,rodZ-.043],.0031);
    cyl(brass,x+s*.242,.778,rodZ-.043,.032,.129);
    ell(brass,x+s*.242,.778,rodZ-.043,.032,.016,.032,14,6);
  }
  hand(x,1.328,0,()=>{
    box(ash,x,1.079,rodZ,.027,.525,.019);
    peg(brass,[x,.774,rodZ],[x,.714,rodZ],.009,14);
    ell(brass,x,.849,rodZ,.112,.112,.049,26,13);
    peg(black,[x,.85,rodZ+.047],[x,.85,rodZ+.053],.014,9);
  });
  slip(d,26,x,.648,z-.152,.198,.063);

  // The workbench holds only pieces ready to be collected. A hinged
  // brass clock and two pinned escapement wheels share an oak stand.
  riser(d,-.783,base,-.714,1.134,.213,.433,oak);
  for(const [u,r,k,m] of [[-1.034,.178,24,brass],[-.585,.145,23,verdigris]]){
    const y=base+.213+r+.038;
    dial(d,u,y,-.686,r,k,m);
    for(const s of side)peg(m,[u+s*.48*r,y-.84*r,-.667],[u+s*.72*r,y-r-.038,-.644],.0093,9);
    peg(m,[u,y-.33*r,-.676],[u,y-r-.038,-.81],.0085,8);
    ell(m,u,y+r+.008,-.669,.021,.014,.015,9,5);
  }
  ledger(d,ebony,.49,base,-.644,.644,.052,.422,-.081);
  ledger(d,wood(0x7f3528),.458,base+.052,-.651,.59,.064,.371,.046);
  at(.419,base+.116,-.681,[-.276,-.075,0],()=>{
    box(wood(0x675645),0,.146,0,.412,.292,.018,.096);
    wheel(d,-.071,.145,.009,.101,30);
    wheel(d,.099,.157,.009,.062,24);
    peg(black,[0,.234,0],[0,.042,-.147],.006);
  });
  tag(d,27,-.528,base,-.379,.277,.113,-.118);
  tag(d,28,1.031,base,-.647,.244,.135,.105);
}
export function scales(d,x,y,z,stain=red){
  const {box,cyl,turn,peg,ell}=d;
  box(stain,x,y+.03,z,.376,.06,.252,.085);
  box(black,x,y+.013,z,.384,.023,.261);
  for(const s of side)box(stain,x+s*.122,y+.184,z,.039,.277,.101);
  dial(d,x,y+.209,z+.039,.166,29,stain,false);
  cyl(silver,x,y+.354,z,.047,.065,18);
  turn(brass,x,y+.415,z,[[0,0],[.09,0],[.162,.031],[.194,.068],[.197,.076],[.19,.078],[.17,.055],[.08,.018],[0,.019]],26);
}
