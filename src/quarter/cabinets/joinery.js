import {half,side,oak,ash,ebony,walnut,brass,black,pitch,ivory,ink,wood,lime,paint} from './bench.js';

// The loose fittings live on a standard 3.12 m slide-out tray. Shops
// below the colonnade and under exterior awnings use the same ferrules.
export const wall=-1.185,span=3.12,ceiling=2.43;
export function casework(d,height,bg,stain=oak,top=stain,style=0){
  const {panel,box,at,strip,rand}=d;
  const tall=ceiling-height;

  for(const s of side){
    at(s*span/2,height+tall/2,(wall-.21)*.5,-s*half,()=>panel(style===3?bg:stain,0,0,0,-wall-.21,tall,.073));
    box(stain,s*(span/2-.019),height+tall/2,wall+.019,.037,tall,.037,.194);
    box(stain,s*(span/2-.016),height+tall/2,-.246,.032,tall,.074,.126);
  }
  // Finish 10, 11 or 12 specifies a flush butt joint at a 10, 18
  // or 6-board pitch. The continuous face accepts subpixel filtering.
  const backing=style===3?bg:{...bg,kind:10+style};
  panel(backing,0,height+tall/2,wall,span,tall,.052);
  at(0,ceiling,(wall-.22)*.5,[half,0,0],()=>panel(stain,0,0,0,span,-wall-.22,.12,true));
  strip(0,ceiling-.028,-.391,span-.294,.64);
  for(const s of side){
    strip(s*1.505,1.394,-.276,-1.632,.041);
    box(stain,s*1.513,ceiling/2,-.224,.091,ceiling,.023,.089);
    box(brass,s*1.476,ceiling/2,-.211,.006,ceiling-.064,.0024,.17);
  }
  box(ebony,0,ceiling-.047,-.274,span,.096,.029);
  // Downstand, rebated tongue and a worn front nosing.
  box(ebony,0,.064,-.328,span,.128,.098,.18);
  box(ebony,0,height/2,-.384,span,height-.008,.009);
  const body=height-.172,n=style===1?9:style===2?4:6;
  if(body>.01)for(let i=0;i<n;i++){
    const x=span*((i+.5)/n-.5);
    box(stain,x,.122+body/2,-.337,span/n-.003,body,.044,.145);
  }
  const z0=-.268,z=(wall+z0)/2;
  at(0,height,z,[-half,0,0],()=>panel(top,0,0,0,span,z0-wall,.024,true));
  box(stain,0,height-.025,z0-.027,span,.049,.054,.094);
  box(top,0,height-.008,z0+.0008,span,.014,.004,.161);
  for(const s of side)box(brass,s*(span/2-.056),height-.023,z0+.001,.007,.031,.003);
}
export function shelf(d,x,y,w,depth=.283,stain=ash,lit=false){
  const {box,peg,strip}=d;
  const z=wall+depth;
  box(stain,x,y-.017,wall+depth/2,w,.034,depth,{top:.018,other:.073});
  box(stain,x,y-.018,z+.004,w+.004,.036,.008,.124);
  for(const s of side){
    const u=x+s*(w*.5-Math.min(.11,w*.21));
    box(black,u,y-.092,wall+.021,.026,.156,.016);
    box(black,u,y-.041,wall+depth*.377,.023,.017,.724*depth,.09);
    peg(black,[u,y-.159,wall+.02],[u,y-.046,wall+.628*depth],.007);
  }
  if(lit)strip(x,y-.059,z-.051,w-.054,.119);
}
export function plinth(d,m,x,y,z,w,h,l){
  d.box(m,x,y+h*.5,z,w,h,l,{top:.019,other:.073});
  d.box(m,x,y+h-.005,z+l/2,w-.006,.009,.004);
}
export function riser(d,x,y,z,w,h,depth,stain=walnut){
  const {box}=d;
  box(stain,x,y+h-.016,z,w,.032,depth,{top:.02,other:.067});
  box(stain,x,y+h-.057,z+depth*.5-.03,w-.086,.053,.029,.165);
  for(const s of side){
    const u=x+s*(w/2-.056);
    box(stain,u,y+(h-.032)*.5,z,.033,h-.032,depth-.016,.111);
    box(stain,u,y+h-.073,z+depth*.5-.011,.015,.013,.013);
  }
}
export function tag(d,key,x,y,z,w=.226,h=w*.54,turn=0){
  const {at,box,panel}=d;
  // Free standing tent label. Its ridge is an actual fold, not a decal
  // floating vertically in front of the shelf.
  at(x,y,z,turn,()=>{
    const rise=.335;
    for(const s of side){
      at(0,h*Math.cos(rise)*.5,s*h*Math.sin(rise)*.5,[-rise*s,0,0],()=>{
        box(ivory,0,0,0,w,h,.0018);
        if(s===1)panel(ink(key),0,0,.00105,w-.001,h-.001,w*.24);
      });
    }
  });
}
export function picture(d,key,x,y,w,h,frame=walnut,z=wall){
  const {panel,box,peg}=d;
  box(ebony,x,y,z+.013,w,h,.024,.143);
  panel(ink(key),x,y,z+.026,w-.044,h-.044,.052);
  for(const s of side){
    box(frame,x+s*(w-.021)/2,y,z+.022,.021,h,.044,.119);
    box(frame,x,y+s*(h-.021)/2,z+.022,w-.041,.021,.044,.119);
  }
}
export function slip(d,key,x,y,z,w,h,color=brass){
  d.box(color,x,y,z+.003,w+.017,h+.015,.006);
  d.panel(ink(key),x,y,z+.0065,w,h,.095);
}
export function hook(d,x,y,z=wall,length=.17){
  d.peg(black,[x,y,z],[x,y,z+length],.007,9);
  d.peg(brass,[x,y-.001,z+length-.002],[x,y+.024,z+length+.006],.007,9);
  d.peg(brass,[x,y,z],[x,y,z+.012],.022,16);
}
export function paperRoll(d,x,y,z,r,h,c=ivory){
  const {turn,box,cyl}=d;
  turn(c,x,y,z,[[0,0],[r,0],[r,.025],[r,h*.39],[r,h*.83],[r,h-.011],[r,h],[r*.39,h],[r*.39,h-.114],[0,h-.114]],17);
  d.decal(()=>cyl(0xb09166,x,y+h*.34,z,r+.0009,.035,17));
  d.decal(()=>box(c,x-.002,y+h*.5,z+r,.004,h,.0014));
}
export function ledger(d,m,x,y,z,w,h,l,rot=0){
  const {box,at}=d;
  at(x,y,z,rot,()=>{
    box(ivory,0,h*.5,-.002,w-.008,h-.005,l-.012);
    for(const sign of side)box(m,0,h*.5+sign*(h-.002)*.5,0,w,.003,l,.197);
    box(m,0,h*.5,(l-.008)/2,w,h,.009);
    for(const s of side)box(brass,w*.409*s,h*.5,l/2+.001,.003,h-.008,.0023);
  });
}
