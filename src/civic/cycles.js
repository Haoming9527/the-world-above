import {S,X,Y,Z,sides,TAU,shift,between,tone,swatch} from './shop.js';
import {HUB,WHEELBASE} from '../cycles/wheels.js';
import {BB} from '../cycles/drive.js';

// The same 42-622 cycle used at the quay charging points. A freestanding
// courier adds a folding centre stand to the space between crank and guard.
export function stand(g){
  if(!g.far){
    // The loose flap of the waxed pannier is seen from underneath on the
    // wider street stands. Return its double cloth with a darker lining.
    g.section('canvas return');
    g.patch(S.strap,g.near?28:12,g.near?18:8,(t,h)=>{
      const v=2*t-1;
      return [-.2466+.106*h**3-.0018*Math.sin(v*8),
        .650+.142*(1-(1-h)**1.61)+.007*v*v,1.217+(.145+.015*Math.min(1,h*3))*v];
    },{flip:true});
  }
  const z=.758,eye=[0,.212,z];
  g.section('bridge');
  g.box(S.gun,[0,.298,z],[.078,.016,.018],.002);
  if(g.near){
    g.barrel(S.iron,[0,.307,z],Y,.008,.004,18);
    g.barrel(S.nickel,[0,.312,z],Y,.0065,.0065,6);
  }
  g.box(S.cast,[0,.253,z],[.034,.084,.021],.0055);
  if(!g.far){
    g.box(S.cast,[0,.270,z],[.031,.045,.019],.004);
    g.rail(S.gun,[0,.237,z+.007],[0,.29,z+.005],.012,.017,.002);
  }
  g.section('hinge');
  g.barrel(S.cast,eye,X,.019,.048,g.steps(24,10,5));
  if(g.near)for(const side of sides){
    const cover=shift(eye,.024*side);
    g.barrel(S.gun,cover,X,.014,.0032,18);
    g.screw(shift(cover,side*.0014),[side,0,0],.006,S.nickel);
  }
  for(const side of sides){
    g.section('blade '+side);
    const a=shift(eye,.012*side),b=[.194*side,.013,z-.027];
    const lower=between(a,b,.686);
    g.pipe(S.cast,a,b,.0144,g.steps(12,6,4),.009);
    if(!g.far){
      const shoulder=between(a,b,.15);
      g.pipe(S.cast,a,shoulder,.016,10,.015,true);
      g.pipe(S.gun,lower,b,.0128,g.near?10:6,.014,true);
    }
    if(g.near){
      const rib=[a,between(a,b,.69)].map(p=>shift(p,0,0,.0115));
      g.rail(S.cast,...rib,.005,.006,.0017);
      g.barrel(S.gun,between(a,b,.155),Z,.004,.029,8);
    }
    g.section('shoe '+side);
    g.box(S.rubber,[b[0],.009,b[2]],[.035,.018,.048],.0059);
    if(g.near){
      g.box(S.sole,[b[0],.0031,b[2]],[.036,.0062,.049],.0021);
      for(const u of sides)g.box(S.sole,shift(b,0,.0056,u*.018),[.021,.0026,.0026],.0008);
    }
  }
}

export function parcelOnRack(g){
  // The courier's two existing bungees are 8.5 mm proud of the slats. The
  // small orchard carrier sits across both, held by two flat canvas straps.
  const base=g.far?.762:.7704,z=1.209;
  const height=.111;
  g.section('orchard punnet');
  g.box(S.kraft,[.004,base+height*.5,z],[.129,height,.298],.003);
  if(g.far)return;
  g.box(tone(S.kraft,.83),[.004,base+.095,z],[.132,.021,.300],.002);
  g.box(S.kraft,[.004,base+.105,z],[.131,.013,.301],.0019);
  g.tag(S.label,[.004,base+.11198,z],[0,0,-.114],[-.032,0,0]);
  g.tag(S.label,[.06877,base+.052,z],[0,0,-.141],[0,.035,0]);
  if(g.near){
    const slot=swatch('kraft',0x372916);
    for(const side of sides){
      const face=z+side*.1491;
      for(let i=-1;i<=1;i++){
        // Inset vent gills and the opposing folded end tabs.
        const pt=[.004+i*.031,base+.044,face];
        g.box(slot,pt,[.016,.005,.0008],.0003);
        g.box(S.kraft,shift(pt,0,.0027,side*.00034),[.017,.0016,.0018],.00062);
      }
      g.box(tone(S.kraft,.93),[.004,base+.011,face],[.122,.019,.00062]);
    }
  }
  g.section('carrier straps');
  for(const s of sides){
    const at=z+s*.076;
    const path=[[-.085,.749],[-.069,base+.009],[-.063,base+.096],[-.0626,base+.1098],[-.062,base+.1119],
      [-.060,base+.1128],[.068,base+.1128],[.070,base+.1119],[.0706,base+.1098],[.071,base+.096],[.083,.749]];
    const lines=g.near?path:[path[0],[-.063,base+.11186],[.071,base+.11186],path[10]];
    g.patch(S.strap,lines.length-1,1,(_u,v,i)=>{
      const [x,y]=lines[i];
      return [x,y,at+.018*(v-.5)];
    },{flip:true});
    if(g.near){
      for(const sign of sides){
        const hem=lines.map(([x,y])=>[x,y,at+.009*sign]);
        for(let i=1;i<hem.length;i++)g.pipe(S.hem,hem[i-1],hem[i],.00083,5);
      }
      g.box(S.brassDark,[.077,base+.035,at],[.005,.017,.022],.0017,[0,0,.106]);
    }
  }
}

