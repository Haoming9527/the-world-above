import {strip} from './timber.js';
import {cargoHub} from './articulation.js';
import {S,swatch,tone,cut,X,Y,Z,sides,PI,TAU,shift} from './shop.js';

const varnish=swatch('timber',0xd8bfaa);
const clay=swatch('coat',0xad4c32);
const glass=swatch('glaze',0xde2e1c);
const reflector=swatch('glaze',0xfeb73c);
const frost=swatch('coat',0xf3ecda,.086);
const tarpaulin=swatch('sack',0x818666,.183);
const angle=swatch('steel',0xafaea4);
const chaincase=swatch('coat',0x4b5453);
const lining=swatch('sack',0x654a3e);
const plinth=tone(S.paint,.51);

function roadWheel(g,side){
  const [dx,y,z]=cargoHub;
  const c=[side*dx,y,z],n=g.steps(64,28,24);
  g.section(side===1?'starboard':'port');
  // A broad 55-406 tyre. Contact compression is imposed after rotation.
  const casing=g.near?[
    [-.015,.209],[-.018,.214],[-.024,.219],[-.026,.226],[-.026,.24],[-.023,.25],[-.019,.255],[-.012,.259],
    [0,.262],[.012,.259],[.019,.255],[.023,.25],[.026,.24],[.026,.226],[.024,.219],[.018,.214],[.015,.209]
  ]:[[-.018,.207],[-.025,.236],[0,.262],[.025,.236],[.018,.207]];
  g.turn(S.rubber,c,X,casing,n);
  const rim=g.far?[[.020,.212],[.012,.187],[-.012,.187],[-.020,.212]]:
    [[.017,.214],[.019,.212],[.017,.202],[.013,.191],[-.013,.191],[-.017,.202],[-.019,.212],[-.017,.214]];
  g.turn(S.gun,c,X,rim,n);
  if(!g.far){
    const strip=g.near?[[.0262,.230],[.0261,.234]]:[[.02374,.230],[.02476,.234]];
    if(side===-1)for(const p of strip)p[0]*=-1;
    g.turn(S.enamel,c,X,side===1?strip.reverse():strip,n);
  }
  const count=g.steps(28,16,8);
  for(let i=0;i<count;i++){
    const s=i%2===0?1:-1,t=i*TAU/count,a=t+(i%4<2?-.53:.53);
    const p=shift(c,s*.027,.036*Math.cos(a),.036*Math.sin(a));
    const q=shift(c,s*.003,.193*Math.cos(t),.193*Math.sin(t));
    g.pipe(S.steel,p,q,g.near?.00133:.0019,g.near?5:3);
  }
  g.barrel(S.cast,c,X,.036,.067,g.steps(24,12,6));
  for(const s of sides){
    g.barrel(S.gun,shift(c,.028*s),X,.043,.008,g.steps(24,12,6));
    if(!g.far)g.barrel(S.steel,shift(c,.033*s),X,.031,.004,g.near?18:8);
  }
  if(g.far)return;
  const rotor=shift(c,-.045*side);
  g.turn(S.steel,rotor,X,[[-.0014,.061],[-.0014,.077],[.0014,.077],[.0014,.061],[-.0014,.061]],g.near?36:18);
  for(let i=0;i<5;i++){
    const t=TAU*i/5;
    g.pipe(S.steel,rotor,shift(rotor,0,Math.cos(t)*.065,Math.sin(t)*.065),.004,g.near?6:4);
  }
  g.barrel(S.lock,rotor,X,.018,.034,g.near?18:8);
  if(g.near){
    g.barrel(S.steel,shift(c,.036*side),X,.016,.009,18);
    for(let i=0;i<5;i++){
      const t=i*TAU/5;
      g.screw(shift(c,side*.035,.023*Math.cos(t),.023*Math.sin(t)),[side,0,0],.0037,S.steel);
    }
  }
}

