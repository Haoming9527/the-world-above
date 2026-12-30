import {cladding as F,bays} from './plans.js';

// Set out the long river elevations in each tower’s own tangent frame.
// The permanent returns and piers are part of the solar and volume passes.
// Only the handrails, seams and thin flashings recede with the joinery.
const H=3.48;
const chalk=0xe5dcc9,clay=0x986f52,iron=0x333e41,sea=0x426366;
const bronze=0x896445,linseed=0xcbb897,limestone=0xd8d3c3;
const both=[-1,1];

// A separate stone surface covers the slab joint over the rooms below.
// Set its finished level 22 mm above the concrete, just below the steel
// drain covers. The riser casts its own local contact shadow on this skin.
function paving(works,x,y,z,W,D,receiver,stone){
  const {piece}=works.plan(x,y,z);
  piece(F.cap,stone,0,-.046,0,W+.17,.068,D+.171,0,0,{tile:12,receiver});
}

// Splayed end screens carry their own ceramic cheeks and a narrow sill.
// The inner edge beds into the wall. Small, paired lugs reach back from
// the open edge. At low sun the cheeks can light up before the glass.
function endScreens(works,x,y,z,turn,length,count,angle,tone){
  const sine=Math.sin(angle),cosine=Math.cos(angle);
  const mid=.5*length*Math.abs(sine)+.026;
  const span=length*cosine;
  const c=Math.cos(turn),s=Math.sin(turn);
  const bay=works.plan(x+s*mid,y,z+c*mid,turn+angle);
  const wall=works.plan(x,y,z,turn);
  const reach=2*mid+.098;
  for(const k of [0,count]){
    wall.piece(F.seam,iron,0,H*k-.328,.5*reach-.083,span+.19,.439,reach+.34,0);
  }
  const high=count*H;
  for(const side of both){
    bay.piece(F.strake,iron,side*(.5*length-.193),-.216,.041,.382,high+.216,.592,0);
  }
  for(let k=0;k<count;k++){
    const y=k*H;
    const cap=(k===0||k===count-1);
    const material=cap?bronze:tone;
    const run=length-.564;
    bay.piece(F.white,material,0,y-.043,0,run,cap?2.777:2.191,.446,0);
    bay.piece(F.seam,iron,0,y+(cap?2.585:2.01),.212,run,.129,.166,2);
    wall.piece(F.bronze,iron,-Math.sign(angle)*(.5*span-.284),y-.1,.5*reach-.1,.44,.284,reach+.328,2);
  }
}

// Doors between the protected lift lobby and the garden face the open
// edge of the court. A return beam carries a pair of cantilever shoes.
// Planters sit clear of the parapet and of the loaded line at each end.
function lobby(works,x,y,z,turn,run,depth,corner,kind){
  const {piece}=works.plan(x,y,z,turn);
  const size=run/bays(run,kind);
  const threshold=(Math.floor(run/size*.35)+.5)*size-run*.5;
  const span=Math.min(size+.273,3.318);
  piece(F.strake,bronze,threshold,-.048,.157,span,3.296,.496,2);
  piece(F.railing,sea,threshold,.076,.408,2.14,2.386,.117,2);
  piece(F.white,chalk,threshold,.005,.429,2.156,.124,.559,1);
  piece(F.seam,iron,threshold,2.568,.419,span-.313,.513,.129,1);
  piece(F.bronze,clay,threshold,2.644,.478,1.423,.114,.035,1);
  piece(F.white,linseed,threshold,3.022,1.128,span+.617,.226,2.62,2);
  for(const side of both){
    piece(F.seam,iron,threshold+side*1.086,-.069,.455,.147,2.616,.196,1);
    piece(F.bronze,bronze,threshold+side*.146,.879,.481,.058,.864,.091,1);
    piece(F.seam,iron,threshold+side*.962,2.813,1.027,.177,.27,2.314,2);
  }
  for(const side of both){
    piece(F.seam,iron,side*(.5*run-1.335),-.018,.5*depth,.163,.048,depth-.112);
  }
  // The shorter bed and its bench face across the lift threshold.
  // The tree trough lines the opposite end of the garden.
  const c=Math.cos(turn),s=Math.sin(turn);
  const bed=(u,q,angle,length,d,trees)=>works.trough(
    x+c*u+s*q,y,z+c*q-s*u,turn+angle,length,d,trees,false);
  const outside=.5*run-3.778;
  bed(corner*outside,depth*.424,Math.PI*.5,depth*.359,1.763,2);
  const seat=depth-2.194;
  const center=.139*run;
  bed(center,seat,0,5.115,1.398,1);
  for(const foot of both)piece(F.white,limestone,center+foot*1.156,-.034,seat-1.229,.41,.454,.549);
  for(let i=0;i<4;i++)piece(F.bronze,bronze,center,.401,seat-1.454+.148*i,3.143,.083,.127);
  piece(F.seam,iron,center,.292,seat-1.232,3.074,.139,.317);
}

