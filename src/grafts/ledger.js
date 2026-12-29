import * as T from 'three';
import {group,cyl,ball,peg,wire,quad,material} from '../base/form.js';
import {box,turn,both,H,dye,paint,wood,print,registerUV,timber,grid} from './common.js';
import {bottle,brassLabel} from './wares.js';
import {pencil} from './sample.js';

const height=.904;
export const lectern=[2.428,-2.292,.788,1.966];
const angle=.289,theight=.066;

function sheet(o,p,sign,key){
  function surface(u,t){
    const r=sign>0?u:1-u;
    const x=sign*(.00068+.22015*r+.00033*Math.sin(t*9+2*r));
    const z=.1396-.2792*t+.00043*Math.sin(r*8+.8*t);
    const y=.0398+.0136*(1-Math.exp(-r/.135))*Math.exp(-r/.54)-.0139*Math.exp(-r/.034)
      +.00091*Math.cos(3*t+r)*r+.0007*sign;
    return [x,y,z];
  }
  grid(o,p.paper,20,7,(s,t)=>{
    // Sample the rapid change in curvature most densely near the spine.
    const u=sign>0?s**1.47:1-(1-s)**1.47;
    return [...surface(u,t),...registerUV(key,u,t)];
  },'Register • '+key);
  for(let i=0;i<4;i++){
    const edge=grid(o,p.paint,i%2?9:30,9,(r,b)=>{
      const uv=[[r,0],[1,r],[1-r,1],[0,1-r]][i];
      const [x,y,z]=surface(...uv);
      const irregularity=.00053*Math.sin(b*21.42)*(1-b);
      return [x+(i===1?irregularity:i===3?-irregularity:0),.015+(y-.015)*b,
        z+(i===0?irregularity:i===2?-irregularity:0)];
    },'Deckle edges');
    const n=i%2?10:31;
    dye(edge,(x,y,z,k)=>[0x92805d,0xc4ac7d,0xf1dfb5,0xaa926c,0xd5c49f,0xa99b7c,
      0xe3d3b3,0xbfb195,0xcac2a3,0xe9dabc][Math.floor(k/n)]);
  }
}

function openBook(g,p){
  const base=group(g,'Pear register • resting on desk',[.026,height,.113]);
  for(const s of both){
    const cheek=box(base,p.walnut,[s*.187,0,0],[.026,.05,.279],0,{swap:'z'});
    const a=cheek.geometry.attributes.position;
    for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)>0?
      theight-.009/Math.cos(angle)-a.getZ(i)*Math.tan(angle):0);
    cheek.geometry.computeVertexNormals();
  }
  const g2=group(base,'Splayed bookrest',[0,theight,0]);g2.rotation.x=angle;
  box(g2,p.fumed,[0,0,0],[.513,.018,.322],.0024,timber);
  box(g2,p.oak,[0,.024,.153],[.50,.030,.013],.002,timber);
  const book=group(g2,'Ledger');
  paint(book,p,0x394739,[0,.012,0],[.458,.006,.289],.00148);
  dye(peg(book,p.paint,[0,.018,-.142],[0,.018,.142],.0076,9),0x683d2a);
  for(const s of both){
    sheet(book,p,s,s<0?'plate':'history');
    box(book,p.bronze,[s*.219,.0156,.131],[.017,.0015,.023],.00051);
  }
  const path=new T.CatmullRomCurve3([
    new T.Vector3(.0007,.036,.104),new T.Vector3(.0007,.036,.131),
    new T.Vector3(.004,.041,.151),new T.Vector3(.011,.039,.159),
    new T.Vector3(.017,.009,.171),new T.Vector3(.026,-.009,.172),
    new T.Vector3(.047,-.0103,.194)
  ]);
  dye(grid(book,p.paint,1,30,(u,t)=>{
    const q=path.getPoint(1-t);
    return [q.x+.0105*(u-.5),q.y+.00099*Math.sin(t*4)*(u-.5),q.z,u*.0105,t*.142];
  },'Silk bookmark'),0x963721);
}

