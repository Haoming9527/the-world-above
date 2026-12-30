import {cladding as F} from './plans.js';
import {tileColours} from './tiles.js';
import {lightIndustry} from './industry.js';
import {fixtures} from './wharf/fixtures.js';
import {accessWork,skylights,chimney} from './service.js';
import {estateKey,shopFront} from './openings.js';

const right=Math.PI*.5;
const tau=Math.PI*2;
const stone=0xbfb2a1;
const zinc=0x6c716c;
const lead=0x585f61;
const dark=0x424944;
const iron=0x393f3b;
const brown=0x795340;
const brass=0xaf8054;
const glass=0x506776;
const hard=0x858175;
const terra=0xa76648;
const cream=0xebdec5;
const porcelain=0x1c474e;
const colors=[0x745543,0x597060,0x66574c,0x456362,0x8a5845,0x625d58];

function drains({a,e,level,coat:C,align,rod,box}){
  if(level>1)return;
  const {sw:w,sd:d,rise,seed}=a;
  const h=a.eaves??a.h;
  const patina=seed<.41?zinc:seed<.72?dark:0x785642;
  const fall=rise?2.*rise/d:0;
  const top=h-(rise?.049+.296*fall:.236);
  // The slab drain must fall against masonry throughout its run. Keep it
  // off the open edge and clear of the recessed rooms on both returns.
  const sides=a.order?.gallery?[(a.order.gallery[0]+2)&3]:
    a.hip?[0,1,2,3]:rise?[0,2]:seed>.61?[1,3]:[0,2];
  const depth=rise?.334:.291;
  for(const side of sides){
    const width=side&1?d:w;
    const n=Math.min(5,Math.max(1,Math.ceil(width/19.)));
    const factor=side===2||side===3?-1:1;
    align(side,side&1?factor*w*.5:0.,0,side&1?0.:factor*d*.5);
    if(level===0){
      if(rise){
        box(C.zinc,patina,0,top-.055,depth,width+.448,.112,.155);
        box(C.zinc,hard,0,top-.011,depth+.067,width+.492,.025,.039);
      }
      if(a.floors<=4||rise){
        const cornice=rise?h-.136-.18*fall:h-.119;
        box(C.stone,stone,0.,cornice,.173,width+.385,.127,.083);
        box(C.timber,dark,0.,cornice-.074,.167,width+.343,.029,.045);
      }
    }
    for(let i=0;i<n;i++){
      const atEnd=i===0||i===n-1;
      const inward=n===1?((a.id+side)%3===0?1:-1):(i===0?-1:1);
      const q=e.facades.find(f=>f.side===side&&f.y===0);
      const seam=atEnd?0:q?Math.round(q.cols*i/(n-1))*q.unit-.5*q.width:width*(i/(n-1)-.5);
      const x=atEnd?inward*(width*.5-.133):seam;
      const low=-a.stone+.12;
      const high=top-.051;
      if(level===0){
        rod(C.zinc,patina,x,(high+low)*.5,depth,.104,high-low);
        if(!rise){
          box(C.zinc,patina,x,high+.038,depth-.04,.212,.223,.237);
          box(C.zinc,dark,x,high+.136,depth-.039,.237,.042,.249);
        }
        continue;
      }
      // Fall pipe stands clear of the shutter leaves. Wall bands are
      // paired with sockets at the joints and a cast shoe at the foot.
      const count=Math.min(22,Math.max(1,Math.ceil((high-low-1.23)/2.43)));
      for(let j=0;j<=count;j++){
        const y=low+.784+(high-low-1.296)*(j/count);
        box(C.zinc,dark,x,y,(depth+.144)*.5,.041,.041,depth-.133);
        rod(C.zinc,dark,x,y,depth,.126,.046);
        if(!(j&1)){
          rod(C.zinc,patina,x,y+.076,depth,.117,.098);
          rod(C.zinc,hard,x,y+.115,depth,.123,.021);
        }
      }
      if(!atEnd)continue;
      rod(C.zinc,iron,x,.23,depth,.134,.368);
      rod(C.zinc,zinc,x,.394,depth,.143,.061);
      if(rise)rod(C.zinc,patina,x,top-.17,depth,.141,.159);
    }
    if(level===1&&rise){
      const n=Math.round(width/1.23);
      for(let i=0;i<n;i++){
        const x=(i+.5-n/2)*width/n;
        box(C.zinc,dark,x,top-.118,depth-.047,.049,.027,.244);
        box(C.zinc,dark,x,top-.062,depth+.067,.052,.107,.029);
      }
    }
  }
}