// Maintenance on the ventilation banks uses stand-off ladders with an
// open cage, a side landing and two levels of galvanised handrail. The
// far view keeps the big ducts while these small parts stream with the
// roof equipment. (+q faces away from the plant room.)
function access(works,x,y,z,turn,width,rise,side){
  const {piece}=works.plan(x,y,z,turn);
  const metal=0xacaea7;
  const run=Math.min(6.412,width-1.278);
  const deck=-side*.481;
  const ladder=side*(.5*run+.108);
  const high=rise+1.122;
  // A bolted grating bears on outriggers through the weather cladding.
  piece(F.seam,iron,deck,rise-.196,.567,run,.211,1.589,2);
  piece(F.white,metal,deck,rise-.032,1.344,run+.014,.139,.079,2);
  for(const dir of both){
    const u=deck+dir*(run*.5-.063);
    piece(F.bronze,bronze,u,rise-.397,.451,.213,.276,1.537,2);
    piece(F.seam,metal,u,rise-.094,1.287,.075,1.246,.074);
    if(dir===side)continue;
    for(const h of [.57,1.118])piece(F.seam,metal,u,rise+h,.538,.067,.064,1.549);
  }
  for(const h of [.57,1.118])piece(F.seam,metal,deck,rise+h,1.285,run,.067,.069);
  const count=Math.ceil(run/1.689);
  for(let i=1;i<count;i++){
    piece(F.seam,metal,deck+run*(i/count-.5),rise-.094,1.287,.061,1.246,.061);
  }
  // The cage ends below the landing. The last tread extends behind
  // the stiles to meet the walk, with an open turn on the landing side.
  const gate=ladder+side*.485;
  piece(F.seam,iron,ladder-side*.117,rise-.193,1.013,1.31,.204,.694,2);
  piece(F.seam,metal,gate,rise-.055,1.287,.074,1.225,.071);
  for(const h of [.57,1.118]){
    piece(F.seam,metal,ladder-side*.066,rise+h,1.286,1.148,.065,.071);
    piece(F.seam,metal,gate,rise+h,.734,.067,.064,1.589);
  }
  // Service panels on the walk, clear of the ladder opening.
  const vents=run<3.5?1:2;
  for(let i=0;i<vents;i++){
    const u=deck+(i-.5*(vents-1))*1.547;
    piece(F.strake,iron,u,rise+.493,.012,1.196,1.672,.402,2);
    piece(F.louvre,sea,u,rise+.602,.196,1.026,1.444,.118,2);
  }
  const n=Math.ceil(rise/.307);
  for(const dir of both){
    piece(F.seam,metal,ladder+dir*.283,-.072,.338,.069,high+.136,.09,2);
    for(let v=.08;v<rise;v+=2.03)piece(F.seam,metal,ladder+dir*.282,v,.047,.067,.084,.68,2);
  }
  for(let i=1;i<=n;i++)piece(F.seam,metal,ladder,i*rise/n-.018,.338,.566,.049,.061);
  for(const dir of both)piece(F.seam,metal,ladder+dir*.363,2.254,.936,.036,rise-2.375,.039);
  const hoops=Math.ceil((rise-2.478)/1.423);
  for(let j=0;j<=hoops;j++){
    const v=2.267+j*(rise-2.53)/hoops;
    piece(F.seam,metal,ladder,v,.929,.776,.067,.043);
    for(const dir of both)piece(F.seam,metal,ladder+dir*.317,v,.652,.119,.059,.602);
  }
}

