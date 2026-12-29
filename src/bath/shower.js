import * as T from 'three';
import {group,add,cyl,turn,box,peg,wire,quad,visualOnly} from '../base/form.js';
import {divider,west,vanityZ} from './lining.js';

const half=Math.PI/2;
export const lipZ=3.455;

function screen(parent,m,barriers){
  const panel=group(parent,'Fixed shower return',[divider,0,lipZ]);
  const h=2.082,w=vanityZ-lipZ;
  barriers.box(divider,lipZ+w*.5,.031,w,54,56.16);
  box(panel,m.rim,[0,.036,w*.5],[.03,.029,w],.0016);
  box(panel,m.gun,[0,.05,w*.5],[.017,.005,w],.001);
  box(panel,m.nickel,[0,1.09,w-.012],[.025,2.124,.024],.0016);
  box(panel,m.nickel,[0,2.143,w*.5],[.017,.024,w],.0012);
  // Thin glass gives a long green path along the edge. The screen is carried
  // by the foot and back channels plus a tie across the top corner.
  box(panel,m.dark(0x506660),[0,1.091,0],[.009,h,.0035],.00083);
  const glass=visualOnly(quad(panel,m.pane,[0,1.091,w*.5],[w,h],[0,half,0],false));
  glass.name='Laminated partition';glass.renderOrder=2;
  const reach=divider-west;
  cyl(panel,m.nickel,[-reach*.5,2.178,.055],.008,reach,18,undefined,[0,0,half]);
  cyl(panel,m.rim,[-reach+.004,2.178,.055],.023,.008,24,undefined,[0,0,half]);
  box(panel,m.nickel,[0,2.147,.055],[.024,.08,.043],.003);
  for(const z of [.044,.066])
    cyl(panel,m.gun,[.0123,2.122,z],.0024,.0015,10,undefined,[0,0,half]);
}

