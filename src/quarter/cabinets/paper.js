import {tau,half,side,oak,ash,walnut,ebony,brass,silver,black,ivory,tin,lime,ink,wood,glaze,cloth,paint} from './bench.js';
import {casework,wall,plinth,riser,shelf,ledger,paperRoll,picture,tag,slip} from './joinery.js';
import {scales} from './horology.js';

const red=wood(0x783c2f),blue=wood(0x253f53),inkstone=glaze(0x302e28);
const dye=[0x152d31,0x14475d,0x1c507e,0x2c7381,0x165554,0x426d43,0x828139,0xa06f33,
  0xbd7942,0xa34723,0x852d28,0x66232d,0x682440,0x523659,0x43334a,0x35313f];
function well(d,x,y,z,k,size){
  const r=.04*size;
  const h=.098*size;
  d.turn(glaze(dye[k],.124),x,y,z,[[0,0],[r*.731,0],[r,.009],[r,.626*h],
    [r*.926,.681*h],[r*.538,.773*h],[r*.514,.837*h],[r*.552,.872*h],[0,.882*h]],18);
  d.cyl(black,x,y+h*.801,z,r*.56,h*.217,12);
  d.cyl(brass,x,y+h*.821,z,r*.584,h*.042,12);
  d.band(45+k%4,x,y+.359*h,z,r+.00044,h*.377);
}
function stock(d,x,y,z,w,m,c){
  const {at,box,rand}=d;
  let v=y;
  for(let i=0;i<m;i++){
    const h=rand(.012,.029);
    at(x+rand(-.013,.013),v,z+rand(-.012,.012),rand(-.028,.023),()=>{
      box(c,0,h*.5,0,w,h,.258,.14);
      box(0xbca488,0,h*.374,.1292,w-.003,.0012,.0005);
    });
    v+=h;
  }
}
function brush(d,x,y,z,k){
  const {at,turn,cyl,peg,rand}=d;
  const length=rand(.341,.47);
  at(x,y,z,[rand(-.14,.139),rand(-.107,.147),rand(-.24,.34)],()=>{
    const r=rand(.005,.011);
    cyl(k%2?oak:ebony,0,0,0,r,length-.074,10,r*.84);
    cyl(k%2?brass:silver,0,length-.096,0,r,.041,10);
    turn(cloth(k%2?0x493021:0xab8050),0,length-.056,0,
      [[r,0],[r*1.381,.019],[r*1.187,.031],[r*.65,.042],[0,.056]],9);
  });
}
function scroll(d,x,y,z){
  const {at,box,peg,turn,tube,panel}=d;
  const w=.784,h=1.18;
  for(const s of side){
    const v=y+s*h*.5;
    peg(inkstone,[x-w*.5-.065,v,z],[x+w*.5+.065,v,z],.018,14);
    peg(ash,[x-w*.5-.016,v,z],[x+w*.5+.016,v,z],.021,14);
    peg(brass,[x+s*.227,v,z],[x+s*.227,v,wall],.007,8);
  }
  box(cloth(0xac9e76),x,y,z+.009,w-.007,h,.011,.083);
  panel(ink(4),x,y,z+.015,w-.087,h-.149,.054);
  tube(0x543628,[[x-.357,y+h/2,z],[x,y+h/2+.085,wall+.028],[x+.357,y+h/2,z]],.0029,5,8);
  peg(brass,[x,y+h/2+.085,wall],[x,y+h/2+.085,wall+.032],.01);
}
export function inks(d){
  const {at,box,cyl,turn,panel,rand}=d;
  const base=.627;
  casework(d,base,lime(0xdbd3b9),ebony,ash,3);
  scroll(d,.779,1.524,-1.113);
  // The swatch bar belongs to the working counter. Trial colours are
  // kept in their pipettes above the equivalent numbered glass wells.
  const origin=-.555;
  for(let i=0;i<16;i++){
    const x=origin+(i-7.5)*.098;
    box(ivory,x,1.977,wall+.02,.081,.371,.021,.092);
    box(lime(dye[i]),x,1.966,wall+.032,.058,.253,.003,.056);
    box(lime(dye[i]),x,1.823,wall+.032,.04,.008,.003);
    cyl(glaze(dye[i],.138),x,1.616,-1.043,.014,.241,10);
    cyl(0xdee1bd,x,1.845,-1.043,.019,.049,10);
    d.ell(black,x,1.911,-1.043,.017,.034,.017,9,5);
    d.peg(black,[x,1.587,-1.043],[x,1.617,-1.043],.0025,6,.009);
  }
  shelf(d,origin,1.587,1.608,.217,ebony,true);
  // Shallow plan storage with paper in five weights. The rear corners
  // stop each stack short of the rough wall.
  for(const x of [-1.338,-.78,-.219,.25])box(ash,x,1.23,-1.015,.024,.674,.328,.084);
  for(let i=0;i<4;i++){
    const v=.926+i*.171;
    box(oak,origin,v-.011,-1.015,1.629,.022,.328,{top:.041,other:.092});
    for(let j=0;j<3;j++){
      if(j===1&&i===2||i===3&&j===0)continue;
      stock(d,[-1.063,-.499,.016][j],v,-.987,j===2?.377:.448,
        [4,5,3,4][(i+j)%4],[0xf3e6cb,0xc4ad84,0xe4dfc7,0xbaccbe][(i+j)%4]);
    }
  }
  plinth(d,ebony,-.598,base,-.765,1.438,.103,.171);
  for(let i=0;i<12;i++){
    well(d,-1.237+i*.118,base+.103,-.742+rand(-.013,.014),i,1.086);
    if(i===1||i===3||i===11)continue;
    well(d,-1.237+i*.118,base,-.544+rand(-.035,.036),15-i,1);
  }
  const c=.816;
  turn(glaze(0x39635a),c,base,-.786,[[0,0],[.072,0],[.081,.014],[.099,.187],
    [.098,.203],[.091,.207],[.085,.202],[.073,.019],[0,.019]],26);
  for(let i=0;i<12;i++)brush(d,c+rand(-.029,.029),base+.019,-.791+rand(-.042,.039),i);
  for(let i=0;i<4;i++)paperRoll(d,1.153+.134*(i%2),base,-.775-Math.floor(i/2)*.162,
    .058,.569+.077*i,i%2?ivory:0xc9b899);
  ledger(d,blue,.459,base,-.616,.423,.039,.315,-.114);
  ledger(d,red,.463,base+.039,-.62,.377,.031,.269,.126);
  tag(d,49,-1.142,base,-.366,.29,.131,-.098);
  tag(d,48,.974,base,-.436,.24,.119,.169);
}
function mail(d,x,y,z,w,k){
  const {at,box,panel,rand}=d;
  at(x,y,z,[rand(-.376,-.144),0,rand(-.073,.049)],()=>{
    const h=w*.61;
    box(ivory,0,h/2,0,w,h,.006);
    panel(ink(k),0,h/2,.0034,w-.004,h-.002,w*.25);
  });
}
function parcel(d,x,y,z,w,h,s,rot,key){
  const {at,box,tube,panel,peg}=d;
  at(x,y,z,rot,()=>{
    const c=key%2?lime(0xa8794d):lime(0xc59b64);
    box(c,0,h*.5,0,w,h,s,.082);
    box(c,0,h-.002,0,w-.001,.005,.079);
    for(const side of [-1,1]){
      box(0x634f30,-w*.157,h*.5,side*(s+.002)*.5,.005,h,.004);
      box(0x634f30,side*(w+.001)*.5,h*.5,s*.078,.004,h,.005);
    }
    box(0x71512b,-w*.157,h+.003,0,.005,.004,s+.007);
    box(0x71512b,0,h+.003,s*.078,w+.006,.004,.005);
    panel(ink(key),w*.191,h*.521,s*.5+.001,
      Math.min(w*.48,.22),Math.min(h*.733,.116),.068);
    for(const a of [-1,1])tube(0x6b4c2e,[
      [-w*.157,h+.008,s*.078],[-w*.157+a*.021,h+.028,s*.073],
      [-w*.157+a*.057,h+.019,s*.064],[-w*.157+a*.047,h+.009,s*.112],
      [-w*.151,h+.009,s*.088]],.0024,6,9);
  });
}
export function mailroom(d){
  const {at,box,panel,peg,cyl,rand}=d;
  const base=.677;
  casework(d,base,lime(0x677878),blue,oak,1);
  const left=-1.392,w=.312,step=.224,n=6;
  const start=1.074;
  // The slots face the lane. Each removable plate marks the end of a
  // delivery round. Unfilled cubbies expose the deep felt lining.
  box(ebony,left+n*w/2,start+.486,wall+.022,n*w+.046,1.025,.044,.068);
  for(let j=0;j<5;j++){
    const y=start+j*step;
    box(oak,left+n*w/2,y-.012,-.972,n*w+.04,.024,.397,{top:.043,other:.096});
    if(j===4)continue;
    for(let i=0;i<n;i++){
      const x=left+(i+.5)*w;
      const route=j*6+i;
      slip(d,[69+route%12,Math.floor(route/12)],x,y+.005,-.771,.106,.036);
      if(rand()<.43)continue;
      if(rand()<.36){
        for(let k=0;k<4;k++)box(k%3?ivory:0xc9a472,x,y+.014+k*.026,-.932,.237,.022,.182,.089);
      }else{
        const count=Math.floor(rand(1,5));
        for(let k=0;k<count;k++)mail(d,x+rand(-.017,.018),y+.013,-1.045+k*.05,.229,
          route===0?53:route===13?52:route===23?51:81+(i+j+k)%3);
      }
    }
  }
  for(let i=0;i<=n;i++)box(walnut,left+i*w,start+.438,-.977,.023,.927,.397,.115);
  box(walnut,left+n*w/2,start+.906,-.966,n*w+.096,.045,.438,.109);
  picture(d,5,.952,1.578,.702,.992,red);
  // The broad counter catches the first sacks in the morning.
  const z=-.717;
  scales(d,.962,base,-.749,paint(0x394f50,.243,.193));
  parcel(d,-1.026,base,z,.582,.195,.309,.117,51);
  parcel(d,-1.092,base+.201,z,.419,.161,.263,-.048,53);
  parcel(d,-.384,base,-.682,.491,.18,.21,-.035,52);
  for(let i=0;i<5;i++){
    at(.148+rand(-.018,.012),base+i*.029,-.711,rand(-.118,.109),()=>{
      box(i%2?ivory:0xdbbe93,0,.014,0,.317,.027,.236);
      box(0x765332,.061,.013,0,.012,.032,.242);
    });
  }
  const u=.501;
  box(black,u,base+.019,-.593,.094,.039,.068);
  cyl(brass,u,base+.037,-.593,.017,.044);
  d.ell(ebony,u,base+.092,-.593,.028,.037,.027,12,7);
  tag(d,54,-.387,base,-.416,.3,.139,-.056);
  tag(d,55,.917,base,-.457,.308,.145,.013);
}