// The old mill has two independent flues. Coolant enters at the short
// rear gallery and rises through the projecting return of the high wing.
// Alternating office and residential uses share the same opposite stair.
function mill(a,kit){
  const {sw:w,sd:d,h,floors}=a;
  const {block,slab,stack,cap,garden,works,core}=kit;
  const W=.526*w,D=.739*d,x=.169*w;
  const other=.402*w,cx=-.251*w,cz=-.046*d;
  const annex=39;
  const rim=x+.5*W;
  const shift=-.156*D;
  // A two-floor plant level and its shade blade separate the two orders.
  for(const [lo,hi,kind,base] of [
    [3,17,F.tower,core],[17,31,F.terrace,chalk],[33,39,F.tower,sea]
  ]){
    stack(kind,base,W,D,x,0,lo,hi,0,kind===F.terrace?1:4);
    slab(W+.876,D+.934,x,0,hi*H,.728);
  }
  paving(works,x,H*31,0,W,D,{w:W-2.8,d:D-4.49,x:-.864,z:0},0x827a6c);
  stack(F.louvre,iron,W-2.8,D-4.49,x-.864,0,31,33);
  slab(W+1.14,D+1.29,x,0,33*H,.824,0,0,linseed);
  for(const side of both){
    const z=side*(D*.5-.729);
    block(F.white,limestone,1.13,1.08,rim-.542,z,31*H-.109,2*H+.286);
    works.rail(x,H*31,z+side*.952,side>0?0:Math.PI,W+.211,bronze);
  }
  works.rail(rim+.231,H*31,0,Math.PI*.5,D+.372,iron);
  // The end of the lift gallery is open on three sides. The return
  // of the plant room supports the cantilever, with a stepped outside
  // post picking up its free edge.
  const highD=.464*D;
  const highZ=.5*(highD-D);
  paving(works,x,H*39,0,W,D,{w:W,d:highD,x:0,z:highZ},0x998a72);
  stack(F.tower,sea,W,highD,x,highZ,39,43);
  const bearing=3.623;
  slab(W+1.14,.72*D,x,-.14*D,43*H,.773,0,0,bronze);
  for(const side of both){
    const u=x+side*(W*.5-2.371);
    block(F.seam,iron,1.61,1.633,u,bearing,H*39-.115,H*4+.188);
    block(F.bronze,clay,1.633,10.354,u,-.216,43*H-1.711,1.18);
    works.rail(u+2.28*side,H*39,highD*.5,side*Math.PI*.5,D-highD+.167,bronze);
  }
  works.rail(x,H*39,D*.5,0,W-.047,bronze);
  // The outer rooms stop three bays short of the flue above the gallery.
  const topD=D*.668;
  stack(F.terrace,limestone,W,topD,x,shift,43,floors,0,1);
  block(F.louvre,iron,4.162,7.43,rim-1.102,D*.324,H*3-.12,H*40+5.314);
  slab(4.63,7.963,rim-1.102,D*.324,H*43+5.592,.531,0,0,chalk);
  const gallery=rim+.984;
  for(const side of both){
    const z=D*.324+side*3.416;
    block(F.white,chalk,.738,.886,gallery,z,H*3-.02,H*40+5.743);
    block(F.bronze,bronze,.187,.276,gallery+.366,z,H*3+.327,H*40+4.881,0,2);
  }
  for(let floor=6;floor<43;floor+=5){
    const z=D*.324;
    slab(1.267,7.826,gallery+.083,z,floor*H,.693,0,0,clay);
    works.rail(gallery+.582,floor*H,z,Math.PI*.5,7.741,sea);
  }
  // The exposed corner is braced back into the transverse end wall.
  const nose=-.5*D;
  block(F.strake,bronze,2.816,1.179,rim-1.04,nose,3*H-.13,40*H+.31);
  for(const lo of [3,18,34,44]){
    const hi=lo===3?17:lo===18?31:lo===34?43:55;
    const z=lo===44?shift-.5*topD:nose;
    const top=hi*H;
    const span=top-lo*H;
    block(F.white,chalk,.766,1.263,rim,z+.716,H*lo-.112,span+.243);
    // End screens shade paired wash rooms. Keep their deep cheeks at
    // long range, the recessed vents and condensate pipes at street scale.
    const reach=lo===44?1.467:1.965;
    const face=works.plan(rim,lo*H,z+5.017,Math.PI*.5);
    const tone=lo===18?linseed:sea;
    for(const side of both)face.piece(F.seam,iron,side*1.372,-.075,.5*reach,.342,span+.182,reach+.174,0);
    for(let i=lo;i<hi;i++){
      const v=(i-lo)*H;
      face.piece(F.cap,tone,0,v-.268,.45*reach,2.933,.333,reach+.28,2);
      face.piece(F.railing,sea,0,v+.043,reach-.128,2.634,1.097,.152,2);
      if((i+lo)%3===1)face.piece(F.louvre,clay,.671,v+.045,reach-.196,1.013,H-.319,.193,1);
    }
  }
  for(const [start,count,tone] of [[7,6,limestone],[22,8,chalk],[34,7,linseed],[46,4,limestone]]){
    const v=start>43?shift-.5*topD:nose;
    endScreens(works,x-.211,start*H,v,Math.PI,W-1.627,count,.172,tone);
  }
  stack(F.tower,core,other,.812*d,cx,cz,3,annex,0,3);
  cap(W,topD,x,shift,h);
  cap(other,.812*d,cx,cz,H*annex);
  garden(other+1.861,d*.863,cx,cz,H*(annex-1));
  // Two independently exhausted shafts rise past the rear roof edge.
  const y=h+.327;
  for(const side of both){
    const u=x+side*W*.398-(side>0?.459:0),depth=side<0?4.52:6.346;
    const z=shift+side*topD*.232+(side>0?1.336:0);
    const high=side<0?8.469:14.422;
    if(side>0)access(works,u+1.527,y,z,Math.PI*.5,depth,high-2.981,1);
    block(F.strake,side<0?bronze:sea,3.054,depth,u,z,y-.135,high);
    block(F.louvre,iron,3.643,depth+.516,u,z,y+high-.44,2.731);
    slab(3.954,depth+.906,u,z,y+high+2.589,.458,0,0,chalk);
    for(let j=0;j<3;j++){
      const v=z+depth*(j-1)/3.;
      block(F.vent,clay,1.157,1.157,u,v,y+high+2.542,1.136,3,2);
    }
  }
}

