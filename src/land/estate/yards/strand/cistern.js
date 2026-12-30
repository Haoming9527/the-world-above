import * as T from 'three';
import {Frame} from '../../../../quay/works.js';
import {alignment,tankDoor} from '../service.js';
import {cutting} from './scarp.js';

const u=-56.44,v=-5.742,yaw=-Math.PI*.25;
const sill=.028,angle=1.036;
const radius=3.589,wall=3.337;
const sole=4.047,depth=3.506,top=sole+depth;
const oxide=0x9b4426,scale=0x672918,bronze=0xb28c51,ocean=0x305557;
const sides=[-1,1];

// The crossing skirts an older pear orchard. Keep both its flights
// intact and set an independent service step into the low parapet,
// where the hedge ends. The first bend follows the foot of the slope.
export function cisternPlan(survey,panel,run){
  const [s,z]=cutting(u,v);
  const f=new Frame(s,survey.height(s,z),z,yaw);
  const door=f.offset(0,0,0,angle);
  const foot=door.intrinsic(0,0,4.737);
  const walk=alignment();
  const centre=(tankDoor.start+tankDoor.end)*.5;
  const entry=d=>{
    const p=walk.shz(centre,d);
    return [p.s,p.z];
  };
  run('cistern',2.5,1.814,[entry(-.56),entry(-2.841),cutting(-41.14,-1.572),
    cutting(-45.14,-3.774),cutting(-49.282,-4.367),[foot.x,foot.z]]);
  const last=door.intrinsic(0,0,4.039);
  panel(2,last.x,last.z,3.023,2.843,door.a,.418);
  panel(2.5,s,z,8.947,8.947,yaw,4.469);
  panel(6,s,z,7.021,7.021,yaw,3.509);
  for(const a of [yaw,yaw+Math.PI*.25]){
    panel(8+top,s,z,5.61,5.61,a,.988);
  }
  return {f,door};
}

// The lower storey carries six projecting brick piers and two stepped
// string courses. The outward opening maintenance door sits over a
// single stone threshold on the low side of the berm.
function stand(b,m,paint,f,door){
  b.post(m.brick,0,1.568,0,wall,4.882,{seg:48,tone:.789,u:0,v:-.873});
  for(const [h,r,d,tone] of [[.016,3.481,.632,.652],[.398,3.413,.172,.821],
    [3.346,3.404,.144,.689],[3.484,3.482,.134,.663],[3.65,3.543,.217,.897]]){
    b.post(m.brick,0,h,0,r,d,{seg:48,tone,u:0,v:h-d*.5});
  }
  b.post(m.limestone,0,3.849,0,radius+.029,.251,{seg:48,tone:.674});
  b.post(m.rail,0,4.007,0,radius+.036,.103,{seg:48,color:0x8d7660});
  for(let j=0;j<6;j++){
    const frame=f.offset(0,0,0,angle+(j+.5)*Math.PI/3);
    b.set(frame);
    b.box(m.brick,0,1.644,3.354,.47,3.648,.215,{tone:.881,u:.421*j,v:-.18});
    b.box(m.brick,0,3.2,3.389,.627,.171,.223,{tone:.717,level:2});
    b.box(m.limestone,0,.147,3.38,.644,.748,.29,{tone:.499});
    // Cast iron air bricks between pilasters ventilate the valve chamber.
    if(j===0)continue;
    b.set(frame.offset(0,0,0,-Math.PI/6));
    b.box(m.oil,0,2.983,wall,.421,.249,.037,{tone:.398,level:2});
    for(const s of sides){
      b.box(m.rail,0,2.983+s*.116,wall+.023,.444,.019,.041,{tone:.537,level:2});
    }
    for(let i=-4;i<5;i++)b.box(m.rail,i*.043,2.983,wall+.021,.013,.231,.021,{tone:.518,level:3});
  }
  b.set(door);
  const spring=1.872;
  b.box(m.limestone,0,sill-.168,3.603,1.953,.336,.764,{tone:.742});
  b.box(paint,0,spring*.5,3.463,1.395,spring,.153,{color:ocean});
  b.post(paint,0,spring,3.457,.697,.16,{color:ocean,seg:48,rot:[Math.PI*.5,0,0],level:2});
  for(const side of sides){
    b.box(m.brick,side*.791,.982,3.35,.244,2.046,.582,{tone:.817,v:-.041});
    b.box(m.limestone,side*.791,spring-.083,3.385,.281,.171,.612,{tone:.751});
    for(const h of [.349,1.457]){
      b.box(m.guard,side*.48,h,3.575,.528,.077,.031,{level:2});
      b.post(m.rail,side*.665,h,3.61,.034,.158,{level:2});
      for(const x of [.309,.429,.564])
        b.post(m.steel,side*x,h,3.602,.013,.032,{rot:[Math.PI/2,0,0],seg:8,level:3});
    }
  }
  for(let i=0;i<17;i++){
    const t=(i+.5)*Math.PI/17,key=i===8;
    b.box(key?m.limestone:m.brick,.801*Math.cos(t),spring+.801*Math.sin(t),3.361,
      key?.311:.247,.164,key?.644:.557,{rot:[0,0,t],tone:.691+.114*Math.sin(i*3.725),level:2});
  }
  for(let i=-6;i<=6;i++){
    const x=.104*i,h=spring+Math.sqrt(.704**2-(Math.abs(x)+.04)**2);
    b.box(m.oak,x,h*.5+.02,3.546,.101,h-.04,.021,{color:0x386e70,
      tone:.638+.142*Math.cos(i*1.247),level:2});
  }
  b.box(m.brass,.143,1.133,3.569,.069,.277,.039,{tone:.437,level:3});
  b.peg(m.brass,[.14,1.171,3.561],[.14,1.171,3.659],.022,{level:3});
  b.peg(m.brass,[.16,1.171,3.648],[-.021,1.171,3.648],.019,{level:3});
  b.block(0,1.208,3.531,1.819,2.783,.252);
}

