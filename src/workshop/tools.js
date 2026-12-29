import {group} from '../base/form.js';
import {B,C,R,P,Q,W,art,plate,lathe,H,AX,AZ,move,signs} from './supply.js';

function hook(g,p,x,y,z=.036){
  const rx=Math.round(x/.025)*.025,ry=Math.round(y/.025)*.025;
  C(g,p.iron,[rx,ry,.002],.006,.004,10,AZ);
  if(Math.abs(x-rx)+Math.abs(y-ry)>.0001){
    P(g,p.nickel,[rx,ry,.002],[x,y,.013],.003,7);
  }
  P(g,p.nickel,[x,y,.003],[x,y,z],.003,7);
  P(g,p.nickel,[x,y,z],[x,y+.009,z+.003],.003,7);
}

function combination(g,p,x,y,size,angle=0){
  const r=.003+size*.54,t=.004+size*.21,mouth=size*.5;
  const length=size*10+.062;
  hook(g,p,x,y,.032);
  const tool=group(g,'Combination spanner',[x,y-(r-t*.69-.003),.022]);
  tool.rotation.z=angle;
  lathe(tool,p.steel,[0,0,0],
    [[r-t*.69,-t*.5],[r+t*.36,-t*.5],[r+t*.51,-t*.28],[r+t*.51,t*.36],
      [r+t*.26,t*.5],[r-t*.69,t*.5],[r-t*.69,-t*.5]],14,AZ);
  B(tool,p.nickel,[0,-length*.47,0],[r*1.32,length*.91,t*.73]);
  B(tool,p.iron,[0,-length*.46,t*.369],[r*.84,length*.68,t*.11]);
  B(tool,p.steel,[0,-length*.46,t*.432],[r*.57,length*.63,t*.081]);
  const wrench=[[-.61*r,1.52*r],[-1.46*r,.63*r],[-1.53*r,-.25*r],
    [-1.04*r,-1.33*r],[-mouth,-1.33*r],[-mouth,.18*r],
    [-mouth*.61,.48*r],[mouth*.77,.48*r],[mouth,.18*r],[mouth,-.78*r],
    [1.04*r,-.75*r],[1.47*r,-.25*r],[1.51*r,.392*r],[.61*r,1.52*r]];
  plate(tool,p.steel,[0,-length,0],wrench,t,[0,0,-.192]);
}

function pincers(g,p,x,y,handles,nose=.045,sweep=.036){
  for(const s of signs)hook(g,p,x+s*.025,y,.039);
  const k=group(g,'Cable pliers',[x,y+.05,.026]);
  for(const s of signs){
    const z=s*.0023;
    const branch=[[s*.003,.011,z],[s*-.015,-.019,z],[s*-.026,-.038,z],
      [s*-.031,-.078,z],[s*-sweep,-.129,z]];
    W(k,p.steel,branch,.0062,6,8);
    W(k,handles,branch.slice(2),.0105,8,8);
    P(k,p.ink,branch[2],move(branch[2],s*-.002,-.011),.0117,8,.0108);
    P(k,p.ink,branch[4],move(branch[4],s*.001,.011),.0112,8,.0106);
    const cheek=[[s*.011,-.011],[s*.014,.018],[s*.004,nose],
      [s*.0005,nose],[s*.0005,.021],[s*-.005,.014],[s*-.012,.012]];
    plate(k,p.iron,[0,0,z],cheek,.0056);
  }
  C(k,p.dark,[0,0,0],.014,.019,14,AZ);
  C(k,p.nickel,[0,0,.010],.009,.004,10,AZ);
  C(k,p.dark,[0,0,.012],.003,.001,6,AZ);
}

function softHammer(g,p,x,y,l=.282){
  const tool=group(g,'Dead blow mallet',[x,y,.027]);
  for(const s of signs)hook(g,p,x+s*.025,y,.057);
  C(tool,p.ink,[0,.024,0],.0215,.087,16,AX);
  for(const s of signs){
    C(tool,p.bronze,[s*.043,.024,0],.021,.009,16,AX);
    C(tool,s>0?p.fog:p.honey,[s*.054,.024,0],.021,.016,16,AX);
  }
  P(tool,p.aged,[0,.021,0],[0,-l,0],.0107,10,.013);
  P(tool,p.rubber,[0,-l*.63,0],[0,-l-.008,0],.013,12,.016);
  C(tool,p.blue,[0,-l*.65,0],.0138,.012,10);
}