// A solar court carries the light well up the full height of the sail.
// Three shared gardens cross the building from the river to the service
// side. Open air between the support and the enclosed stair is intentional.
function sail(a,kit){
  const {sw:w,sd:d,floors,h,mass}=a;
  const {block,slab,stack,cap,garden,works,core,aerial}=kit;
  const gardens=[];
  const n=Math.ceil(floors/8),front=-.404*d;
  const shaftX=-.355*w,shaftZ=-.11*d,shaftW=w*.142,shaftD=d*.385;
  for(let i=0;i<n;i++){
    const t=i/n,s=(i+1)/n;
    const W=w*(.867-.371*t),D=d*(.801-.313*t);
    const x=-.414*w+.5*W,z=front+.5*D;
    const start=3+Math.round((floors-3)*t),end=3+Math.round((floors-3)*s);
    const open=i===1||i===4||i===7;
    const voidFloors=i===1?2:i===4?4:i===7?3:0;
    const cut=end-voidFloors;
    const outer=x+W*.5;
    const living=i===3||i===6;
    stack(living?F.terrace:F.tower,living?limestone:core,W,D,x,z,start,cut,0,living?2:0);
    block(F.terrace,mass,W*.597,D*.244,x+W*.143,z+D*.397,H*start-.018,H*(cut-start)+.037,0,0,cut-start);
    if(open){
      slab(W+.431,D+.726,x,z,H*cut,.581,0,0,linseed);
      const spine=W*(i===1?.379:i===4?.472:.356);
      paving(works,x,H*cut,z,W,D,{w:spine,d:D,x:.5*(spine-W),z:0},0xb4ac9e);
      stack(F.shaft,iron,spine,D,x+.5*(spine-W),z,cut,end);
      const pier=outer-(i===4?3.744:2.796);
      const span=voidFloors*H;
      gardens.push([works,x-.5*W+spine,H*cut,z,Math.PI*.5,D,W-spine,i===1?-1:1,F.shaft]);
      for(const side of both){
        const v=z+side*(D*.5-1.258);
        block(F.white,chalk,3.119,2.678,pier,v,H*cut-.17,span+.256);
        block(F.strake,bronze,3.375,.325,pier,v+side*1.286,H*cut-.018,span+.058,0,2);
        const length=W-spine;
        const az=side>0?0:Math.PI;
        works.rail(outer-.5*length,H*cut,z+side*D*.5,az,length,iron);
        block(F.bronze,iron,length+.47,.712,outer-.5*length,z+side*D*.5,H*end-.988,.661);
      }
      works.rail(outer-.084,H*cut,z,Math.PI*.5,D,sea);
      block(F.seam,iron,3.437,D+.377,pier,z,H*end-1.094,.627);
    }
    if(i===0||i===2||i===5||i===8){
      const length=Math.min(22.761,D-2.22);
      endScreens(works,x-.5*W,H*start,z,-Math.PI*.5,length,cut-start,-.087,i===2?linseed:chalk);
    }
    if(i<n-1)garden(W+.23,D+.69,x,z,H*end);
    else cap(W,D,x,z,h);
  }
  // An enclosed stair emerges above the roof and carries a slatted
  // weather screen over the collector. The maintenance gantry cantilevers
  // over the panels, well clear of the planting on the opposite side.
  block(F.shaft,sea,shaftW,shaftD,shaftX,shaftZ,H*3-.018,h-H*3+2.39);
  const top=h+24.436;
  block(F.strake,iron,shaftW-.712,shaftD*.578,shaftX,shaftZ,h+2.207,top-h-2.113);
  slab(shaftW+.127,shaftD*.644,shaftX,shaftZ,top+.437,.56,0,0,limestone);
  block(F.louvre,iron,shaftW+.271,shaftD*.673,shaftX,shaftZ,top-4.097,4.16);
  block(F.white,chalk,1.358,shaftD*.731,shaftX-2.547,shaftZ,h+2.241,top-h-1.787);
  const edge=shaftX-.5*shaftW;
  const roof=works.plan(edge,h,shaftZ,-Math.PI*.5);
  roof.piece(F.cap,iron,-2.353,.053,.719,15.021,.274,1.889,2);
  roof.piece(F.cap,iron,-9.008,.049,-.417,1.69,.277,1.513,2);
  works.rail(edge-1.59,h+.327,shaftZ-2.353,-Math.PI*.5,14.998,bronze);
  for(const side of both){
    works.rail(edge-.727,h+.327,shaftZ-2.353+side*7.424,side>0?0:Math.PI,1.723,bronze);
  }
  access(works,edge,h+.327,shaftZ,-Math.PI*.5,shaftD*.638,17.621,-1);
  const apron=front-1.014;
  for(const [start,end,base] of [[3,17,bronze],[17,39,sea],[39,60,bronze],[60,67,iron]]){
    const y=H*start,len=H*(end-start);
    block(F.strake,base,4.062,1.387,shaftX,apron+.478,y-.107,len+.246);
    for(const side of both){
      block(F.white,chalk,.58,1.699,shaftX+side*2.086,apron+.535,y-.085,len+.214);
    }
    for(let j=start+3;j<end;j+=4){
      slab(5.343,2.017,shaftX,apron+.693,j*H,.439,0,2,linseed);
    }
  }
  const centre=shaftX+7.527;
  for(const side of both){
    const z=shaftZ+side*3.74;
    block(F.bronze,iron,17.183,1.083,centre,z,h+9.476,1.011);
    block(F.white,limestone,17.518,.919,centre,z,h+14.304,1.391);
    block(F.louvre,sea,9.414,1.247,centre-1.34,z,h+15.57,3.432);
    for(let j=0;j<8;j++){
      const x=shaftX+3.34+j*1.789;
      block(F.strake,side>0?iron:bronze,j%3===0?.723:.322,.753,x,z,h+10.221,4.359,0,j%3===0?0:2);
    }
  }
  for(const i of [-1,0,1]){
    block(F.seam,linseed,.716,8.831,centre+i*7.886,shaftZ,h+14.712,1.083);
  }
  aerial(shaftX,shaftZ,top+.399,15.619,.512);
  for(const court of gardens)lobby(...court);
}

