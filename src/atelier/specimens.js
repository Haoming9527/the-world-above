import {group,box,cyl,turn,wire,ring,ball,peg} from '../base/form.js';
import {glaze,sheet,up,TURN,TOP,alongX} from './fabrication.js';
import {rng} from '../base/space.js';

function cutting(g,m,x,z,yaw,k,right){
  const b=group(g,right?'Cutting 38-B':'Cutting 38-C',[x,0,z],yaw);
  // Holes in the bark are lenticels. A short shoot has a bud just above
  // each leaf scar, pointing toward the upper end.
  b.scale.set(k,k,k);
  const rand=rng(right?1002:1410);
  const points=[[-.113,.0047,0],[-.058,.0047,-.0016],[.018,.0047,.001],[.067,.0047,.005],[.11,.0047,.0054]];
  for(let i=0;i<4;i++){
    const a=points[i],c=points[i+1];
    peg(b,m.scion,a,c,.0047,14,.0047);
    for(let j=0;j<8;j++){
      const t=rand(.03,.97),p=rand(-2,2);
      const dx=a[0]*(1-t)+c[0]*t,oz=a[2]*(1-t)+c[2]*t;
      const y=.0047+.0045*Math.cos(p),z=oz+.0045*Math.sin(p);
      peg(b,m.fumed,[dx,y,z],[dx+.00097,y,z],.00035,4,.00038);
    }
    if(i>=1){
      const bud=group(b,'Dormant bud',a);
      bud.rotation.x=right?[-.3,.922,-.982,.031][i]:[0,-.922,1.382,-.737][i];
      ball(bud,m.bark,[0,.004,0],[.004,.0024,.003],8);
      peg(bud,m.scion,[-.001,.004,0],[.008,.0092,0],.0027,10,.00025);
      peg(bud,m.bark,[-.002,.0038,0],[.0022,.0077,0],.0033,9,.00071);
    }
  }
  for(const [idx,d] of [[0,-1],[4,1]]){
    const [X,Y,Z]=points[idx];
    cyl(b,m.oak,[X+.00012*d,Y,Z],.00384,.00042,14,.00384,alongX);
  }
  return b;
}

function sheathedKnife(g,m){
  const d=group(g,'Folding knife · closed',[-.074,0,.055],-.146);
  // The folded blade is entirely inside the two polished bolsters.
  for(const s of [-1,1]){
    cyl(d,m.oiled,[s*.047,.0075,0],.011,.015,18);
    cyl(d,m.oil,[s*.047,.0073,0],.01104,.0024,18);
    cyl(d,m.brass,[s*.047,.015,0],.0034,.00128,16,.00285);
    cyl(d,m.champagne,[s*.047,.01574,0],.00164,.00025,10);
  }
  box(d,m.oiled,[0,.0075,0],[.094,.01495,.0219],.0016,{swap:'x',u:.32,v:.83});
  box(d,m.oil,[0,.0073,0],[.094,.0023,.02205],.00051);
  box(d,m.brass,[.018,.0149,0],[.013,.0016,.0045],.0007);
  box(d,m.champagne,[-.034,.0076,0],[.002,.0153,.0224],.001);
}

export function tools(root,m){
  const mat=group(root,'Rubber mat',[.091,TOP,.406],-.056);
  const W=.3552,D=.2272,th=.0037;
  box(mat,m.shade,[0,th/2,0],[W,th,D],.0008);
  sheet(mat,m,'pad',[0,th+.00008,0],W-.0002,D-.0002,up,0x6d9284);
  const g=group(mat,'Scion wood',[0,th+.00008,0]);
  cutting(g,m,-.026,-.043,.04,1.017,true);
  cutting(g,m,-.023,-.012,.012,.833,false);
  sheathedKnife(g,m);
  const tag=group(g,'38-C tag',[.09,.00004,.040],-.135);
  box(tag,m.leaf,[0,.00036,0],[.073,.0008,.038],.00017);
  sheet(tag,m,'slip',[0,.00082,0],.073,.038,up);
  ring(tag,m.champagne,[-.031,.00084,0],.0022,.00041,up,12);
  wire(g,m.thread,[[.059,.001,.036],[.054,.0014,.024],[.044,.00067,.013],[.027,.00097,.003],[.022,.006,-.008]],.00057,6,12);
  ring(g,m.thread,[.022,.0043,-.0089],.0043,.00058,[0,TURN,0],15);

  // A partly used roll, with a real bore and separate core, waiting to the right.
  const tape=group(root,'Linen roll',[.385,TOP,.432]);
  turn(tape,m.wax,[0,0,0],[
    [.021,0],[.0345,0],[.0355,.0013],[.0355,.0125],[.0355,.0238],[.0347,.025],[.021,.025],[.021,0]
  ],32);
  turn(tape,m.fumed,[0,0,0],[
    [.019,0],[.021,0],[.021,.0251],[.019,.0251],[.019,0]
  ],32);
  for(let j=0;j<3;j++){
    turn(tape,m.leaf,[0,.02506,0],[[.025+.0038*j,0],[.0246+.0038*j,0]],32);
  }
  const ruler=group(root,'Brass ruler',[.41,TOP,.327],1.226);
  box(ruler,m.champagne,[0,.0012,0],[.111,.0024,.018],.0007);
  sheet(ruler,m,'tray',[0,.00246,0],.111,.017,up);
}

