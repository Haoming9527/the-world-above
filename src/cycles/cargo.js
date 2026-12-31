import { F, PI, TAU, X, Y, Z, sides, shift, between, rectLoop } from './workshop.js';
import { HUB, WHEELBASE } from './wheels.js';
import {rearLens} from './guard.js';

function loop(g,material,y,z,w,d,r,wire) {
  const corners=rectLoop(y,z,w,d,r);
  const points=[];
  corners.forEach((v,i)=>{
    points.push(v);
    if(i%3===2) {
      const next=corners[(i+1)%corners.length];
      points.push(between(v,next,.1),between(v,next,.9));
    }
  });
  g.wire(material,points,wire,g.steps(48,24,20),g.steps(7,5,3),true);
}

function headlight(g,utility) {
  g.section('headlight');
  const center=utility?[0,.790,.092]:[0,.733,-.183];
  const n=g.steps(30,14,6);
  g.turn(F.enamel,center,Z,[[-.037,.038],[-.012,.038],[.012,.034],[.027,.028],[.041,.013],[.042,.002]],n);
  if(utility)g.box(F.black,shift(center,0,-.012,.043),[.026,.045,.057],.005,[-.42,0,0]);
  else g.box(F.black,shift(center,0,.026,.022),[.034,.018,.039],.003);
  if(g.far){
    g.barrel(F.lamp,shift(center,0,0,-.036),Z,.0385,.009,n);
    return;
  }
  g.turn(F.nickel,center,Z,[[-.043,.033],[-.045,.035],[-.044,.038],[-.035,.04],[-.032,.037]],n);
  const c=shift(center,0,0,-.046);
  // Fluting stays parallel to the machine axis on the domed lens.
  const lens=g.near ?
    [[-.007,.00010],[-.0068,.008],[-.0063,.015],[-.005,.024],[-.0031,.030],[-.0015,.033],[.002,.034]]:
    [[-.007,.00010],[-.005,.024],[.002,.034]];
  g.turn(F.lamp,c,Z,lens,n,0,TAU,(u,_v,_i,j)=>{
    const r=lens[j][1]/.068;
    return [.5+r*Math.sin(u*TAU),.5+r*Math.cos(u*TAU)];
  });
  if(g.near) {
    // Thin highlight around the gasket and a mounting screw under the housing.
    g.turn(F.matte,center,Z,[[-.045,.033],[-.045,.034],[-.043,.0345]],n);
    g.barrel(F.steel,shift(center,0,-.030,.003),Y,.004,.014,6);
  }
  if(utility){
    g.wire(F.matte,[shift(center,.015,0,.031),[.026,.772,.148],[.024,.763,.194]],.0028,8,6);
  }
}