// The orchard on the far ridge steps away from a continuous feed shaft.
// Two open transfer halls straddle the sunny side. The inner walls carry
// refuge rooms, the outside girders carry the next garden and its trees.
function orchard(a,kit){
  const {sw:w,sd:d,h,floors,mass}=a;
  const {block,slab,stack,cap,garden,works}=kit;
  const gardens=[];
  const n=Math.ceil(floors/9);
  for(let i=0;i<n;i++){
    const f=i/n;
    // Above the high refuge, two long terraces release the foot of
    // the service spine. Their south return stays on its original grid.
    const retreat=i===8?7.818:i===9?14.326:0;
    const x=f*w*.223,z=-f*d*.119-.5*retreat;
    const W=w*(.88-.451*f),D=d*(.827-.241*f)-retreat;
    const start=3+Math.round(f*(floors-3)),end=3+Math.round((i+1)*(floors-3)/n);
    const drop=i===2?4:i===7?5:0;
    const kind=i===0?F.ceramic:i===4||i===9?F.tower:F.terrace;
    const tone=i===6||i===3?0x857263:i===1||i===8?chalk:mass;
    stack(kind,tone,W,D,x,z,start,end-drop,0,kind===F.terrace?1:0);
    if(drop){
      const y=H*(end-drop),height=H*drop,run=.482*D;
      const offset=z+.5*D;
      const seat=D-run;
      paving(works,x,y,z,W,D,{w:W,d:seat,x:0,z:-.5*run},0x998a72);
      gardens.push([works,x,y,offset-run,0,W,run,-1,F.terrace]);
      slab(W+.573,D+.789,x,z,y,.815,0,0,bronze);
      stack(F.terrace,iron,W,seat,x,z-.5*run,end-drop,end);
      const supports=[.5*W-2.261,-.5*W+6.016,.01*W];
      for(const u of supports){
        const v=offset-2.935;
        block(F.white,limestone,2.39,2.643,x+u,v,y-.254,height+.342);
        block(F.louvre,iron,2.645,3.03,x+u,v,y+height-3.611,3.244);
      }
      for(const side of both){
        const u=x+side*(.5*W-.219);
        const v=offset-.5*run;
        block(F.strake,iron,1.155,run+.543,u,v,y+height-1.986,1.443);
        works.rail(u,y,v,side*Math.PI*.5,run,bronze);
      }
      works.rail(x,y,offset-.119,0,W-.627,sea);
      block(F.seam,iron,W+.551,3.847,x,offset-2.935,y+height-2.17,1.77);
    }
    if(i<n-1)garden(W+.63,D+.84,x,z,H*end);
    else cap(W,D,x,z,h);
    const edge=x+.5*W;
    // A deep wash bay returns around selected floors of the end wall.
    if(i===1||i===4||i===5||i===8){
      const bay=works.plan(edge,H*start,z+.241*D,Math.PI*.5);
      const height=(end-start)*H,reach=i===4?2.51:1.889;
      for(const side of both)bay.piece(F.strake,chalk,side*4.013,-.187,reach*.426,.834,height+.279,reach+.821,0);
      for(let k=start;k<end;k++){
        const y=(k-start)*H;
        bay.piece(F.cap,bronze,0,y-.312,reach*.42,8.341,.397,reach+.583,2);
        bay.piece(F.railing,sea,0,y+.044,reach-.151,8.226,1.08,.149,2);
      }
    }
    // Long returns use the same floor spacing as the homes beneath them.
    const screen=works.plan(x,0,z);
    const count=1+Math.floor(W/8.);
    for(let j=0;j<count;j++){
      const s=(j+.5)/count-.5;
      screen.piece(F.bronze,bronze,.98*W*s,start*H-.01,0,.224,H*(end-start-drop)+.06,D+.94,2);
    }
  }
  for(const court of gardens)lobby(...court);
  const axis=.393*w,z=-.289*d;
  block(F.shaft,iron,8.114,10.543,axis,z,3*H-.049,h-H*3+14.62);
  for(const side of both){
    const v=z+5.066*side;
    block(F.white,limestone,5.754,1.133,axis+1.192,v,H*3-.038,h-H*3+17.36);
    block(F.seam,clay,.57,.571,axis+4.03,v,H*3-.018,h-H*3+17.38,0,2);
  }
  slab(8.611,12.113,axis,z,h+18.653,1.837);
  // Fan screens and an open machine gallery set the last edge against
  // the sky. The screen clears the roof collector beneath its outer bay.
  const head=works.plan(axis,h,z);
  head.piece(F.louvre,bronze,0,14.262,0,8.473,3.281,10.231,0);
  head.piece(F.cap,iron,-.527,10.637,9.962,7.684,1.174,14.327,0);
  head.piece(F.strake,sea,-.527,11.676,16.18,7.42,6.893,1.491,0);
  head.piece(F.white,limestone,-.527,17.386,10.127,7.837,1.241,14.622,0);
  for(const side of both){
    for(let j=0;j<5;j++){
      head.piece(F.bronze,clay,side*3.432-.527,11.777,5.792+2.315*j,.451,5.956,.277,2);
    }
  }
}