const hide=swatch('sack',0x814829),pannier=swatch('sack',0x907855),ring=swatch('sole',0x54544f);

function wheel(g,z){
  const hub=[0,HUB,z],start=g.count;
  g.turn(ring,hub,X,[[-.014,.303],[-.020,.337],[0,.353],[.020,.337],[.014,.303]],20);
  g.turn(S.gun,hub,X,[[.014,.303],[-.014,.303]],20);
  for(let i=3*start+1;i<3*g.count;i+=3)if(g.pos[i]<0){g.pos[i]=0;g.nor[i]=-32767;}
  g.pipe(S.gun,shift(hub,-.082),shift(hub,.082),.041,5);
  for(let i=0;i<6;i++){
    const a=TAU*i/12,c=Math.cos(a),s=Math.sin(a);
    for(const u of sides)g.tag(S.iron,hub,[0,c*.619,s*.619],[0,-u*s*.004,u*c*.004]);
  }
  g.turn(S.cast,hub,X,[[-.029,.372],[.029,.372]],10,-1.489,1.628);
}

// A fourth tier serves streets seen through gaps and from above. Each
// silhouette is still fully volumetric. Wheel openings never use alpha cards.
export function silhouette(g,courier){
  g.section('distant cycle');
  for(const z of [0,WHEELBASE])wheel(g,z);
  const head=[0,.848,.213],seat=[0,.868,.853],rear=[0,HUB,WHEELBASE],curve=[0,.34,.52];
  const pipe=(a,b,r=.013,s=S.paint)=>g.pipe(s,a,b,r,4);
  pipe([0,HUB,0],head,.026);
  pipe(head,curve,.042);pipe(curve,BB,.044);
  pipe(BB,seat,.026);
  pipe(BB,rear);pipe(rear,shift(seat,0,-.153));
  pipe([0,.799,.195],[0,1.075,.289],.019,S.gun);
  pipe([-.31,1.075,.289],[.31,1.075,.289],.022,S.cast);
  g.barrel(S.cast,BB,X,.085,.128,6);
  g.ball(hide,shift(seat,0,.041),[.096,.042,.126],7);
  if(courier)pipe([0,.606,.379],[0,.479,.744],.009);
  g.box(S.gun,[0,.755,1.207],[.159,.027,.481]);
  for(const side of sides){
    pipe(shift(rear,side*.074),[side*.078,.751,1.323],.011,S.gun);
    pipe([side*.079,.743,1.03],[side*.025,.695,.834],.012,S.gun);
  }
  if(courier)g.box(pannier,[-.157,.608,1.217],[.168,.329,.344]);
  else{
    pipe([0,.77,-.12],[0,.77,.18],.011,S.gun);
    g.box(S.wood,[0,.764,-.092],[.319,.021,.23]);
    for(const x of sides){
      for(const s of sides)pipe([x*.159,.765,-.092+s*.111],[x*.184,.973,-.092+s*.132],.009,S.gun);
      pipe([-.184,.973,-.092+x*.132],[.184,.973,-.092+x*.132],.009,S.gun);
      pipe([x*.184,.973,-.224],[x*.184,.973,.04],.009,S.gun);
    }
  }
}

export function distantDock(g){
  g.section('distant dock');
  g.box(S.green,[0,.065,-.4],[.819,.112,.084]);
  for(const x of sides)g.box(S.silt,[x*.270,.013,-.4],[.134,.026,.114]);
  g.box(S.gun,[.141,.046,-.142],[.074,.092,.468]);
  g.box(S.green,[.143,.311,-.072],[.081,.622,.124]);
  g.box(S.steel,[0,.026,-.108],[.109,.052,.546]);
}