function bed(g){
  const [dx,y,z]=cargoHub;
  g.section('undersling');
  // The rear sprocket remains at its belt tension setting. The compact
  // reduction box drives the transverse axle through an enclosed transfer.
  g.barrel(S.cast,[0,y,z],X,.037,.594,g.steps(14,8,5));
  g.barrel(S.gun,[0,y,z],X,.068,.183,g.steps(26,12,6));
  g.rail(chaincase,[0,.349,1.128],[0,y,z],.066,.103,.012);
  g.barrel(chaincase,[0,.35,1.14],X,.056,.071,g.steps(24,12,6));
  for(const side of sides){
    g.pipe(S.paint,[side*.064,.35,1.14],[side*.203,.285,1.505],.023,g.steps(14,7,4));
    g.pipe(S.paint,[side*.198,.274,1.473],[side*.201,.502,1.841],.023,g.steps(14,7,4));
    g.pipe(S.cast,[side*.193,.271,1.49],[side*.201,.478,1.197],.021,g.steps(12,6,4));
    g.barrel(S.lock,[side*.192,y,z],X,.048,.054,g.steps(20,10,6));
    g.barrel(S.steel,[side*.348,y,z],X,.013,.13,g.steps(12,7,4));
    if(!g.far){
      g.barrel(S.gun,[side*.405,y,z],X,.018,.014,g.near?16:6);
      g.screw([side*.412,y,z],[side,0,0],.011,S.nickel);
      g.rail(S.cast,[side*.295,y,z],[side*.31,.325,1.442],.023,.025,.004);
      g.box(S.iron,[side*.317,.306,1.44],[.029,.044,.037],.005);
      g.rail(S.steel,[side*.225,.28,z],[side*.249,.525,1.586],.024,.026,.002);
      g.rail(S.paint,[side*.25,.451,1.56],[side*.245,.529,1.594],.035,.036,.004);
    }
    g.rail(S.paint,[side*.206,.526,1.174],[side*.206,.526,1.891],.043,.063,.0038);
    const c=[side*dx,y,z];
    if(!g.far){
      const arc=g.near?[[-.041,.272],[-.039,.277],[-.031,.281],[.031,.281],[.039,.277],[.041,.272]]:
        [[-.04,.279],[.04,.279]];
      g.turn(S.cast,c,X,arc,g.near?34:16,-1.418,1.591);
      g.box(S.seal,[side*dx,.243,1.769],[.084,.129,.011],.0024,[-.15,0,0]);
      for(const dz of [-.167,.167]){
        g.rail(S.cast,[side*.345,.48,z+dz],[side*.345,.565,z+dz],.033,.033,.002);
        g.rail(S.gun,[side*.324,.499,z+dz],[side*.401,.499,z+dz],.022,.035,.003);
      }
    }
  }
  g.section('battery');
  g.box(S.cast,[0,.463,1.246],[.334,.177,.237],.0138);
  if(!g.far){
    g.box(chaincase,[0,.456,1.123],[.262,.127,.034],.0058);
    for(let i=-2;i<=2;i++)g.box(S.iron,[0,.453+i*.02,1.105],[.172,.011,.008],.002);
    for(const sign of sides)g.screw([sign*.108,.457,1.106],[0,0,-1],.006,S.nickel);
  }
  g.section('load platform');
  g.box(plinth,[0,.573,1.533],[.878,.056,.843],.008);
  g.box(S.cast,[0,.559,1.955],[.864,.046,.042],.006);
  for(const side of sides){
    const p=[.361*side,.561,1.970];
    g.box(S.lock,p,[.125,.053,.015],.003);
    g.section('tail lamp');
    g.box(glass,shift(p,-.011*side,0,.007),[.079,.037,.008],.0025);
    g.section('load platform');
    g.box(reflector,shift(p,.041*side,0,.007),[.025,.036,.008],.0013);
  }
  if(g.near)for(const side of sides)for(let j=-1;j<=1;j++){
    const p=[side*.439,.571,1.534+j*.262];
    g.screw(p,[side,0,0],.008,S.steel);
  }
}