function pitched({a,level,align,box,rod,gable,coat:C}){
  if(level>1)return;
  const {sw:w,sd:d,h,rise,seed}=a;
  const tile=tileColours[a.tile];
  const slope=2*rise/d;
  const run=d*.5+.296;
  const width=2*Math.hypot(run,run*slope);
  const angle=Math.atan(slope);
  if(level===0){
    align();
    const cap=a.tile>3?C.zinc:C.clay;
    rod(cap,tile,0.,h+rise+.116,0.,.218,a.hip?w-2*a.hip+.083:w+.591,2,right);
    if(a.hip){
      const dx=a.hip+.263,dz=.5*d+.296,dy=dz*slope;
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const x=sx*(.5*w+.263-.5*dx),z=.5*sz*dz;
        align(Math.atan2(-sx*dx,-sz*dz)/right,x,h+rise+.111-.5*dy,z);
        rod(cap,tile,0,0,0,.214,Math.hypot(dx,dy,dz)+.068,0,Math.atan2(Math.hypot(dx,dz),dy));
      }
    }
  }
  if(!a.hip)for(const side of [1,3]){
    const sign=side===1?1:-1;
    align(side,sign*w*.5,0,0);
    const toe=h-.015-.157*slope;
    const high=h+rise-.014;
    const plaster=seed>.67&&a.use!==F.brick;
    if(level===0){
      gable(plaster?C.render:C.boarding,plaster?a.mass:colors[a.id%colors.length],
        0.,(toe+high)*.5,.151,d+.314,high-toe,a.style%2);
      box(C.stone,stone,0.,h-.097,.176,d+.334,.179,.078);
      box(C.zinc,dark,0.,h-.008,.189,d+.366,.042,.071);
      for(const side of [-1,1]){
        const y=h+rise-.5*run*slope+.057;
        box(C.timber,brown,side*run*.5,y,.282,width*.5+.074,.207,.061,2,-side*angle);
        box(C.zinc,zinc,side*run*.5,y+.083,.308,width*.5+.11,.052,.042,2,-side*angle);
      }
      if(rise>.92){
        const ww=Math.min(1.41,d*.19),height=Math.min(.685,.365*rise),y=h+.403*rise;
        box(C.zinc,dark,0.,y,.17,ww,height,.066);
        box(C.grille,zinc,0.,y,.203,ww-.072,height-.071,.045);
        box(C.stone,stone,0.,y-height*.5,.237,ww+.157,.067,.183);
        box(C.zinc,dark,0.,y+height*.5,.209,ww+.084,.052,.124);
      }
    }else{
      for(const x of [-1,1]){
        const y=h+rise-.5*run*slope-.084;
        box(C.timber,dark,x*run*.5,y,.212,width*.5,.138,.137,2,-x*angle);
      }
    }
  }
  const light=skylights(a);
  if(level===0&&light){
    // A row of opening rooflights has one continuous flashing and a
    // shallow upstand. The chimney is always on the opposite pitch.
    const {n,width:xspan,length,spacing,covers,z,y}=light;
    align();
    for(let j=0;j<n;j++){
      const x=spacing*(j+.5-n*.5);
      box(C.zinc,dark,x,y,z,xspan+.137,.154,length+.128,0,angle);
      box(covers?C.collector:C.glass,covers?0x243741:glass,x,y+.096*Math.cos(angle),z+.096*Math.sin(angle),
        xspan,.057,length,0,angle);
      if(!covers)box(C.zinc,hard,x,y+.128*Math.cos(angle),z+.128*Math.sin(angle),.047,.038,length,0,angle);
    }
  }
}