function basket(g) {
  g.section('front carrier');
  for(const side of sides){
    const foot=[side*.066,HUB+.103,.043], far=[side*.096,.751,-.159];
    g.pipe(F.steel,foot,far,.0048,g.steps(10,5,3));
    g.pipe(F.black,[side*.04,.75,.141],far,.0065,g.steps(10,5,3));
    g.pipe(F.black,[side*.04,.75,.141],[side*.029,.811,.19],.0075,g.steps(10,5,3));
  }
  const z=-.092;
  if(g.far){
    g.box(F.wood,[0,.765,z],[.316,.018,.22]);
  }else{
    for(let i=-2;i<=2;i++){
      g.box(F.wood,[.061*i,.765,z],[.0595,.012,.217],.002);
      if(g.near)for(const side of sides)g.barrel(F.brass,[.061*i,.771,z+side*.082],Y,.003,.002,8);
    }
  }
  const frame=F.black;
  loop(g,frame,.761,z,.317,.227,.025,.0047);
  if(!g.far)loop(g,frame,.889,z,.359,.261,.04,.0033);
  loop(g,frame,.974,z,.387,.282,.046,.0055);
  const rows=g.far?3:7,cols=g.far?3:9;
  for(let j=0;j<rows;++j) {
    const dz=(j/(rows-1)-.5)*.162;
    const upper=(j/(rows-1)-.5)*.201;
    const path=[[-.194,.974,z+upper],[-.158,.766,z+dz],[-.148,.755,z+dz],
                [.148,.755,z+dz],[.158,.766,z+dz],[.194,.974,z+upper]];
    // A folded rod has straight, load-bearing sides and a flat bottom.
    if(!g.far) {
      const short=between(path[0],path[1],.92),other=between(path[5],path[4],.92);
      g.pipe(frame,path[0],short,.0025,g.near?7:4);
      g.pipe(frame,path[5],other,.0025,g.near?7:4);
      g.wire(frame,[short,path[1],path[2],between(path[2],path[3],.08)],.0025,g.near?8:4,g.near?6:4);
      g.wire(frame,[other,path[4],path[3],between(path[3],path[2],.08)],.0025,g.near?8:4,g.near?6:4);
      g.pipe(frame,between(path[2],path[3],.08),between(path[3],path[2],.08),.0025,g.near?6:4);
    }else g.wire(frame,path,.005,6,3);
  }
  for(let j=0;j<cols;++j){
    const x=(j/(cols-1)-.5)*.256,top=x*1.14;
    const path=[[top,.974,z-.141],[x,.765,z-.113],[x,.751,z-.10],
                [x,.751,z+.10],[x,.765,z+.113],[top,.974,z+.141]];
    // A folded rod has straight, load-bearing sides and a flat bottom.
    if(!g.far) {
      const short=between(path[0],path[1],.92),other=between(path[5],path[4],.92);
      g.pipe(frame,path[0],short,.0025,g.near?7:4);
      g.pipe(frame,path[5],other,.0025,g.near?7:4);
      g.wire(frame,[short,path[1],path[2],between(path[2],path[3],.08)],.0025,g.near?8:4,g.near?6:4);
      g.wire(frame,[other,path[4],path[3],between(path[3],path[2],.08)],.0025,g.near?8:4,g.near?6:4);
      g.pipe(frame,between(path[2],path[3],.08),between(path[3],path[2],.08),.0025,g.near?6:4);
    }else g.wire(frame,path,.005,6,3);
  }
  if(g.far) return;
  // Folding carrying bail. Park it against the front rail so it clears the bars.
  const pivotZ=z-.137;
  const handle=[[-.194,.94,z],[-.202,.945,z-.034],[-.193,.983,pivotZ+.014],
    [-.157,.99,pivotZ-.008],[-.12,.991,pivotZ-.008],[.12,.991,pivotZ-.008],
    [.157,.99,pivotZ-.008],[.193,.983,pivotZ+.014],
    [.202,.945,z-.034],[.194,.94,z]];
  g.wire(F.steel,handle,.004,g.near?34:16,g.near?8:4);
  g.barrel(F.hide,[0,.991,pivotZ-.008],X,.010,.14,g.near?14:8);
  if(g.near) {
    for(let k=-7;k<=7;++k)g.barrel(F.hem,[k*.009,.991,pivotZ-.008],X,.0104,.0014,10);
    for(const side of sides) {
      g.barrel(F.nickel,[side*.194,.94,z],X,.009,.013,10);
      g.box(F.enamel,[side*.188,.955,z],[.009,.039,.025],.004);
      g.bolt([side*.069,.453,.043],[side,0,0],.0067,F.steel);
    }
    const p=[0,.906,-.231];
    g.box(F.brass,p,[.094,.047,.0044],.002,[.126,0,0]);
    // Facing forward. The small sign reads correctly from outside the basket.
    g.tag(F.tag,shift(p,0,.00034,-.0025),[-.088,0,0],[0,.041,.0052],[0,.51,1,.49]);
  }
}

