import {side,tau,half,oak,ash,walnut,ebony,ivory,brass,black,silver,wood,paint,ink,cloth,lime,tin,glaze} from './bench.js';
import {casework,wall,riser,shelf,slip,plinth,picture,tag,hook} from './joinery.js';
import {scales} from './horology.js';

const grey=wood(0x707264),brick=wood(0x894534);
function sack(d,x,y,z,r,h,angle,key,c){
  const {at,box,peg,tube,turn,rand,panel}=d;
  at(x,y,z,angle,()=>{
    const pattern=rand(-.74,.87);
    const fold=(a,t)=>{
      const v=t/h;
      const plane=(Math.abs(Math.sin(a))**5+Math.abs(Math.cos(a))**5)**(-.2);
      const crease=.017*Math.sin(9*a+10*v)+.025*Math.sin(6*a-9*v+pattern);
      return plane*(1+crease*(.23+1.81*Math.abs(v-.38))+.013*Math.cos(23*a+3*v));
    };
    const p=[[0,0],[.771,0],[.814,.053],[.859,.152],[.893,.317],[.938,.519],[.919,.632],[.968,.785],
      [.957,.813],[.991,.827],[1,.857],[1,.941],[.967,.965],[.873,.974],[0,.977]];
    turn(cloth(c),0,0,0,p.map(([a,b])=>[a*r,b*h]),42,.66,fold);
    // A pressed-in gusset and double-rolled mouth, secured by a strap.
    for(const s of side){
      tube(cloth(0xb69563),[[s*r*.767,.039*h,.437*r],[s*r*.872,h*.388,.397*r],
        [s*r*.873,h*.657,.441*r],[s*r*.923,.841*h,.486*r]],.0026,5,6);
    }
    const z1=r*.663;
    tube(cloth(0x765439),[[0,h*.876,-z1],[.017,h*.998,-.432*r],[.013,h,.348*r],
      [0,h*.952,z1],[0,h*.794,z1*.992]],.008,6,10);
    peg(brass,[0,h*.797,.97*z1],[0,h*.797,1.015*z1],.013,8);
    // Printed directly on the bag. Follow the actual gusset pattern so
    // the lettering bends through each wrinkle without floating.
    d.use(ink(key));
    for(let j=3;j<=6;j++)for(let i=-4;i<=4;i++){
      const a=tau*i/42,u=Math.sin(a),v=Math.cos(a),[k,t]=p[j];
      const rad=k*r*fold(a<0?a+tau:a,h*t),q=d.count();
      d.v(u*rad,t*h,.66*v*rad+.00092,u*u*u,-.087,1,.5+i/8,(t-.152)/.48);
      if(i<4&&j<6)d.index.push(q,q+1,q+10,q,q+10,q+9);
    }
  });
}
function cone(d,x,y,z,tag,color,fill){
  const {at,cyl,turn,panel,peg,box,rand}=d;
  at(x,y,z,0,()=>{
    const body=paint(0xded7ba,.34,.25);
    turn(body,0,0,0,[[0,0],[.021,0],[.025,.031],[.031,.096],[.045,.116],[.117,.197],[.128,.213],
      [.134,.238],[.134,.801],[.132,.824],[.105,.855],[0,.856]],28);
    for(const v of [.224,.781])cyl(black,0,v,0,.138,.017,24);
    cyl(brass,0,.794,0,.138,.006,24);
    cyl(black,0,.844,0,.124,.024,24);
    cyl(oak,0,.861,0,.117,.018);
    cyl(brass,0,.877,0,.026,.017);
    // A long smoked inspection window and an actuating lever.
    box(black,0,.511,.134,.108,.5,.009);
    box(glaze(0x373d37),0,.511,.14,.093,.478,.006);
    box(paint(color,.344,.04,7),0,.274+fill/2,.145,.087,fill,.003,.047);
    for(let j=0;j<7;j++)box(ivory,-.034,.306+j*.062,.147,.019,.002,.001);
    for(const s of side)peg(brass,[s*.054,.074,0],[s*.054,.054,.133],.006,8);
    peg(walnut,[-.063,.054,.133],[.063,.054,.133],.0115,12);
    peg(black,[-.066,.073,0],[.066,.073,0],.011,10);
    slip(d,tag,0,.449,.146,.166,.102,black);
    for(const h of [.241,.756])peg(black,[0,h,-.12],[0,h,-.289],.026,8);
  });
}
function scoop(d,x,y,z,size){
  const {at,turn,tube,box,peg}=d;
  at(x,y,z,[.063,0,.083],()=>{
    const h=.262*size;
    turn(silver,0,0,0,[[0,0],[.057,0],[.071,.031],[.081,h*.39],[.081,h*.781],[.076,h],
      [.071,h],[.071,h*.844],[.068,.047],[0,.039]],17,.52);
    peg(brass,[0,h,0],[0,h+.12,0],.009);
    peg(walnut,[0,h+.047,0],[0,h+.194,0],.016,12,.021);
    tube(brass,[[-.009,h+.19,0],[-.013,h+.217,0],[0,h+.232,0],[.016,h+.218,0],[.008,h+.19,0]],.003,6,10);
  });
}
export function salt(d){
  const {at,box,cyl,peg,rand}=d;
  const base=.643;
  casework(d,base,lime(0x496868),grey,ash,2);
  picture(d,1,.924,1.597,.642,.884,oak);
  const materials=[0xbc793b,0xdab57c,0x8f8c4b,0x935b3f];
  for(let i=0;i<4;i++){
    const x=-1.199+i*.367;
    cone(d,x,1.236,-.896,30+i,materials[i],[.364,.251,.406,.209][i]);
  }
  shelf(d,-.641,.884,1.555,.322,oak);
  for(const k of [0,1]){
    const x=.239+k*.171,s=.851-k*.21;
    hook(d,x,1.874,wall,.167);
    scoop(d,x+.05,1.874-.224-.262*s,wall+.106,s);
  }
  for(let i=0;i<7;i++)if(i!==2&&i!==3){
    const x=-1.234+i*.19,z=-1.007+rand(-.019,.017);
    d.turn(glaze(0x557069),x,.884,z,[[0,0],[.063,0],[.07,.012],[.067,.116],[.055,.132],[.055,.157],[0,.16]],18);
    cyl(ash,x,1.035,z,.058,.021,16);
    d.band(30+i%4,x,.947,z,.0701,.068);
  }
  scales(d,.73,base,-.741,paint(0xb53f25,.383,.09));
  for(const [x,z,r,h,a,k,c] of [
    [-1.09,-.583,.192,.389,.24,32,0xaa7b47],[-.555,-.58,.166,.303,-.102,31,0xd6ac71],
    [-.149,-.581,.158,.356,-.205,30,0xc59b62],[1.154,-.715,.161,.286,-.209,33,0xb88c51]])
    sack(d,x,base,z,r,h,a,k,c);
  tag(d,34,.271,base,-.401,.286,.138,.04);
  tag(d,31,-.779,base,-.391,.197,.114,.02);
}