function screwdrivers(g,p,x,y){
  const rack=group(g,'Driver rack',[x,y,0]);
  B(rack,p.ink,[0,0,.041],[.505,.022,.082]);
  B(rack,p.teal,[0,-.005,.082],[.509,.034,.008]);
  const skins=[p.red,p.oxide,p.honey,p.blue,p.indigo,p.sage,p.blue,p.teal];
  for(let i=0;i<8;i++){
    const cx=(i-3.5)*.059,l=[.195,.155,.102,.129,.083,.183,.11,.152][i];
    const col=skins[i];
    C(rack,p.nickel,[cx,-l*.5,.045],.0037,l+.023,8);
    C(rack,p.dark,[cx,-l,.045],.0044,.026,6);
    C(rack,p.ink,[cx,.022,.045],.014,.027,12);
    const top=.10+l*.236;
    C(rack,col,[cx,(top+.031)*.5,.045],.015,top-.031,12,undefined,.019);
    C(rack,p.ink,[cx,top,.045],.0195,.017,12,undefined,.018);
    C(rack,col,[cx,top+.009,.045],.011,.004,9);
  }
}

function sockets(g,p,x,y) {
  B(g,p.ink,[x,y,.034],[.61,.031,.071]);
  B(g,p.oxide,[x,y,.071],[.614,.037,.009]);
  for(let i=0;i<13;i++){
    const r=.0075+.00112*i,h=.042+.003*i,pos=[x-.252+i*.042,y+.012,.039];
    C(g,p.nickel,move(pos,0,h*.5),r,h,12);
    C(g,p.shadow,move(pos,0,h),r*.675,.0012,6);
    C(g,p.iron,move(pos,0,.018),r*1.04,.007,12);
  }
}

function lever(g,p,x,y,grip,span=.294){
  const k=group(g,'Socket wrench',[x,y,.021]);
  for(const s of signs)hook(g,p,x+s*.0135,y-.017,.034);
  B(k,p.iron,[0,-.017,0],[.021,.042,.013],.003);
  C(k,p.nickel,[0,0,0],.019,.021,14,AZ);
  C(k,p.dark,[0,0,.011],.015,.006,14,AZ);
  B(k,p.steel,[0,0,.020],[.011,.011,.013]);
  P(k,p.nickel,[0,-.029,0],[0,-span,0],.0071,9);
  P(k,grip,[0,-span*.655,0],[0,-span,0],.0112,10,.016);
  C(k,p.ink,[0,-span+.003,0],.017,.012,10);
}

function hexRack(g,p,x,y){
  B(g,p.oxide,[x,y,.019],[.304,.053,.038]);
  B(g,p.ink,[x,y,.042],[.309,.013,.007]);
  for(let i=0;i<7;i++){
    const cx=x-.126+i*.042,r=(.0105-i*.00118)*.5;
    const a=[cx,y+.041+.002*i,.02],b=[cx+.025,y+.041+.002*i,.026];
    P(g,p.nickel,[cx,y-.211+i*.023,.02],a,r,6);
    P(g,p.nickel,a,b,r,6);
    C(g,p.dark,[cx,y+.031,.02],r*1.3,.011,8);
  }
}

function cables(g,p,x,y,r,s){
  hook(g,p,x,y,.069);
  for(let i=0;i<3;i++)R(g,s,[x+.003*i,y-r+.007,.018+i*.012],r-i*.001,.005,null,24,5);
  for(const side of signs){
    B(g,p.card,[x,y-r+.007+side*r,.029],[.031,.014,.042]);
  }
  W(g,s,[[x+r,y-r,.04],[x+r,y-r-.061,.046],[x+r-.051,y-r-.153,.05]],.0045,5,9);
  C(g,p.nickel,[x+r-.051,y-r-.157,.05],.006,.021,8,[0,0,-.49]);
}

function bins(g,p,x,y){
  const styles=[p.oxide,p.oxide,p.blue,p.sage,p.honey,p.oxide,p.oxide,p.blue,p.oxide,p.oxide,p.deep,p.oxide];
  for(let j=0;j<3;j++){
    B(g,p.iron,[x,y+j*.233+.084,.012],[.818,.024,.024]);
    for(let i=0;i<4;i++){
      const index=i+j*4,body=styles[index];
      const bin=group(g,'Hopper '+(index+1),[x+(i-1.5)*.2,y+j*.233,.022]);
      B(bin,body,[0,.007,.105],[.189,.014,.21]);
      B(bin,body,[0,.074,.006],[.189,.146,.012]);
      B(bin,body,[0,.031,.208],[.189,.063,.01]);
      B(bin,p.iron,[0,.062,.208],[.192,.004,.014]);
      art(bin,p,'bin'+index,[0,.032,.21333],.136);
      for(const s of signs){
        // A folded lip continues from the short front up to the back rail.
        plate(bin,body,[s*.090,.0,0],[[0,0],[.212,0],[.212,.063],
          [.183,.063],[.117,.147],[0,.147]],.009,[0,-H,0]);
      }
      if(index===0||index===1||index===6||index===11){
        for(let q=0;q<5;q++){
          const at=[(q%3-1)*.048,.017,.057+.079*(q%2)];
          const h=[.033,.067,.015,.029,.057][q];
          C(bin,index===11?p.rubber:p.iron,move(at,0,h*.5-.003),.019,h,9);
          C(bin,p.shadow,move(at,0,h-.003),.008,.0014,8);
        }
      }else if(index===5||index===7){
        for(let q=0;q<3;q++){
          B(bin,index===5?p.stock:p.rubber,[.009*q,.024+.021*q,.119],[.117,.021,.096],0,{rot:[0,.17*q,0]});
        }
      }
    }
  }
}