// Three staggered tiers of rolled plate. The courses overlap by a
// small step. Normals are cylindrical through each course, discontinuous
// only on the rebates. Washed bands stay under the corroding joints.
function reservoir(b,m,f){
  const position=[],uv=[],color=[],normal=[],index=[];
  const p=new T.Vector3(),n=new T.Vector3(),pigment=new T.Color();
  const sides=96;
  function course(bottom,high,lo,hi,base,gain,shade,band=0){
    const start=position.length/3;
    for(let i=0;i<=sides;i++){
      const t=2*Math.PI*i/sides,x=Math.sin(t),z=Math.cos(t);
      const plate=Math.floor((i%sides)/12+band*.5);
      const wash=.934+.047*Math.sin(3.657*plate+1.11*band)+.043*Math.cos(t*17);
      for(const [r,y,factor] of [[lo,bottom,gain],[hi,high,shade]]){
        f.point(x*r,y,z*r,p);
        n.set((high-bottom)*x,lo-hi,(high-bottom)*z).normalize().applyQuaternion(f.q);
        position.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);
        pigment.set(base).multiplyScalar(wash*factor);
        color.push(pigment.r,pigment.g,pigment.b);
        uv.push(radius*t,y);
      }
      if(i===sides)continue;
      const k=start+2*i;
      index.push(k,k+2,k+1,k+1,k+2,k+3);
    }
  }
  for(let i=0;i<3;i++){
    const y=sole+i*depth/3,r=radius-i*.017;
    const end=sole+(i+1)*depth/3;
    course(y,y+.035,r+.016,r,scale,.563,.752,i);
    course(y+.035,y+.439,r,r,oxide,.733,1.12,i);
    course(y+.439,end-.053,r,r,oxide,1.12,.829,i);
    course(end-.053,end,r,r-.001,i===1?oxide:scale,.786,.634,i);
  }
  course(top,top+.098,radius-.035,radius+.079,scale,.76,.96);
  course(top+.098,top+.209,radius+.079,radius+.079,oxide,1.08,.979);
  course(top+.209,top+.237,radius+.079,radius+.022,oxide,.979,1.21);
  course(top+.237,top+.764,radius+.022,.219,0x67564b,.743,1.142);
  const g=new T.BufferGeometry();
  for(const [key,data,size] of [['position',position,3],['color',color,3],['normal',normal,3],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size));
  g.setIndex(index);g.computeBoundingBox();g.computeBoundingSphere();
  const material=m.steel.clone();
  material.vertexColors=true;material.roughness=.797;material.metalness=.186;
  const mesh=new T.Mesh(g,material);mesh.name='Pear Water · rolled reservoir';
  mesh.castShadow=mesh.receiveShadow=true;mesh.boundingBox=g.boundingBox;
  b.group.add(mesh);b.parts.push({mesh,level:1,limit:1173});
  b.set(f);
  // Screened air vent and pitched roof ribs. A flush inspection lid
  // sits within reach of the outer ladder handholds.
  b.post(m.rail,0,top+.821,0,.265,.28,{seg:48,tone:.511});
  b.post(m.steel,0,top+.998,0,.329,.118,{seg:48,color:oxide});
  for(let i=0;i<16;i++){
    const x=Math.sin(i*Math.PI/8),z=Math.cos(i*Math.PI/8);
    b.peg(m.rail,[x*.224,top+.761,z*.224],[x*3.634,top+.233,z*3.634],.018,{color:0xaa8066,level:2});
  }
  return mesh;
}

