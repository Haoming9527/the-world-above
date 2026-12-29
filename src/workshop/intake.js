import {group} from '../base/form.js';
import {B,C,R,P,W,lathe,art,bar,patch,flat,signs,AX,AZ,PI} from './supply.js';
import {counterTop} from './joinery.js';

function book(parent,p){
  const g=group(parent,'Day book · 22 April',[-.126,0,.061],-.116);
  B(g,p.duck,[0,.003,0],[.424,.006,.317],.0025);
  B(g,p.card,[0,.008,.001],[.415,.008,.304],.0017);
  B(g,p.stock,[.003,.013,-.003],[.408,.007,.299],.002);
  art(g,p,'log',[.004,.01666,-.003],.402,null,flat);
  B(g,p.teal,[-.205,.01,0],[.017,.019,.314],.003);
  B(g,p.oxide,[.144,.009,.166],[.014,.002,.045],0,{rot:[0,-.034,0]});
  const pen=group(g,'Ink pen',[.073,.021,.091],-.152);
  C(pen,p.navy,[.000,0,0],.0043,.118,12,AX);
  C(pen,p.bronze,[-.066,0,0],.00068,.018,12,AX,.0043);
  C(pen,p.bronze,[.027,0,0],.0047,.004,12,AX);
  C(pen,p.indigo,[.049,0,0],.005,.039,12,AX);
  B(pen,p.gold,[.048,.005,0],[.032,.002,.002]);
  C(pen,p.bronze,[.069,0,0],.0049,.005,10,AX);
  const stub=group(parent,'Collection receipt',[-.497,0,-.106],.245);
  B(stub,p.aged,[0,.003,0],[.147,.006,.219],.002);
  B(stub,p.card,[0,.008,0],[.126,.007,.184],.001);
  art(stub,p,'job',[0,.01171,0],.123,null,flat);
  B(stub,p.bronze,[0,.015,-.094],[.066,.012,.022],.003);
  W(stub,p.nickel,[[-.024,.016,-.089],[-.019,.016,-.067],[.019,.016,-.067],[.024,.016,-.089]],.0015,5,10);
  return g;
}

function bell(parent,p,pos) {
  const g=group(parent,'Counter bell',pos);
  C(g,p.rubber,[0,.003,0],.056,.006,22);
  C(g,p.aged,[0,.009,0],.059,.009,24,null,.054);
  C(g,p.iron,[0,.015,0],.049,.005,22);
  C(g,p.ink,[0,.024,0],.034,.018,20);
  lathe(g,p.gold,[0,0,0],[[.049,.019],[.051,.020],[.051,.024],[.049,.025],
    [.048,.033],[.044,.044],[.036,.055],[.023,.062],[.013,.065],[.005,.066]],26);
  C(g,p.iron,[0,.046,0],.0042,.052,12);
  C(g,p.dark,[0,.068,0],.005,.012,12);
  C(g,p.nickel,[0,.076,0],.013,.006,18,null,.010);
}

function rateCard(parent,p){
  const g=group(parent,'Service hours',[.365,0,.218],-.14);
  B(g,p.aged,[0,.01,0],[.279,.020,.115],.003,{swap:true});
  B(g,p.bronze,[0,.017,.022],[.244,.016,.033],.002);
  const panel=group(g,'Standing card',[0,.019,.023]);
  panel.rotation.x=-.156;
  B(panel,p.bronze,[0,.1595,0],[.233,.319,.006],.002);
  art(panel,p,'service',[0,.1595,.00321],.222);
  for(const s of signs)C(panel,p.gold,[s*.111,.31,.003],.0024,.0014,8,AZ);
}

function printer(parent,p){
  const g=group(parent,'Ticket printer',[.457,0,-.169],PI-.046);
  B(g,p.shadow,[0,.008,0],[.172,.016,.188],.003);
  B(g,p.ink,[0,.0615,0],[.192,.102,.214],.012);
  B(g,p.blue,[0,.113,-.017],[.192,.024,.179],.005);
  B(g,p.indigo,[0,.123,.054],[.194,.024,.093],.005);
  B(g,p.shadow,[0,.127,.004],[.137,.012,.015]);
  B(g,p.iron,[0,.128,.013],[.124,.013,.004]);
  B(g,p.fog,[-.062,.114,.093],[.024,.008,.016],.002);
  B(g,p.cream,[.064,.108,.103],[.017,.005,.005]);
  // The roll feeds forward into the cutter. A short length of printed stock
  // stays bowed over the spindle until the next collection.
  const slip=patch(g,p.stock,2,12,(u,v)=>{
    const t=v*1.55;
    return [(u-.5)*.087,.128+.053*Math.sin(t),.002-.053*(1-Math.cos(t)),u*.087,v*.082];
  });
  const back=slip.clone();
  back.geometry=slip.geometry.clone();
  const idx=back.geometry.index.array;
  for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+2]]=[idx[i+2],idx[i]];
  back.geometry.computeVertexNormals();g.add(back);
  C(g,p.ink,[-.161,.002,.101],.021,.004,16);
  C(g,p.iron,[-.161,.004,.101],.011,.001,14);
  W(g,p.rubber,[[-.078,.019,.095],[-.109,.008,.124],[-.139,.007,.123],
    [-.152,.012,.107],[-.161,.004,.101]],.0038,5,13);
}

