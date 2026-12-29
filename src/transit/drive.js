import {m,halves,tau,seq} from './form.js';

// All turned parts use the axle as origin. The width between the backs of
// the wheel flanges is 1.36 m. The 355 mm tread runs over the rail head,
// with 7 mm nominal lateral clearance from gauge face to flange root.
export function wheel(g,level){
  const full=!level;
  const points=full?40:12;
  g.rod(m.frame,[-.982,0,0],[.982,0,0],.079,full?16:8);
  for(const s of halves){
    if(!full){
      g.rod(m.bright,[s*.685,0,0],[s*.795,0,0],.355,16);
      g.rod(m.frame,[s*.795,0,0],[s*.809,0,0],.329,16,.311);
      g.rod(m.blackSteel,[s*.81,0,0],[s*.931,0,0],.163,10);
      continue;
    }
    g.axle(m.steel,[[.679,.118],[.659,.166],[.661,.189],[.707,.242],[.707,.289],[.679,.316],[.679,.367]],s,points);
    g.axle(m.smoke,[[.679,.367],[.684,.376],[.698,.378],[.706,.373],[.711,.362],[.716,.355]],s,points);
    g.axle(m.bright,[[.716,.355],[.781,.355],[.804,.353],[.812,.348]],s,points);
    g.axle(m.smoke,[[.812,.348],[.815,.344],[.815,.318],[.799,.297]],s,points);
    g.axle(m.frame,[[.799,.297],[.764,.284],[.75,.265],[.747,.247],[.785,.175],[.811,.164],[.823,.112]],s,points);
    g.axle(m.blackSteel,[[.823,.112],[.828,.101],[.828,.073]],s,24);
    // Ventilated brake rotor inside the web, with axially floating carrier.
    g.axle(m.frame,[[.478,.082],[.482,.126],[.53,.136],[.541,.193],[.576,.193],[.569,.118],[.57,.081]],s,24);
    for(const a of [.507,.574]){
      g.axle(m.steel,[[a,.139],[a,.228],[a+.006,.239],[a+.017,.239],[a+.019,.145]],s,28);
      g.axle(m.silver,[[a+.0195,.222],[a+.0195,.158]],s,28);
    }
    for(let k=0;k<14;k++){
      const a=k*tau/14;
      g.box(m.frame,[s*.55,.202*Math.cos(a),.202*Math.sin(a)],[.054,.068,.011],0,[a,0,0]);
    }
    for(let k=0;k<8;k++){
      const a=k*tau/8,y=.151*Math.cos(a),z=.151*Math.sin(a);
      g.rod(m.smoke,[s*.781,y,z],[s*.816,y,z],.019,6);
    }
  }
}
function cast(g,s,lite=false){
  // The side member rises over each axle box and drops between the wheels
  // to admit the air spring. Sweep a chamfered section along the full beam.
  const shape=lite?[[-.104,-.059],[.104,-.059],[.104,.059],[-.104,.059],[-.104,-.059]]:[[-.104,-.053],[-.096,-.069],[.086,-.069],[.105,-.05],
    [.105,.05],[.084,.069],[-.092,.069],[-.104,.055],[-.104,-.053]];
  const arc=[[-1.376,.635],[-1.337,.649],[-1.114,.667],[-.963,.663],[-.857,.649],[-.655,.566],
    [-.476,.498],[-.306,.463],[.306,.463],[.476,.498],[.655,.566],[.857,.649],[.963,.663],[1.114,.667],[1.337,.649],[1.376,.635]];
  g.grid(m.frame,arc.map((_,i)=>i),shape.map((_,i)=>i),(k,j)=>[s*(1.02+shape[j][0]),arc[k][1]+shape[j][1],arc[k][0]],
    [0,-1,0],(k,j)=>[arc[k][0],j*.081]);
  for(const a of halves){
    const z=a*1.05;
    if(lite){
      g.rod(m.steel,[s*.88,.355,z],[s*1.163,.355,z],.164,12,.128);
      g.rod(m.smoke,[s*1.15,.355,z],[s*1.182,.355,z],.086,10);
      g.box(m.steel,[s*1.037,.371,z-a*.245],[.146,.105,.41],0,[a*.176,0,0]);
      g.box(m.frame,[s*1.026,.543,z],[.216,.179,.267]);
      g.rod(m.blackSteel,[s*1.167,.345,a*.942],[s*1.164,.599,a*.705],.039,7);
      g.rod(m.frame,[s*1.009,.41,a*.596],[s*1.148,.41,a*.596],.086,8);
      continue;
    }
    g.box(m.frame,[s*1.021,.644,a*1.373],[.201,.134,.02],.009);
    g.box(m.steel,[s*1.02,.591,z],[.261,.075,.395],.012);
    g.box(m.blackSteel,[s*1.01,.529,z],[.266,.056,.262],.01);
    // The sealed bearing stays on the stationary part of the axle box.
    const cap=(x,y=0,d=0)=>[s*x,.355+y,z+d];
    g.rod(m.frame,cap(.846),cap(1.119),.165,24);
    g.rod(m.steel,cap(1.119),cap(1.161),.151,24,.134);
    g.rod(m.smoke,cap(1.159),cap(1.169),.111,20,.102);
    g.rod(m.frame,cap(1.162),cap(1.177),.075,16,.06);
    for(let i=0;i<6;i++){
      const p=i*tau/6;
      g.rod(m.steel,cap(1.131,.117*Math.sin(p),.117*Math.cos(p)),cap(1.166,.117*Math.sin(p),.117*Math.cos(p)),.0172,6);
    }
    g.box(m.steel,[s*1.033,.368,z-a*.24],[.152,.121,.427],.017,[a*.177,0,0]);
    g.rod(m.steel,[s*.941,.413,a*.599],[s*1.14,.413,a*.599],.093,16);
    g.rod(m.smoke,[s*1.138,.413,a*.599],[s*1.157,.413,a*.599],.041,8);
    const damper=(f)=>[s*1.164,.349+.249*f,a*(.941-.237*f)];
    g.rod(m.frame,damper(0),damper(.61),.047,12);
    g.rod(m.bright,damper(.60),damper(1),.024,10);
    for(const p of [damper(0),damper(1)])g.rod(m.steel,[s*1.073,p[1],p[2]],[s*1.189,p[1],p[2]],.039,12);
    // Electrical speed pickup and restrained brake hose mounted away from
    // the wearing tread and flanging envelope.
    g.bend(m.bellows,[cap(1.18),cap(1.227,.024),cap(1.216,.125,a*.104),cap(1.166,.246,a*.213),
      cap(1.074,.292,a*.245)],.011,7,12);
    for(const t of [-1,1]){
      const z0=z+a*t*.181;
      g.rod(m.frame,[s*.934,.392,z0],[s*1.094,.392,z0],.068,12);
      g.box(m.steel,[s*1.008,.455,z0],[.136,.149,.103],.011);
    }
    g.box(m.blackSteel,[s*.566,.461,z-a*.211],[.159,.268,.125],.016,[a*.43,0,0]);
    g.rod(m.steel,[s*.535,.533,z-a*.192],[s*.799,.553,z-a*.33],.046,10);
    g.box(m.frame,[s*.874,.535,z-a*.34],[.245,.112,.109],.012);
    // Travel stops keep the lower end of the flexible air spring captive.
    g.box(m.steel,[s*1.047,.565,a*.356],[.21,.082,.071],.012);
    g.rod(m.smoke,[s*1.052,.604,a*.356],[s*1.052,.686,a*.356],.044,9);
  }
  if(lite){
    g.rod(m.bellows,[s*.958,.47,0],[s*.958,.825,0],.259,12);
    g.rod(m.steel,[s*.958,.803,0],[s*.958,.863,0],.237,12);
    return;
  }
  g.rod(m.frame,[s*.958,.472,0],[s*.958,.534,0],.29,24);
  // Turn a continuous profile across both folds. The rubber bead is
  // captured between the steel seats at y=.534 and y=.802.
  const rubber=[[.531,.215],[.539,.23],[.553,.25],[.58,.262],[.611,.264],
    [.637,.26],[.656,.254],[.67,.254],[.693,.259],[.717,.261],[.745,.256],
    [.769,.241],[.785,.223],[.792,.214],[.804,.201]];
  g.grid(m.bellows,seq(32,0,tau),rubber,(t,[y,r])=>[s*.958+Math.sin(t)*r,y,Math.cos(t)*r],
    [0,0,1],(t,[y])=>[t*.249,y-.531]);
  g.rod(m.steel,[s*.958,.802,0],[s*.958,.87,0],.229,24);
  g.rod(m.steel,[s*.631,.374,-.445],[s*1.184,.565,-.394],.034,9);
  g.rod(m.silver,[s*.635,.377,-.444],[s*.73,.413,-.435],.041,10);
}
export function truck(g,level){
  if(level){
    for(const s of halves)cast(g,s,true);
    g.box(m.frame,[0,.551,0],[2.097,.428,1.04]);
    return;
  }
  for(const s of halves){
    cast(g,s);
    g.box(m.frame,[0,.492,s*.359],[1.91,.181,.203],.016);
    g.rod(m.frame,[-.525,.393,s*.598],[.448,.393,s*.598],.199,22);
    for(let j=0;j<4;j++)g.rod(m.steel,[-.341+.11*j,.393,s*.598],[-.325+.11*j,.393,s*.598],.208,16);
    g.box(m.blackSteel,[-.317*s,.396,s*.841],[.223,.342,.728],.054);
    g.rod(m.steel,[-.474*s,.355,s*1.05],[-.203*s,.355,s*1.05],.183,18);
    for(let i=0;i<3;i++){
      const p=([x,y,z])=>[s*(x+.022*i),y+i*.015,s*z];
      g.bend(m.bellows,[[.281,.537,.548],[.479,.591,.483],[.561,.481,.218],[.617,.71,.147],[.646,.858,.192]].map(p),.014,8,16);
    }
  }
  g.box(m.frame,[0,.517,0],[1.949,.241,.442],.026);
  g.rod(m.steel,[0,.611,0],[0,.872,0],.257,24);
}
