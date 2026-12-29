import {group,cyl,wire} from '../base/form.js';
import {box,both,H,dye,paint,print,flat,wood,timber,grid} from './common.js';
import {pineCase,cup,stems,brassLabel,bottle} from './wares.js';
import {specimen,bundle,pencil,tape} from './sample.js';

export const bench=[0,-2.354,2.04,.942];
const surface=.918;

export function workbench(root,p){
  const g=group(root,'Joiner’s bench',[0,0,bench[1]]);
  for(const s of both){
    for(const a of both){
      const x=s*.846,z=a*.348;
      box(g,p.fumed,[x,.434,z],[.108,.804,.108],.004,{u:s+.412*a});
      box(g,p.oil,[x,.016,z],[.113,.032,.113],.003);
      for(const y of [.207,.739]){
        const face=z+a*.055;
        cyl(g,p.oil,[x,y,face],.017,.005,15,.017,[H,0,0]);
        cyl(g,p.metal,[x,y,face+a*.0075],.0094,.0106,6,.0094,[H,0,0]);
        box(g,p.oak,[x+s*.057,y,z],[.017,.058,.052],.002);
      }
    }
    for(const y of [.207,.756])box(g,p.fumed,[.846*s,y,0],[.084,y>.5?.16:.078,.618],.002,{swap:'z'});
    box(g,p.fumed,[0,.755,.348*s],[1.598,.162,.083],.002,timber);
    box(g,p.fumed,[0,.204,.348*s],[1.598,.092,.068],.002,timber);
    box(g,p.dark,[0,.769,.391*s],[1.59,.112,.025],0,timber);
    for(const i of [-1,0,1]){
      const x=.514*i;
      box(g,p.walnut,[x,.77,.401*s],[.508,.119,.029],.002,{...timber,u:.431*i,v:.631*s});
      for(const a of both)cyl(g,p.bronze,[x+.064*a,.762,.42*s],.0101,.014,10,.0101,[H,0,0]);
      wire(g,p.oil,[[x-.064,.762,.426*s],[x-.058,.76,.445*s],[x+.058,.76,.445*s],[x+.064,.762,.426*s]],
        .0064,7,9);
    }
  }
  for(let i=0;i<9;i++)box(g,p.oak,[0,.263,(i-4)*.079],[1.613,.026,.073],.0016,{...timber,u:i*.29});
  for(let i=0;i<5;i++){
    const z=(i-2)*.1884;
    box(g,p.oak,[0,.877,z],[2.04,.082,.1878],.0025,{...timber,u:i*.542,v:i*.463,name:'Bench stave'}).geometry.userData.lmScale=2;
  }
  for(const s of both)for(const t of both){
    box(g,p.oil,[s*.983,.865,t*.461],[.074,.048,.022],.002);
    box(g,p.oil,[s*1.011,.865,t*.381],[.022,.048,.164],.002);
    cyl(g,p.bronze,[s*.965,.866,t*.473],.0064,.004,10,.0064,[H,0,0]);
  }
  const left=pineCase(g,p,[-.49,.276,.063],-.08,.468,.348,.239,1);
  pineCase(g,p,[.047,.276,-.028],.015,.523,.351,.211,0);
  const right=pineCase(g,p,[.527,.276,.117],-.045,.364,.302,.204,2);
  for(let i=0;i<3;i++)bottle(right,p,[(i-1)*.103,.018,.036],1.14+i*.1,i===0?0x6a4725:0x295845);
  for(let i=0;i<4;i++)paint(left,p,[0x726141,0xab9060,0xc29e6a,0x948561][i],
    [(i-1.5)*.093,.136,-.035],[.091,.236-.014*i,.204]);
  const top=group(g,'Butcher block',[0,surface,0]);
  repairs(top,p);linen(top,p);specimen(top,p);
  const crate=pineCase(top,p,[-.485,0,.019],.126,.583,.451,.139);
  // A second shallow tray supports the morning's stock near the rim.
  box(crate,p.fumed,[0,.054,0],[.508,.072,.382],0,timber);
  box(crate,p.light,[0,.093,0],[.511,.006,.387],0,timber);
  for(let i=0;i<5;i++){
    const y=.096;
    const packet=bundle(crate,p,[(i%2)*.051-.041,y,.143-i*.071],.047*(i-2),i,612+i);
    packet.scale.x=1.196;
  }
  for(let i=0;i<2;i++){
    const packet=bundle(crate,p,[.031-.075*i,.119,.105-i*.194],.234*(i-.56),2*i,804+i);
    packet.scale.x=1.21;
  }
  const ferry=group(top,'Garden ferry waybill',[.214,0,-.243],-.105);
  paint(ferry,p,0xcfc0a1,[0,.00065,0],[.401,.0013,.264]);
  grid(ferry,p.drawing,8,6,(u,t)=>[(u-.5)*.401,.00141+.0031*(1-u)**7*t**3,
    (.5-t)*.264,u,.46642*t],'Saturday cargo');
  bundle(ferry,p,[-.019,.00142,.057],.074,0,401);
  bundle(ferry,p,[.011,.00142,-.019],-.035,1,402);
  bundle(top,p,[-.46,0,.331],.068,1,380);
  const crock=stems(top,p,[-.808,0,-.205],4,83,.829,13);
  crock.rotation.y=.13;
  cup(top,p,[.757,0,-.186],0x8fada5);
  bottle(top,p,[.876,0,-.331],.973,0x63452e);
  tape(top,p,[.641,0,.11],0xedbf5a);
  tape(top,p,[.713,0,.15],0xe4d4ab);
  pencil(top,p,[.614,0,-.039],.108,0xbe552c);
  const book=group(top,'Field labels',[.799,0,.277],-.13);
  paint(book,p,0xdecc9f,[0,.008,0],[.148,.016,.064],.001);
  print(book,p,'slip3',[0,.01612,0],[.147,.063],flat);
  brassLabel(g,p,[0,.718,.417],'cases',.124,.033);
}

