// Close fittings use the same local frame as the sash or the piece of
// equipment they bear on. All linear dimensions are in metres.
const steel=0x4d5656,pewter=0xb4b8ad,seal=0x2f3b39;
const sides=[-1,1],tau=2*Math.PI,right=.5*Math.PI;

// Two real courses of folded steel wrap the roof glazing. Every bar
// terminates in the half-round ridge cap or in the shed gutter.
function sash({level,align,box,rod,coat:C},p){
  const {x,z,w,d,h,lift:y,roof}=p;
  const run=.5*d+.296,theta=Math.atan(2*roof/d);
  const length=run/Math.cos(theta);
  const pitch=w+.526,n=Math.ceil(pitch/1.064);
  const cy=y+h+roof-.5*run*Math.tan(theta);
  for(const sign of sides){
    if(level===0){
      for(let j=1;j<n;j++){
        const u=x+pitch*(j/n-.5);
        box(C.zinc,pewter,u,cy+.132,z+.5*run*sign,.068,.061,length+.02,0,sign*theta);
      }
      box(C.zinc,pewter,x,cy+.132,z+.5*run*sign,pitch,.06,.057,0,sign*theta);
      box(C.zinc,steel,x,y+h*.61,z+sign*(.5*d+.047),w+.119,.079,.119);
    }else if(level===1){
      const top=y+h-.592*roof/d;
      const u=x-(w*.5-.22),v=z+sign*run;
      rod(C.zinc,steel,u,(top+y)*.5,v,.103,top-y+.141);
      rod(C.zinc,pewter,u,top-.183,v,.146,.154);
      rod(C.zinc,seal,u,y+.103,v,.172,.234);
      const count=Math.ceil(w/1.018);
      for(let j=0;j<count;j++){
        box(C.zinc,steel,x+w*((j+.5)/count-.5),top-.102,v,.045,.072,.211);
      }
    }
    align(sign===1?1:3,x+sign*.5*w,y,z);
    if(level===0){
      const count=Math.ceil(d/1.154);
      for(let j=1;j<count;j++){
        const offset=d*(j/count-.5),high=h+roof*(1.-2*Math.abs(offset)/d);
        box(C.zinc,steel,offset,.5*high,.022,.071,high,.113);
      }
      for(const at of [.61*h,h-.098])box(C.zinc,pewter,0,at,.054,d,.079,.107);
    }
    align();
  }
}

// The brick face behind the metal verge is inset. A dressed ring of
// tapered joints wraps the opening. The recessed lens remains in the
// gable finish at every range, including beyond the last visible stone.
function oculus({level,align,box,coat:C},p){
  const {x,z,w,d,h,lift:y,roof}=p;
  const angle=Math.atan(2*roof/d),run=.5*d;
  for(const sign of sides){
    align(sign===1?1:3,x+sign*.5*w,y,z);
    if(level===0){
      const bar=run/Math.cos(angle);
      for(const dir of sides){
        box(C.zinc,steel,dir*.5*run,h+.5*roof-.141,.046,
          bar+.029,.118,.156,2,-dir*angle);
        box(C.stone,0xbfa57e,dir*(.5*run-.451),h+.5*roof-.452,.041,
          bar-.896,.186,.146,2,-dir*angle);
      }
      box(C.copper,steel,0,.291,.072,d+.143,.112,.183);
    }
    if(level===1){
      for(let j=0;j<40;j++){
        const a=tau*(j+.5)/40,c=Math.cos(a),s=Math.sin(a);
        const batch=(j*37+Math.floor(j*j*.61))%7;
        const tone=[0xbda182,0xb6936c,0xb39c81,0xc2a885,0xae8865,0xb78965,0xb99677][batch];
        box(C.stone,tone,c*1.384,s*1.384+h+2.06,.063,.182,.375,.151,2,a-right);
        box(C.copper,steel,c*1.182,s*1.182+h+2.06,.025,.193,.084,.069,2,a-right);
      }
    }
  }
  align();
}