export function flatRoof({a,e,level,align,box,rod,coat:C}){
  if(level>1)return;
  const {sw:w,sd:d,seed}=a;
  const h=a.eaves??a.h;
  const tint=seed>.37?stone:0xafa79b;
  const high=a.deck?.563:a.floors>3?.676:.412;
  for(let i=0;i<4;i++){
    const xt=i&1?w:d,span=i&1?d:w;
    const z=(i>=2?-1:1)*xt*.5;
    align(i,i&1?z:0.,0,i&1?0.:z);
    if(level===0){
      box(C.render,tint,0,h+.5*high-.074,.066,span+(i&1?.0:.326),high+.16,.197);
      box(C.zinc,zinc,0,h+high+.028,.079,span+(i&1?.234:.493),.07,.273);
      if(!a.deck&&a.floors>2)box(C.stone,stone,0,h-.089,.192,span+.376,.304,.159);

    }else if(span>7.6){
      let n=Math.ceil(span/3.36);
      for(let j=1;j<n;j++){
        const x=(j/n-.5)*span;
        box(C.zinc,dark,x,h+high+.038,.079,.027,.082,.294);
      }
    }
  }
  if(level===0&&!a.deck&&a.use!==F.shed&&w>9&&d>6){
    const racks=seed>.527;
    const xoff=.291*w;
    const zoff=.311*d;
    const dx=Math.min(2.32,.185*w),dz=Math.min(.77,.112*d);
    align();
    for(const x of [-xoff,xoff])for(const z of [-zoff,zoff]){
      if(e.details.some(k=>k.lift>h-.31&&Math.abs(x-k.x)<(dx+k.w)*.5&&Math.abs(z-k.z)<(dz+k.d)*.5))continue;
      if(racks){
        box(C.zinc,dark,x,h+.119,z,dx+.041,.228,dz+.032);
        box(C.collector,0x294047,x,h+.261,z,dx,.061,dz,0,.183);
      }else if(x>0){
        box(C.zinc,zinc,x,h+.097,z,.542,.228,.491);
        rod(C.zinc,dark,x,h+.458,z,.337,.583);
        rod(C.zinc,zinc,x,h+.766,z,.469,.09);
      }
    }
  }
  if(level===1){
    align();
    for(const k of e.details){
      if(k.kind!==F.vent||k.profile!==0||k.h<.541)continue;
      const n=Math.min(5,Math.max(1,Math.round(k.w/2.41)));
      for(let j=0;j<n;j++){
        const x=k.x+((j+.5)/n-.5)*k.w;
        const y=k.lift+k.h*.5;
        box(C.grille,dark,x,y,k.z+.5*k.d,.881*k.w/n,k.h*.721,.183);
      }
    }
  }
}

export function apron({a,e,level,align,box,rod,coat:C}){
  if(!a.dormers||level>1)return;
  const slope=2*a.rise/a.sd;
  const angle=Math.atan(slope),scale=Math.sqrt(1+slope*slope);
  const tile=a.tile>3?0x5f766e:a.tile===3?zinc:0x785b48;
  const roof=z=>a.h+a.rise-z*slope+.128;
  align();
  for(const room of e.details){
    if(room.kind!==F.loft)continue;
    const {w,h,x,z,d,lift:y,rgb}=room;
    const edge=z+d*.5,lower=y+.059,high=y+h;
    const wide=w+.423;
    if(level===0){
      // The outer jamb is a folded zinc corner. Without this return the
      // raised window wall would end in a raw edge above the roof slope.
      for(const side of [-1,1]){
        const u=x+side*(.5*w+.069);
        box(C.copper,rgb,u,y+.497*h,edge+.058,.207,h-.018,.222);
        box(C.zinc,hard,u+side*.092,y+.47*h,edge+.168,.031,.909*h,.022);
        const cover=d+.126,mid=edge+.168-cover*.5;
        box(C.zinc,tile,u,roof(mid)+.044,mid,.241,.026,cover*scale,0,angle);
        box(C.copper,tile,u-side*.059,roof(mid)+.112,mid,.066,.171,cover*scale,0,angle);
      }
      box(C.flashing,tile,x,roof(edge+.279)+.036,edge+.279,wide,.031,.269*scale,0,angle);
      box(C.zinc,lead,x,roof(edge+.408)+.021,edge+.408,wide+.008,.044,.031,0,angle);
      box(C.zinc,lead,x,lower+.069,edge+.159,w+.317,.176,.041);
      box(C.zinc,tile,x,lower+.147,edge+.169,w+.351,.043,.071);
      box(C.copper,dark,x,high-.043,edge+.126,wide,.071,.148);
      box(C.zinc,hard,x,high-.05,edge+.214,wide+.044,.061,.106);
      box(C.flashing,tile,x,high+.038,edge+.242,wide+.064,.129,.031);
      box(C.zinc,lead,x,high-.079,edge+.251,wide+.054,.026,.043);
      box(C.zinc,dark,x,high-.099,edge+.264,wide+.057,.029,.019);
    }else{
      const n=Math.max(3,Math.round(wide/.539));
      for(let i=0;i<=n;i++){
        const u=x+(i/n-.5)*wide;
        box(C.zinc,tile,u,high+.133,z+.05,.024,.035,d+.344);
        box(C.copper,tile,u,high+.15,z+.047,.041,.016,d+.346);
      }
      const panels=Math.ceil(wide/1.154);
      for(let i=1;i<panels;i++){
        const u=x+(i/panels-.5)*wide;
        box(C.zinc,tile,u,roof(edge+.276)+.059,edge+.276,.026,.024,.27*scale,0,angle);
      }
      for(let i=0;i<=n;i++){
        const u=x+(i/n-.5)*wide;
        box(C.copper,tile,u,high+.067,edge+.243,.041,.145,.044);
      }
      const clips=Math.ceil(w/.725);
      for(let j=0;j<clips;j++){
        const u=x+w*((j+.5)/clips-.5);
        box(C.copper,hard,u,high-.078,edge+.193,.027,.08,.143);
        rod(C.zinc,zinc,u,high-.062,edge+.261,.013,.026,0,right);
      }
    }
  }
}