// Folded utility linen hangs freely over the lip on the worker's left.
// The first vertices trace the curved hem. Beyond the corner gravity
// draws the folds to an irregular catenary.
function linen(g,p){
  const edge=group(g,'Bench linen',[-.761,0,.471]);
  const towel=grid(edge,p.apron,32,23,(u,t)=>{
    const a=Math.min(1,Math.max(0,(t-.575)/.121))*H;
    const depth=Math.max(0,.575-t);
    const hem=.013*Math.sin(5.72*u+.889)+.011*Math.sin(9*u);
    const fold=.0076*Math.sin(21.8*u+2.16*t)+.00347*Math.sin(37*u+9*t);
    const width=.225-.009*Math.cos(6*t);
    const x=(u-.5)*width+.023*Math.sin(6*t)+.008*Math.cos(12*u)*depth;
    const z=.009+.019*Math.cos(a)-.537*Math.max(0,t-.696)+fold*(1.111-t);
    const y=-.019+.019*Math.sin(a)-.508*depth+depth*hem+.00191+
      Math.max(0,.0037+fold)*Math.max(0,(t-.689)*1.75);
    return [x,y,z,u*.239,t*.496];
  },'Indigo stripe');
  dye(towel,(x,y,z,k)=>{
    const i=k%33,j=Math.floor(k/33);
    if(i===0||i===32||j===0||j===23)return 0x8e7d65;
    if(i===2||i===3||i===29||i===30||j===3||j===4)return 0x324b57;
    if(i===5||i===27||j===7)return 0x588389;
    return 0xe7dcc1;
  });
}

function repairs(top,p){
  for(const s of both){
    for(let j=0;j<5;j++){
      const x=.969*s,z=.1884*(j-2);
      cyl(top,p.fumed,[x,-.00077,z],.0073,.0016,12);
      if(j===0||j===4){
        cyl(top,p.bronze,[x,.00042,z],.0043,.00091,12);
        box(top,p.oil,[x,.00098,z],[.0056,.00023,.00082],0,{rot:[0,j*1.343+.51*s,0]});
      }
    }
  }
}

