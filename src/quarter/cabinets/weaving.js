import {side,tau,half,ink,paint,lime,cloth,oak,ash,walnut,ebony,brass,black,silver,ivory,wood} from './bench.js';
import {casework,wall,plinth,riser,shelf,tag,hook,ledger,picture} from './joinery.js';
import {disc} from './horology.js';

const blue=wood(0x354962),lacquer=wood(0x6d3525);
const dye=[0x19354d,0x315780,0x547a92,0x849eaa,0xcea596,0xba7562,0xbc5b4c,0x832f35,0x9a5836];
function hank(d,x,y,z,h,colour){
  const {at,rand,peg,tube}=d;
  at(x,y,z,rand(-.297,.371),()=>{
    const lean=rand(-.015,.016),flair=rand(.042,.058);
    const left=rand(-.03,.02),right=rand(.013,.029);
    // Unequal skein lengths and binding pressure are visible at the
    // lower bight. The S hook supports the crest above the rail.
    for(let i=0;i<7;i++){
      const a=tau*i/7,dx=.019*Math.cos(a),dy=.014*Math.cos(a+.91),dz=.022*Math.sin(a);
      const l=h+rand(-.022,.021);
      const path=[
        [0,.018+dy*.677,dz],[-.036+dx*.4,-.043,dz],
        [-.037+dx,-l*.21,dz+.006],[-.029+dx+lean,-l*.39,dz-.002],
        [-.041+dx+left,-l*.75,dz+.009],[-flair+dx+lean,-l+.031,dz],
        [lean,-l+dy,dz],[flair+dx+lean,-l+.033,dz],
        [.041+dx+left,-l*.778,dz-.006],[.037+dx+lean,-l*.524,dz],
        [.033+dx,-l*.239,dz+.006],[.036+dx*.4,-.043,dz]
      ];
      tube(cloth(colour),path,t=>.00644+.00317*Math.abs(Math.sin(tau*t))+.00053*Math.cos(t*29+a),5,45,true);
    }
    // Lashing on each half, and the loose end that identifies the dye.
    for(const s of side){
      const u=s*.037,t=s===-1?-.228*h:-.31*h;
      tube(cloth(0xb99562),[[u-.031,t,-.005],[u,t-.002,-.029],[u+.034,t,0],
        [u+.013,t+.002,.036],[u-.031,t,.019]],.0021,5,11,true);
    }
    tube(cloth(colour),[[.034,-h*.44,.023],[.041,-h*.59,.044],
      [.056,-h*.72,.042],[.067,-h*.921,.055]],.00181,4,11);
  });
}
function bundle(d,x,y,z,col,k){
  const {at,turn,box,panel,rand}=d;
  at(x,y,z,rand(-.075,.072),()=>{
    at(-.104,.043,0,[0,0,-half],()=>{
      const radii=[[0,0],[.029,.006],[.043,.025],[.046,.057],[.039,.083],
        [.04,.133],[.047,.159],[.044,.188],[.031,.204],[0,.211]];
      turn(cloth(col),0,0,0,radii,12,1.34,(a,t)=>1+.062*Math.sin(a*5+17*t));
    });
    box(0xd9cfb5,0,.042,0,.084,.083,.117);
    panel(ink(k),0,.041,.059,.077,.073);
  });
}
function hoop(d,x,y,z,r,k){
  const {at,peg,turn,box,tube}=d;
  at(x,y,z,[half,0,0],()=>{
    turn(ash,0,0,0,[[r-.021,0],[r,0],[r,.035],[r-.021,.035],[r-.021,0]],44);
    turn(oak,0,0,0,[[r-.019,.036],[r-.013,.036],[r-.013,.038],[r-.019,.038]],44);
  });
  disc(d,k,x,y,z+.024,r-.018);
  for(const s of side)box(brass,x+.026*s,y+r+.012,z+.019,.011,.033,.021);
  peg(brass,[x-.046,y+r+.021,z+.021],[x+.046,y+r+.021,z+.021],.005);
  peg(brass,[x-.053,y+r+.021,z+.021],[x-.037,y+r+.021,z+.021],.009,10);
}
function scissors(d,x,y,z){
  const {at,tube,peg,box}=d;
  at(x,y,z,[0,0,-.114],()=>{
    for(const s of side)at(0,0,.003*s,[0,0,.217*s],()=>{
      tube(brass,[[0,.039,0],[-.026,.064,0],[0,.112,0],[.023,.078,0]],.005,7,13,true);
      peg(brass,[0,.042,0],[0,0,0],.006);
      box(silver,0,-.061,0,.014,.138,.004);
      peg(silver,[0,-.125,0],[.003*s,-.156,0],.007,6,.001);
    });
    peg(brass,[0,0,-.009],[0,0,.011],.009,9);
  });
}
export function mending(d){
  const {at,box,peg,tube,rand}=d;
  const base=.537;
  casework(d,base,lime(0xd3c4a9),walnut,ash,3);
  const z=-.821,top=2.145;
  peg(black,[-1.417,top,z],[.614,top,z],.017,15);
  for(const x of [-1.367,.556]){
    peg(brass,[x,top,wall],[x,top,z+.026],.019);
    peg(black,[x,top-.191,wall],[x,top,z-.105],.008);
    box(black,x,top-.066,wall+.016,.064,.281,.032);
  }
  for(let i=0;i<9;i++){
    const x=-1.261+.214*i,hang=top-.081;
    tube(brass,[[x,top-.011,z+.034],[x,top+.025,z],[x,top-.006,z-.029],
      [x,hang+.007,z-.023],[x,hang,z+.023],[x,hang+.027,z+.035]],.0058,6,14);
    hank(d,x,hang,z,rand(.754,1.032),dye[i]);
  }
  hoop(d,1.026,1.548,wall+.017,.362,2);
  hook(d,.915,1.023,wall,.093);
  scissors(d,.931,.917,wall+.077);
  riser(d,-.327,base,-.774,1.844,.233,.339,walnut);
  for(let i=0;i<7;i++){
    const x=-1.087+i*.247;
    const n=[1,2,2,1,2,2,1][i];
    for(let j=0;j<n;j++)bundle(d,x,base+.233+j*.086,-.778,dye[i+j],35+(i+j)%4);
  }
  for(let i=0;i<4;i++)bundle(d,.095-i*.243,base,-.478,dye[7-i],35+i);
  ledger(d,blue,.947,base,-.696,.569,.054,.347,-.119);
  ledger(d,lacquer,.929,base+.054,-.723,.509,.061,.314,.04);
  bundle(d,.966,base+.115,-.715,dye[1],36);
  tag(d,39,-1.071,base,-.477,.346,.18,-.122);
  tag(d,37,.758,base,-.39,.284,.141,.112);
}
function pirn(d,x,y,z,r,h,col){
  const {cyl,turn}=d;
  cyl(ash,x,y,z,r*.619,h,12);
  cyl(oak,x,y,z,r+.009,.012);
  cyl(ash,x,y+h-.012,z,r+.009,.012);
  turn(cloth(col),x,y,z,[[r*.6,.012],[r,.021],[r,h-.021],[r*.704,h-.012]],14);
}
function loom(d,x,y,z){
  const {at,box,peg,cyl,turn,rand,panel}=d;
  at(x,y,z,.058,()=>{
    const span=1.239,dy=.668;
    for(const s of side){
      const u=s*.621;
      box(oak,u,.029,0,.075,.058,.819,.118);
      for(const v of side){
        const t=v*.273;
        box(ash,u,.328,t,.053,.611,.056,.132);
        box(walnut,u,.574,t,.056,.061,.061);
        peg(brass,[u,.574,t-.036],[u,.574,t+.036],.011);
        peg(oak,[u,.051,t],[u,.612,.031*v],.018);
      }
      box(ash,u,.633,0,.065,.082,.774,.109);
      box(ash,u,1.023,-.117,.071,.842,.081,.136);
      box(oak,u,1.391,-.021,.066,.079,.51,.115);
      box(walnut,u,1.005,.055,.047,.852,.052,.172);
      box(black,u,1.405,.054,.074,.044,.064);
      for(const t of [-.299,.286])
        peg(brass,[u-.08,dy,t],[u+.079,dy,t],.015,12);
    }
    for(const t of [.282,-.299]){
      peg(walnut,[-.624,dy,t],[.624,dy,t],.055,18);
      peg(cloth(t<0?0xc9b994:0x3f536d),[-.426,dy,t],[.426,dy,t],.067,24);
    }
    for(const h of [.212,1.363,1.414])box(ash,0,h,-.13,1.289,.052,.058,.137);
    // Foot levers, suspended shafts and reed. The change of shed occurs
    // behind the reed, where alternate warp ends cross.
    for(let i=-2;i<=2;i++)at(.128*i,.095,.005,[-.151,0,0],()=>{
      box(walnut,0,0,0,.084,.037,.661,.136);
      peg(0xbfa676,[0,0,-.047],[0,.361,-.117],.0035,5);
    });
    for(const s of side){
      const t=-.153+s*.044;
      for(const h of [.433,.952])box(oak,0,h+s*.032,t,1.009,.037,.034,.148);
      for(const x0 of [-.463,.463])peg(0xb8a077,[x0,.943+s*.032,t],[x0,1.368,-.127],.004,6);
    }
    for(const h of [.569,.887])box(ash,0,h,.058,1.274,.056,.067,.087);
    for(let i=0;i<=65;i++){
      const u=(i/65-.5)*.85,s=i%2?1:-1;
      const m=cloth(i%9===3?0x8a6a4a:i%12===0?0x193958:0xe1cda2);
      peg(m,[u,dy+.066,-.299],[u,.716+s*.042,-.137],.002,4);
      peg(m,[u,.716+s*.042,-.137],[u,.733,.155],.002,4);
      peg(m,[u,.466+s*.027,-.137],[u,.937+s*.027,-.137],.0015,4);
      peg(black,[u,.571,.061],[u,.881,.061],.0014,4);
    }
    at(0,.735,.211,[-half,0,0],()=>panel(cloth(0x354967),0,0,0,.854,.146,.056));
    // Woven cloth drops over the breast beam and ends in a row of
    // unwoven warp. Printed selvedges continue around both edges.
    at(0,.465,.352,[.032,0,0],()=>panel(ink(10),0,0,0,.85,.457,.052));
    for(let i=0;i<65;i++){
      const u=(i/64-.5)*.844;
      peg(0xc4ae80,[u,.244,.349],[u+rand(-.005,.005),rand(.194,.22),.349],.0021,4,.0014);
    }
    const t=.257;
    box(oak,.117,.755,t,.351,.034,.064);
    for(const s of side)peg(oak,[.117+s*.166,.755,t],[.117+s*.238,.749,t],.027,7,.004);
    peg(blue,[.024,.774,t],[.19,.774,t],.018,11);
  });
}
export function flax(d){
  const base=.352;
  casework(d,base,lime(0x727b7a),blue,walnut,0);
  loom(d,-.46,base,-.717);
  const {at,peg,cyl,box,turn,rand}=d;
  shelf(d,.959,1.841,.876,.282,ash,true);
  shelf(d,.959,1.437,.876,.284,ash,true);
  for(let j=0;j<2;j++)for(let i=0;i<5;i++){
    pirn(d,.634+.16*i,1.437+.404*j,-1.04+rand(-.026,.03),.051,rand(.177,.263),dye[3*j+i]);
  }
  // Bolts on standing cores; the unpinned ends hang to one side.
  for(let i=0;i<4;i++){
    const x=.538+i*.236,y=base,z=-.858+rand(-.073,.107),r=.1,h=rand(.683,.917);
    cyl(oak,x,y,z,.039,h+.043,16);
    turn(cloth(dye[i]),x,y,z,[[.028,0],[r,0],[r,h],[.032,h]],21,1.14);
    box(cloth(dye[i]),x+.061,y+h*.5,z+.099,.071,h,.011,.141);
    cyl(0xbfa277,x,y+.354,z,.115,.067,17);
    d.band(64+i,x,y+.388,z,.116,.057,17);
  }
  tag(d,68,-1.289,base,-.433,.312,.164,-.127);
  tag(d,67,.827,base,-.422,.241,.138,.106);
}