export function guard({a,level,align,box,rod,coat:C}){
  if(!a.deck)return;
  const h=a.eaves;
  for(let i=0;i<4;i++){
    const side=i&1;
    const off=(i>=2?-1:1)*.5*(side?a.sw:a.sd),width=side?a.sd:a.sw;
    align(i,side?off:0.,0,side?0.:off);
    const length=width+.174;
    const n=Math.ceil(length/1.784);
    if(level===0){
      // Two opposite sides carry the continuous corner posts. The
      // shorter steel return and hardwood grip butt into the long run.
      box(C.zinc,dark,0,h+1.237,.087,length+(side?-.073:.073),.054,.073);
      box(C.gripRail,brown,0,h+1.281,.087,length+(side?-.096:.096),.046,.096,0,0,n);
      box(C.zinc,hard,0,h+.612,.087,length+(side?-.034:.034),.029,.034);
      for(let j=1;j<=6;j++)rod(C.zinc,zinc,0,h+.596+j*.091,.087,.014,length,2,right);
    }
    for(let j=side;j<=n-side;j++){
      const x=length*(j/n-.5);
      if(level===0){
        box(C.zinc,hard,x,h+.903,.087,.052,.685,.052);
        box(C.zinc,dark,x,h+.649,.087,.091,.076,.098);
      }else if(level===1){
        box(C.zinc,lead,x,h+.634,.087,.139,.022,.158);
        box(C.zinc,dark,x,h+1.196,.087,.079,.051,.081);
      }else{
        for(const side of [-1,1])rod(C.zinc,hard,x+side*.053,h+.649,.033,.017,.017);
      }
    }
  }
}

export function balcony({a,e,level,align,box,rod,coat:C}){
  if(!a.deck)return;
  guard({a,level,align,box,rod,coat:C});
  if(level>1)return;
  const {x,z,w:W,d:D,trellis}=a.deck;
  align();
  for(const element of e.details){
    if(element.kind!==F.parapet)continue;
    const {x,z,lift,w,d,h}=element;
    if(level===0){
      for(const s of [-1,1]){
        box(C.zinc,zinc,x,lift+h,z+s*(d*.5-.024),w,.067,.061);
        box(C.zinc,hard,x+s*(w*.5-.024),lift+h,z,.055,.067,d-.102);
      }
      box(C.flashing,iron,x,lift+.084,z,w+.026,.109,d+.02,0,0,-1);
      box(C.stone,0x534133,x,lift+h-.009,z,w-.066,.02,d-.067);
    }else{
      const face=z-a.deck.dir*d*.5;
      for(const end of [-1,1]){
        const u=x+end*w*.393;
        rod(C.copper,brass,u,lift+.162,face-a.deck.dir*.005,.076,.034,0,right);
        rod(C.zinc,lead,u,lift+.162,face-a.deck.dir*.033,.047,.054,0,right);
        rod(C.bitumen,0x222624,u,lift+.162,face-a.deck.dir*.059,.034,.008,0,right);
      }
      const n=Math.ceil(w/1.494);
      for(let j=0;j<=n;j++){
        const u=x+(w-.051)*(j/n-.5);
        for(const s of [-1,1])box(C.copper,dark,u,lift+h*.51,z+s*d*.5,.059,h-.031,.046);
      }
    }
  }
  if(level===0){
    const top=a.h+.127;
    for(const s of [-1,1]){
      box(C.stone,hard,x,top,z+s*(D*.5+.343),W+.641,.379,.114);
      box(C.stone,hard,x+s*(W*.5+.251),top,z,.098,.379,D+.62);
      box(C.zinc,dark,x,top+.184,z+s*(D*.5+.343),W+.727,.053,.139);
      box(C.zinc,dark,x+s*(W*.5+.251),top+.184,z,.127,.053,D+.633);
    }
  }
  if(!trellis||level!==1)return;
  align();
  const {x:dx,z:dz,width,depth,high}=trellis;
  const n=Math.ceil(width/.633);
  for(let j=0;j<=n;j++){
    const x=dx+(j/n-.5)*(width-.071);
    box(C.timber,brown,x,high-.051,dz,.055,.109,depth-.026);
    box(C.zinc,hard,x,high+.148,dz,.027,.029,depth);
  }
}

