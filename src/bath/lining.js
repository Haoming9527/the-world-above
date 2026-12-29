import * as T from 'three';
import {group,box,quad,add} from '../base/form.js';
import {rng} from '../base/space.js';

const half=Math.PI/2;
export const pavingY=.012;
export const wetEdge=-3.107;
export const drainX=-4.084;
export const showerRise=.015;
export const drainY=.006;
export const wetHeight=x=>drainY+showerRise*(x-drainX)/(wetEdge-drainX);
export const vanityZ=4.16;
export const nearZ=2.847;
export const west=-4.16;
export const divider=-3.08;
export const doorStart=-1.19;
export const dryEdge=-3.054;
const roof=2.638;
const middle=(vanityZ+nearZ)/2;
const span=vanityZ-nearZ;

// One cut slab on a continuous mortar bed. Four edge strips preserve the
// narrow highlight at each rounded arris without spending geometry behind it.
function flag(parent,mat,x,y,z,w,h,rot,rnd){
  const p=[],n=[],t=[],ij=[];
  const a=w*.5-.00135,b=h*.5-.00135;
  const halfLip=.00132;
  const u=rnd(0,1),v=rnd(0,1);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const x=[-a,-a+halfLip,a-halfLip,a][i],y=[-b,-b+halfLip,b-halfLip,b][j];
    const nx=i===0?-1:i===3?1:0,ny=j===0?-1:j===3?1:0;
    const dz=(nx||ny)?-.00116:0;
    const dir=new T.Vector3(nx,ny,.293).normalize();
    p.push(x,y,dz);t.push(x+u,y+v);n.push(...dir.toArray());
    if(i&&j){
      const k=j*4+i;
      ij.push(k-5,k-4,k,k,k-1,k-5);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(t,2));g.setIndex(ij);
  g.userData.lmPlane=[2*a,2*b];
  const f=add(parent,g,mat,[x,y,z],rot,'Cut slab');
  return f;
}
export function lining(parent,m,barriers){
  barriers.box(west-.02,middle,.04,span,54,56.65);
  barriers.box((west+doorStart)/2,nearZ-.01,doorStart-west,.02,54,56.65);
  barriers.box((west+doorStart)/2,vanityZ+.02,doorStart-west,.04,54,56.65);
  for(const [a,b] of [[nearZ,3.038],[3.962,vanityZ]])
    barriers.box(doorStart+.023,(a+b)/2,.051,b-a,54,56.65);
  const deck=group(parent,'Copper sill and sloped wet tray');
  const walls=group(parent,'Honed stone and lime surround');
  const rnd=rng(425081);
  const stone=()=>m.rock(new T.Color(.262,.312,.375).multiplyScalar(rnd(.923,1.055)));
  const floor=()=>m.rough(new T.Color(.332,.375,.411).multiplyScalar(rnd(.943,1.034)));
  const wall=m.plaster(0xe3ddcf);
  const z0=nearZ-.009;
  // Sill flares slightly under the door lining. No hidden hole between
  // deck and metalwork at either jamb.
  box(deck,m.mortar,[(-3.054+doorStart)/2,.0054,middle],[doorStart+3.054,.0108,span+.005]);
  box(deck,m.rim,[-1.179,.006,3.5],[.023,.0125,.928],.001);
  box(deck,m.bronze,[-1.167,.009,3.5],[.013,.008,.928],.001,{rot:[0,0,-.36]});
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const w=(doorStart-dryEdge)/4,d=span/3;
    flag(deck,floor(),dryEdge+(i+.5)*w,pavingY,nearZ+(j+.5)*d,w,d,[-half,0,0],rnd);
  }
  box(deck,m.rough(0x7d7b79),[(wetEdge+dryEdge)/2,.0115,middle],[dryEdge-wetEdge,.023,span],.002);
  box(deck,m.bronze,[dryEdge,.011,middle],[.003,.021,span],.0007);
  const length=wetEdge-drainX,slope=Math.atan(showerRise/length);
  const tray=group(deck,'Fall to grate',[(wetEdge+drainX)/2,.5*showerRise+drainY,middle]);
  tray.rotation.z=slope;
  box(tray,m.mortar,[0,-.00315,0],[length,.00399,span+.005]);
  box(tray,m.shadow,[0,-.0055,0],[length,.002,span+.006]);
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    const w=length/2/Math.cos(slope),d=span/3;
    flag(tray,floor(),(i-.5)*w,0,(j-1)*d,w,d,[-half,0,0],rnd);
  }
  const gX=(drainX-.0195);
  box(deck,m.mortar,[west+.0185,.003,middle],[.037,.006,span]);
  box(deck,floor(),[west+.0185,.0064,middle],[.037,.002,span],.0005,{rot:[0,0,-.043]});
  box(deck,m.shadow,[gX,.0007,middle],[.0395,.0014,span]);
  for(const z of [middle-.59,middle-.29,middle,middle+.29,middle+.59]){
    box(deck,m.gun,[gX,.0027,z],[.039,.0034,.014]);
  }
  for(const x of [gX-.0185,gX+.0185])
    box(deck,m.nickel,[x,.003,middle],[.002,.006,span],.00055);
  box(deck,m.nickel,[gX,.005,middle],[.021,.002,span-.02],.0007,{name:'Removable channel grate'});

  const w=doorStart-west;
  box(walls,m.mortar,[west+w/2,roof/2,vanityZ+.0196],[w+.027,roof,.0368]);
  box(walls,m.mortar,[west-.0197,roof/2,middle],[.037,roof,span+.014]);
  box(walls,m.mortar,[(divider+west)/2,roof/2,z0],[divider-west+.012,roof,.0156]);
  const course=roof/5;
  for(let k=0;k<5;k++){
    const y=(k+.5)*course;
    for(let j=0;j<5;j++)
      flag(walls,stone(),west+(j+.5)*w/5,y,vanityZ,w/5,course,[0,Math.PI,0],rnd);
    for(let j=0;j<2;j++){
      flag(walls,stone(),west,y,nearZ+(j+.5)*span/2,span/2,course,[0,half,0],rnd);
      flag(walls,stone(),west+(j+.5)*(divider-west)/2,y,nearZ,(divider-west)/2,course,[0,0,0],rnd);
    }
  }
  box(walls,wall,[(divider+doorStart)/2,roof/2,nearZ-.012],[doorStart-divider,roof,.024]);
  box(walls,m.rim,[divider,roof/2,nearZ],[.005,roof,.005],.0012);
  box(walls,m.walnut,[(divider+doorStart)/2,.062,nearZ+.007],[doorStart-divider,.101,.014],.0018,{swap:true});
  // Trim the recess where the existing pocket door meets the waterproof lining.
  for(const [za,zb] of [[nearZ,3.038],[3.962,vanityZ]]){
    box(walls,wall,[-1.16875,roof/2,(za+zb)/2],[.0425,roof,zb-za]);
  }
  box(walls,wall,[-1.16875,2.51,middle],[.0425,.256,.929]);
  box(walls,m.walnut,[-1.19,2.342,3.5],[.005,.082,1.107],.001);
  for(const z of [3.5-.508,3.5+.508])
    box(walls,m.walnut,[-1.19,1.15,z],[.005,2.3,.092],.001);
  // Compression seals along the three wet corners.
  for(const x of [west,doorStart])for(const z of [nearZ,vanityZ])
    box(walls,m.mortar,[x,roof/2,z],[.0045,roof,.0045],0);
}

