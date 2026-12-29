import {blossom} from "./blossom.js";
import {group,box,cyl,turn,wire,peg,ring} from '../base/form.js';
import {grid,print,sheet,alongX,alongZ,mark,tintedBox,TURN} from './fabrication.js';

// The reproduction hangs between weighted dowels on a single linen cord.
// Small ripples follow the paper, with both bands fixed straight at the bars.
export function scroll(root,m){
  const g=group(root,'South Orchard · plate XXXVIII',[-.466,1.668,.026]);
  const W=.662,H=.962;
  function surface(u,v){
    return [u*W,v*H,.0008+Math.cos(v*Math.PI)*(.007+.003*Math.sin(13*u+v)+.0022*Math.cos(6*v-27*u))];
  }
  
  const w=.605,h=.847;
  const width=w/W,height=h/H;
  const leaf=grid(g,m.ink,24,26,(u,v)=>surface((u-.5)*width,(v-.5)*height),undefined,'Amberfall · Aster VIII');
  print(leaf,'plate');
  // The printed stock is let into the cloth. Matching the subdivision on
  // each edge prevents a second paper surface from occluding the first.
  for(const s of [-1,1]){
    const x=s<0?-.5:width/2,u0=(1-width)*.5;
    grid(g,m.roll,1,26,(u,v)=>surface(x+u*u0,(v-.5)*height),(u,v)=>[W*(x+u*u0),v*h],'Silk margin');
  }
  const stripe=[-.5,-.457,-.453,-height/2,height/2,.453,.457,.5];
  const horizontal=[[-.5,-width/2,1],[-width/2,width/2,24],[width/2,.5,1]];
  for(let j=0;j<7;j++){
    if(j===3)continue;
    const y= stripe[j],dy=stripe[j+1]-y;
    for(const [x,X,cols] of horizontal){
      const fabric=j===1||j===5?m.velvet:m.roll;
      grid(g,fabric,cols,1,(u,v)=>surface(x+(X-x)*u,y+dy*v),(u,v)=>[W*(x+(X-x)*u),H*(y+dy*v)],'Mounting');
    }
  }
  for(const s of [-1,1]){
    const y=s*H/2;
    cyl(g,m.dark,[0,y,.0008],.011,W+.042,24,.011,alongX);
    for(const t of [-1,1]){
      cyl(g,m.brass,[t*(W/2+.017),y,.0008],.0123,.007,24,.0123,alongX);
      cyl(g,m.oil,[t*(W/2+.027),y,.0008],.0098,.012,20,.008,alongX);
      cyl(g,m.brass,[t*(W/2+.034),y,.0008],.007,.002,20,.006,alongX);
    }

  }
  const top=H/2+.176;
  for(const s of [-1,1]){
    const x=s*(W/2+.007);
    ring(g,m.thread,[x,H/2,.0008],.0122,.0016,[0,TURN,0],16);
    peg(g,m.thread,[x,H/2+.011,.0008],[s*.0025,top+.004,-.009],.00155,10);
  }
  cyl(g,m.oil,[0,top,-.022],.015,.006,18,.014,alongZ);
  cyl(g,m.champagne,[0,top,-.013],.0052,.014,20,.0052,alongZ);
  cyl(g,m.oil,[0,top,-.004],.01,.004,20,.009,alongZ);
}
const shelfY=1.778;
export function shelf(root,m){
  const g=group(root,'Specimen rack',[.43,shelfY,.001]);
  // Cleats on wall, projecting cantilevers and a narrow brass safety rail.
  box(g,m.fumed,[0,-.013,.095],[.934,.026,.185],.003,{swap:'x',u:.872,v:.346});
  box(g,m.oil,[0,-.044,.011],[.846,.042,.022],.003);
  for(const s of [-1,1]){
    const x=s*.391;
    box(g,m.oil,[x,-.107,.013],[.025,.162,.018],.0024);
    box(g,m.oil,[x,-.032,.094],[.026,.012,.163],.0023);
    peg(g,m.champagne,[x,-.155,.018],[x,-.036,.142],.0058,14);
    for(const y of [-.083,-.171])mark(g,m.brass,x,y,.022,.0041);
    cyl(g,m.oil,[s*.454,.021,.173],.0038,.042,14);
  }
  cyl(g,m.champagne,[0,.042,.173],.0035,.91,14,.0035,alongX);
  // Labels from the last orchard survey, magnetized to a rail.
  for(const [j,id] of ['flower','pear','twig'].entries()){
    const d=group(g,'Accession 38 · '+id,[-.197+j*.178,-.145,.026]);
    d.rotation.z=[-.047,.017,.032][j];
    box(d,m.leaf,[0,0,-.002],[.116,.160,.001]);
    sheet(d,m,id,[0,0,-.00135],.116,.160);
    box(d,m.oil,[0,.077,-.0016],[.032,.019,.006],.001);
    box(d,m.champagne,[0,.076,.0003],[.025,.02,.003],.001);
    cyl(d,m.brass,[0,.087,.0021],.0037,.032,12,.0037,alongX);
  }
  const boxset=group(g,'Seed case',[-.232,0,.082],-.027);
  box(boxset,m.dark,[0,.088,0],[.325,.168,.137],.005);
  box(boxset,m.oil,[0,.003,0],[.302,.006,.122],.002);
  box(boxset,m.oak,[0,.084,0],[.328,.157,.14],.0026,{swap:'x',u:.354,v:.148});
  box(boxset,m.oiled,[0,.181,0],[.336,.024,.145],.004,{swap:'x',u:.245,v:.371});
  box(boxset,m.oil,[0,.093,.071],[.165,.071,.003],.001);
  sheet(boxset,m,'box',[0,.093,.07262],.151,.0594);
  for(const s of [-1,1]){
    box(boxset,m.champagne,[s*.128,.16,.073],[.018,.034,.004],.001);
    mark(boxset,m.brass,s*.128,.151,.075,.002);
  }
  blossom(g,m);
}
