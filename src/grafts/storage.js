import {group,cyl,peg,wire,ball} from '../base/form.js';
import {rng} from '../base/space.js';
import {box,turn,both,H,dye,paint,wood,print,slip,timber,grid} from './common.js';
import {potStack,bottle,pineCase,brassLabel} from './wares.js';

export function drawer(g,p,pos,w,h,k){
  const [x,y,z]=pos;
  wood(g,p,[0xcca88c,0xbc9781,0xb9947e,0xc8a488][k%4],[x,y,z-.019],[w,h,.038],.003,
    {...timber,u:k*.468,v:k*.331});
  brassLabel(g,p,[x,y+.034,z],'drawer'+k,.113,.036);
  if(k===5||k===10){
    const slip=group(g,'Archive bookmark',[x+.064,y-.037,z+.043]);slip.rotation.z=-.123*(k===5?1:-1);
    paint(slip,p,0xece0bd,[0,-.066,0],[.044,.131,.001]);
    print(slip,p,'slip'+(k===5?0:2),[0,-.066,.0006],[.127,.043],[0,0,H]);
    dye(wire(slip,p.paint,[[0,.034,-.041],[.002,.025,-.018],[0,.013,0],[0,-.009,.001]],.0012,5,6),0x943625);
  }
  box(g,p.oil,[x,y-.021,z+.0017],[.137,.034,.006],.002);
  grid(g,p.metal,9,3,(u,t)=>[x+(u-.5)*.132,y-.041+t*.043,z+.004+.038*Math.sin(u*Math.PI)**.76*
      Math.cos(t*H),u*.132,t*.043],'Cup pull');
  for(const s of both)cyl(g,p.bronze,[x+s*.074,y-.023,z+.003],.005,.006,8,.005,[H,0,0]);
}

function records(g,p,pos,number,seed){
  const rand=rng(seed),o=group(g,'Bound records',pos);
  for(let i=0;i<number;i++){
    const w=.047+rand(-.004,.003),x=i*.054,h=rand(.223,.299),d=.246+rand(-.01,.031);
    const c=[0x655033,0x436054,0x694635,0x9e7b55,0x8f8b68,0x393e35][Math.floor(rand(0,6))];
    paint(o,p,c,[x,h/2,0],[w,h,d]);
    paint(o,p,0xc8b78e,[x,h-.0011,-.003],[w-.008,.003,d-.011]);
    paint(o,p,0xdacca5,[x,h*.672,d/2+.0008],[w*.714,.054,.002]);
    for(let j=0;j<2;j++)box(o,p.bronze,[x,h*(.283+j*.51),d/2+.0014],[w,.004,.003]);
  }
}

export function backArchive(root,p){
  for(const s of both){
    const g=group(root,'Garden archive',[s*2.121,0,-5.176]);
    box(g,p.dark,[0,.066,.26],[1.294,.132,.52],.003);
    box(g,p.fumed,[0,.147,.278],[1.372,.066,.556],.003,timber);
    box(g,p.dark,[0,.694,.252],[1.342,1.028,.504]);
    for(let j=0;j<4;j++)for(let i=0;i<2;i++){
      drawer(g,p,[(i-.5)*.621,.311+j*.254,.534],.614,.245,(s>0?8:0)+2*j+i);
    }
    box(g,p.walnut,[0,1.249,.288],[1.401,.081,.576],.005,timber);
    box(g,p.oil,[0,1.274,.575],[1.397,.022,.009],.002);
    box(g,p.dark,[0,1.991,.037],[1.315,1.403,.074]);
    for(const a of both){
      box(g,p.fumed,[a*.65,1.981,.221],[.056,1.383,.442],.003,{v:.275*s});
      box(g,p.fumed,[a*.65,.692,.493],[.057,1.03,.061],.002);
      box(g,p.walnut,[a*.652,1.981,.443],[.074,1.383,.02],.002);
    }
    for(let i=1;i<=3;i++){
      const y=1.2895+.449*i;
      box(g,p.fumed,[0,y-.018,.247],[1.281,.036,.399],.002,timber);
      box(g,p.walnut,[0,y-.026,.454],[1.324,.051,.029],.003,timber);
    }
    box(g,p.fumed,[0,2.673,.241],[1.361,.079,.482],.004,timber);
    box(g,p.walnut,[0,2.731,.256],[1.411,.042,.512],.003,timber);
    box(g,p.bronze,[0,2.704,.482],[1.361,.014,.008]);
    if(s<0){
      for(let i=0;i<4;i++)potStack(g,p,[-.491+i*.168,1.2895,.389],1.134,1+i%3);
      bottle(g,p,[.351,1.2895,.291],1.817,0x436357);
      bottle(g,p,[.513,1.2895,.339],1.26,0x7d4b2d);
      records(g,p,[-.539,1.7385,.261],9,36);
      for(let i=0;i<2;i++)pineCase(g,p,[.326,1.7385+.189*i,.274],0,.459,.318,.189,i);
    }else{
      records(g,p,[-.586,1.2895,.33],13,78);
      const shelf=pineCase(g,p,[.378,1.2895,.366],.065,.433,.316,.139,2);
      for(let i=0;i<5;i++)paint(shelf,p,0xbfb096,[(i-2)*.066,.117,.014],[.059,.198,.215]);
      for(let j=0;j<3;j++){
        const x=(j-1)*.376;
        for(let i=0;i<3;i++){
          const y=1.7385+i*.116;
          paint(g,p,i===1?0x918467:0xb9a785,[x,y+.056,.267],[.362,.112,.351]);
          paint(g,p,0xc5af84,[x,y+.103,.268],[.37,.026,.362]);
          brassLabel(g,p,[x,y+.05,.443],'drawer'+(3*j+i+4));
        }
      }
    }
    for(let i=0;i<3;i++){
      const x=.387*(i-1);
      if(i===1&&s>0){records(g,p,[x-.112,2.1875,.259],5,64);continue}
      if(i===0&&s<0){bottle(g,p,[x,2.1875,.286],1.792,0x9f7241);continue}
      paint(g,p,0x74654d,[x,2.3495,.258],[.353,.324,.354]);
      paint(g,p,0x8b7954,[x,2.4985,.261],[.369,.048,.365]);
      brassLabel(g,p,[x,2.385,.436],'drawer'+(i+(s>0?2:6)));
    }
  }
}