function millstone(d,x,y,z){
  const {at,turn,box,peg}=d;
  const r=.334,stone=lime(0xb6a589);
  at(x,y,z,[half,0,0],()=>{
    turn(stone,0,-.068,0,[[.077,0],[r-.011,0],[r,.009],[r,.129],[r-.008,.136],
      [.274,.136],[.174,.136],[.083,.136],[.076,.128],[.076,.014],[.077,0]],57);
    turn(tin(0x58463a),0,-.008,0,[[r,.0],[r+.004,.001],[r+.004,.021],[r,.022]],56);
  });
  // Eight dressed segments. Furrows run parallel to the leading edge
  // of each sector, shortening towards its trailing edge.
  for(let i=0;i<8;i++)d.decal(()=>at(x,y,z+.068,[0,0,i*tau/8],()=>{
    for(let j=0;j<4;j++){
      const u=.008+j*.048,lo=Math.max(.088,u+.015),hi=Math.sqrt((r-.013)**2-u*u);
      box(0x695c4e,u,(lo+hi)/2,.00031,.012,hi-lo,.00061);
      box(0xd3c1a4,u+.006,(lo+hi)/2,.00039,.003,hi-lo,.00081);
      for(let k=1;k<5;k++)box(0x90826c,u+.007*k,(lo+hi)/2,.0003,.00123,hi-lo-.034,.0006);
    }
  }));
  for(const s of side){
    box(ebony,x+s*.138,y-r-.001,z,.15,.068,.221,.084);
    peg(brass,[x+s*.152,y-r+.023,z+.102],[x+s*.143,y-r+.1,z+.091],.009);
  }
}
function barley(d,x,y,z){
  const {at,rand,peg,ell,turn,choose}=d;
  const stalks=[0xba8938,0xc9a052,0xcd9740,0xe8bd6d,0xce994f];
  for(let j=0;j<33;j++){
    const a=tau*rand(),r=rand(.01,.091),s=Math.sin(a),c=Math.cos(a);
    const h=rand(.67,.979),bend=r*3.309;
    const lower=[x+1.62*r*s,y,z+1.428*r*c],mid=[x+r*s*.664,y+.303,z+r*c*.664];
    const tip=[x+bend*s,y+h,z+.744*bend*c],tone=choose(stalks);
    peg(tone,lower,mid,.0032,5);
    peg(tone,mid,tip,.0032,5,.0021);
    at(...tip,[.22*c,0,-s*bend*1.561],()=>{
      peg(tone,[0,-.009,0],[0,.201,0],.002,5,.0007);
      for(let i=0;i<10;i++){
        const sign=i%2?1:-1,v=i*.012;
        at(sign*.008,v,0,[0,0,-sign*.476],()=>{
          ell(tone,0,0,0,.007,.017,.008,6,3);
          peg(tone,[0,.013,0],[0,.082,0],.001,4,.0002);
        });
      }
    });
  }
  for(const h of [.283,.306,.327])
    turn(cloth(0x7f633e),x,y+h,z,[[.063,0],[.063,.014]],20);
}
export function mill(d){
  const base=.469;
  casework(d,base,lime(0x773c33),brick,oak,1);
  picture(d,3,-.111,1.706,.829,1.112,ash);
  plinth(d,lime(0x998976),.887,base,-.818,1.01,.342,.472);
  millstone(d,.887,base+.711,-.791);
  barley(d,-1.018,base,-.862);
  for(const [x,z,r,h,a,k,c] of [
    [-.442,-.852,.231,.471,-.179,40,0xcb9d60],[.059,-.813,.209,.432,.049,41,0xdec28d],
    [-1.085,-.466,.164,.314,.094,42,0xc6a165],[-.68,-.488,.172,.39,-.117,40,0xd2a970],
    [.269,-.492,.187,.363,.186,41,0xdcc991],[1.183,-.457,.123,.247,-.196,42,0xc29559]])
    sack(d,x,base,z,r,h,a,k,c);
  tag(d,43,-.217,base,-.421,.319,.172,.046);
  tag(d,44,.713,base,-.422,.241,.124,.203);
}
