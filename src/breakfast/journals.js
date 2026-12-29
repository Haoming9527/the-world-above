// Handbound notebooks. The two halves of the open text block bend separately
// and return to a common sewn gutter. Printed texture coordinates follow the
// paper, so edits to the curl or height never pull the type out of register.
import * as T from 'three';
import {group,put,patch,sweep,mix} from './workshop.js';
import {tableHeight} from './furniture.js';
import {TILE,inTile} from './finishes.js';
import {wheel} from './ceramics.js';

const {PI,cos,sin,exp}=Math;
const coverStock=.00145;
const green=[.094,.154,.13], russet=[.39,.102,.065], blue=[.081,.157,.191];
function printed(image,name,file,albedo) {
  return new T.MeshStandardMaterial({
    name,map:image(file),roughness:.88,vertexColors:true,userData:{albedo}
  });
}

// Round the corners of the board in plan, roll the cloth over their edges
// and give the face enough samples to pick up the shadow of the stylus.
function board(parent,m,w,d,y,tone,title) {
  const halfX=w/2, halfZ=d/2, bend=.0024;
  const edge=[
    [0,.00085,0,.85],[1,.00085,0,.90],[1,.00038,.00006,.99],
    [1,0,.00036,1.12],[1,0,coverStock-.00031,1.15],
    [1,.00028,coverStock-.00006,1.1],[1,.00061,coverStock,1.03],
    [.76,.00061,coverStock,1],[.47,.00061,coverStock,1],[.22,.00061,coverStock,1],[0,0,coverStock,1]
  ];
  const geo=patch(36,edge.length-1,(u,v,i,j)=>{
    const [s,cut,h,k]=edge[j];
    const q=Math.floor(i/9)%4,n=i%9;
    const a=halfX-bend,b=halfZ-bend;
    let x,z;
    if(n<6) {
      const f=n/3-1;
      [x,z]=[[a*f,halfZ-cut],[halfX-cut,-b*f],[-a*f,-halfZ+cut],[-halfX+cut,b*f]][q];
    } else {
      const angle=(q+(n-6)/3)*PI/2;
      const [A,B]=[[a,b],[a,-b],[-a,-b],[-a,b]][q];
      x=A+(bend-cut)*sin(angle);
      z=B+(bend-cut)*cos(angle);
    }
    return [x*s,h,z*s,x*s+.41+y,-z*s+.26+y,tone.map(t=>t*k)];
  },{wrap:true});
  return put(parent,title,geo,m,0,y,0);
}

// A rounded spine connects both the boards on the closed volumes.
function backcloth(parent,m,w,d,h,tone) {
  const axis=-w/2+.003;
  const length=d-.0027;
  const arc=patch(12,8,(u,v)=>{
    const a=u*PI;
    const z=(v-.5)*length;
    const r=.00533+.00032*cos(z*122);
    const x=axis-r*sin(a), y=h*.5-(h*.5-.00051)*cos(a);
    return [x,y,z,.65+PI*u*.006,z+.54,tone];
  },{flip:true});
  put(parent,'Buckram spine',arc,m);
  for(const side of [-1,1]){
    const end=patch(12,1,(u,v)=>{
      const a=u*PI;
      const z=side*length*.5;
      const x=axis-v*(.00533+.00032*cos(z*122))*sin(a);
      const y=h*.5-(h*.5-.00051)*v*cos(a);
      return [x,y,z,.37+x,y+.51,tone.map(t=>t*.73)];
    },{flip:side<0});
    put(parent,'Headband',end,m);
  }
}