function carrier(g,utility) {
  g.section('rear carrier');
  const z=1.203;
  loop(g,F.black,.749,z,.164,.486,.032,.0075);
  for(const s of sides){
    const lower=[s*.075,HUB,WHEELBASE];
    g.pipe(F.black,lower,[s*.082,.749,1.349],.0067,g.steps(10,6,4));
    g.pipe(F.black,lower,[s*.082,.749,1.065],.0067,g.steps(10,6,4));
    g.wire(F.black,[[s*.029,.695,.834],[s*.049,.723,.894],[s*.082,.749,1.004]],
      .0056,g.steps(9,5,3),g.steps(8,5,3));
    if(g.near) {
      g.barrel(F.steel,shift(lower,0,.02,.009),X,.0046,.014,6);
      g.barrel(F.steel,[s*.085,.75,1.35],X,.0049,.011,6);
    }
  }
  if(!g.far) {
    for(const dz of [-.174,-.055,.055,.174]) {
      g.pipe(F.black,[-.081,.75,z+dz],[.081,.75,z+dz],.0048,g.near?8:4);
    }
    for(const x of [-.045,0,.045])g.box(utility?F.timber:F.wood,[x,.758,z],[.042,.008,.445],.002);
    for(const side of sides) {
      const path=[[side*.086,.746,1.37],[side*.082,.766,1.367],[side*.070,.767,1.346],
        [side*.06,.767,1.322],[side*.028,.767,1.18],[side*.026,.767,1.044],
        [side*.041,.767,.999],[side*.052,.765,.969],[side*.052,.746,.961]];
      g.wire(utility?F.detail:F.webbing,path,.004,g.near?20:8,g.near?7:4);
      if(g.near){
        g.barrel(F.black,[side*.086,.75,1.37],X,.010,.016,12);
        g.barrel(F.brass,[side*.091,.75,1.37],X,.005,.010,8);
      }
    }
    g.wire(F.black,[[-.079,.75,.99],[-.07,.81,.961],[-.049,.82,.956],
      [.049,.82,.956],[.07,.81,.961],[.079,.75,.99]],.005,g.near?21:11,g.near?8:4);
  } else g.box(utility?F.timber:F.wood,[0,.758,z],[.135,.008,.447]);
  g.box(F.enamel,[0,.74,1.444],[.116,.037,.037],.009);
  if(g.far)g.box(F.tail,[0,.742,1.462],[.098,.023,.012]);
  else rearLens(g,[0,.742,1.462],PI/2,true);
  if(g.near)for (const s of sides)g.barrel(F.steel,[s*.039,.74,1.467],Z,.0025,.004,8);
}