function seams(b,m,paint,f){
  const rot=[Math.PI/2,0,0];
  const rivet=(x,y,z)=>b.post(paint,x,y,z,.022,.029,{rot,color:scale,seg:8,level:3});
  for(let j=0;j<3;j++){
    const y=sole+j*depth/3,r=radius-j*.017;
    for(let i=0;i<8;i++){
      const a=(i+(j%2)*.5)*Math.PI/4;
      b.set(f.offset(0,0,0,a));
      b.box(paint,0,y+depth/6,r,.097,depth/3-.017,.022,
        {color:0x753727,level:2,tone:.863+.108*Math.cos(i+3*j)});
      for(let n=0;n<9;n++)rivet(0,y+.076+n*.126,r+.019);
    }
    for(let i=0;i<128;i++){
      b.set(f.offset(0,0,0,(i+.5)*Math.PI/64));
      rivet(0,y+.076,r+.009);
    }
  }
}

function ladder(b,m,paint,f){
  // Stagger the fixed ladder from both the inlet and the door. The
  // lockable tin guard keeps the first rungs out of public reach.
  const near=3.886,h=top+.487;
  b.set(f.offset(0,0,0,2.047));
  b.block(0,h*.5,3.656,.738,h,.641);
  b.post(paint,0,top+.381,2.928,.519,.247,{seg:48,color:scale,level:2});
  b.post(m.rail,0,top+.509,2.928,.578,.061,{seg:48,color:0x775646,level:2});
  b.box(m.brass,0,top+.555,2.81,.274,.034,.058,{tone:.742,level:2});
  for(const side of sides){
    const x=side*.319;
    b.peg(paint,[x,1.101,near],[x,h+.774,near],.031,{color:bronze,level:2});
    b.peg(paint,[x,h+.774,near],[x,h+.774,3.58],.031,{color:bronze,level:2});
    b.peg(paint,[x,h+.774,3.58],[x,h+.524,3.442],.031,{color:bronze,level:2});
    for(const y of [1.44,2.747,3.673,5.027,6.432,7.427]){
      const r=y<sole?wall-.072:radius-.096;
      b.box(m.rail,x,y,(near+r)*.5,.054,.073,near-r+.012,{tone:.526,level:2});
      b.box(m.rail,x,y,r+.054,.087,.174,.115,{tone:.637,level:2});
    }
  }
  for(let i=0;i<=22;i++){
    const y=h-.162-i*.303;
    b.peg(m.rail,[-.323,y,near],[.323,y,near],.016,{level:2});
  }
  b.box(paint,0,2.026,near+.039,.717,1.838,.028,{color:ocean,level:2});
  for(const y of [1.422,2.736]){
    b.post(m.brass,.354,y,near+.024,.029,.178,{seg:12,level:3});
    b.box(m.rail,.289,y,near+.052,.168,.048,.022,{tone:.717,level:3});
  }
}

