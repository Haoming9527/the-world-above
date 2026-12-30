const sides=[-1,1];
const steel=0x63706c;
const socket=0x3c4141;
const enamel=[0x2d4e54,0x793c2a,0x41575c,0x355648,0x36525f,0x4c5c5c];
const oxide=0x865039;
const ash=0xc4bcad;
const amber=0xd69f45;
const plate=0x92938a;

function serviceDoor(ctx,f,style){
  const {a,level,box,rod,coat:C}=ctx;
  const {width:w,height:h}=f.entry;
  const colour=enamel[style];
  const frame=w+.408,top=h+.347;
  if(level===0){
    for(const side of sides){
      const x=side*(.5*w+.085);
      box(C.zinc,socket,x,h*.5,.181,.194,h+.062,.139);
      box(C.zinc,steel,x,h*.5,.264,.137,h+.041,.056);
      box(C.paint,colour,x,h*.5,.296,.084,h-.037,.021);
      box(C.zinc,plate,x,.239,.301,.173,.511,.072);
      box(C.warning,amber,x,.922,.307,.093,.826,.017);
    }
    box(C.zinc,socket,0,top+.163,.179,frame+.036,.727,.139);
    box(C.store,colour,0,top+.193,.263,frame,.509,.057,0,0,4+style);
    box(C.zinc,steel,0,top-.116,.269,frame+.072,.076,.303);
    box(C.lamp,0xfbe1bd,0,top-.161,.343,Math.min(1.9,w*.733),.019,.089);
    box(C.zinc,steel,0,top+.467,.243,frame+.108,.071,.254);
    // A two-part sectional insulated gate. The inset pedestrian wicket
    // and the glazed observation slots are in the lower panel.
    if(w>2.731){
      box(C.gate,colour,0,h*.5,.119,w-.172,h-.171,.056);
      for(const s of sides){
        box(C.zinc,socket,0,2.338+.042*s,.159,w-.145,.029,.037);
        for(const edge of sides){
          box(C.zinc,steel,edge*(.5*w-.161),2.338+.063*s,.159,.146,.107,.068);
        }
      }
      const side=a.id%2?1:-1,x=side*(.5*w-.776),span=1.034;
      box(C.zinc,socket,x,1.102,.166,span+.1,2.148,.061);
      box(C.paint,steel,x,1.096,.19,span,2.079,.069);
      box(C.zinc,socket,x,1.384,.225,.748,.887,.069);
      box(C.glass,0x6b8882,x,1.389,.261,.681,.798,.017);
      box(C.zinc,ash,x,.172,.222,.948,.157,.023);
      box(C.paint,colour,x,.714,.224,.861,.031,.027);
      for(const level of [.37,1.843]){
        rod(C.zinc,steel,x+side*.49,level,.251,.047,.178);
        box(C.zinc,socket,x+side*.47,level,.236,.116,.097,.032);
      }
      for(const s of sides){
        const u=-side*(.428+s*.321);
        box(C.zinc,socket,u,1.558,.157,.581,.383,.061);
        box(C.glass,0x6d827e,u,1.558,.193,.519,.321,.021);
      }
      box(C.zinc,ash,x-side*.388,.892,.248,.053,.244,.048);
      box(C.zinc,socket,x-side*.319,.932,.289,.181,.023,.037);
    }
  }
  if(level===1){
    const count=Math.ceil(frame/1.31);
    for(let j=0;j<=count;j++){
      const x=(frame-.115)*(j/count-.5);
      for(const sign of sides)rod(C.copper,ash,x,top+.195+sign*.211,.294,.016,.012,0,Math.PI*.5);
    }
    if(w>2.731){
      for(const s of sides){
        const side=a.id%2?1:-1;
        const x=-side*(.375+s*.178);
        box(C.copper,steel,x,.267,.185,.244,.063,.046);
        rod(C.zinc,socket,x,.267,.217,.038,.11,0,Math.PI*.5);
      }
      box(C.zinc,ash,-.375*(a.id%2?1:-1),.267,.272,.557,.048,.058);
    }
    for(const s of sides){
      const x=s*(.5*w+.085);
      for(let j=0;j<5;j++){
        const y=1.487+.453*j;
        rod(C.zinc,plate,x,y,.313,.027,.017,0,Math.PI*.5);
      }
    }
  }
}

// Two narrow return lines above the plinth. A local handwheel and a
// screened manifold allow a single bay to be isolated for maintenance.
function branch(ctx,x,colour){
  const {level,box,rod,coat:C}=ctx;
  if(level===0){
    box(C.zinc,steel,x,.987,.231,1.716,.973,.18);
    box(C.grille,plate,x+.33,1.031,.333,.894,.674,.037);
    box(C.paint,colour,x-.462,1.022,.329,.626,.797,.046);
    box(C.zinc,socket,x,1.483,.262,1.824,.084,.229);
    box(C.zinc,plate,x,1.521,.263,1.856,.042,.245);
    for(const sign of sides){
      const u=x-.49+sign*.14;
      rod(C.zinc,steel,u,.424,.211,.073,.724);
      rod(C.zinc,ash,u,.473,.211,.098,.078);
    }
  }else if(level===1){
    box(C.zinc,ash,x-.47,1.263,.354,.338,.149,.018);
    box(C.mesh,socket,x-.47,1.263,.369,.264,.071,.013);
    for(const sign of sides)rod(C.zinc,ash,x-.472+sign*.219,.723,.354,.028,.021,0,Math.PI*.5);
    rod(C.zinc,socket,x-.473,.937,.37,.063,.123,0,Math.PI*.5);
  }else{
    const radius=.127,step=Math.PI/6;
    for(let j=0;j<12;j++){
      const a=(j+.5)*step;
      rod(C.paint,oxide,x-.473+radius*Math.cos(a),.937+radius*Math.sin(a),.417,
        .018,.071,2,a);
    }
    for(let j=0;j<3;j++){
      const a=j*Math.PI*2/3;
      rod(C.paint,oxide,x-.473+.062*Math.cos(a),.937+.062*Math.sin(a),.416,
        .017,.132,2,a-Math.PI*.5);
    }
  }
}