function trim({a,e,level,align,box,rod,coat:C}){
  const {use}=a;
  if(a.higher)return;
  const w=a.sw,d=a.sd;
  if(level===0){
    for(const f of e.facades.slice(0,4)){
      align(f.side,f.x,f.y,f.z);
      // A continuous ledge above the wetter plinth. The front return is
      // interrupted for the opening, down to its full construction width.
      const relief=f.entry?f.entry.width*.5+.041:0;
      if(relief){
        const centre=(f.entryColumn+.5-.5*f.cols)*f.unit;
        for(const s of [-1,1]){
          const end=f.width*.5+.168;
          const start=relief+s*centre;
          box(C.stone,hard,s*(end+start)*.5,.376,.166,end-start,.053,.067);
        }
      }else box(C.stone,hard,0.,.376,.166,f.width+.344,.053,.067);
      if(f.sliding){
        const {width,height,sill}=f.opening;
        for(let j=0;j<f.floors;j++)for(let i=0;i<f.cols;i++){
          if(j===0&&i===f.entryColumn)continue;
          const x=(i+.5-.5*f.cols)*f.unit,y=j*f.story+sill;
          if(f.grade&&f.grade[i]+.118>y)continue;
          for(const at of [y+.005,y+height-.009]){
            box(C.zinc,dark,x,at,.212,2.004*width+.042,.023,.043);
            for(const side of [-1,1]){
              box(C.zinc,hard,x+side*(width-.029),at,.179,.043,.045,.078);
            }
          }
        }
      }
      if(use===F.lime&&f.floors>1&&a.style%3===2){
        box(C.render,stone,0.,f.story-.043,.171,f.width+.341,.141,.062);
        box(C.stone,hard,0.,f.story+.018,.189,f.width+.387,.042,.078);
      }
      if(use===F.brick||a.style===5){
        // Masonry returns are narrow enough to clear a pair of shutters.
        for(const s of [-1,1]){
          const x=s*(f.width*.5+.038);
          const height=a.order?.gallery?f.h:a.eaves??a.h;
          box(C.render,use===F.brick?0xaa8168:0xc6b496,x,height*.5+.068,.164,.234,height-.618,.056);
        }
      }
    }
  }
}

function stores({a,e,level,align,box,rod,coat:C}){
  if(!a.higher||level>1)return;
  const signs=[0x844429,0x2b5650,0x4f433f,0x50533c];
  for(const f of e.facades){
    if(f.kind!==F.shop||f.y>.21)continue;
    align(f.side,f.x,f.y,f.z);
    for(let j=0;j<f.cols;j++){
      const center=f.unit*(j+.5-f.cols*.5);
      const door=f.door&&j===(f.cols>>1);
      if(f.grade&&f.grade[j]+.118>f.opening.sill&&!door)continue;
      const active=shopFront(a,f,j);
      const choice=Math.floor(estateKey(a,f.side,j,0)/6)%4;
      const tint=signs[choice];
      if(level===0){
        const y=4.238;
        if(active){
          box(C.zinc,dark,center,y,.197,f.unit-.095,.483,.125);
          box(C.store,tint,center,y,.263,Math.min(f.unit*.88,3.643),.408,.053,0,0,choice);
        }
        if(active&&!door&&f.unit>2.58){
          const W=Math.min(f.unit-.272,f.opening.width+.141);
          const slope=.316;
          box(C.awning,tint,center,3.637,.498,W,.064,.703,0,slope);
          box(C.awning,tint,center,3.456,.817,W,.161,.043);
        }
        if(j>0){
          const x=center-f.unit*.5;
          const foot=-a.stone+.15;
          box(C.stone,stone,x,(foot+4.528)*.5,.199,.282,4.528-foot,.166);
          box(C.copper,brown,x,2.279,.292,.084,4.411,.067);
          box(C.zinc,iron,x,(.434+foot)*.5,.229,.338,.434-foot,.244);
        }
      }else if(active&&!door&&f.unit>2.58){
        for(const s of [-1,1]){
          const x=center+s*(.5*Math.min(f.unit-.272,f.opening.width+.141)-.026);
          box(C.zinc,dark,x,2.99,.176,.073,.151,.092);
          rod(C.zinc,zinc,x,3.241,.487,.029,.832,0,.851);
          rod(C.zinc,dark,x,3.617,.492,.034,.699,0,1.881);
        }
      }
    }
  }
}