function socketsAndPower(g,p,x,y){
  const panel=group(g,'Power strip',[x,y,0]);
  B(panel,p.cream,[0,0,.025],[.41,.092,.051],.005);
  for(let i=-2;i<=2;i++){
    const at=[.072*i,0,.052];
    C(panel,p.steel,at,.029,.005,12,AZ);
    C(panel,p.ink,move(at,0,0,.003),.024,.003,12,AZ);
    const lead=i===1;
    if(lead){
      C(panel,p.dark,move(at,0,0,.015),.021,.026,12,AZ);
      W(panel,p.rubber,[move(at,0,0,.024),move(at,0,-.06,.061),move(at,.025,-.122,.065),
        [.177,-.18,.009],[.341,-.111,.007],[.394,.059,.007]],.005,6,15);
      B(panel,p.dark,[.393,.06,.009],[.035,.032,.019]);
    }else{
      B(panel,p.dark,move(at,0,0,.006),[.028,.012,.004]);
      B(panel,p.bronze,move(at,0,0,.009),[.019,.003,.002]);
    }
  }
}

function board(root,p){
  const rack=group(root,'Pegboard · 25 mm pitch',[-2.125,1.094,-.354]);
  B(rack,p.deep,[2.125,.551,-.026],[4.35,1.143,.052],.004);
  Q(rack,p.holes,[2.125,.55,.00035],[4.25,1.10]);
  for(const x of [-.018,.988,1.960,3.157,4.268]){
    B(rack,p.indigo,[x,.55,.007],[.031,1.12,.017]);
    for(const y of [.032,1.069])C(rack,p.iron,[x,y,.017],.005,.004,8,AZ);
  }
  // Hooks, pitch and support heights are all local to one measured surface.
  for(let i=0;i<9;i++){
    if(i===6){hook(rack,p,.55,.925);continue}
    combination(rack,p,.10+.075*i,.925,.026-.00225*i,.015*Math.cos(i*7));
  }
  screwdrivers(rack,p,.35,.2875);
  hexRack(rack,p,.806,.3125);
  lever(rack,p,.8125,.942,p.oxide,.334);
  lever(rack,p,.8875,.942,p.indigo,.26);
  bins(rack,p,1.475,.233);
  for(const [i,s] of [p.oxide,p.honey,p.teal,p.blue,p.red].entries()){
    pincers(rack,p,2.10+i*.15,.825,s,.06-i*.006,i%2?.052:.034);
  }
  softHammer(rack,p,2.85,.925,.335);
  lever(rack,p,3.0125,.911,p.teal,.424);
  sockets(rack,p,2.45,.218);
  cables(rack,p,3.425,.925,.162,p.rubber);
  cables(rack,p,3.825,.925,.137,p.oxide);
  cables(rack,p,4.10,.925,.089,p.shadow);
  socketsAndPower(rack,p,3.624,.238);
  for(const x of [3.325,3.925])hook(rack,p,x,.425);
}

function overhead(back,p){
  const g=group(back,'Tool rail lighting',[0,2.263,-.208]);
  B(g,p.indigo,[0,0,0],[4.478,.082,.386],.004);
  B(g,p.cream,[0,-.032,.188],[4.322,.019,.021]);
  B(g,p.iron,[0,.045,0],[4.48,.012,.4]);
  for(const x of [-1.072,1.072]){
    B(g,p.ink,[x,-.052,.09],[1.90,.0304,.111],.004);
    Q(g,p.lamp,[x,-.0675,.088],[1.841,.078],AZ);
  }
  for(const x of [-2.192,-.012,2.192]){
    plate(g,p.indigo,[x,.05,.0],[[-.155,.0],[.209,.0],[.207,.21],[.173,.21]],.028,[0,H,0]);
    B(g,p.iron,[x,.158,-.188],[.065,.213,.02]);
    C(g,p.dark,[x,.24,-.177],.009,.005,6,AZ);
  }
}

export function toolWall(back,p){
  board(back,p);
  overhead(back,p);
}