// The close fan still needs a guard when viewed along its axis. A
// raised cross and six fixing tabs carry the welded mesh on the rim.
function fan({box,rod,coat:C},p){
  const {w,x,z,lift,h}=p,top=lift+h;
  for(let j=0;j<6;j++){
    const a=j*tau/6,c=Math.cos(a),s=Math.sin(a);
    rod(C.zinc,pewter,x+.476*w*c,top+.007,z+.476*w*s,.055,.046);
    box(C.zinc,steel,x+.225*w*c,top+.008,z+.225*w*s,.475*w,.027,.032,1,-a);
  }
  rod(C.zinc,pewter,x,top+.014,z,.172,.067);
}

// A continuous feed over each bin with crimped collars at the straight
// runs. Centre and radius follow the surveyed offsets of the two flanges.
function feeder({e,level,rod,box,coat:C},p){
  const inlet=e.details.find(q=>q.options.element==='inlet'&&q.x===p.x);
  const {x,z,lift,h}=p,R=(z-inlet.z)*.5,centre=z-R;
  const start=lift+h-.056,end=inlet.lift+inlet.h+.119;
  const n=14,angle=Math.PI/n,chord=2*R*Math.sin(angle*.5);
  if(level===0){
    rod(C.zinc,pewter,x,(start+end)*.5,z,.219,end-start+.125);
    for(let i=0;i<n;i++){
      const theta=(i+.5)*angle,mid=R*Math.cos(.5*angle);
      rod(C.zinc,pewter,x,end+mid*Math.sin(theta),centre-mid*Math.cos(theta),
        .219,chord+.033,0,theta);
    }
    rod(C.copper,steel,x,end,inlet.z,.407,.094);
  }
  if(level===1){
    for(const arc of [1,7,13]){
      const t=angle*arc;
      rod(C.zinc,steel,x,end+R*Math.sin(t),centre-R*Math.cos(t),.269,.103,0,t);
    }
    for(const y of [.318,1.366,1.621,5.448,11.047,12.774]){
      rod(C.zinc,pewter,x,lift+y,z,.283,.103);
    }
    rod(C.zinc,steel,x,lift+1.493,z+.121,.129,.328,0,right);
    box(C.copper,0xb07347,x+.116,lift+1.49,z+.29,.341,.043,.072);
  }
}

// A straight ladder between the two bins rises in front of the
// inspection landing. The piping crosses behind its inner guard.
function inspection({a,level,rod,box,coat:C},p){
  const {x,z,w,d,lift,h}=p;
  const top=lift+h,bottom=a.h+.083,l=top-bottom;
  const back=z-.5*d+.059,front=z+.5*d-.064,ladder=front+.267;
  const span=.5*w-.064;
  if(level===0){
    for(const sign of sides){
      const x1=x+.302*sign,x2=x+span*sign;
      box(C.zinc,steel,x1,bottom+.5*l+.542,ladder,.071,l+1.125,.112);
      for(const v of [front,back]){
        box(C.zinc,steel,x2,top+.56,v,.067,1.194,.069);
      }
      box(C.zinc,steel,x1,top+.56,front,.067,1.192,.069);
      const run=span-.302;
      for(const y of [top+.061,top+.564,top+1.118]){
        box(C.zinc,pewter,x2,y,(back+front)*.5,.068,.076,front-back+.057);
        box(C.zinc,pewter,x+.5*(span+.302)*sign,y,front,run,.074,.062);
        box(C.zinc,pewter,x1,y,front+.13,.058,.071,.296);
      }
    }
    for(const y of [top+.062,top+.567,top+1.112]){
      box(C.zinc,pewter,x,y,back,2*span+.058,.069,.063);
    }
    const n=Math.ceil(l/.301);
    for(let j=1;j<=n;j++){
      rod(C.zinc,pewter,x,bottom+l*j/n,ladder,.042,.616,2,right);
    }
  }
}