function chest(g){
  g.section('insulated case');
  g.box(S.paint,[0,.955,1.526],[.842,.731,.807],.014);
  g.box(tone(S.paint,.77),[0,1.33,1.526],[.864,.039,.824],.01);
  g.box(frost,[0,1.35,1.526],[.828,.015,.787],.0047);
  for(const side of sides){
    const p=[.421*side,.969,1.53];
    const axis=[side,0,0];
    g.box(tone(S.paint,.87),shift(p,0,-.234,0),[.007,.242,.789],.003);
    g.box(frost,shift(p,0,-.114,0),[.008,.015,.801],.002);
    for(const dz of [-.371,.367])g.box(angle,shift(p,0,-.019,dz),[.014,.711,.026],.0035);
    const emblem=shift(p,.001*side,.115,0);
    g.box(S.iron,emblem,[.009,.266,.276],.0027);
    g.tag(S.flower,shift(emblem,.0047*side),[0,0,-.251*side],[0,.249,0]);
    if(!g.far){
      for(const dz of [-.371,.367])for(const h of [-.301,.274])
        g.screw(shift(p,.007*side,h,dz),axis,.0054,S.nickel);
    }
  }
  g.section('loading door');
  g.box(S.lock,[0,.955,1.927],[.806,.687,.018],.007);
  g.box(S.paint,[0,.955,1.939],[.776,.652,.022],.0067);
  for(const side of sides){
    g.box(S.cast,[.409*side,.957,1.935],[.032,.703,.044],.0038);
    g.section('running lamp');
    g.box(glass,[.39*side,1.317,1.943],[.053,.024,.016],.003);
    g.section('loading door');
  }
  const sign=[0,1.135,1.95];
  g.box(S.brassDark,sign,[.428,.125,.006],.002);
  g.tag(S.mail,shift(sign,0,0,.0033),[.408,0,0],[0,.106,0]);
  for(let j=0;j<2;j++){
    const y=.68+j*.115;
    g.patch(frost,2,1,(u,v)=>[.468*(u-.5),y+.075*(1-Math.abs(2*u-1))+.044*(v-.5),1.9504]);
  }
  if(!g.far){
    for(const side of sides){
      const hinge=[-.391,.961+.217*side,1.954];
      g.box(S.gun,shift(hinge,.037),[.112,.046,.01],.003);
      g.barrel(S.steel,hinge,Y,.013,.091,g.near?16:6);
      for(const j of sides)g.screw(shift(hinge,.043+j*.019,0,.005),Z,.0048,S.steel);
    }
    g.box(S.gun,[.296,.961,1.955],[.127,.046,.014],.0034);
    g.barrel(S.brassDark,[.314,.96,1.962],Z,.019,.012,g.near?14:6);
    g.box(S.lock,[.287,.961,1.97],[.068,.011,.009],.002);
  }
}

function harvest(g){
  g.section('return crates');
  g.box(S.strap,[0,.784,1.531],[.749,.372,.758],.008);
  for(const side of sides){
    const axis=side*.388;
    for(const z of [1.169,1.894])g.box(varnish,[axis,.782,z],[.041,.368,.041],.005);
    for(let i=0;i<(g.far?2:4);i++){
      const h=g.far?.183:.0915;
      const y=.601+(i+.5)*h;
      const timber=tone(varnish,.9+.155*Math.sin(i*4));
      g.board(timber,[side*.412,y,1.531],[.781,h-.009,.017],i+3,.003,[0,PI*.5,0]);
      g.board(timber,[0,y,1.531+.386*side],[.804,h-.009,.018],i+8,.003);
      if(g.near){
        for(const z of [1.169,1.894]){
          g.screw([side*.4203,y,z],[side,0,0],.0057,S.iron);
          g.screw([side*.388,y,1.9255],Z,.0057,S.iron);
        }
      }
    }
    if(!g.far){
      g.tag(S.label,[.4208*side,.829,1.519],[0,0,-side*.25],[0,.061,0]);
    }
  }
  g.section('waxed cover');
  g.box(tarpaulin,[0,.968,1.531],[.849,.042,.799],.012);
  const run=g.steps(34,16,5);
  g.patch(tarpaulin,run,run,(u,v)=>{
    const x=(u-.5)*.847,z=(.5-v)*.802;
    const dip=.045*Math.exp(-((Math.abs(x)-.236)**2)*876);
    const billow=Math.sin(u*PI)*Math.sin(v*PI);
    const fold=.011*Math.cos(x*47+z*5)*Math.cos(z*27);
    return [x,.972+billow*(.112-dip+fold),1.529+z];
  });
  for(const side of sides){
    const x=side*.236;
    const line=[[.566,1.112],[.606,1.124],[.936,1.124],[.98,1.127],[.989,1.133],[.992,1.144]];
    for(let i=1;i<10;i++)line.push([.9915+.035*Math.sin(i*PI*.1),1.144+i*.0773]);
    line.push([.992,1.917],[.987,1.929],[.976,1.934],[.945,1.934],[.612,1.953],[.581,1.955]);
    strip(g,lining,x,line,.046,.006);
    if(!g.far){
      g.box(S.brassDark,[x,.717,1.948],[.067,.052,.013],.004);
      g.box(S.hem,[x,.719,1.956],[.039,.033,.008],.002);
    }
  }
}
export function delivery(g,orchard=false){
  for(const side of sides)roadWheel(g,side);
  bed(g);
  if(orchard)harvest(g);else chest(g);
}