function factoryWall(ctx,f,style){
  const {a,level,align,box,rod,coat:C}=ctx;
  const {side,opening:o,width,cols,unit}=f;
  align(side,f.x,f.y,f.z);
  const colour=enamel[style];
  if(f.door)serviceDoor(ctx,f,style);
  if(level===0){
    for(const s of sides){
      const x=s*(width*.5+.058);
      box(C.zinc,steel,x,a.h*.5,.171,.209,a.h+.148,.102);
    }
    box(C.zinc,socket,0,a.h-.202,.207,width+.394,.449,.176);
    box(C.paint,colour,0,a.h-.166,.296,width+.396,.284,.031);
    for(let floor=1;floor<f.floors;floor++){
      const y=floor*f.story;
      box(C.zinc,socket,0,y,.184,width+.386,.176,.127);
      box(C.zinc,plate,0,y+.041,.23,width+.446,.117,.094);
    }
    if(cols>1){
      const split=f.door?.5*f.entry.width+.186:0;
      for(const s of sides){
        const end=width*.5+.168,x=.5*(end+split)*s;
        box(C.paint,colour,x,.612,.174,end-split,.416,.068);
        box(C.zinc,steel,x,.812,.204,end-split,.081,.104);
      }
    }
  }
  const n=Math.max(1,Math.round(cols/4.7));
  for(let j=0;j<cols;j++){
    const x=unit*(j+.5-cols*.5);
    const entry=f.door&&j===(cols>>1);
    const cavity=f.grade&&f.grade[j]+.118>o.sill;
    if(!entry&&!cavity&&o.sill>1.882&&o.width>2.7&&(j+side+a.id)%Math.ceil(cols/n)===0){
      branch(ctx,x+unit*.124,colour);
    }
    if(level===0&&j>0){
      const u=x-.5*unit;
      box(C.zinc,steel,u,(a.h+.563)*.5,.177,.084,a.h-.771,.063);
      if(j%3===0){
        box(C.copper,colour,u,.976,.196,.127,.238,.104);
        box(C.copper,colour,u,a.h-.558,.191,.123,.176,.098);
      }
    }
    if(level===0){
      for(let row=0;row<f.floors;row++){
        if(row===0&&(entry||cavity))continue;
        const y=row*f.story+o.sill+o.height*.5;
        if(o.width>2.51)for(const s of sides){
          box(C.zinc,plate,x+s*o.width*.25,y,.077,.044,o.height-.064,.052);
        }
      }
    }
    if(!entry&&level===1&&!cavity&&o.sill>1.49){
      const centre=o.sill-.207;
      box(C.zinc,socket,x,centre,.189,unit-.037,.086,.078);
      for(const s of sides){
        box(C.copper,s===1?oxide:steel,x,centre+.012*s,.235,unit-.002,.046,.025);
        box(C.zinc,plate,x+s*(.5*unit-.091),centre,.252,.039,.144,.043);
      }
    }
  }
}

function roofUnits(ctx){
  const {e,a,level,align,box,coat:C}=ctx;
  if(a.rise||level>1)return;
  align();
  for(const f of e.details){
    if(f.kind!==25)continue;
    const {x,z,w,d,h,lift:y,roof}=f;
    if(level===0){
      const metal=0x59716d;
      for(const side of sides){
        const v=z+side*(.5*d+.048);
        box(C.zinc,socket,x,y+.203,v,w+.19,.364,.173);
        box(C.zinc,plate,x,y+.358,v,w+.226,.054,.276);
        const count=Math.ceil(w/(f.options.tile===6?1.154:3.565));
        for(let j=0;j<=count;j++){
          const u=x+(.5*w-.044)*(2*j/count-1);
          box(C.zinc,metal,u,y+.5*h,v,.105,h-.043,.127);
        }
      }
      if(!a.wharf)box(C.zinc,socket,x,y+h+roof+.117,z,w+.552,.165,.198);
      for(const arm of sides){
        const theta=Math.atan2(2.*roof,d);
        const span=.5*d+.296,run=span/Math.cos(theta);
        for(const end of sides){
          box(C.zinc,steel,x+end*(.5*w+.269),y+h+roof-.5*span*Math.tan(theta)+.065,
            z+arm*.5*span,.063,.191,run+.084,0,arm*theta);
        }
      }
    }
    if(level===1){
      for(const side of sides){
        const u=x+side*(.5*w+.044);
        box(C.zinc,steel,u,y+.161,z,.231,.214,d+.281);
        box(C.copper,plate,u,y+.246,z,.242,.066,d+.275);
      }
    }
  }
}
export function lightIndustry(ctx){
  const {a,e}=ctx;
  if(a.wharf&&a.use!==3)roofUnits(ctx);
  if(a.use!==3||a.h<5.2||a.kind===3)return;
  const style=a.id===140?0:a.id===6590?1:a.id===2167?3:a.id===993?4:(a.id*17+6)%6;
  for(const f of e.facades)factoryWall(ctx,f,style);
  roofUnits(ctx);
}