// Softly concave fore edges. Split the four sides to keep the book's corners
// sharp. Use just the fraction of the laid-paper atlas corresponding to
// this signature's height.
function closed(parent,materials,x,z,y,yaw,w,d,h,tone,name) {
  const {cloth,pottery}=materials;
  const p=group(parent,name,x,y,z,yaw);
  board(p,cloth,w,d,0,tone,'Lower board');
  board(p,cloth,w,d,h-coverStock,tone,'Upper board');
  backcloth(p,cloth,w,d,h,tone);
  for(let q=0;q<4;q++){
    const geo=patch(10,6,(u,v,i,j)=>{
      const a=w*.5-.0021,b=d*.5-.0023;
      const t=u*2-1;
      const roll=.00073*sin(PI*v)+.00014*cos(j*4+1);
      const [X,Z]=[[a*t,b],[a,-b*t],[-a*t,-b],[-a,b*t]][q];
      return [X*(1-roll/a),mix(coverStock,h-coverStock,v),Z*(1-.3*roll/b),
        ...inTile(TILE.paper,u,.04+v*.89),.97+.031*sin(j*5.26)];
    });
    put(p,'Folded signatures',geo,pottery);
  }
  return p;
}

// This instrument has worn metal ferrules at the two points where it rests,
// a polished writing tip, dark lacquer and a folded spring clip.
function stylus(book,{pottery,brass},surface) {
  const j=group(book,'Lian’s brass stylus',.001,surface+.00475,.043,-.327);
  const metal=wheel(j,brass,'Ferrules and nib',TILE.brass,[
    [0,-67.2],[.31,-67.08],[.47,-66.39],[.48,-65.31],[.94,-65.09],
    [1.45,-61.28],[2.3,-60.7],[2.68,-60],[3.92,-52],[4.68,-51.2],
    [4.75,-50.74],[4.75,-49.98],[4.38,-49.63],[4.32,-48],
    [4.46,-47.84],[4.54,-47.32],[4.54,-35],[4.72,-34.57],
    [4.72,-33.74],[4.42,-33.16],[3.54,-33.16],[3.54,21.49],[4.39,21.49],
    [4.75,21.86],[4.75,22.97],[4.58,23.16],[4.58,24.16],[3.4,24.16],[3.4,56],
    [4.31,56],[4.58,56.31],[4.55,57.75],[3.32,58.11],[3.32,60.83],
    [3.89,60.94],[4.12,61.25],[4.02,63.31],[3.7,63.61],[0,63.61]
  ],20);
  metal.rotation.z=-PI/2;
  for(const [lo,hi] of [[-33.17,21.5],[24.15,56.02]]){
    const k=[.061,.069,.053];
    const lacquer=wheel(j,pottery,'Lacquer',TILE.brass,[
      [3.43,lo,k],[4.32,lo,k],[4.54,lo+.124,k],
      [4.52,hi-.161,k],[4.36,hi,k],[3.43,hi,k]
    ],20);
    lacquer.rotation.z=-PI/2;
  }
  const path=[
    [.05703,.0023,0],[.05703,.0046,0],[.05661,.00558,0],
    [.05576,.00607,0],[.0535,.00611,0],[.038,.0063,0],
    [.0314,.00593,0],[.0307,.00521,0],[.03001,.00527,0],[.02845,.00619,0],
    [.02815,.00636,0],[.02791,.00652,0]
  ];
  const clip=sweep(path,path.map((p,i)=>i===11?0:i===10?.00047:.00064),8);
  const uv=clip.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,...inTile(TILE.brass,.31+uv.getX(i)*4,.22+uv.getY(i)*6));
  put(j,'Brass clip',clip,brass);
}

