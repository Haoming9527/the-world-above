import {group,box,cyl,peg} from '../base/form.js';
import {TOP,TURN,mark,sheet,worktop} from './fabrication.js';

export function cabinet(root,m){
  const g=group(root,'Oak specimen bench');
  worktop(g,m);
  // Two thick fins taper toward the visitor. The inset feet isolate the end grain
  // from spilled water. Four exposed dowels align with the rear stretcher.
  for(const s of [-1,1]){
    const x=.728*s;
    for(const z of [.146,.439]){
      box(g,m.oil,[x,.0075,z],[.044,.009,.118],.002);
      box(g,m.rubber,[x,.0015,z],[.046,.003,.12],.001);
    }
    const fin=box(g,m.oiled,[x,.4355,.306],[.073,.847,.446],.0035,{detail:2,u:1.08+s*.275,v:.45});
    fin.name='Trestle '+s;
    const {position:p,normal:n}=fin.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const u=(p.getZ(i)+.223)/.446,b=1-.51*u*u;
      const nx=n.getX(i)/b,ny=n.getY(i),nz=n.getZ(i)+nx*p.getX(i)*1.02*u/.446;
      const l=Math.hypot(nx,ny,nz);
      n.setXYZ(i,nx/l,ny/l,nz/l);p.setX(i,p.getX(i)*b);
    }
    for(const y of [.713,.788]){
      cyl(g,m.dark,[s*.7632,y,.148],.008,.0047,16,.008,[0,0,TURN]);
      cyl(g,m.brass,[s*.7658,y,.148],.0027,.0009,12,.0027,[0,0,TURN]);
    }
    box(g,m.dark,[x,.838,.298],[.114,.042,.435],.0035,{swap:'z',u:.491,v:.23});
    // Supports are rebated into each fin.
    box(g,m.oil,[s*.728,.814,.295],[.112,.006,.384],.0018);
  }
  box(g,m.fumed,[0,.765,.147],[1.41,.156,.043],.0032,{swap:'x',u:.07,v:.18});
  box(g,m.dark,[0,.851,.154],[1.355,.016,.09],.003,{swap:'x'});
  // A stiffening rail under the unsupported span, with tenoned ends.
  box(g,m.fumed,[0,.832,.416],[1.412,.054,.052],.002,{swap:'x',u:.58,v:.22});
  box(g,m.oil,[0,.802,.428],[1.41,.006,.018],.0016);
  const bookcase=group(g,'Herbarium drawers',[-.395,0,.347]);
  const W=.543;
  box(bookcase,m.dark,[0,.675,0],[W-.014,.245,.304],.003);
  for(const s of [-1,1]){
    box(bookcase,m.oiled,[s*(W/2-.009),.676,.013],[.018,.265,.334],.0023,{u:.597+s*.44,v:.46});
    box(bookcase,m.oil,[s*(W/2-.026),.786,.012],[.021,.026,.304],.002);
    box(bookcase,m.fumed,[s*(W/2-.013),.833,-.024],[.026,.052,.164],.0024,{swap:'z'});
    box(bookcase,m.oil,[s*(W/2-.013),.812,.062],[.042,.009,.009],.001);
  }
  box(bookcase,m.oiled,[0,.535,.013],[W+.003,.017,.334],.003,{swap:'x',u:.67,v:.224});
  box(bookcase,m.fumed,[0,.793,.012],[W,.014,.337],.002,{swap:'x'});
  for(let i=0;i<3;i++){
    const y=.744-.0796*i;
    const drawer=group(bookcase,'Tray '+(i+1),[0,y,.1635]);
    box(drawer,m.oak,[0,0,0],[W-.042,.076,.023],.0021,{swap:'x',u:.379+.077*i,v:.131});
    box(drawer,m.oil,[0,.008,.0126],[.109,.035,.0022],.0011);
    sheet(drawer,m,['chest','plums','pears'][i],[0,.008,.01376],.0863,.021);
    for(const s of [-1,1])mark(drawer,m.brass,s*.0498,.008,.0137,.00165);
    for(const s of [-1,1]){
      const x=s*.119;
      const pegZ=.012;
      peg(drawer,m.oil,[x,-.006,pegZ-.001],[x,-.006,pegZ+.022],.0058,12,.006);
      peg(drawer,m.champagne,[x,-.006,pegZ+.019],[x,-.006,pegZ+.025],.011,18,.012);
      peg(drawer,m.brass,[x,-.006,pegZ+.025],[x,-.006,pegZ+.0268],.0089,16,.007);
    }
  }
  return g;
}
