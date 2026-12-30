import {sailCovers} from './cutter.js';
import {gerberas} from './gerberas.js';
import {flowerStall} from './pavilion.js';
import * as T from 'three';
import {Frame} from '../../../../quay/works.js';

// Bolt line relative to the old wall, run, receiving height at either
// edge, dye and valance pitch. Clear the entrances by at least 2.15 m.
const blinds=[
  ['inn',-1.192,5.608,4.119,1.62,2.912,2.391,0xc26939,7],
  ['table',-1.675,5.335,4.966,2.553,2.829,2.36,0x3e6254,9],
  ['grocer',.287,7.946,3.69,1.617,2.949,2.39,0x60784d,10],
  ['tea',.139,3.514,3.414,1.255,2.864,2.421,0x913e29,5],
  ['mill',4.136,5.29,5.497,2.036,3.715,2.697,0x9e4d30,5],
  ['mill',9.543,5.29,5.497,2.035,3.723,2.697,0xd5b88a,5]
];

export function sunShades(plan){
  const curtains=[];
  for(const [type,x,w,z,d,high,low,color,n] of blinds){
    const home=plan.figures.find(q=>q.type===type);
    const q=home.spot(x,z+.5*d);
    // Projected height is matched to the middle of the sloped panel.
    plan.panel(100+(high+low)*.5+.087,...q,w,d,home.a);
    curtains.push({type,x,w,z,d,high,low,color,n});
  }
  return curtains;
}