export function soffit(parent,m){
  const ceiling=group(parent,'Extract plenum and opal lightwell');
  const spanX=doorStart-west,middleX=(west+doorStart)/2;
  const rnd=rng(1189707);
  box(ceiling,m.shadow,[middleX,2.676,middle],[spanX+.035,.039,span+.03]);
  for(const x of [west,doorStart])
    box(ceiling,m.shadow,[x,2.638,middle],[.012,.044,span+.01]);
  for(const z of [nearZ,vanityZ])
    box(ceiling,m.shadow,[middleX,2.638,z],[spanX+.02,.044,.012]);
  function strips(z0,z1,n){
    for(let j=0;j<n;j++){
      const w=(z1-z0)/n;
      box(ceiling,m.oak,[middleX,2.648,z0+w*(j+.5)],[spanX-.01,.02,w-.0015],.0011,
        {swap:true,u:rnd(0,1.8),v:rnd(0,1.8)});
    }
  }
  strips(2.847,2.972,1);strips(3.054,3.314,2);strips(3.574,4.16,5);
  // Intake louvers. A dark opening between them shows through on the roof line.
  for(let j=0;j<7;j++)
    box(ceiling,m.gun,[middleX,2.651,2.976+j*.0124],[spanX-.012,.017,.004],0,{rot:[-.22,0,0]});
  for(let j=0;j<7;j++)
    box(ceiling,m.gun,[west+.208+j*.426,2.66,3.013],[.004,.008,.087]);
  // A soft central strip, set back 13 mm and split at each beam. Only the
  // radiating side is sampled by the offline diffuse solver.
  for(const z of [3.32,3.568])box(ceiling,m.walnut,[middleX,2.641,z],[spanX,.032,.012],.001,{swap:true});
  for(const x of [west,divider,-2.15,doorStart])
    box(ceiling,m.walnut,[x,2.641,3.444],[.019,.032,.239],.001);
  quad(ceiling,m.diffuser,[middleX,2.655,3.444],[spanX-.009,.238],[half,0,0],true,'Translucent lightwell');
}