function lamp(g,p){
  const o=group(g,'Counterweighted lamp',[.569,height,-.229]);
  turn(o,p.bronze,[0,0,0],[[.074,0],[.082,.004],[.082,.015],[.070,.018],[.049,.025],[.013,.029]],24);
  peg(o,p.bronze,[0,.024,0],[0,.449,0],.0094,12);
  cyl(o,p.oil,[0,.373,0],.017,.039,14);
  cyl(o,p.metal,[0,.43,0],.023,.035,15,.023,[0,0,H]);
  peg(o,p.bronze,[.071,.298,-.077],[-.176,.724,.191],.0094,13);
  dye(peg(o,p.hardware,[.059,.322,-.059],[.115,.223,-.128],.032,14),0x4c4339);
  wire(o,p.oil,[[0,.026,0],[.052,.41,-.028],[-.019,.526,.001],
    [-.16,.747,.184],[-.18,.71,.202]],.0027,6,15);
  const shade=group(o,'Desk light',[-.176,.601,.191]);
  cyl(shade,p.bronze,[0,.107,0],.028,.036,18,.021);
  dye(turn(shade,p.enamelware,[0,0,0],[[.091,0],[.095,.004],[.094,.011],[.071,.061],
    [.056,.079],[.037,.091],[.011,.095],[.011,.088],[.036,.085],[.052,.075],[.067,.058],[.091,0]],24),
    (x,y,z,i)=>i%12>=7?0xf2e8ce:0x265548);
  turn(shade,p.opal,[0,0,0],[[0,.001],[.036,.002],[.075,.011],[.085,.022]],21);
}

function printStudy(g,p,{loader,compact}){
  const pos=group(g,'Earth study • 1900',[-.206,1.855,-.441]);
  const map=loader.load('/breakfast/'+(compact?'compact/snyder.webp':'snyder.jpg'));
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=compact?4:8;
  const ink=material(0xffffff,.682,0,{map});
  ink.name='Snyder • Passmore';ink.userData.albedo=[.90,.832,.627];
  box(pos,p.dark,[0,0,0],[.629,.847,.054],.004);
  paint(pos,p,0xc6ae7f,[0,0,.028],[.577,.798,.004]);
  paint(pos,p,0xf0e4cd,[0,0,.031],[.568,.79,.003]);
  quad(pos,ink,[0,.026,.03268],[.421,.636],[0,0,0],false);
  const card=group(g,'Quay receipts',[.519,1.902,-.451],0);
  box(card,p.walnut,[0,0,0],[.584,.701,.038],.004);
  paint(card,p,0xa17953,[0,0,.02],[.542,.66,.01]);
  for(const [i,key,x,y,w,h,twist] of [[0,'slip2',-.105,.189,.225,.077,.095],
      [1,'drawer7',.123,-.151,.156,.06,-.054],[2,'ferry',0,.027,.405,.186,-.031],[3,'slip1',-.119,-.222,.196,.066,.102]]){
    print(card,p,key,[x,y,.0256+i*.00013],[w,h],[0,0,twist]);
    cyl(card,p.bronze,[x,y+h*.41,.029],.0067,.0084,8,.0067,[H,0,0]);
  }
}

export function desk(root,p,depot){
  const g=group(root,'Reading desk',[lectern[0],0,lectern[1]],-H);
  box(g,p.fumed,[0,.43,0],[1.868,.764,.717],.003,timber);
  box(g,p.dark,[0,.029,0],[1.836,.058,.669]);
  for(const s of both){
    for(const t of both){
      const x=.458*s,y=.423+.173*t;
      wood(g,p,0xd4b599,[x,y,.351],[.898,.331,.055],.002);
      box(g,p.dark,[x,y,.378],[.816,.257,.016]);
      box(g,p.fumed,[x,y,.386],[.804,.244,.017],.003,timber);
      brassLabel(g,p,[x,y+.024,.395],'drawer'+((s>0?6:2)+(t>0?1:0)));
      cyl(g,p.bronze,[x,y-.041,.407],.019,.023,16,.021,[H,0,0]);
    }
  }
  box(g,p.dark,[0,.826,0],[1.927,.041,.771],.003,timber);
  box(g,p.oak,[0,.875,0],[1.966,.058,.788],.005,timber).geometry.userData.lmScale=1.7;
  box(g,p.fumed,[0,1.029,-.367],[1.946,.25,.045],.003,timber);
  openBook(g,p);
  lamp(g,p);
  printStudy(g,p,depot);
  pencil(g,p,[.443,height,.218],-.218,0x19505a);
  bottle(g,p,[-.465,height,-.133],.784,0x264543);
  for(let i=0;i<3;i++){
    const k=group(g,'Closed rolls',[-.621+.041*Math.sin(12*i),height+i*.056,.119],.089*(i-1));
    const c=[0x5d6753,0x68392b,0x354743][i];
    for(const y of [.002,.054])paint(k,p,c,[0,y,0],[.395,.004,.287],.0011);
    paint(k,p,0xe0d4b4,[0,.028,-.003],[.382,.048,.269]);
    paint(k,p,c,[0,.028,.139],[.394,.051,.015],.002);
    for(const s of both)for(const j of [0,1]){
      box(k,p.bronze,[s*(.141+j*.012),.028,.1464],[.003,.047,.002]);
    }
    brassLabel(k,p,[0,.026,.147],'drawer'+i,.108,.029);
  }
}