// Two insulated runs link the stair riser and the fan bank. The folded
// bracket sits on its own curb. Each branch ends inside a cabinet.
function riser({a,e,level,align,box,rod,coat:C}){
  const bank=e.details.find(p=>p.options.element==='cabinet');
  const head=e.details.find(p=>p.options.element==='bulkhead');
  const left=head.x+.5*head.w-.073,rightEnd=bank.x-.5*bank.w+.047;
  const mid=(left+rightEnd)*.5;
  const first=head.z+.831,last=bank.z-.373;
  align(0,mid,a.h,0);
  if(level===0){
    for(const sign of sides){
      const y=.812+sign*.162,r=sign>0?.177:.224;
      rod(C.zinc,steel,left-mid+.084,y,first,r+.134,.061,2,right);
      rod(C.zinc,pewter,.5*(left-mid),y,first,r,mid-left+.112,2,right);
      rod(C.zinc,pewter,0,y,.5*(last+first),r,last-first+.174,0,right);
      rod(C.zinc,pewter,.5*(rightEnd-mid),y,last,r,rightEnd-mid+.098,2,right);
      for(const v of [first,last])rod(C.zinc,steel,0,y,v,r+.041,r+.059);
    }
    const centre=.5*(first+last);
    box(C.zinc,seal,0,.077,centre,1.071,.133,.331);
    box(C.zinc,steel,0,.514,centre-.031,.274,.808,.111);
    box(C.zinc,steel,0,.496,centre,.982,.125,.166);
  }
  if(level===1){
    for(const sign of sides){
      const y=.812+sign*.162,r=sign>0?.177:.224;
      for(const [x,z] of [[left-mid+.114,first],[-.217,first],[.217,last],[rightEnd-mid-.156,last]]){
        rod(C.copper,steel,x,y,z,r+.044,.071,2,right);
      }
      for(const z of [first+.287,last-.288])rod(C.zinc,seal,0,y,z,r+.041,.072,0,right);
    }
  }
  align(2,head.x+.931,a.h,head.z-.5*head.d);
  if(level===0){
    box(C.zinc,pewter,0,.267,.164,1.014,.233,.019);
    box(C.zinc,steel,.404,1.129,.168,.085,.273,.048);
    box(C.zinc,pewter,.404,1.167,.204,.032,.044,.084);
    box(C.zinc,pewter,.341,1.167,.234,.157,.039,.038);
    box(C.zinc,steel,1.801,.947,.132,1.296,.074,.082);
    box(C.zinc,steel,1.801,1.836,.132,1.296,.074,.082);
    for(const dir of sides){
      box(C.zinc,pewter,1.801+dir*.623,1.382,.123,.061,.892,.097);
      box(C.zinc,steel,.602*dir,2.296,.116,.07,.225,.072,0,-.624);
    }
  }
  if(level===1){
    for(const y of [.32,1.25,2.049])rod(C.zinc,steel,-.502,y,.167,.042,.121);
    for(let i=0;i<8;i++)box(C.zinc,steel,1.801,1.018+i*.102,.119,1.197,.037,.135,0,.361);
  }
  align();
}

