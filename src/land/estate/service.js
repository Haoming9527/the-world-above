// Low-rise roof details use the same construction coordinates in the
// hardware pass and in the surface shaders. Units here are metres.
import {cladding as F} from './plans.js';

const right=Math.PI*.5;
const zinc=0x7f8380,lead=0x565d5c,graphite=0x343c3c,iron=0x404747,bronze=0x946a48;
const rubber=[0x646765,0x5b605f,0x4c5757,0x555f5c];

// A 640 mm moulded drainage mat has 8 mm of free space to the next
// panel. Leave room for the air intake and a clear band inside the rim.
export function access(t,u,v){
  const span=[.5*t.d+t.z-v,.5*t.w+t.x-u,.5*t.d-t.z+v,.5*t.w-t.x+u];
  const room=Math.max(...span),side=span.indexOf(room);
  const count=Math.min(10,Math.max(0,Math.floor((room-2.754)/.648)));
  const code=1+side+count*4;
  return {u,v,side,count,room,code,at:1.684+count*.648,
    box:{x:u-t.x,z:v-t.z,w:1.682,d:1.632}};
}

// The lead-lined shaft falls on the slope opposite any inhabited dormer.
// Setbacks allow the flashing to lap onto a complete course without
// passing through either the ridge cover or a diagonal hip capping.
export function flue(a,u,v,w,d){
  const run=.5*a.sd;
  const lower=.5*d+.347,upper=run-.226-.5*d;
  if(lower>upper)return null;
  const z=Math.max(-upper,Math.min(v,-lower));
  const width=.5*a.sw-(a.hip||0)+(a.hip?(a.hip+.263)*(-z-.5*d-.194)/(run+.296):0);
  const side=width-.5*w-.359;
  return side<0?null:{x:Math.max(-side,Math.min(side,u)),z};
}

export function skylights(a){
  if(a.dormers||a.sw<=8.125||a.rise<=.917||a.seed<=.29)return null;
  const {sw:w,sd:d,hip}=a;
  const useful=w-(hip?2*hip+.442:0);
  if(useful<2.625)return null;
  const n=Math.min(4,Math.ceil(useful/7.3));
  const width=Math.min(1.32,.236*w),spacing=useful*.812/n;
  const slope=2*a.rise/d,stretch=Math.sqrt(1+slope*slope);
  const z=.218*d;
  const length=Math.min(1.99,.334*d,2*stretch*(z-.215)-.128);
  if(length<.582)return null;
  return {n,width,length,spacing,z,y:a.h+a.rise-z*slope+.205,covers:a.seed>.74};
}

// Pass the first centre, half width, and uphill extents of one repeat.
// All repeats share a slope and are distributed symmetrically about x=0.
export function contact(e,face){
  const {a,details}=e;
  const stretch=Math.hypot(1,2*a.rise/a.sd);
  const line=.5*a.sd+.296;
  if(!face){
    if(a.dormers){
      const labs=details.filter(k=>k.kind===F.loft);
      const k=labs[0],front=k.z+.5*k.d;
      return [labs.length,k.x,.5*k.w+.2115,(line-front-.4135)*stretch,(line-front+k.d-.042)*stretch];
    }
    const t=skylights(a);
    if(t){
      const y=(line-t.z-.077*(2*a.rise/a.sd)/(stretch*stretch))*stretch;
      const length=.5*t.length+.064;
      return [t.n,.5*(1-t.n)*t.spacing,.5*t.width+.0685,y-length,y+length];
    }
  }
  if(face===2){
    const k=details.find(q=>q.kind===F.seam);
    if(k)return [1,-k.x,.5*k.w+.163,(line+k.z-.5*k.d-.178)*stretch,(line+k.z+.5*k.d+.151)*stretch];
  }
  return [0,0,0,0,0];
}

