import {F, TAU, PI, X, Y, Z, sides, shift, between} from './workshop.js';
import {HUB,WHEELBASE} from './wheels.js';

export const PITCH = .011, BELT_TEETH = 120;
export const FRONT = 50 * PITCH / TAU, REAR = 22 * PITCH / TAU;
export const DRIVE_LINE = .052;
const delta = FRONT-REAR, drop = .060;
export const pathLength = length =>
  2*Math.sqrt(length*length-delta*delta)+PI*(FRONT+REAR)+2*delta*Math.asin(delta/length);
function centerDistance() {
  let a=.38,b=.54;
  for(let i=0;i<48;i++) {
    const c=(a+b)/2;
    if(pathLength(c)<PITCH*BELT_TEETH) a=c; else b=c;
  }
  return (a+b)*.5;
}
export const CENTER = centerDistance();
export const BB = [0,HUB-drop,WHEELBASE-Math.sqrt(CENTER*CENTER-drop*drop)];
const drive = [0, HUB, WHEELBASE];
const angle = Math.asin(delta/CENTER);
const unlevel = Math.asin(drop/CENTER);
const start = angle-unlevel, end = PI-angle-unlevel;

function pulley(g,rear) {
  const radius = rear?REAR:FRONT;
  const c = shift(rear?drive:BB,DRIVE_LINE);
  const n = g.steps(rear?36:60,rear?18:30,rear?10:14);
  const inner=radius*(rear?.72:.82), rim=radius-.002;
  if(g.far){
    g.barrel(F.black,c,X,rim,.015,n);
    return;
  }
  g.turn(F.black,c,X,[[-.008,inner],[-.008,rim],[.008,rim],[.008,inner],[-.008,inner]],n);
  const spokes=rear?4:5;
  for(let j=0;j<spokes;j++){
    const a=TAU*j/spokes;
    const pos=(r,t) => shift(c,0,r*Math.cos(t),r*Math.sin(t));
    const p=pos(.015,a-.09),q=pos(inner+.003,a+.28);
    g.pipe(F.black,p,q,rear?.006:.009,g.near?8:5,.0065);
    if(g.near&&!rear)g.bolt(shift(q,.009),X,.0032,F.nickel);
  }
  g.barrel(F.steel,c,X,.02,.018,n);
  if(g.near){
    const r=radius+.002;
    g.turn(F.steel,c,X,[[.007,rim-.003],[.007,r],[.008,r],[.008,rim-.003]],n);
    if(!rear) {
      // Thin spun skirt keeps trousers away from the outward edge of the belt.
      g.turn(F.enamel,c,X,[[.008,inner],[.008,r+.002],[.010,r+.003],[.012,r+.001],[.012,inner],[.008,inner]],n);
      g.turn(F.nickel,c,X,[[.0121,r-.003],[.0127,r-.003],[.0127,r-.001]],n);
      for(let i=0;i<5;i++){
        const a=TAU*i/5+.28;
        g.bolt(shift(c,.012,Math.cos(a)*(r-.012),Math.sin(a)*(r-.012)),X,.0036,F.steel);
      }
    }
  }
}