// An external sight gauge is read from the maintenance trail. Its
// enamel scale follows the plate joints. The two bronze isolation
// taps connect directly to the upper and lower courses.
function gauge(b,m,paint,f){
  b.set(f.offset(0,0,0,.241));
  const a=sole+.193,d=top-.168,z=radius+.165;
  b.box(paint,-.138,(a+d)*.5,radius+.061,.491,d-a+.268,.042,{color:ocean});
  b.box(m.cream,-.141,(a+d)*.5,radius+.084,.431,d-a+.162,.016,{tone:.822,level:2});
  for(const y of [a,d]){
    b.peg(m.brass,[0,y,radius-.125],[0,y,z+.069],.041,{level:2});
    b.post(m.brass,0,y,z,.082,.134,{seg:16,level:2});
    b.box(m.rail,-.141,y,radius-.008,.333,.108,.172,{tone:.602,level:2});
  }
  b.post(m.ash,0,(a+d)*.5,z,.035,d-a,{seg:16,level:2});
  b.post(paint,0,a+(d-a)*.371,z,.0364,(d-a)*.742,{seg:16,level:2,color:0x35595a});
  for(let j=0;j<=30;j++){
    const y=a+(d-a)*j/30;
    b.box(m.oil,-.104,y,radius+.098,j%5?.086:.169,.024,.013,{level:2});
  }
}

// A pumped main rises from the buried gallery into the upper course.
// The elbow is tangent to both pipes and matches their circular bores.
// The handwheel drives a local branch valve near the stone sleeve.
function riser(b,m,paint,f){
  const elbow=.374,r=elbow*.36,z=4.073,limit=top-.414;
  const frame=f.offset(0,0,0,-.691);
  const knee=z-elbow;
  const options={color:0x7d9886,tone:.916,seg:16};
  b.set(frame);
  b.solidPost(0,3.732,z,.262,8.147);
  b.post(m.steel,0,(limit-.617)*.5,z,r,limit+.617,options);
  const mat=new T.Matrix4().makeRotationY(-Math.PI/2).scale({x:elbow,y:elbow,z:elbow});
  mat.setPosition(0,limit,knee);
  b.item('elbow',m.steel,mat.premultiply(frame.mat),options);
  b.post(m.steel,0,limit+elbow,knee-.145,r,.29,{...options,rot:[Math.PI/2,0,0]});
  b.post(m.limestone,0,-.256,z,.315,.839,{seg:48,tone:.611});
  b.post(m.rail,0,.181,z,.201,.108,{color:ocean});
  for(const y of [.532,1.409,4.217,limit-.283]){
    b.post(m.oil,0,y,z,.192,.019,{seg:16,level:2});
    for(const side of sides)b.post(m.steel,0,y+.041*side,z,.207,.071,{...options,tone:.727});
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4;
      b.post(m.guard,.165*Math.sin(a),y,z+.165*Math.cos(a),.015,.194,{seg:8,level:3});
    }
  }
  for(const y of [2.389,3.332,5.357,limit-.691]){
    const edge=y>sole?radius:wall;
    b.box(m.rail,0,y,(z+edge)*.5,.147,.121,z-edge+.271,{tone:.722,level:2});
    b.box(m.rail,0,y,edge,.217,.268,.166,{tone:.562,level:2});
    b.post(m.rail,0,y,z,.154,.141,{tone:.716,level:2});
  }
  b.post(paint,0,.949,z,.184,.596,{color:ocean,seg:16});
  b.peg(m.brass,[0,1.031,z],[.344,1.031,z],.042,{level:2});
  const point=a=>[.322,1.031+.206*Math.cos(a),z+.206*Math.sin(a)];
  for(let i=0;i<24;i++){
    const a=Math.PI*i/12;
    b.peg(paint,point(a),point(a+Math.PI/12),.016,{level:2,color:oxide});
    if(!(i%6))b.peg(m.rail,[.322,1.031,z],point(a),.014,{level:2,tone:.629});
  }
}

export function cistern(app,b,{f,door}){
  const m=app.quay.m;
  const paint=m.steel.clone();
  paint.metalness=.128;paint.roughness=.793;
  b.set(f).detail(1);
  b.solidPost(0,3.882,0,3.552,8.731);
  stand(b,m,paint,f,door);
  const sheet=reservoir(b,m,f);
  app.shadows?.add(sheet);
  seams(b,m,paint,f);
  ladder(b,m,paint,f);
  gauge(b,m,paint,f);
  riser(b,m,paint,f);
}