export function accessWork({a,level,align,box,rod,coat:C}){
  const t=a.deck?.hatch;
  if(!t)return;
  const {u,v,count,side,at}=t;
  const half=.5*(side&1?t.box.w:t.box.d);
  const width=side&1?t.box.d:t.box.w;
  const lip=half+.044;
  align(side,u,a.h+.187,v);
  if(level===0){
    // The raised upstand is wrapped by a folded sheet. Its lower return
    // is continuous, even under the corner angles and the hinge shoes.
    box(C.zinc,lead,0,.039,0,width+.152,.094,2*half+.152);
    box(C.zinc,iron,0,.427,0,width+.047,.042,2*half+.047);
    for(const s of [-1,1]){
      box(C.zinc,zinc,0,.528,s*lip,width+.119,.067,.056);
      box(C.zinc,zinc,s*(.5*width+.043),.528,0,.057,.067,2*half+.058);
    }
    for(let j=0;j<count;j++){
      box(C.grip,rubber[(a.id+j)%4],0,.0032,1.361+j*.648,.754,.0085,.64,0,0,j);
    }
    if(!count)return;
    box(C.zinc,lead,0,.036,at,1.112,.079,.776);
    box(C.zinc,iron,0,.112,at,.973,.1,.646);
    box(C.paint,a.id%3===2?0x536a66:0x999487,0,.506,at,1.051,.762,.702);
    box(C.zinc,lead,0,.886,at,1.122,.086,.819);
    box(C.mesh,0x262c2a,0,.549,at-.355,.879,.438,.055);
  }else if(level===1){
    // Offset latches face the grip pads. The back edge opens on a pair
    // of long barrel hinges. The lifting bar fits a gloved hand.
    for(const s of [-1,1]){
      box(C.zinc,lead,s*.512,.476,-lip-.027,.169,.188,.103);
      rod(C.zinc,zinc,s*.512,.54,-lip-.085,.083,.271,2,right);
      box(C.zinc,lead,s*.497,.323,lip-.033,.114,.184,.067);
      box(C.copper,bronze,s*.497,.382,lip+.009,.04,.199,.049);
      rod(C.zinc,zinc,s*.497,.271,lip+.022,.044,.139,2,right);
      box(C.zinc,iron,s*.218,.559,lip-.161,.089,.051,.137);
      rod(C.zinc,lead,s*.218,.614,lip-.161,.043,.123);
      box(C.zinc,zinc,s*.571,.548,0,.039,.047,2*half+.061);
    }
    rod(C.copper,bronze,0,.673,lip-.161,.047,.475,2,right);
    const plate=1+(a.id*431)%992;
    box(C.zinc,iron,0,.548,-.33,.253,.012,.146);
    box(C.address,a.id%2?0x6c4228:0x325052,0,.557,-.33,.238,.129,.008,0,-right,plate);
    for(const s of [-1,1]){
      // A continuous compression seal closes between the closing plate
      // and the rolled head of the shaft. Hinges have separate knuckles.
      box(C.bitumen,graphite,0,.415,s*(half+.026),width+.067,.029,.038);
      box(C.bitumen,graphite,s*(.5*width+.028),.415,0,.039,.029,2*half+.044);
      for(const q of [-1,1])rod(C.zinc,iron,s*.512+q*.071,.54,-lip-.085,.091,.014,2,right);
    }
    if(!count)return;
    for(const s of [-1,1]){
      box(C.zinc,zinc,s*.51,.511,at,.047,.753,.743);
      box(C.mesh,0x262c2a,s*.526,.484,at,.437,.457,.047,1,right);
      box(C.zinc,iron,s*.434,.549,at-.379,.025,.48,.102);
      for(let j=0;j<7;j++)box(C.zinc,lead,s*.565,.484+(j-3)*.0615,at,.071,.014,.437,2,-s*.536);
    }
    for(let j=0;j<7;j++)box(C.zinc,lead,0,.551+(j-3)*.061,at-.406,.864,.014,.088,0,-.539);
    box(C.zinc,iron,0,.321,at-.382,.881,.027,.106);
    box(C.zinc,zinc,0,.819,at-.385,1.077,.047,.094);
    box(C.zinc,graphite,-.237,.229,at-.364,.384,.09,.039);
    box(C.address,0x315052,-.237,.229,at-.39,.108,.081,.023,1,-Math.PI,plate);
  }else{
    for(const s of [-1,1]){
      for(const x of [-.518,-.476,.476,.518]){
        rod(C.zinc,zinc,x,.489,s*(lip+.022),.017,.051,0,right);
        rod(C.zinc,zinc,x,.568,s*(lip-.011),.017,.026);
      }
      for(const z of [-.66,-.246,.226,.661]){
        rod(C.zinc,zinc,s*.571,.576,z,.021,.014);
        rod(C.zinc,iron,s*.571,.585,z,.017,.009);
      }
      for(const z of [-.021,.021])rod(C.zinc,zinc,s*.218,.581,lip-.161+z,.016,.021);
      if(count)for(const y of [.187,.824]){
        rod(C.zinc,iron,s*.512,y,at-.379,.019,.033,0,right);
      }
    }
  }
}

export function chimney({a,e,level,align,box,rod,coat:C}){
  if(level>1)return;
  const k=e.details.find(t=>t.kind===F.seam);
  if(!k)return;
  const {w,h,d,x,z,lift}=k;
  const slope=2*a.rise/a.sd,angle=Math.atan(slope),stretch=Math.hypot(1,slope);
  const at=a.h+a.rise+z*slope+.128;
  const top=lift+h+.082;
  const material=a.tile>3?0x56736c:a.tile===3?zinc:0x7d664f;
  align(2,x,at,z);
  const leadIn=.5*d+.178;
  const trailing=-.5*d-.151;
  const length=leadIn-trailing,mid=(leadIn+trailing)*.5;
  if(level===0){
    // A shallow, continuous lead saddle. Rounded tiles slide under the
    // lower hem, while the wall flashing overlaps it by a hand's breadth.
    box(C.flashing,material,0,.044-mid*slope,mid,w+.326,.046,length*stretch,0,angle);
    for(const s of [-1,1]){
      const z=s*(.5*d+.023);
      box(C.zinc,lead,0,.142-z*slope,z,w+.089,.217,.051);
      box(C.flashing,material,0,.243-z*slope,z,w+.104,.052,.073);
      box(C.zinc,lead,s*(.5*w+.021),.142,0,.051,.223,(d+.063)*stretch,0,angle);
      box(C.flashing,material,s*(.5*w+.027),.241,0,.069,.066,(d+.079)*stretch,0,angle);
      box(C.zinc,zinc,s*(.5*w+.034),top-at-.027,0,.118,.084,d+.183);
    }
    const pedestal=Math.min(w,d)*.586;
    rod(C.zinc,iron,0,top-at+.071,0,pedestal,.169);
    rod(C.grille,lead,0,top-at+.18,0,pedestal*.917,.198);
    rod(C.zinc,zinc,0,top-at+.294,0,pedestal+.132,.062);
  }else{
    for(const s of [-1,1]){
      box(C.zinc,lead,0,top-at-.129,s*(.5*d+.017),w+.038,.061,.045);
      box(C.zinc,lead,s*(.5*w+.017),top-at-.129,0,.044,.061,d+.042);
      box(C.zinc,zinc,s*.413*w,.062-mid*slope,mid,.017,.034,(length+.009)*stretch,0,angle);
    }
    box(C.zinc,lead,0,.04-leadIn*slope,leadIn,w+.345,.062,.041,0,angle);
  }
}