function threshold({a,e,level,align,box,rod,coat:C}){
  if(level<1)return;
  const f=e.facades.find(f=>f.door);
  if(!f)return;
  align(f.side,f.x,f.y,f.z);
  const industrial=a.use===F.shed&&a.kind!==3&&a.h>=5.2&&f.entry.width>2.731;
  const half=f.entry.width*.5;
  const sign=a.seed>.516?1:-1;
  const reach=Math.min(f.width*.5-.16,half+.332);
  const x=sign*reach;
  const bronze=a.style%3===1?brass:a.style%3===2?dark:0x998567;
  const tint=[0x174745,0x614133,0x2e4051,0x364038,0x684438][a.id%5];
  if(level===1){
    const n=1+(a.id*371+53)%997;
    if(reach-half>.158){
      box(C.zinc,zinc,x,1.783,.173,.267,.206,.045);
      box(C.address,tint,x,1.783,.201,.252,.192,.028,0,0,n);
      box(C.buzzer,dark,x,1.351,.188,.138,.413,.087);
      box(C.button,0x6db891,x,1.335,.239,.063,.009,.017);
    }
    if(half<1.03&&a.style<10){
      const u=-sign*Math.min(f.width*.5-.267,half+.368);
      if(Math.abs(u)>half+.223){
        box(C.post,a.id%3===0?0x86452d:0x47534f,u,1.081,.229,.373,.366,.161);
        box(C.zinc,zinc,u,1.275,.236,.402,.041,.183,0,.089);
      }
    }
    if(!industrial)for(const s of [-1,1]){
      const X=s*.066;
      rod(C.copper,bronze,X,1.074,.132,.037,.468);
      for(const y of [.876,1.272]){
        rod(C.copper,bronze,X,y,.089,.035,.1,0,right);
        rod(C.copper,bronze,X,y,.069,.057,.031,0,right);
      }
    }
    if(a.landing>.208){
      const h=Math.min(.172,a.landing*.51);
      box(C.stone,hard,0.,-.5*(h+a.stone),.505,f.entry.width+.32,a.stone-h,.272);
    }
    if(a.landing>.437){
      box(C.stone,hard,0.,-.5*(.337+a.stone),.773,f.entry.width+.434,a.stone-.337,.271);
    }
  }else{
    for(const side of [-1,1]){
      for(const y of [.26,1.44,f.entry.height-.284]){
        rod(C.copper,bronze,side*(half-.034),y,.079,.026,.14);
      }
    }
    if(reach-half>.158){
      for(const s of [-1,1])for(const t of [-1,1]){
        rod(C.copper,hard,x+s*.109,1.783+t*.077,.218,.009,.008,0,right);
      }
      rod(C.copper,hard,x,1.239,.235,.05,.023,0,right);
      rod(C.button,0x80abad,x,1.239,.25,.034,.017,0,right);
    }
    if(!industrial)rod(C.copper,bronze,.052,.801,.071,.048,.043,0,right);
    box(C.zinc,dark,.052,.801,.094,.006,.017,.009);
    box(C.mesh,iron,0.,.004,.255,f.entry.width-.12,.008,.17);
  }
}

export function dress(ctx){
  const {a}=ctx;
  if(!a.higher){
    drains(ctx);
    if(a.rise>0){pitched(ctx);apron(ctx);chimney(ctx)}
    else if(!a.wharf){flatRoof(ctx);balcony(ctx);accessWork(ctx)}
    trim(ctx);
    lightIndustry(ctx);
    if(a.wharf)fixtures(ctx);
  }
  threshold(ctx);
  stores(ctx);
}