function pannier(g){
  g.section('waxed pannier');
  if(g.far) {
    g.box(F.bag,[-.157,.606,1.217],[.142,.299,.328]);
    g.box(F.webbing,[-.159,.748,1.217],[.155,.04,.339]);
    return;
  }
  // A soft superelliptic section gives the gusset room at its base, then
  // draws in towards the rolled opening. Strap tension pinches two channels.
  const side = n=>Math.sign(n)*Math.abs(n)**.47;
  const point = (theta,h,margin=0)=>{
    const u=side(Math.cos(theta)), v=side(Math.sin(theta));
    const depth=.153+.014*h-.015*Math.exp(-h*12);
    const pinch=.006*Math.exp(-((Math.abs(v)-.62)**2)*210);
    const fullness=.065+.012*Math.sin(PI*h)-.013*h**6-pinch;
    const wrinkle=.0027*Math.sin(v*7+16*h)+.002*Math.sin(v*9-h*13);
    const bottom=.458+.009*v*v, y=bottom+h*(.765-bottom);
    return [-.163+u*(fullness+wrinkle+margin),y+.0027*Math.cos(theta*3)*h,1.217+v*(depth+margin)];
  };
  const steps=g.near?44:20;
  g.patch(F.bag,steps,g.near?13:6,(u,v)=>point(u*TAU,v),{wrapU:true,flip:true});
  for(const h of [0,1]){
    g.patch(F.webbing,steps,1,(u,v)=>{
      const p=point(u*TAU,h),center=[-.163,h?.765:.458,1.217];
      return between(center,p,.001+v*.999);
    },{wrapU:true,flip:!h});
  }
  // Rolled opening and a weatherproof flap on the outer face. A pair of
  // vertical straps follows the actual bag outline over the fold.
  const flap=(v,h)=>{
    const z=1.217+(.145+.015*Math.min(1,h*3))*v;
    const x=-.248+.106*h**3-.0018*Math.sin(v*8);
    return [x,.651+.142*(1-(1-h)**1.61)+.007*v*v,z];
  };
  g.patch(F.webbing,g.near?28:12,g.near?18:8,(u,v)=>flap(2*u-1,v));
  g.barrel(F.hem,[-.156,.772,1.217],Z,.019,.315,g.near?20:9);
  if(g.near) {
    const edge=[];
    for(let i=0;i<=20;i++)edge.push(flap(i/10-1,0));
    g.wire(F.hem,edge,.0023,28,6);
    for(const s of sides) {
      const sideTrim=[];
      for(let i=0;i<=24;++i)sideTrim.push(flap(s,i/24));
      g.wire(F.hem,sideTrim,.0023,26,6);
    }
    const welt=[];
    for(let i=0;i<steps;i++)welt.push(point(TAU*i/steps,.022,.0015));
    g.wire(F.webbing,welt,.0033,steps,6,true);
  }
  function fabricPoint(y,z,offset=0) {
    const h=Math.max(0,Math.min(1,(y-.458)/.307));
    const depth=.153+.014*h-.015*Math.exp(-h*12);
    const v=(z-1.217)/depth;
    const a=PI-Math.asin(Math.sign(v)*Math.pow(Math.abs(v),1/.47));
    return [point(a,h)[0]-offset,y,z];
  }
  for(const s of sides) {
    const z=1.217+s*.101;
    g.wire(F.black,[[-.128,.748,z],[-.085,.779,z],[-.069,.774,z],[-.069,.738,z]],.0065,
      g.near?13:5,g.near?8:5);
    const path=[[-.093,.748,z],[-.092,.614,z],[-.094,.509,z],[-.116,.464,z],[-.155,.454,z],
       [-.204,.458,z]];
    for(let i=0;i<=13;++i) path.push(fabricPoint(.47+i*.01075,z,.0055));
    path.push([-.245,.622,z],[-.251,.633,z],[-.251,.645,z]);
    for(let i=0;i<=18;++i){
      const u=i/18;
      path.push(shift(flap(s*.652,u),-.002, .002*u,z-flap(s*.652,u)[2]));
    }
    path.push([-.105,.785,z],[-.093,.748,z]);
    const strap=(u,j)=>shift(path[j],0,0,.022*(u-.5));
    g.patch(F.hem,1,path.length-1,(u,_v,_i,j)=>strap(u,j));
    if(g.near)for(const edge of [0,1]){
      g.wire(F.hem,path.map((_,j)=>strap(edge,j)),.0011,path.length+10,5);
    }
    const buckle=[-.253,.63,z];
    for(const t of sides){
      g.box(F.brass,shift(buckle,0,.015*t),[.006,.004,.036],.0018);
      g.box(F.brass,shift(buckle,0,0,.016*t),[.006,.031,.004],.0018);
    }
    g.box(F.hem,shift(buckle,-.001),[.004,.026,.023],.001);
    g.box(F.brass,shift(buckle,-.003),[.004,.004,.031],.001);
    if(g.near){
      const h=1-(1-(.025-.007*.652**2)/.142)**(1/1.61);
      g.bolt([flap(.652*s,h)[0]-.0021,.676,z],[-1,0,0],.004,F.brass);
      g.bolt(fabricPoint(.593,z,.006),[-1,0,0],.004,F.brass);
      g.pipe(F.brass,shift(buckle,-.003),shift(buckle,-.004,-.015),.0016,6);
      for(const y of [.518,.536,.554,.572]) {
        g.barrel(F.matte,fabricPoint(y,z,.0058),X,.00195,.00086,7);
      }
      // Saddle stitches around the two lower strap anchor patches.
      for(const edge of [-.0075,.0075])for(let j=0;j<13;++j){
        const at=.479+j*.009;
        g.patch(F.thread,1,1,(u,v)=>shift(fabricPoint(at+.0043*v,z,.00594),0,0,edge+.00086*(u-.5)));
      }
    }
  }
  g.wire(F.webbing,[[-.154,.766,1.107],[-.152,.806,1.155],[-.152,.812,1.278],
    [-.154,.766,1.327]],.007,g.near?15:7,g.near?8:4);
  if(g.near) {
    g.patch(F.hem,10,6,(u,v)=>fabricPoint(.54+.042*v,1.176+.079*u,.0028));
    g.patch(F.tag,10,6,(u,v)=>fabricPoint(.543+.036*v,1.180+.071*u,.0034),{
      tex:(u,v)=>[u,.51+.49*v],
    });
  }
}

export const cargoParts=[headlight,carrier,(g,utility)=>utility?pannier(g):basket(g)];
