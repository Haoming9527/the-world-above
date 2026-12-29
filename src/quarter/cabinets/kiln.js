import {half,tau,side,ink,wood,glaze,paint,lime,oak,ash,ebony,walnut,ivory,black,brass} from './bench.js';
import {casework,wall,riser,plinth,slip,tag} from './joinery.js';

const shino=0xd4c5a7,iron=0x48281c,ashGreen=0x466d60,soda=0x305278;
const tones=[0x674336,0x3b291d,0xa76b3c,0xc99161,0xe0cfad,0x8a8d6e,0x4a6e53,0x20685e,0x435e69,0x223c5f,0x403841,0x2f3435];
function coat(c){return paint(c,.209,0,8)}
function bowl(d,x,y,z,r,h,c){
  const {turn}=d;
  const path=[[0,0],[.459,0],[.466,.108],[.479,.152],[.651,.251],[.793,.384],
    [.912,.571],[.971,.762],[1,.947],[.996,.985],[.971,1],[.94,.969],
    [.902,.722],[.823,.562],[.696,.411],[.499,.291],[.352,.239],[.19,.214],[0,.2]];
  turn(coat(c),x,y,z,path.map(([u,v])=>[r*u,h*v]),27,1,(a,v)=>1+.007*Math.sin(3*a+7*v)+.003*Math.sin(8*a));
  turn(lime(0x945033),x,y,z,[[r*.462,0],[r*.47,.067*h],[r*.48,.109*h]],25);
}
function vessel(d,x,y,z,r,h,c){
  const path=[[0,0],[.565,0],[.646,.025],[.689,.08],[.772,.234],[.914,.447],
    [.987,.597],[1,.667],[.975,.715],[.899,.761],[.571,.83],[.376,.869],[.271,.914],
    [.273,.963],[.337,.982],[.334,.999],[.269,1],[.221,.953],
    [.219,.903],[.329,.862],[.542,.802],[.815,.741],[.896,.627],[0,.417]];
  d.turn(coat(c),x,y,z,path.map(([a,b])=>[r*a,h*b]),36,1,
    (a,t)=>1+.006*Math.cos(3*a+13*t)+.003*Math.cos(7*a+.68*t));
}
function teapot(d,x,y,z){
  const {at,turn,tube,peg,cyl,ell}=d;
  const c=coat(ashGreen);
  at(x,y,z,.094,()=>{
    turn(c,0,0,0,[[0,0],[.077,0],[.089,.013],[.112,.026],[.13,.059],
      [.136,.094],[.134,.137],[.121,.165],[.092,.193],[.083,.199],
      [.083,.213],[.075,.213],[.068,.2],[0,.196]],42);
    turn(c,0,0,0,[[0,.208],[.084,.212],[.089,.219],[.081,.225],[.056,.232],[.031,.235],
      [.024,.24],[.019,.247],[.025,.258],[.023,.266],[0,.266]],32);
    // The tubular spout terminates in a cut, dark undercut lip.
    at(-.099,.082,0,[0,0,.741],()=>{
      turn(c,0,0,0,[[.046,0],[.043,.04],[.032,.074],[.021,.12],[.019,.165],
        [.022,.191],[.021,.196],[.014,.197],[.013,.169],[.014,.121],[.021,.063],[0,.043]],17);
    });
    for(const s of side){
      tube(c,[[s*.113,.156,0],[s*.142,.185,0],[s*.116,.218,0],[s*.087,.187,0]],.0061,8,18);
      peg(0x544336,[s*.123,.193,.002],[s*.13,.224,.008],.0051);
    }
    tube(ash,[[-.126,.211,.006],[-.148,.289,0],[-.114,.388,-.007],[-.011,.427,-.012],[.107,.389,-.008],[.143,.295,0],[.124,.209,.008]],.013,10,32);
    for(let i=-6;i<=6;i++){
      const x=i*.012;
      at(x,.425-.021*(i/6)**2,-.01,[0,0,-i*.092],()=>peg(0x754129,[-.004,0,0],[.004,0,0],.016,9));
    }
  });
}
function plate(d,x,y,z,r){
  const {at,turn,v,count,index,use}=d;
  at(x,y,z,[half,0,0],()=>{
    turn(iron,0,0,0,[[0,0],[r*.469,0],[r*.498,.027],[r*.689,.043],[r*.954,.101],[r,.128],
      [r,.135],[r*.974,.142],[r*.949,.141],[r*.934,.112],[r*.64,.052],[0,.031]],48);
  });
  // A painted slip rising up the curved lip. Its geometric normals carry
  // the continuous reflection of the case lighting.
  const n=48,rows=11,mid=count(),size=r*.972;
  use({...ink(8),rough:.22});
  v(x,y,z+.057,0,0,1,.5,.5);
  for(let j=1;j<=rows;j++)for(let i=0;i<n;i++){
    const t=j/rows,a=i*tau/n,u=t*Math.cos(a),q=t*Math.sin(a);
    const k=count(),b=i<n-1?k+1:k-n+1;
    const h=.058+.083*t**4,grad=.332*t**2/size;
    v(x+size*u,y+size*q,z+h,-u*grad,-q*grad,1,.5+.5*u,.5+.5*q);
    if(j===1)index.push(mid,k,b);
    else index.push(k-n,k,b,k-n,b,b-n);
  }
  for(const s of side){
    const u=x+s*r*.491,v=y-r*.848;
    d.peg(black,[u,v,z],[u,v,z+.154],.011);
    d.peg(brass,[u,v,z+.154],[u-s*.011,v+.039,z+.154],.013);
  }
  d.peg(brass,[x,y+r*.991,z],[x,y+r*.991,z+.147],.009);
}
function tile(d,x,y,z,c,i){
  const {at,panel,box,peg,v,use,count,index,rand}=d;
  peg(brass,[x,y+.16,wall],[x,y+.16,z+.021],.008);
  at(x,y,z,[.02,0,rand(-.064,.066)],()=>{
    box(lime(0xcd9b70),0,0,0,.145,.297,.014,.081);
    box(lime(0xbd9867),0,.145,0,.059,.049,.016);
    use(coat(c));
    const n=14;
    for(let j=0;j<4;j++)for(let a=0;a<=n;a++){
      const u=a/n,q=count();
      const base=-.058-.023*Math.sin(Math.PI*(u+(i*.157)))**3-.048*Math.exp(-124*(u-.72)**2);
      v((u-.5)*.145,base+(.135-base)*j/3,.0108+.0029*Math.cos(8*u+i),
        .091*Math.sin(8*u+i),j===0?-.33:.04,1,u*.145,j*.08);
      if(a<n&&j<3)index.push(q,q+1,q+n+2,q,q+n+2,q+n+1);
    }
  });
}
export function clay(d){
  const base=.533;
  const {at,box,peg,rand}=d;
  casework(d,base,lime(0xcdc1ae),wood(0x795034),ash,3);
  plate(d,-.799,1.749,wall,.419);
  for(let j=0;j<2;j++)for(let i=0;i<6;i++)
    tile(d,.104+i*.217,1.527+j*.423,wall+.037,tones[j*6+i],i+6*j);
  slip(d,60,.633,1.193,wall,.417,.11,walnut);
  const stage=lime(0xaca898);
  plinth(d,stage,.491,base,-.872,1.609,.189,.459);
  plinth(d,stage,-.786,base,-.881,.779,.328,.424);
  teapot(d,-.763,base+.328,-.837);
  vessel(d,1.064,base+.189,-.857,.139,.513,soda);
  vessel(d,.737,base+.189,-.858,.12,.371,shino);
  bowl(d,.241,base+.189,-.836,.173,.181,iron);
  for(let i=0;i<3;i++)bowl(d,-.077,base+.189+.059*i,-.814,.104,.115,tones[9-i]);
  for(let i=0;i<3;i++)bowl(d,-1.155+i*.217,base,-.532,.084,.074,tones[2*i+1]);
  for(let i=0;i<2;i++)bowl(d,.518+i*.273,base,-.493,.109,.071,i?soda:ashGreen);
  tag(d,61,-.361,base,-.436,.281,.138,.094);
  tag(d,62,1.167,base,-.457,.276,.115,.091);
}