export function brushes(root,m){
  const d=group(root,'Celadon',[.794,TOP,.381],.36);
  const cup=turn(d,m.celadon,[0,0,0],[
    [.0001,.004],[.028,.004],[.031,0],[.036,0],[.036,.005],[.038,.009],
    [.039,.052],[.041,.087],[.044,.114],[.045,.117],[.045,.12],
    [.044,.1215],[.041,.1215],[.04,.119],[.039,.113],[.036,.088],[.034,.053],
    [.033,.015],[.031,.01],[.0001,.01]
  ],36);
  glaze(cup,11);
  turn(d,m.white,[0,.118,0],[[.0451,-.001],[.0451,.002],[.044,.0036],[.041,.0036],[.0402,.002]],36);
  for(const [i,[angle,len,r,finish]] of [[-.78,.208,.004,m.fumed],[.43,.171,.0034,m.oil],[1.84,.191,.0033,m.oak],[3.19,.192,.0042,m.rust],[4.073,.175,.0038,m.shade]].entries()){
    const hand=group(d,'Reed '+i,[0,0,0],angle);
    const x=.015;
    const shaft=group(hand,'Grip',[x,.01+.00075,0]);
    shaft.rotation.z=-Math.atan((.04-r-x)/.109);
    cyl(shaft,finish,[0,len/2,0],r,len,12);
    if(i%2===0){
      cyl(shaft,m.champagne,[0,len-.008,0],r+.00005,.016,12,r+.00018);
      turn(shaft,m.bark,[0,len,0],[[r,0],[r*1.15,.007],[.003,.014],[.00034,.029]],12);
    }else{
      cyl(shaft,m.brass,[0,len-.008,0],r+.00002,.004,12);
      cyl(shaft,m.light,[0,len+.006,0],r,.012,12,.00083);
      cyl(shaft,m.metal,[0,len+.0133,0],.00083,.0026,10,.0001);
    }
  }

  const c=group(root,'Glaze jars',[-.112,TOP,.138],-.11);
  for(const [x,r,h,mat] of [[-.071,.046,.117,m.rust],[.046,.042,.058,m.celadon]]){
    const jar=group(c,'Wax pot',[x,0,0]);
    const pottery=turn(jar,mat,[0,0,0],[
      [.001,.004],[r*.6,.004],[r*.64,0],[r*.76,0],[r*.76,.004],
      [r*.89,.009],[r,h*.3],[r,h*.67],[r*.915,h*.79],
      [r*.78,h*.89],[r*.73,h*.916],[r*.815,h*.94],[r*.81,h*.986],[r*.724,h],
      [r*.646,h],[r*.646,h*.91]
    ],30);
    glaze(pottery,8.5);
    const cap=turn(jar,m.oiled,[0,h,0],[
      [.001,0],[r*.744,0],[r*.782,.001],[r*.788,.008],[r*.735,.011],
      [r*.576,.012],[.001,.012]
    ],32);
    const {position:p,uv}=cap.geometry.attributes;
    // End-grain caps use planar rather than the cylinder's perimeter UVs.
    for(let i=0;i<p.count;i++)if(p.getY(i)>.010){
      uv.setXY(i,.771+p.getX(i),.118+p.getZ(i));
    }
    cyl(jar,m.oil,[0,h+.013,0],r*.106,.003,16);
    cyl(jar,m.brass,[0,h+.017,0],r*.14,.0055,16);
    if(x<0){
      turn(jar,m.champagne,[0,h*.721,0],[[r*.983,-.0035],[r*.994,-.0030],[r*.984,-.0019],[r*.967,-.0013]],24);
    }
  }
}