// The smaller drum supplies a clean room. Its twin stacks leave clearance
// above the roof for an inspection trolley stowed on the short gallery.
function scrubber(a,works){
  const {piece}=works.plan(.263*a.sw,a.h+5.687,0);
  const x=-1.716;
  piece(F.seam,iron,x,-.18,-.427,7.589,1.289,8.231,0);
  piece(F.louvre,bronze,x,1,-.427,7.153,4.136,7.661,0);
  for(const side of both){
    const u=x+side*1.385,q=-.399+side*1.692,h=side>0?10.78:17.39;
    piece(F.strake,iron,u,4.851,q,4.08,h,3.115,0);
    piece(F.white,limestone,u,4.115+h,q,4.333,1.009,3.49,0);
    piece(F.louvre,sea,u,5.081+h,q,4.012,1.888,3.214,0);
    for(let j=0;j<3;j++)piece(F.vent,iron,u+(j-1)*1.26,6.717+h,q,.85,.987,.85,2,3);
  }
  access(works,.263*a.sw+x+1.385,a.h+11.119,2.85,0,4.08,7.067,-1);
  piece(F.bronze,iron,x,4.871,3.986,7.671,.567,2.228,0);
  works.rail(.263*a.sw+x,a.h+11.119,4.993,0,7.642,clay);
}

