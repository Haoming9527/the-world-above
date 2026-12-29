import {group} from '../base/form.js';
import {B,C,Q,P,W,art,H,AZ,flat,move,signs} from './supply.js';

export const leftStation=[-2.389,0,-1.397];
export const desk=[2.064,0,-1.658];
export const counterTop=1.058;
export const benchTop=.952;

export function shell(room,p) {
  const g=group(room,'Plaster and folded steel');
  Q(g,p.floor,[0,0,-2.679],[5.998,5.242],flat);
  for(const x of [-1.69,.003,1.696])B(g,p.dark,[x,.00031,-2.604],[.004,.00060,5.063]);
  for(const z of [-1.765,-3.443])B(g,p.dark,[0,.00036,z],[5.718,.00069,.004]);
  B(g,p.bronze,[0,.001,-.086],[5.719,.002,.034]);
  B(g,p.wall,[0,1.925,-5.224],[5.998,3.85,.152]);
  B(g,p.ceiling,[0,3.973,-2.679],[5.998,.246,5.242]);
  for(const s of signs){
    B(g,p.wall,[s*2.929,1.925,-2.603],[.14,3.85,5.090]);
    B(g,p.indigo,[s*2.846,.535,-2.603],[.026,1.07,5.088]);
    B(g,p.ink,[s*2.823,.066,-2.603],[.024,.132,5.088]);
    B(g,p.aged,[s*2.836,1.082,-2.603],[.046,.029,5.088],.002,{swap:'z'});
    B(g,p.stain,[s*2.819,1.893,-.112],[.077,3.786,.106],.003);
    B(g,p.bronze,[s*2.786,1.891,-.107],[.016,3.778,.083],.002);
    // Return of the jamb behind the glazed pocket and drive rail.
    B(g,p.ink,[s*1.274,1.148,-.088],[.063,2.296,.060],.003);
    B(g,p.steel,[s*1.276,.089,-.121],[.066,.178,.009]);
  }
  B(g,p.ink,[0,2.35,-.115],[2.685,.115,.114],.004);
  B(g,p.iron,[0,2.321,-.172],[2.556,.011,.004]);
  B(g,p.ink,[0,.069,-5.129],[5.713,.138,.04]);
  B(g,p.indigo,[0,3.792,-5.114],[5.712,.093,.067]);
  // Anti-fatigue mat in the service position beside the lift.
  B(g,p.rubber,[-.27,.004,-2.322],[1.95,.008,.591],.003);
  Q(g,p.tread,[-.27,.00817,-2.322],[1.916,.558],flat);
}

function strip(g,p,x,y,z,width) {
  const at=[x,y,z];
  B(g,p.ink,at,[width,.072,.129],.006);
  B(g,p.cream,move(at,0,-.029),[width-.034,.0276,.123],.003);
  Q(g,p.lamp,move(at,0,-.0431),[width-.077,.095],AZ);
  for(const sign of signs){
    const u=x+sign*(width*.5-.151);
    P(g,p.dark,[u,y+.036,z],[u,3.564,z],.004,6);
    C(g,p.iron,[u,y+.052,z],.012,.034,8);
    C(g,p.dark,[u,3.549,z],.019,.028,8);
  }
}

export function services(room,p) {
  const g=group(room,'Overhead services');
  for(const z of [-1.05,-3.722]){
    B(g,p.ink,[0,3.620,z],[5.71,.133,.094],.005);
    B(g,p.dark,[0,3.559,z],[5.711,.014,.155]);
    for(const x of [-2.265,2.265]){
      B(g,p.iron,[x,3.717,z],[.062,.258,.065]);
      B(g,p.dark,[x,3.832,z],[.127,.036,.14]);
      B(g,p.iron,[x,3.586,z],[.116,.073,.121],.004);
    }
  }
  B(g,p.dark,[-1.987,3.731,-2.604],[.128,.074,5.081]);
  for(const z of [-1.05,-3.722]){
    for(const x of [-1.258,1.196]){
      strip(g,p,x,3.214,z,2.016);
      const side=x<0?-1:1;
      W(g,p.rubber,[[x+side*.552,3.248,z],[x+side*.556,3.371,z-.068],
        [x+side*.481,3.481,z-.078],[x+side*.49,3.598,z]],.006,6,10);
    }
  }
  // Duct carried from the slab. The collars land on the hanger centre lines.
  C(g,p.iron,[2.547,3.365,-2.86],.126,4.57,28,AZ);
  for(const z of [-.648,-1.702,-2.756,-3.81,-4.864]){
    C(g,p.dark,[2.547,3.365,z],.129,.024,24,AZ);
    for(const x of [2.418,2.676])B(g,p.iron,[x,3.606,z],[.006,.486,.022]);
  }
  C(g,p.dark,[2.547,3.365,-.574],.13,.024,24,AZ);
  C(g,p.iron,[2.547,3.365,-.558],.105,.011,24,AZ);
  for(const z of [-1.235,-3.11]){
    B(g,p.fog,[2.422,3.33,z],[.122,.153,.503],.005);
    B(g,p.shadow,[2.362,3.33,z],[.014,.132,.48]);
    for(let k=0;k<6;k++)B(g,p.iron,[2.351,3.276+k*.021,z],[.018,.006,.472],0,{rot:[0,0,-.338]});
  }
}

