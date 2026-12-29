// Fruit, rind, membrane and leaves are fully three-dimensional. Lengths in mm.
import {group, put, patch, tau, clamp} from './workshop.js';
import {TILE,inTile} from './finishes.js';
import {tableHeight} from './furniture.js';
import {wheel} from './ceramics.js';

const {sin,cos,exp,sqrt,PI,abs,pow}=Math;
const {eggshell,citrus,pith,leaf,flesh}=TILE;

function plate(g,clay) {
  const rows=[
    [0,4.5],[39,4.5],[40.43,3.94],[41.08,.63],[41.7,0],[46,0],[46.83,.71],
    [47.44,3.8],[58,4.31],[65,5.45],[73.31,7.36],[85.3,11.23],
    [94.1,16.1],[100,21.07],[101.45,23.16],[101.29,24.25],[100.24,25.06],
    [98.94,25.22],[96.38,23.71],[91.13,19.85],[84.01,15.92],
    [75.25,12.03],[68.65,9.9],[63,9],
    [54,9],[45,9],[36,9],[28,9],[20,9],[12,9],[6,9],[0,9]
  ];
  const flutes=28;
  wheel(g,clay,'Fluted celadon',eggshell,rows,flutes*6,(a,r,y,k,j)=>{
    const groove=.5+.5*cos(flutes*a+.01*(r-68)+.12*sin(4*a));
    const cut=pow(groove,1.57);
    const falloff=clamp((r-65)/24);
    const R=r*(1+.00158*sin(a*5))+.67*falloff*(groove-.5);
    const depth=j>=16?1.19:j>=11?.35:0;
    const h=y-falloff*depth*cut+.38*falloff*sin(a*3+1.36);
    const glaze=1.045-.148*cut*falloff;
    const tint=j===15||j===16?[.56,.35,.2]:[.57*glaze,.83*glaze,.885*glaze];
    return [R,h,tint,inTile(eggshell,.5+.00475*R*sin(a),.5-.00475*R*cos(a))];
  });
}

function mandarin(g,m) {
  const fruit=group(g,'Satsuma',-.022,0,-.013,-.31);
  const rows=[
    [0,2.34],[4.52,1.92],[9.5,.17],[12.3,0],[14.53,0],[19.8,1.7],
    [25,4.3],[30.5,8.8],[34.4,13.53],[37.6,20.1],[39.25,26.66],
    [39.88,32.43],[39.02,38.64],[37.21,44.63],[34.44,49.33],
    [30.18,54.47],[25.54,58.02],[21.25,60.54],[16.85,61.74],
    [12.25,62.21],[9,61.49],[6.17,60.38],[4.4,59.34],[2,58.92],[0,58.35]
  ];
  wheel(fruit,m,'Pitted rind',citrus,rows,72,(a,r,h,k,j,u,v)=>{
    const cap=sqrt(clamp((h-33)/26));
    const undulation=sin(3*a+.1*h)+.49*sin(a*7-.017*h)+.15*cos(13*a);
    const R=r*(1+.0097*undulation+.011*cos(2*a));
    const y=h+r*(.013*cos(2*a+1)+.010*sin(a*7+.5))*cap;
    const freckles=.993+.031*cos(7*a)*sin(h*.67)+.025*cos(17*a+.53*h);
    const warmth=1-.19*exp(-((h-39)**2)/120);
    const tint=[freckles,warmth+.14*sin(a*3+.02*h),1];
    return [R,y,tint,inTile(citrus,u,.16+v*.618)];
  });
  // The calyx sinks into the top dimple. Its lobes spring out separately.
  wheel(fruit,m,'Calyx',leaf,[
    [0,58.1],[3.7,58.9],[5.1,59.94],[5,60.13],[3.4,60.34],
    [2.6,61],[1.27,61.45],[0,61.52]
  ],40,(t,r,h,k,j)=>{
    const d=j>=2 && j<=3 ? 1.45*sin(5*t-.24) : 0;
    return [r+d,h+d*.43,[1.06,.86,.56],inTile(leaf,.5+r*sin(t)*.063,.5-r*cos(t)*.063)];
  });
  wheel(fruit,m,'Picked stem',leaf,[
    [1.52,60.1],[1.28,62.72],[1.6,64.18],[1.49,65.44],[1.15,65.91],[0,66.25]
  ],12,(t,r,y,k,j,u,v)=>[r,y+.29*r*cos(t),j>2?[1.68,.79,.37]:[.98,.8,.66],inTile(leaf,u*.42,v*.15)]);
  function leafPoint(u,w,side) {
    const f=u===1?0:pow(sin(u*PI),.81);
    const a=w*f*(12.84-2.4*u+.27*sin(57*u));
    const x=-.7-59*u;
    const mid=63.8+8.89*sin(u*PI)-15.5*u*u;
    const y=mid+a*(.05+.562*u)-f*3.41*abs(w)+.51*f*sin(15*u)*w
      +side*sqrt(f)*(.155+.131*exp(-w*w*97));
    const z=.26+sin(2.7*u)*10+u*10.65+a;
    return [x*.001,y*.001,z*.001,...inTile(leaf,u,.5+.497*w),side<0?[1.27,1.28,1.38]:1];
  }
  for(const s of [-1,1]) {
    const blade=patch(12,28,(v,u)=>leafPoint(u,v*2-1,s),{flip:s>0});
    put(fruit,s>0?'Last leaf':'Leaf underside',blade,m);
    const edge=patch(28,1,(u,v)=>leafPoint(u,s,v*2-1),{flip:s>0});
    put(fruit,'Leaf edge',edge,m);
  }
}

