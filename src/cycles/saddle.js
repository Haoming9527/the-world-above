import { F, PI, TAU, X, Y, sides, shift, v3 } from './workshop.js';
import { BB } from './drive.js';

const POST = [.0,.95756,.28823];
const seat = y => [0,y,BB[2]+.301*(y-BB[1])];

// Stations along a suspended leather saddle. Each row sets the half-width,
// centerline height and skirt depth. Units here are millimetres.
const cuts=[
  [18,945,7],[19,952,14],[21,953,16],[23,951,19],[26,948,26],
  [31,945,34],[40,942,43],[52,940,49],[67,941,43],[80,944,34],
  [93,948,28],[99,953,25],[102,956,23],[102,959,21],
  [102,960,20],[102,960,19],[102,956,18],
];
function station(t, index) {
  const v=t*(cuts.length-1),i=Math.floor(v),u=v-i;
  const at=j=>cuts[Math.max(0,Math.min(j,cuts.length-1))][index];
  const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
  return .001*(b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)-a+d))));
}

export function surface(x,v,lower=0) {
  const w=station(v,0), y=station(v,1), drop=station(v,2);
  // Curve the nose and aft rim across their full width so the rolled hide
  // closes around both ends instead of converging to a sharp seam.
  const t=x*1.53;
  const across=Math.sin(t);
  const bend=1-Math.cos(t);
  const fore=.017*bend*(1-v)**3;
  const aft=.039*bend*v**4;
  return [w*across,y-.0018*Math.cos(PI*x*2)*Math.sin(v*PI)-drop*bend-lower,
          .711+.260*v+fore-aft,.94+.064*Math.sin(PI*v)];
}

export const studs=[[.52,.09],[.75,.70],[.66,.89],[.36,.951]];
export const coverCols=24,coverRows=36;

function cover(g,utility) {
  g.section('leather sling');
  const material = utility ? F.hem:F.hide;
  const m=g.steps(coverCols,12,6),n=g.steps(coverRows,16,8);
  g.patch(material,m,n,(u,v)=>surface(2*u-1,v),{flip:true});
  g.patch(F.hem,m,n,(u,v)=>surface(2*u-1,v,.005));
  for(const side of sides) {
    g.patch(F.hem,n,1,(v,h)=>surface(side,v,h*.005),{flip:side<0});
    g.patch(F.hem,m,1,(u,h)=>surface(u*2-1,(side+1)*.5,h*.005),{flip:side>0});
    if(g.near) {
      const edge=[];
      for(let k=0;k<=n;k++) edge.push(surface(side,k/n,.0035).slice(0,3));
      g.wire(F.hem,edge,.00125,48,5);
      const lip=[];
      for(let i=0;i<=m;i++)lip.push(surface(i*2/m-1,(side+1)*.5,.0035).slice(0,3));
      g.wire(F.hem,lip,.00125,m,5);
      for(const [x,t] of studs) {
        const q=surface(side*x,t).slice(0,3);
        const dx=surface(side*x+.002,t).slice(0,3);
        const dz=surface(side*x,t+.001).slice(0,3);
        const axis=v3(dz).sub(v3(q)).cross(v3(dx).sub(v3(q))).normalize().toArray();
        g.turn(F.brass,q,axis,[[-.0012,.0041],[.0006,.0046],[.0014,.0041],[.0019,.0026],[.0021,.00012]],16);
      }
    }
  }
}

function support(g) {
  g.section('saddle post and rails');
  g.pipe(F.steel,seat(.748),seat(.842),.014,g.steps(20,10,6));
  g.barrel(F.black,seat(.763),POST,.022,.023,g.steps(24,12,7));
  const pivot = seat(.837);
  g.barrel(F.black,pivot,X,.018,.058,g.steps(16,9,5));
  if(!g.far) {
    g.box(F.black,shift(seat(.763),0,0,.022),[.021,.016,.016],.002);
    g.barrel(F.steel,shift(seat(.763),0,0,.025),X,.0056,.026,g.near?6:5);
    g.pipe(F.nickel,shift(seat(.763),.011,0,.022),shift(seat(.763),.016,.002,.062),.004,g.near?8:4);
    g.barrel(F.nickel,pivot,X,.008,.07,6);
  }
  g.pipe(F.black,[-.06,.851,.923],[.06,.851,.923],.005,g.steps(12,7,4));
  for(const side of sides){
    const base=[side*.053,.855,.923], top=[side*.053,.932,.923];
    const rail=[[side*.016,.932,.744],[side*.017,.913,.767],[side*.020,.856,.805],shift(pivot,side*.020,.005),
      [side*.038,.849,.9],shift(base,0,-.005)];
    g.wire(F.black,rail,.0045,g.steps(20,9,6),g.steps(8,5,3));
    if(g.far) {
      g.pipe(F.steel,shift(base,0,-.008),shift(top,0,.022),.014,5);
      continue;
    }
    g.barrel(F.steel,base,Y,.017,.007,g.near?18:9);
    g.barrel(F.steel,top,Y,.021,.008,g.near?18:9);
    g.pipe(F.black,top,shift(top,0,.020,.008),.008,8);
    if(g.near) {
      g.barrel(F.black,shift(top,0,.014),Y,.020,.004,18);
      g.barrel(F.black,shift(base,0,.004),Y,.012,.004,14);
    }
    const coils=3.4, points=[],count=g.near?56:24;
    for(let j=0;j<=count;++j){
      const t=j/count, theta=side*TAU*coils*t;
      const r=.014+.006*Math.sin(PI*t)+.003*t;
      points.push(shift(base,r*Math.cos(theta),.077*t,r*Math.sin(theta)));
    }
    g.wire(F.nickel,points,g.near?.0026:.0032,count,g.near?8:4);
    if(g.near)g.barrel(F.nickel,shift(base,0,-.007),Y,.006,.011,6);
  }
  if(g.near) {
    const bridge=[[-.084,.937,.912],[-.063,.943,.924],[-.031,.949,.946],[0,.952,.95],
       [.031,.949,.946],[.063,.943,.924],[.084,.937,.912]];
    g.wire(F.black,bridge,.0042,27,7);
    g.box(F.hem,[0,.944,.954],[.070,.014,.006],.002,[-.17,0,0]);
  }
  g.box(F.black,[0,.933,.745],[.034,.010,.023],.002);
  if(g.near)g.barrel(F.steel,[0,.935,.748],[0,0,1],.005,.049,8);
}

export function saddle(g,utility){
  support(g);
  cover(g,utility);
}