// The public numbers and parcel boxes remain at the street entrance.
// Back doors use either a latched active leaf or paired pulls on the
// two 93 mm stiles. The lock cylinder sits clear of the meeting seal.
function passage({a,align,box,rod,coat:C},f){
  const {width,height}=f.entry,half=.5*width;
  const u=(f.entryColumn+.5-.5*f.cols)*f.unit;
  const kind=a.wharf.plant;
  const lever=f.y&&(kind==='extract'||kind==='lift'||kind==='condenser');
  const warm=kind==='hall'||kind==='condenser'||kind==='extract';
  const metal=warm?0xb68d59:kind==='weaving'?steel:pewter;
  align(f.side,f.x,f.y,f.z);
  for(const side of sides){
    const x=u+side*.052;
    if(!lever){
      const reach=kind==='weaving'?.38:.197;
      rod(C.copper,metal,x,1.074,.135,.033,2*reach+.078);
      for(const dir of sides){
        const y=1.074+dir*reach;
        rod(C.copper,metal,x,y,.064,.031,.147,0,right);
        rod(C.copper,metal,x,y,.063,.071,.024,0,right);
      }
    }
    for(const y of [.278,1.39,height-.263]){
      rod(C.zinc,steel,u+side*(half-.038),y,.046,.031,.132);
      box(C.zinc,steel,u+side*(half-.046),y,.03,.063,.103,.094);
    }
  }
  if(lever){
    rod(C.copper,metal,u+.051,1.037,.031,.077,.093,0,right);
    rod(C.copper,metal,u+.051,1.037,.097,.03,.079,0,right);
    rod(C.copper,metal,u+.111,1.037,.134,.029,.148,2,right);
  }
  const lock=lever?.931:.763;
  rod(C.copper,metal,u+.05,lock,.035,.052,.088,0,right);
  box(C.zinc,seal,u+.05,lock,.082,.005,.021,.009);
  const sole=f.y?.019:0;
  box(C.zinc,steel,u,sole-.001,.065,width-.082,.018,.143);
  box(C.mesh,steel,u,sole+.005,.221,width-.101,.016,.219);
  // The factory side has a hooded linear fixture. Garden landings have
  // a round, caged lamp on an enamel seat beside the nearest jamb.
  if(kind==='weaving'||kind==='exchange'||kind==='duct'){
    box(C.paint,steel,u,height+.076,.165,width+.179,.067,.354);
    box(C.lamp,0xf7e7cf,u,height+.036,.257,width-.451,.033,.084);
    box(C.zinc,seal,u,height+.038,.318,width+.178,.072,.054);
  }else{
    const x=u+(kind==='hall'?1:-1)*(half+.287),y=1.851;
    rod(C.zinc,steel,x,y,.082,.228,.181,0,right);
    rod(C.paint,seal,x,y,.183,.258,.057,0,right);
    rod(C.lamp,0xffdeae,x,y,.219,.208,.073,0,right);
    for(const j of [-1,0,1]){
      box(C.zinc,steel,x,y+j*.054,.257,j?.188:.223,.011,.015);
    }
  }
  align();
}

function emitters({align,rod,coat:C},p){
  const length=Math.max(p.w,p.d);
  align(p.w>p.d?0:1,p.x,p.lift,p.z);
  rod(C.paint,0x303d35,0,.021,0,.031,length+.018,2,right);
  const count=Math.ceil(length/.71);
  for(let i=0;i<count;i++){
    const x=length*((i+.5)/count-.5);
    rod(C.paint,0x292c26,x,.023,0,.048,.046,2,right);
    rod(C.zinc,steel,x,.026,0,.021,.064);
  }
  align();
}

export function fixtures(ctx){
  const {level,e,align}=ctx;
  if(level>1)return;
  align();
  if(ctx.a.wharf.plant==='condenser')riser(ctx);
  if(level===1)for(const f of e.facades)if(f.entry&&!f.door)passage(ctx,f);
  for(const p of e.details){
    const {element,tile}=p.options;
    if(element==='monitor'){
      if(tile===6)sash(ctx,p);
      if(tile===5)oculus(ctx,p);
    }
    if(element==='impeller'&&level===1)fan(ctx,p);
    if(element==='flange'&&level===1&&p.profile===3){
      for(let i=0;i<12;i++){
        const a=tau*i/12;
        ctx.rod(ctx.coat.zinc,pewter,p.x+.687*Math.cos(a),p.lift+p.h+.017,
          p.z+.687*Math.sin(a),.083,.055);
      }
    }
    if(element==='feeder')feeder(ctx,p);
    if(element==='bridge')inspection(ctx,p);
    if(element==='dripline'&&level===1)emitters(ctx,p);
  }
}