export const cold=[2.434,-3.927,.756,1.038];
export function store(root,p){
  const o=group(root,'Cold store',[cold[0],0,cold[1]],-H);
  for(const s of both)for(const a of both)cyl(o,p.metal,[s*.418,.051,a*.265],.034,.102,12,.04);
  slip(o,p,0xb1b2a1,[0,1.117,-.027],[1.038,2.048,.702],.014);
  const badge=group(o,'The school ferry',[.5196,1.483,-.016],H);
  badge.rotation.z=-.071;
  grid(badge,p.drawing,12,6,(u,t)=>[(u-.5)*.298,(t-.5)*.218,.00086*Math.cos(7*u+2*t)+
    .00147+.014*u**8*(1-t)**6+.0035*(1-u)**6*(1-t)**4,u,.48134+.51866*t],'Crayon ferry');
  for(const s of both){
    const x=s*.113;
    cyl(badge,p.oil,[x,.082,.003],.014,.006,15,.014,[H,0,0]);
    dye(cyl(badge,p.enamelware,[x,.082,.008],.013,.006,15,.011,[H,0,0]),s===1?0xb78e48:0x475b4d);
  }
  for(const x of [-.319,.277])box(o,p.oil,[.5189,1.112,x],[.002,1.968,.004]);
  for(let i=0;i<7;i++){
    box(o,p.oil,[.519,.183+.031*i,-.133],[.002,.009,.248]);
    slip(o,p,0x788173,[.523,.19+.031*i,-.133],[.011,.006,.255],0,{rot:[0,0,-.64]});
  }
  box(o,p.seal,[0,1.067,.324],[.989,1.68,.025],.009);
  slip(o,p,0x929e90,[0,1.067,.352],[.972,1.655,.052],.014);
  for(const y of [.742,1.37])peg(o,p.steel,[-.391,y,.369],[-.391,y,.435],.024,13);
  peg(o,p.steel,[-.391,.692,.436],[-.391,1.42,.436],.018,14);
  for(const y of [.342,1.126,1.754])box(o,p.oil,[.48,y,.353],[.044,.09,.059],.003);
  for(const y of [.153,.18,.207]){
    box(o,p.seal,[0,y,.325],[.916,.009,.005]);
  }
  for(let j=0;j<11;j++){
    box(o,p.oil,[.065+j*.038,2.026,.325],[.011,.137,.006]);
  }
  brassLabel(o,p,[0,1.513,.379],'cold',.256,.098);
  const dial=group(o,'Cabinet thermometer',[-.331,2.019,.324]);
  cyl(dial,p.metal,[0,0,.014],.088,.035,26,.084,[H,0,0]);
  print(dial,p,'dial',[0,0,.032],[.113,.110]);
  cyl(dial,p.bronze,[0,0,.035],.006,.01,13,.006,[H,0,0]);
  peg(dial,p.oil,[0,0,.037],[.013,.039,.037],.0015,8);
  dye(ball(o,p.enamelware,[-.166,2.022,.325],[.011,.011,.008],10),0xb7d895);
  peg(o,p.oil,[.397,2.424,-.434],[.397,2.424,-.465],.037,12);
  wire(o,p.bronze,[[.397,2.134,-.252],[.397,2.27,-.271],[.397,2.371,-.429],
    [.397,2.424,-.464]],.014,8,11);
  const file=pineCase(o,p,[-.149,2.141,-.078],-.052,.557,.42,.187,2);
  for(let i=0;i<3;i++)potStack(file,p,[(i-1)*.147,.018,.033],.958,i+1);
}