function drawers(g,p,x,w,depth,h,style=0){
  const face=depth*.5-.032,z=face+.014;
  const bottom=.114,top=h-.086;
  const fronts=[p.indigo,p.deep,p.teal];
  const body=fronts[style%3];
  B(g,p.ink,[x,(top+bottom)*.5,-.005],[w-.004,top-bottom+.019,depth-.051],.005);
  const split=style===2?[.325,.236,.161,.154,.124]:[.264,.187,.159,.136,.127,.127];
  let low=bottom;
  for(const [i,fraction] of split.entries()){
    const height=(top-bottom)*fraction,middle=low+height*.5;
    B(g,body,[x,middle,z],[w-.019,height-.005,.026],.002);
    B(g,p.dark,[x,low+height-.032,z+.014],[w-.073,.026,.006]);
    B(g,style===1?p.iron:p.nickel,[x,low+height-.019,z+.027],[w-.071,.009,.032],.002);
    B(g,p.iron,[x,low+height-.027,z+.042],[w-.071,.011,.004]);
    if(i===0)C(g,p.nickel,[x+w*.5-.05,low+.039,z+.015],.011,.005,10,AZ);
    low+=height;
  }
}

function doors(g,p,x,w,depth,h) {
  const top=h-.080,bottom=.112;
  B(g,p.deep,[x,(top+bottom)*.5,-.010],[w-.003,top-bottom+.01,depth-.048]);
  for(const s of signs){
    B(g,p.indigo,[x+s*w*.25,(top+bottom)*.5,depth*.5-.018],[w*.5-.008,top-bottom,.029],.003);
    const grip=x+s*.041;
    P(g,p.steel,[grip,.525,depth*.5+.032],[grip,.697,depth*.5+.032],.007);
    for(const y of [.525,.697])C(g,p.nickel,[grip,y,depth*.5+.014],.0075,.042,10,AZ);
  }
}

// Long staves share a continuous oiled edge. A drawer is recessed far enough
// to leave a visible shadow below each folded pull.
function bench(g,p,w,h,d,layout) {
  B(g,p.shadow,[0,.053,0],[w-.126,.106,d-.159]);
  B(g,p.dark,[0,h-.077,0],[w-.033,.025,d-.03]);
  let left=-w/2+.024;
  for(const [fraction,kind] of layout) {
    const width=(w-.048)*fraction,x=left+width*.5;
    if(kind===3)doors(g,p,x,width,d,h);else drawers(g,p,x,width,d,h,kind);
    left+=width;
  }
  const n=Math.ceil(d/.176);
  for(let i=0;i<n;i++){
    B(g,i%4===1?p.birch:p.wood,[0,h-.033,d*((i+.5)/n-.5)],
      [w,.066,d/n-.00045],.0013,{swap:true,u:i*.28+.041,v:i*.522});
  }
  B(g,p.aged,[0,h-.037,d*.5],[w-.003,.057,.016],.002,{swap:true});
}

function serviceDesk(room,p){
  const g=group(room,'Intake desk',desk);
  B(g,p.shadow,[0,.055,0],[1.231,.110,.594]);
  B(g,p.indigo,[0,.55,0],[1.324,.90,.646],.005);
  B(g,p.aged,[0,.12,.323],[1.316,.043,.032]);
  for(let i=-14;i<=14;i++){
    B(g,i%4===2?p.aged:p.wood,[.045*i,.559,.333],[.038,.839,.025],.0024,{u:i*.143,v:i*.491});
  }
  B(g,p.ink,[0,.984,0],[1.374,.027,.715]);
  B(g,p.wood,[0,1.027,0],[1.405,.062,.743],.007,{swap:true});
  B(g,p.bronze,[0,.584,.352],[.588,.19,.016],.006);
  art(g,p,'stencil',[0,.584,.3602],.561,.166);
  for(const side of signs)C(g,p.gold,[side*.282,.584,.361],.004,.003,8,AZ);
  for(const x of [-.34,.34]){
    B(g,p.deep,[x,.542,-.327],[.664,.86,.026],.003);
    B(g,p.iron,[x,.92,-.35],[.36,.014,.042],.003);
  }
  return g;
}

export function cabinets(room,p){
  const left=group(room,'Wheel bench',leftStation,H);
  bench(left,p,1.944,.913,.846,[[.403,2],[.597,3]]);
  const back=group(room,'Main workbench',[-.535,0,-4.742]);
  bench(back,p,4.49,benchTop,.767,[[.186,0],[.24,3],[.18,1],[.194,2],[.20,0]]);
  const deskGroup=serviceDesk(room,p);
  return {left,back,deskGroup};
}