// The outer leaf lifts slightly, especially at a softened corner. A little
// wave at the head follows the remaining tension at the sewn fold.
function signature(parent,m,face,side) {
  const w=.1348,d=.2048;
  const total=side>0?.00749:.0102;
  const cols=23,rows=11;
  function leaf(u,v,f) {
    const t=v*2-1;
    const bound=exp(-u*18);
    const crown=.00357*sin(PI*u)+(.009-total)*bound;
    const curled=u**8*(.00266*v**5+.00178*(1-v)**7);
    const level=total+crown-.00374*bound+curled+.00042*sin(11*u+.94*t)*t*t;
    const loosen=.00083*sin(f*PI)*u;
    return [side*(u*w-loosen),coverStock+f*level,-t*d*.5];
  }
  const block=patch(cols,rows,(u,v)=>{
    const [x,y,z]=leaf(u,v,1);
    const shade=(1-.46*exp(-u*25))*(side<0?.90:1);
    const UV=side<0 ? [.036+(1-u)*.932,.023+v*.952] : [(32+960*u)/1024,(324+1450*v)/1792];
    return [x,y,z,...UV,shade];
  },{flip:side<0});
  put(parent,side<0?'Snyder, Earth, 1900':'Field sheet, 22 April 6341',block,face);
  for(const edge of [0,1,2]){
    const geo=patch(edge===1?rows:cols,6,(u,v)=>{
      const [a,b]=edge===1?[1,u]:edge===0?[u,0]:[1-u,1];
      return [...leaf(a,b,v),...inTile(TILE.paper,u,.143+.67*v),.99-.087*(1-v)];
    },{flip:side<0});
    put(parent,'Spread fore edge',geo,m);
  }
}

function ribbon(parent,m) {
  // The silk marker emerges from the tail of the binding and lands on the oak.
  const path=[
    [0,.0048,.099],[-.0002,.00457,.103],[-.0004,.00407,.106],
    [-.0008,.003,.1078],[-.0014,.00121,.109],[-.002,.00033,.1101],
    [-.003,.00015,.113],[-.0044,.00032,.117],[-.0061,.00026,.121],[-.008,.00015,.126]
  ];
  function point(u,h,j) {
    const [x,y,z]=path[j];
    const a=u*2-1;
    return [x+.0046*a,y+.00015*h,z+.00125*a,...inTile(TILE.paper,u,.21+j*.034),[.55,.087,.049]];
  }
  for(const side of [-1,1]) {
    const silk=patch(3,path.length-1,(u,v,i,j)=>point(u,side,j),{flip:side>0});
    put(parent,'Silk marker',silk,m);
    const edge=patch(path.length-1,1,(u,v,i)=>point((side+1)*.5,v*2-1,i),{flip:side>0});
    put(parent,'Finished selvedge',edge,m);
  }
  const hem=patch(3,1,(u,v)=>point(u,v*2-1,path.length-1));
  put(parent,'Marker hem',hem,m);
}

function slip(journal,page,paper) {
  const label=patch(8,3,(u,v)=>[
    (u-.5)*.103,0,(.5-v)*.041,
    (160+704*u)/1024,(22+280*v)/1792
  ]);
  put(journal,'Collection label',label,page,.0027,.01816,-.037);
  for(let s=0;s<4;s++) {
    const rim=patch(3,1,(u,v)=>{
      const a=.0515,b=.0205,t=u*2-1;
      const [x,z]=[[a*t,b],[a,-b*t],[-a*t,-b],[-a,b*t]][s];
      return [x,v*.00026,z,...inTile(TILE.paper,u,.11+.03*v)];
    });
    put(journal,'Label edge',rim,paper,.0027,.0179,-.037);
  }
}

export function layBooks(table,materials) {
  const {cloth,pottery,image}=materials;
  const page=printed(image,'Field notes','index.webp',[.77,.725,.554]);
  const plate=printed(image,'Snyder pear','snyder.jpg',[.90,.833,.633]);
  const books=group(table,'Restoration notebooks',0,tableHeight,0);
  closed(books,materials,-.044,.145,0,PI-.103,.156,.204,.0148,russet,'Pear collection III');
  const journal=closed(books,materials,-.039,.15,.0148,PI+.118,.147,.192,.0179,green,'Pear collection IV');
  slip(journal,page,pottery);
  stylus(journal,materials,.0179);
  const open=group(books,'Open sketchbook',.285,0,.057,PI-.237);
  board(open,cloth,.278,.212,0,blue,'Open covers');
  signature(open,pottery,plate,-1);
  signature(open,pottery,page,1);
  ribbon(open,pottery);
}