function stamp(parent,p){
  const g=group(parent,'Date stamp',[.149,0,-.188],-.105);
  B(g,p.dark,[0,.006,0],[.155,.012,.101],.003);
  B(g,p.shadow,[0,.013,0],[.148,.004,.094],.0015);
  B(g,p.oxide,[.006,.019,0],[.088,.008,.034],.002);
  B(g,p.aged,[.006,.028,0],[.09,.016,.039],.003);
  lathe(g,p.stain,[.006,.036,0],[[.021,.0],[.021,.004],[.011,.008],[.008,.019],
    [.013,.038],[.021,.051],[.021,.061],[.011,.066],[.002,.066]],16);
  C(g,p.bronze,[.006,.102,0],.009,.002,12);
}

function drink(parent,p){
  const g=group(parent,'Barley tea',[-.281,0,-.240],.14);
  C(g,p.cork,[0,.002,0],.058,.004,22);
  const ceramic=p.coat(0xede2c3);
  lathe(g,ceramic,[0,.004,0],[[.033,0],[.037,.002],[.037,.009],[.041,.014],[.043,.091],
    [.042,.095],[.040,.096],[.039,.094],[.038,.015],[.032,.010]],22);
  C(g,p.umber,[0,.063,0],.039,.004,20);
  R(g,p.indigo,[0,.095,0],.042,.0021,flat,24,5);
  W(g,ceramic,[[-.038,.084,0],[-.065,.084,0],[-.073,.064,0],
    [-.068,.047,0],[-.039,.032,0]],.0056,7,13);
  W(g,p.stock,[[.016,.065,-.013],[.038,.101,-.015],[.044,.098,-.01],[.043,.052,-.006]],.00083,4,10);
  B(g,p.honey,[.044,.049,-.008],[.0016,.026,.019],0,{rot:[.203,0,0]});
}

// A small rack press holds its ram above a loose bearing. The tall handle
// sweeps in the vertical plane beyond the housing, clear of the top shelf.
function press(parent,p){
  const g=group(parent,'Bearing press',[-1.645,0,.128],.177);
  B(g,p.ink,[0,.008,0],[.198,.016,.276],.005);
  B(g,p.indigo,[0,.024,0],[.193,.021,.264],.006);
  B(g,p.teal,[0,.186,-.087],[.112,.31,.092],.012);
  B(g,p.teal,[0,.316,-.005],[.117,.089,.252],.014);
  B(g,p.indigo,[0,.309,.07],[.104,.13,.104],.009);
  for(const s of signs){
    bar(g,p.teal,[s*.049,.295,.014],[s*.049,.211,-.064],.021,.037,.002);
    for(const t of signs)C(g,p.steel,[s*.036,.304+t*.041,.124],.006,.006,6,AZ);
  }
  B(g,p.iron,[0,.29,.086],[.032,.42,.031],.003);
  B(g,p.iron,[0,.440,.102],[.029,.14,.006]);
  for(let i=0;i<10;i++)B(g,p.dark,[0,.384+i*.011,.106],[.029,.004,.011]);
  C(g,p.nickel,[0,.083,.086],.022,.013,16);
  C(g,p.dark,[0,.041,.073],.059,.014,22);
  C(g,p.iron,[0,.049,.073],.041,.006,20);
  lathe(g,p.nickel,[0,.052,.086],[[.013,0],[.024,0],[.024,.012],[.013,.012],[.013,0]],16);
  C(g,p.ink,[.072,.314,.078],.033,.077,16,AX);
  C(g,p.bronze,[.112,.314,.078],.015,.008,6,AX);
  P(g,p.nickel,[.091,.306,.073],[.091,.480,.296],.009,12);
  P(g,p.oxide,[.091,.438,.242],[.091,.491,.309],.014,12,.017);
}

export function intake(desk,repair,p){
  const top=group(desk,'Countertop',[0,counterTop,0]);
  const log=book(top,p);
  bell(top,p,[-.513,0,.198]);
  rateCard(top,p);
  printer(top,p);
  stamp(top,p);
  drink(top,p);
  press(repair,p);
  return log;
}