function belt(g) {
  g.section('drive belt');
  const straight=Math.sqrt(CENTER*CENTER-delta*delta);
  const rearArc=(end-start)*REAR, frontArc=(TAU+start-end)*FRONT;
  const perimeter=rearArc+frontArc+2*straight;
  const at=(p,r,t,x)=>[DRIVE_LINE+x,p[1]+r*Math.cos(t),p[2]+r*Math.sin(t)];
  // Follow the pitch line clockwise from the upper front tangent point.
  const point=(t,x,r)=>{
    let d=perimeter*t;
    if(d<=straight) return between(at(BB,FRONT+r,start,x),at(drive,REAR+r,start,x),d/straight);
    d-=straight;
    if(d<=rearArc) return at(drive,REAR+r,start+d/REAR,x);
    d-=rearArc;
    if(d<=straight) return between(at(drive,REAR+r,end,x),at(BB,FRONT+r,end,x),d/straight);
    return at(BB,FRONT+r,end+(d-straight)/FRONT,x);
  };
  const edge=.006;
  const n=g.steps(160,64,32);
  g.patch(F.rubber,n,1,(u,v)=>point(u,edge*(2*v-1),.0023),{wrapU:true});
  if(g.near){
    // The pulleys hide the teeth wrapped around them. Across the two open
    // spans, 12 ribs per swatch repeat ten times around the belt.
    for(let k=0;k<10;++k) {
      g.patch(F.belt,24,1,(u,v)=>point((u+k)/10,edge*(1-2*v),-.0025),{
        tex:(u,v)=>[u,.37+.62*v],
      });
    }
    for(let j=0;j<BELT_TEETH;j++){
      const t=(j+.5)/BELT_TEETH,d=perimeter*t;
      if(d<straight||d>straight+rearArc&&d<2*straight+rearArc) {
        const a=d<straight?start:end;
        g.box(F.rubber,point(t,0,-.003),[.0118,.0025,.0048],0,[a,0,0]);
      }
    }
  } else if(!g.far)g.patch(F.rubber,n,1,(u,v)=>point(u,edge*(1-2*v),-.0025),{wrapU:true});
  for(const side of sides){
    g.patch(F.rubber,n,1,(u,v)=>point(u,side*edge,.0023-.0048*v),{wrapU:true,flip:side<0});
  }
}

function crank(g,utility) {
  const turn=utility?.68:2.32;
  g.section('pedals');
  for(const sign of sides){
    const hinge=shift(BB,.085*sign), tip=shift(hinge,0,.17*sign*Math.cos(turn),.17*sign*Math.sin(turn));
    g.pipe(F.black,hinge,tip,.016,g.steps(14,8,4),.012,true);
    g.barrel(F.black,hinge,X,.019,.016,g.steps(22,12,6));
    g.barrel(F.steel,tip,X,.010,.042,g.steps(16,8,5));
    if(g.near) {
      g.barrel(F.nickel,shift(hinge,.009*sign),X,.011,.004,16);
      g.bolt(shift(hinge,.011*sign),[sign,0,0],.0073,F.black);
      g.barrel(F.black,tip,X,.013,.022,18);
      g.bolt(shift(tip,-.011*sign),[-sign,0,0],.006,F.steel);
    }
    const center=shift(tip,sign*.060);
    // A pair of rubber blocks and the two side plates, free to hang level.
    if(g.far){
      g.box(F.felt,center,[.095,.021,.081]);
      continue;
    }
    g.barrel(F.black,center,X,.011,.095,10);
    for(const face of sides) {
      const pad=shift(center,0,0,.032*face);
      g.box(F.rubber,pad,[.091,.023,.018],.0022);
      g.box(F.steel,shift(center,.045*face),[.005,.018,.081],.002);
      g.box(F.amber,shift(pad,0,0,.009*face),[.065,.010,.0028],.001);
      if(g.near)for(let k=-3;k<=3;k++) {
        g.box(F.felt,shift(pad,k*.0115,.0115),[.0035,.0021,.014]);
        g.box(F.felt,shift(pad,k*.0115,-.0115),[.0035,.0021,.014]);
      }
    }
  }
}

export function drivetrain(g,utility) {
  g.section('crank shell');
  g.barrel(F.body,BB,X,.061,.079,g.steps(40,20,8));
  if(!g.far) for(const sign of sides) {
    g.barrel(F.black,shift(BB,.039*sign),X,.052,.007,g.steps(36,16));
    g.barrel(F.steel,shift(BB,.043*sign),X,.022,.007,g.steps(24,12));
    if(g.near) for(let j=0;j<6;j++){
      const t=TAU*j/6;
      g.bolt(shift(BB,.043*sign,.043*Math.cos(t),.043*Math.sin(t)),[sign,0,0],.0038,F.nickel);
    }
  }
  g.barrel(F.black,BB,X,.012,.177,g.steps(16,8,6));
  g.section('sprockets');
  pulley(g,false);
  pulley(g,true);
  belt(g);
  crank(g,utility);
}