// Curl a strip first along the long axis, then across it. The outside is
// approximately cylindrical. Torn pith has its own changing thickness.
function ribbon(g,m) {
  const peel=group(g,'Loose peel',.043,0,-.021,.245);
  function pos(u,v,side) {
    const t=(u-.5)*2.68;
    const w=v*2-1;
    const torn=1.22*sin(57*u+4*w)+1.21*cos(37*u-1.5*w)+.37*cos(169*u+1.7*w);
    const r=7+6.9*sin(PI*u)+2.13*cos(14*u)+torn;
    const b=r*w;
    const pithThickness=2.66+.49*sin(34*u+3.3*w)+.18*cos(18*w-22*u);
    const h=side*pithThickness;
    const z=(36-h)*sin(t)+w*(3.5*sin(3*t)-1)+pow(abs(u-.5)*2,7)*1.98*sin(7*w);
    const x=b+3.4*sin(4*u)+2*(1-cos(t));
    const y=36-(36-h)*cos(t)+b*b*.018;
    return [x*.001,y*.001,z*.001];
  }
  for(const side of [0,1]){
    const geom=patch(36,10,(u,v)=>{
      const uv=side?inTile(pith,u,v):inTile(citrus,.38*u+.18,.117*v+.69);
      return [...pos(u,v,side),...uv,side?[1,1.023,1.17]:1];
    },{flip:!side});
    put(peel,side?'Pith':'Outer skin',geom,m);
    const lateral=patch(36,3,(u,v)=>{
      const tint=v<.333?[1,.468,.113]:[1,.954,.988];
      return [...pos(u,side,v),...inTile(pith,u,.9-.26*v),tint];
    },{flip:!!side});
    put(peel,'Torn edge',lateral,m);
    const ends=patch(10,3,(u,v)=>{
      const tint=v<.333?[1,.468,.113]:[1,.954,.988];
      return [...pos(side,u,v),...inTile(pith,u,.67+.12*v),tint];
    },{flip:!side});
    put(peel,'Torn end',ends,m);
  }
}

// A single wedge, resting on one broad side of its membrane.
function segment(g,m) {
  const wedge=group(g,'One segment',-.0017,0,.041,.129);
  const section=[
    [.825,.418],[.944,.321],[1,.163],[1.018,.009],[.99,-.225],[.871,-.39],
    [.713,-.425],[.501,-.393],[.288,-.316],[.076,-.241],[0,-.131],
    [.011,-.019],[.085,.081],[.29,.165],[.512,.262],[.693,.374]
  ];
  const geom=patch(section.length,32,(u,v,i,j)=>{
    const [outer,h]=section[i%section.length];
    const t=(v-.5)*PI;
    const x=28.8*sin(t);
    const k=pow(Math.max(0,cos(t)),.811);
    const sh=1+.019*sin(24*t+.47*sin(tau*u))+.008*cos(15*t+tau*u);
    const z=-11.34+26.6*k*outer*sh;
    const y=17.64*(.425+k*h);
    const membrane=clamp((.17-outer)*5)+.12*outer;
    const tint=[1,1+.57*membrane,1+2.1*membrane];
    return [x*.001,y*.001,z*.001,...inTile(flesh,v,.03+outer*.67+.176*(h+.48)),tint];
  },{wrap:true});
  put(wedge,'Juice sacs',geom,m);
  const filament=patch(8,28,(v,u)=>{
    const t=(u-.5)*PI;
    const f=u===1?0:clamp(sin(u*PI)*5);
    const y=6.21-1.63*cos(3*t)+.84*sin(15*u)+f*.53*sin(tau*v);
    const z=-11.8+f*.878*cos(tau*v)+.58*cos(13*u);
    return [.0286*sin(t),y*.001,z*.001,...inTile(pith,.3*u,.16*v),1];
  },{wrap:true,flip:true});
  put(wedge,'Central fibre',filament,m);
}

export function serveFruit(table,{pottery}) {
  const g=group(table,'Quay fruit',-.286,tableHeight,.048,-.23);
  plate(g,pottery);
  const floor=group(g,'Dish floor',0,.009,0);
  mandarin(floor,pottery);
  ribbon(floor,pottery);
  segment(floor,pottery);
}