// A cradle, hose and single low-flow handset. The recovering main is in the
// wall. A closed pressure-balanced thermostatic cartridge feeds the hose.
function softened(parent,mat,pos,r,h,k=24,rot=[0,0,0]){
  const v=h/2,b=Math.min(.0011,r*.081);
  const pin=turn(parent,mat,pos,[[0,-v],[r-b,-v],[r,-v+b],[r,v-b],[r-b,v],[0,v]],k);
  pin.rotation.set(...rot);
  return pin;
}
function showerSet(parent,m){
  const runner=group(parent,'Recovery shower',[west,0,3.702]);
  const supply=group(runner,'Thermostat',[0,1.072,0]);
  for(const z of [-.077,.077]){
    cyl(supply,m.rim,[.003,0,z],.032,.006,24,undefined,[0,0,half]);
    cyl(supply,m.nickel,[.009,0,z],.032,.007,24,undefined,[0,0,half]);
    cyl(supply,m.nickel,[.041,0,z],.015,.061,20,undefined,[0,0,half]);
  }
  cyl(supply,m.nickel,[.072,0,0],.025,.19,28,undefined,[half,0,0]);
  for(const s of [-1,1]){
    cyl(supply,m.gun,[.072,0,s*.098],.023,.006,22,undefined,[half,0,0]);
    softened(supply,m.nickel,[.072,0,s*.119],.0255,.041,28,[half,0,0]);
    box(supply,m.rim,[.098,0,s*.119],[.005,.008,.035],.002);
    for(let i=0;i<9;i++){
      const a=-.8+i*.2;
      box(supply,m.rim,[.072+.0248*Math.cos(a),.0248*Math.sin(a),s*.088],
        [.001,.0015,i%4===0?.012:.006],0,{rot:[0,0,a]});
    }
  }
  cyl(supply,m.bronze,[.072,-.034,0],.012,.027,21);
  const riser=group(runner,'Slider rail',[.060,0,-.082]);
  cyl(riser,m.nickel,[0,1.764,0],.0107,.864,22);
  for(const y of [1.347,2.181]){
    cyl(riser,m.rim,[-.055,y,0],.026,.01,22,undefined,[0,0,half]);
    cyl(riser,m.nickel,[-.03,y,0],.011,.06,18,undefined,[0,0,half]);
    cyl(riser,m.nickel,[0,y,0],.014,.039,18);
  }
  softened(riser,m.gun,[0,1.958,0],.019,.072);
  softened(riser,m.rim,[.039,1.958,.02],.016,.092,18,[half,0,0]);
  peg(riser,m.nickel,[0,1.958,0],[.04,1.958,.033],.012);
  const hand=group(runner,'Pulsing hand shower',[.099,1.958,-.017]);
  hand.rotation.z=-.202;
  softened(hand,m.rim,[0,0,0],.019,.037,22);
  cyl(hand,m.nickel,[0,.036,0],.0135,.218,28,.014).name='Handset grip';
  cyl(hand,m.gun,[0,-.076,0],.0129,.006,24);
  turn(hand,m.nickel,[0,-.106,0],[[.0065,0],[.008,.001],[.012,.006],[.014,.025],[.0135,.027]],24).name='Hose crimp';
  const head=group(hand,'Microjet plate',[.041,.164,0]);
  head.rotation.z=-1.953;
  turn(head,m.nickel,[0,0,0],[[0,-.039],[.018,-.037],[.025,-.028],[.039,-.022],
    [.052,-.019],[.054,-.015],[.054,-.002],[.052,0],[.048,0],[.046,-.004],[0,-.004]],32);
  cyl(head,m.gun,[0,-.002,0],.0474,.004,32).name='Jet surround';
  for(const [r,qty] of [[.013,7],[.028,13],[.043,19]])for(let k=0;k<qty;k++){
    const a=k*Math.PI*2/qty;
    turn(head,m.matte(0x8e938d),[r*Math.sin(a),0,r*Math.cos(a)],
      [[.00167,0],[.00147,.00231],[.00078,.00231],[.00064,0]],6).name='Nozzle';
  }
  const tip=new T.Vector3(0,-.105,0).applyQuaternion(hand.quaternion).add(hand.position);
  wire(runner,m.rim,[[.072,1.028,0],[.072,.953,.003],[.076,.579,.046],
    [.118,.484,.065],[.185,.46,.06],[.245,.526,.029],[.236,.737,.018],
    [.135,1.274,.015],[.077,1.769,-.013],tip.toArray()],.0068,10,58).name='Insulated hose';
}
function flask(shelf,m,x,z,angle,idx){
  const bottle=group(shelf,idx?'Willow rinse':'Pear wash',[x,0,z],angle);
  const radius=.0287;
  turn(bottle,idx?m.pine:m.amber,[0,0,0],[
    [0,0],[.024,0],[.027,.001],[radius,.005],[radius,.112],[.028,.117],
    [.024,.121],[.014,.124],[.011,.126],[.011,.134],[0,.134]
  ],25).name='Returnable flask';
  const band=new T.CylinderGeometry(radius+.00033,radius+.00033,.067,25,1,true);
  const uv=band.attributes.uv;
  for(let i=0;i<uv.count;i++)
    uv.setXY(i,.005+uv.getX(i)*.99,(uv.getY(i)*.49+.005)+(1-idx)*.5);
  add(bottle,band,m.label,[0,.058,0],null,'Paper band');
  cyl(bottle,m.rim,[0,.1335,0],.013,.012,24);
  cyl(bottle,m.bronze,[0,.1396,0],.013,.002,20);
  cyl(bottle,m.gun,[0,.1435,0],.0075,.011,20);
  cyl(bottle,m.gun,[0,.151,0],.0125,.009,20);
  box(bottle,m.gun,[0,.15,-.015],[.013,.008,.047],.0022,{rot:[-.09,0,0]});
  box(bottle,m.gun,[0,.143,-.036],[.011,.009,.007],.002);
}
function caddy(parent,m){
  const shelf=group(parent,'Refill shelf',[-3.626,1.147,vanityZ-.076]);
  const tray=box(shelf,m.walnut,[0,-.011,0],[.383,.022,.152],.003,{swap:true});
  tray.geometry.userData.lmTop=[.383,.152,.011];
  const ids=tray.geometry.attributes.chartFace;
  for(let i=0;i<ids.count;i++)ids.setX(i,ids.getX(i)===2?4:0);
  for(const x of [-.148,.148]){
    box(shelf,m.rim,[x,-.082,.072],[.025,.162,.008],.001);
    box(shelf,m.rim,[x,-.025,.009],[.025,.006,.12],.001);
    peg(shelf,m.rim,[x,-.135,.072],[x,-.026,-.033],.0048);
    cyl(shelf,m.bronze,[x,-.149,.068],.004,.003,12,undefined,[half,0,0]);
  }
  flask(shelf,m,.084,.009,-.119,1);
  flask(shelf,m,-.012,-.003,.213,0);
  const pot=group(shelf,'Salt pot',[-.119,.0075,-.001]);
  turn(pot,m.white,[0,-.0075,0],[
    [0,0],[.028,0],[.030,.002],[.034,.006],[.035,.014],[.038,.051],[.037,.059],[.035,.061],[0,.061]
  ],24).name='Glazed jar';
  cyl(pot,m.gun,[0,.0535,0],.037,.002,24);
  cyl(pot,m.oak,[0,.059,0],.039,.01,26);
}
export function shower(parent,m,barriers){
  screen(parent,m,barriers);
  showerSet(parent,m);caddy(parent,m);
  barriers.box(west+.128,3.699,.268,.335,54.44,56.273);
  barriers.box(-3.626,vanityZ-.076,.385,.152,54.973,55.321);
}
