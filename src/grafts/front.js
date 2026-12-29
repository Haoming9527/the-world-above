import {group,cyl,peg,wire} from '../base/form.js';
import {box,both,H,dye,paint,wood,slip,timber,print} from './common.js';
import {pineCase,potStack,stems,bottle,brassLabel} from './wares.js';
import {bundle} from './sample.js';

export const trolley=[-2.037,-.622,1.006,.558];
export const sill=[2.044,-.668,1.079,.674];

export function arrivals(root,p){
  const g=group(root,'Stock trolley',[trolley[0],0,trolley[1]]);
  for(const s of both)for(const a of both){
    const x=s*.444,z=a*.224;
    const wheel=group(g,'Swivel caster',[x,.047,z],.187*s-.301*a);
    cyl(wheel,p.rubber,[0,0,0],.047,.027,17,.047,[H,0,0]);
    cyl(wheel,p.steel,[0,0,0],.033,.032,14,.033,[H,0,0]);
    cyl(wheel,p.oil,[0,0,0],.007,.052,9,.007,[H,0,0]);
    for(const i of both)box(wheel,p.oil,[0,.033,.019*i],[.03,.081,.005]);
    cyl(wheel,p.metal,[0,.082,0],.028,.027,12);
    peg(g,p.bronze,[x,.136,z],[x,.772,z],.012,11);
  }
  for(const y of [.189,.771]){
    slip(g,p,0x465d52,[0,y-.032,0],[1.006,.064,.558],.006,timber);
    box(g,p.fumed,[0,y+.006,0],[.952,.014,.504],.002,timber);
    for(const s of both){
      box(g,p.bronze,[0,y+.011,s*.268],[.985,.022,.018],.002);
      box(g,p.bronze,[s*.489,y+.011,0],[.018,.022,.553],.002);
    }
  }
  wire(g,p.bronze,[[-.491,.736,-.194],[-.562,.881,-.177],[-.58,.91,-.131],
    [-.58,.91,.131],[-.562,.881,.177],[-.491,.736,.194]],.0131,9,16);
  const o=pineCase(g,p,[-.177,.202,.017],.06,.479,.342,.203,1);
  for(let i=0;i<3;i++)potStack(o,p,[(i-1)*.135,.018,.031],.958,2+i);
  for(const s of both)bottle(g,p,[.268+.074*s,.202,.093*s],1.43+.162*s,0x493726);
  stems(g,p,[-.263,.784,-.022],0,38,1.203,16);
  stems(g,p,[.046,.784,.032],2,711,.839,12);
  const seed=potStack(g,p,[.312,.784,-.029],1.51,1,true);
  const leaves=[{parent:seed,point:[0,.105,0],count:3}];
  const c=group(root,'Sapling collection',[sill[0],0,sill[1]]);
  for(const s of both){
    for(const a of both){
      box(c,p.fumed,[s*.468,.345,a*.274],[.064,.69,.064],.002);
      box(c,p.oil,[s*.468,.045,a*.274],[.072,.09,.072],.003);
    }
    box(c,p.fumed,[s*.471,.627,0],[.045,.126,.551],.002,{swap:'z'});
    box(c,p.fumed,[0,.627,s*.274],[.884,.126,.046],.002,timber);
    box(c,p.fumed,[0,.159,s*.274],[.884,.069,.046],.002,timber);
  }
  box(c,p.oak,[0,.201,0],[.881,.015,.588],.002,timber);
  box(c,p.oak,[0,.717,0],[1.079,.054,.674],.004,timber);
  brassLabel(c,p,[0,.617,.298],'cases',.26,.077);
  for(const s of both){
    const b=pineCase(c,p,[s*.217,.2085,.017],0,.412,.448,.165,s===1?2:0);
    for(let j=0;j<3;j++)bundle(b,p,[.003,.018,.114*(j-1)],.024*j,(j+(s>0?2:0))%5,5920*s+j);
  }
  const a=pineCase(c,p,[.142,.744,.013],-.036,.677,.484,.144,2);
  box(a,p.compost,[0,.039,0],[.634,.042,.442]);
  for(let i=0;i<3;i++){
    for(const s of both){
      const sap=potStack(a,p,[(i-1)*.19,.06,.102*s],1.237+(s*.031),1,true);
      leaves.push({parent:sap,point:[0,.105,0],count:1+(i%2)});
    }
  }
  stems(c,p,[-.302,.744,-.111],1,328,1,11);
  bundle(c,p,[-.285,.744,.196],-.105,0,47);
  return leaves;
}