// The other mill's vertical service duct terminates in a protected plant
// house. Its upper deck breaks above the low apartment roofs beside it.
export function upperDuct(a,works){
  if(a.id===14031)return scrubber(a,works);
  if(a.id!==5527)return;
  const {sw:w,sd:d,h}=a;
  const p=works.plan(-w*.413,h,0);
  const span=d*.672;
  access(works,-w*.413+1.6255,h+.327,-.127*span,Math.PI*.5,span*.541,11.79,1);
  p.piece(F.strake,clay,0,3.245,-.127*span,3.251,11.673,.626*span,0);
  p.piece(F.louvre,iron,.105,14.776,-.127*span,3.686,4.343,.691*span,0);
  p.piece(F.white,limestone,.212,18.951,-.127*span,4.131,.637,.744*span,0);
  for(const side of both){
    p.piece(F.white,linseed,0,3.276,-.127*span+.334*span*side,3.816,15.924,.842,0);
  }
  p.piece(F.seam,iron,.171,19.418,0,1.583,3.719,1.981,0);
  p.piece(F.bronze,bronze,.172,23.055,0,.362,7.627,.362,2);
  p.piece(F.glow,0xec7650,.172,30.571,0,.417,.452,.417,1);
}

export function skyline(a,kit){
  if(a.id===257)mill(a,kit);
  else if(a.id===153)sail(a,kit);
  else if(a.id===48)orchard(a,kit);
  else return false;
  return true;
}