const ink=new T.Color(),point=new T.Vector3(),turn=Math.PI;
export function cloth(app,b,plan,curtains,parasols,stall,awning,signs){
  const m=app.quay.m,positions=[],uv=[],colors=[],indices=[];
  const base=0xf9eee0;
  let f=b.frame;
  function panels(nx,ny,form,colour,bright=.98,inside=false){
    const start=positions.length/3;
    ink.setHex(colour);
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const a=i/nx,h=j/ny;
      const [x,y,z,u,v,tint=1]=form(a,h);
      f.point(x,y,z,point);positions.push(point.x,point.y,point.z);
      uv.push(u,v);
      const r=bright*tint;
      colors.push(ink.r*r,ink.g*r,ink.b*r);
      if(i<nx&&j<ny){
        const v=start+i+j*(nx+1),w=v+nx+1;
        if(inside)indices.push(v,w,v+1,v+1,w,w+1);
        else indices.push(v,v+1,w,w,v+1,w+1);
      }
    }
  }
  for(const {type,x,w,z,d,high,low,color,n} of curtains){
    const home=plan.figures.find(p=>p.type===type);
    const {a,shift,side,lease:{x:s,z:t,level,sw,sd}}=home;
    f=new Frame(s,level,t,a).offset(shift+x,0,z+.01+.5*(side&1?sw:sd));
    b.set(f).detail(1);
    const pitch=w/(2*n+1),blocks=Math.ceil(w/2.574);
    b.box(m.rail,0,high,.009,w+.174,.137,.168,{tone:.833});
    b.box(m.steel,0,low-.037,d-.038,w+.045,.068,.067,{color:0x596453});
    for(let i=0;i<=blocks;i++){
      const x=(w-.176)*(i/blocks-.5),dir=i===blocks?-1:1;
      if(type==='mill'){
        b.box(m.steel,x,high+.393,-.106,.086,.872,.142,{color:0x766457});
        b.box(m.oil,x,high+.768,-.113,.176,.049,.194);
        b.box(m.rail,x,high,-.066,.113,.177,.188);
      }
      const tip=[x,low-.054,d-.049];
      const swivel=[x+.093*dir,high-.36,.012];
      const knee=[x+.268*dir,(high+low)*.5-.219,d*.48];
      b.box(m.oil,x,high-.181,.012,.085,.451,.131);
      b.box(m.rail,x+dir*.045,high-.36,.012,.172,.077,.083);
      b.peg(m.metal,swivel,knee,.026,{seg:10,level:3});
      b.peg(m.metal,knee,tip,.026,{seg:10,level:3});
      b.peg(m.brass,[x,high-.218,.043],[x+.138*dir,high-(high-low)*.224-.161,.224*d],.016,{seg:10,level:3});
    }
    for(let i=0;i<=2*n;i++){
      const left=i*pitch-w*.5,c=i%2===0?color:base;
      // A sprung seam and a slight sag in each strip. The bottom
      // selvedge and its return are separate from the shade surface.
      panels(4,4,(u,v)=>{
        const bow=Math.sin(turn*v),panel=Math.sin(turn*u);
        const y=high+(low-high)*v-.057*bow-.012*panel*bow;
        return [left+pitch*u,y,d*v,pitch*(i+u),v*d,1-.131*bow-.047*panel];
      },c,1.033,true);
      panels(4,3,(u,v)=>{
        const chord=(i+u)/2;
        const cove=.141+.049*Math.sin(turn*chord)**2;
        const z=d+.013*v+.007*Math.sin(turn*u)*v;
        return [left+pitch*u,low-cove*v,z,pitch*(i+u),v*.17,.917+.084*v];
      },c,.936,true);
    }
  }
  for(const p of parasols){
    const {h,s,z,yaw,r,color}=p;
    const n=12,peak=2.906,drop=.674;
    f=new Frame(s,h,z,yaw);
    b.set(f).detail(1);
    b.post(m.guard,0,peak*.5,0,.042,peak+.044,{seg:12});
    b.post(m.steel,0,.031,0,.291,.091,{color:0x646d64,seg:12});
    b.post(m.sable,0,.152,0,.077,.25,{seg:12});
    b.solidPost(0,peak*.5,0,.086,peak);
    b.post(m.brass,0,peak+.067,0,.07,.126,{level:3,seg:12});
    b.post(m.oil,0,peak-.751,0,.093,.21,{level:3,seg:12});
    for(let i=0;i<n;i++){
      const phi=i*2*turn/n,other=(i+1)*2*turn/n;
      const x=r*Math.cos(phi),u=r*Math.cos(other),z=r*Math.sin(phi),v=r*Math.sin(other);
      const pleat=(q,k)=>{
        const a=Math.sin(turn*q),b=Math.sin(turn*k);
        const h=peak-drop*k-.157*b-.127*a*k;
        return [k*(x+(u-x)*q),h,k*(z+(v-z)*q),q*.5*r,k*r,.959-.118*a*k-.043*b];
      };
      panels(4,5,pleat,color,1.041,true);
      panels(4,2,(q,k)=>{
        const [x,h,z,u]=pleat(q,1);
        return [x,h-k*.064,z,u,.064*k,1];
      },i%2===0?color:base,1);
      let a=[0,peak-.03,0];
      for(let i=1;i<=5;i++){
        const [u,h,t]=pleat(0,i*.2),end=[u,h-.019,t];
        b.peg(m.oil,a,end,.013,{level:3,seg:10});
        if(i===2)b.peg(m.oil,[0,peak-.663,0],end,.012,{level:3,seg:10});
        a=end;
      }
    }
  }
  if(awning){
    f=awning.frame;
    b.set(f).detail(1);
    const w=awning.width*.5,d=awning.depth*.5;
    // Sewn on the bias. Across the long side the edge cable pulls the
    // hem toward the opposite span. The two low corners shed water.
    const cloth=(u,v)=>{
      const x=2.979*u*(1-.061*(1-v*v));
      const z=1.086*v*(1-.238*(1-u*u));
      const y=3.073+.656*u*v-.075*(1-u*u)*(1-v*v);
      return [x,y,z];
    };
    panels(30,14,(a,h)=>{
      const u=a*2-1,v=h*2-1;
      return [...cloth(u,v),5.958*a,2.172*h,.973+.027*Math.cos(8*turn*a)];
    },0xeee0ba,.96,true);
    const ends=[-1,1],cap=0x6c6458;
    for(const s of ends)for(const t of ends){
      const point=cloth(s,t),height=point[1];
      const bottom=[w*s,-.031,d*t],eye=[s*(w+.072),height+.036,t*(d+.043)];
      b.peg(m.steel,bottom,eye,.07,{color:cap,seg:12});
      b.post(m.steel,eye[0],eye[1]+.032,eye[2],.079,.071,{color:0xe8d7af,seg:12});
      b.post(m.oil,eye[0],eye[1]-.062,eye[2],.083,.073,{level:2,seg:12});
      b.peg(m.rail,point,eye,.019,{seg:10,color:0x664438});
      b.peg(m.brass,point,[(point[0]+eye[0])*.5,height+.019,(point[2]+eye[2])*.5],.026,{seg:10,level:3});
      b.post(m.steel,s*w,.193,t*d,.1,.38,{seg:12,color:cap});
      b.box(m.rail,s*w,.058,t*d,.279,.192,.279,{tone:.578});
      b.solidPost(s*w,height*.5,t*d,.155,height);
      for(const a of ends)for(const v of ends){
        b.post(m.brass,s*w+a*.11,.157,t*d+v*.11,.013,.021,{level:3,seg:8});
      }
    }
    // A stitched binding is a continuous narrow strip. Both long and
    // short edges reuse the same dye atlas as the rest of the strand.
    for(const t of ends)for(const long of [true,false]){
      panels(long?30:14,3,(a,h)=>{
        const u=a*2-1,v=t*(1-.024*h);
        const [x,y,z]=long?cloth(u,v):cloth(v,u);
        return [x,y+.003,z,a*3,h*.029,.77+.21*h];
      },0xc9995c,.891,long?t===1:t===-1);
    }
  }
  if(stall){
    f=stall.frame;
    const w=4.714,d=.912;
    for(let i=0;i<11;i++){
      const c=i%2?0xe7d7b7:0xb14c28;
      const edge=(u,v)=>[(u+i-5.5)*w/11,2.498-.157*v-.049*Math.sin(turn*u),d+.009*v,(u+i)*w/11,v*.157];
      for(const sign of [-1,1]){
        panels(5,4,(u,v)=>{
          const sag=.076*Math.sin(turn*v);
          return [(u+i-5.5)*w/11,2.905-.407*v-sag,v*d*sign,(u+i)*w/11,v*d,1-.143*Math.sin(turn*u)*Math.sin(turn*v)];
        },c,.994,sign===1);
        panels(5,3,(u,v)=>{
          const result=edge(u,v);
          result[2]*=sign;
          return result;
        },c,.924,sign===1);
      }
    }
  }
  const flowers=gerberas(app,b);
  for(const [index,tent] of plan.works.tents.entries()){
    f=new Frame(tent.s,app.land.height(tent.s,tent.z),tent.z,tent.yaw);
    b.set(f).detail(1);
    flowerStall(app,b,tent,panels,index,signs,flowers);
  }
  if(plan.works.berth){
    f=plan.works.berth;
    sailCovers(panels);
  }
  const g=new T.BufferGeometry();
  for(const [k,arr,size] of [['position',positions,3],['uv',uv,2],['color',colors,3]])
    g.setAttribute(k,new T.Float32BufferAttribute(arr,size));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const dye=app.depot.surface('linen',{roughness:.909,side:T.DoubleSide,vertexColors:true});
  const mesh=new T.Mesh(g,dye);mesh.name='Hand-set blinds · woven flax';
  mesh.boundingBox=g.boundingBox;
  mesh.castShadow=mesh.receiveShadow=true;
  b.group.add(mesh);b.parts.push({mesh,limit:1135,level:1});
  app.shadows?.add(mesh);
  flowers.finish();
}
