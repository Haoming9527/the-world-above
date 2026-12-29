import {upAt} from '../base/space.js';
import {H,S,Z,origin,pi,signs} from './works.js';

function plant(k,id,x,y,z,size,variant=-1,shade=.982){
  const s=S+x,h=H+y,a=Z+z,theta=k.rng(-pi,pi);
  k.app.woods?.plant(id,s,a,{h,size,theta,variant,shade,solid:false});
  if(['plane','willow','pear'].includes(id)){
    k.trees.push({id,x,y,z,size});
    k.circle(x,z,(id==='pear'?.18:.36)*size,y-.214,6.1);
  }
}

// Cap a level approach with a gentle fall onto the lawn. The same
// ruled surface supports walking and the edges of the paving. A narrow
// metal angle protects the last course of stone from the mower.
const end=(-H+.006);
function slope(x,z){
  if(Math.abs(z)<3.014)return Math.max(-43.804-x,x-37.804,0)/3.19;
  return Math.abs(x)<3.634?Math.max(0,z-26.803)/3.19:0;
}
const grade=(x,z)=>end*slope(x,z);
function contour(p,n,t){
  const [x,y,z]=p;
  const h=grade(x,z);
  if(h===0)return [p,n,t];
  const dx=(grade(x+.0001,z)-h)*10000,dz=(grade(x,z+.0001)-h)*10000;
  const a=n[0]-n[1]*dx,b=n[1],c=n[2]-n[1]*dz;
  const l=Math.hypot(a,b,c);
  return [[x,y+h,z],[a/l,b/l,c/l],t];
}

function paving(k){
  const p=k.p;
  const path=(m,x0,x1,z0,z1,tone=1,step=.613)=>{
    const onSlope=x0< -43.805||x1>37.805||z1>26.804;
    k.quad(m,[x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0],{
      step:onSlope?.337:step,tone,uv:(x,y,z)=>[x,-z],contour:onSlope?contour:null});
    k.floor(x0,x1,z0,z1,onSlope?grade:0,'The old intake');
  };
  path(p.stone,-3.964,3.964,-23,-13.47,.977,.402);
  path(p.pale,-3.964,3.964,-13.47,-12.58,.927,.372);
  path(p.stone,-19,19,12.58,17.019,.942);
  path(p.stone,-3.51,3.51,17.019,26.803,.931);
  path(p.stone,-3.51,3.51,26.803,29.993,.931);
  path(p.warm,-46.994,-43.804,-2.91,2.91,.946);
  path(p.warm,-43.804,-19,-2.91,2.91,.946);
  path(p.stone,19,37.804,-2.91,2.91,.911);
  path(p.stone,37.804,40.994,-2.91,2.91,.911);
  for(const s of signs){
    const range=(m,a,b,z0,z1,tone,spacing)=>s<0?path(m,-b,-a,z0,z1,tone,spacing):path(m,a,b,z0,z1,tone,spacing);
    range(p.blue,3.964,4.192,-23,-12.58,1.12,.384);
    range(p.rose,4.192,4.279,-23,-12.58);
    range(p.stone,4.279,19,-23,-12.58,1,.48);
    range(p.stone,14.24,19,-12.58,12.58,.914);
    range(p.warm,19,23.77,-23,-2.91,.991);
    range(p.path,23.77,24.112,-23,-2.91,.931);
    range(p.stone,19,24.112,2.91,16.538,.886);
    // Vertical returns below the raised paved walks.
    for(const [x,z,w,d] of [
      [19,16.767,.106,.467],[19,9.724,.101,13.62],[24.071,9.723,.078,13.628],
      [19,-7.751,.087,9.693],[24.072,-12.955,.079,20.088],
      [21.55,16.495,5.121,.084],[11.24,16.976,15.489,.081],
      [3.462,23.508,.083,12.966],
    ])k.box(p.cut,x*s,-.089,z,w,.169,d,{step:1.024,faces:15,contour});
    for(const z of [-2.867,2.867]){
      const w=s<0?22.883:16.881;
      k.box(p.cut,(24.114+.5*w)*s,-.089,z,w,.169,.082,{step:1.033,faces:15,contour});
    }
  }
  for(const [x0,x1] of [[-46.994,-46.913],[40.906,40.994]]){
    k.box(p.bronze,(x0+x1)*.5,-.042,0,x1-x0,.091,5.82,{faces:31,contour});
  }
  k.box(p.bronze,0,-.042,29.944,7.023,.091,.091,{faces:31,contour});
  k.detail(1,()=>{
    for(const s of signs){
      k.box(p.bronze,s*4.167,.004,-17.871,.013,.008,10.237,{step:1.273});
      for(let j=0;j<6;j++){
        const x=s*(3.521-j*1.408);
        if(x<0)continue;
        k.box(p.green2,x,.005,-13.271,1.341,.013,.264);
        for(let i=0;i<5;i++)k.box(p.steel,x,.014,-13.375+.052*i,1.342,.013,.024);
      }
    }
    for(const s of signs)for(const z of [-10.934,10.934]){
      k.box(p.iron,14.571*s,.003,z,.659,.012,.632);
      for(let i=0;i<9;i++)k.box(p.zinc,14.529*s,.012,z-.241+i*.06,.541,.015,.023);
    }
  });
}

function basin(k,x,z,w,d,trees,options={}){
  const p=k.p,y=options.grade??0,h=options.height??.419,rim=.23;
  const soil=y+h-.119;
  k.block(x,z,w,d,y-.162,y+h+.021);
  k.box(p.cut,x,y+h*.38-.018,z,w-.079,h*.876+.053,d-.079,{faces:15,step:.834});
  k.box(p.dark,x,y+h-.097,z,w,.081,d,{faces:15,step:1.29});
  k.box(p.mud,x,soil-.13,z,w-.316,.26,d-.316,{faces:16,step:1.12,tone:options.wet?.552:.881});
  function border(t,c,w,d){
    k.box(p.pale,t,y+h-.041,c,w,.082,d,{faces:31,step:.733});
  }
  for(const s of signs){
    border(x,z+s*(d-rim)*.5,w,rim);
    border(x+s*(w-rim)*.5,z,rim,d-2*rim);
  }
  k.detail(1,()=>{
    const n=Math.ceil(w/1.293),m=Math.ceil(d/1.293);
    for(const s of signs){
      for(let i=1;i<n;i++)k.box(p.cut,x+w*(i/n-.5),y+h-.04,z+s*(d-rim)*.5,.011,.083,rim+.002,{faces:19});
      for(let i=1;i<m;i++)k.box(p.cut,x+s*(w-rim)*.5,y+h-.04,z+d*(i/m-.5),rim+.002,.083,.011,{faces:28});
    }
  });
  for(const [id,dx,dz,scale,variant] of trees)plant(k,id,x+dx,soil-.014,z+dz,scale,variant);
  // Stagger the divisions of an old planted filter. Clumps overlap
  // around the outfalls but leave small pockets of visible aggregate.
  const wet=!!options.wet;
  const count=options.count??Math.round(w*d*.864);
  const rows=Math.max(2,Math.round(Math.sqrt(count*d/w))),cols=Math.ceil(count/rows);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=(w-.641)*((i+k.rng(.097,.903))/cols-.5);
    const b=(d-.657)*((j+k.rng(.094,.906))/rows-.5);
    if(trees.some(([,tx,tz])=>Math.hypot(a-tx,b-tz)<.455))continue;
    const shrub=k.rng()<.245&&(!wet||Math.abs(b)>.48);
    const height=shrub?k.rng(.377,.632):k.rng(.684,1.073);
    plant(k,shrub?'shrub':'grass',x+a,soil-.013,z+b,height,-1,k.rng(.772,1.013));
  }
}

function bench(k,x,z,yaw=0,{slot=null,seat=false,grade=0}={}){
  const p=k.p,w=2.036;
  k.frame(x,grade,z,yaw,()=>{
    k.block(0,-.017,w,.593,-.151,.872);
    k.box(p.green2,0,.363,0,1.938,.072,.258);
    for(const s of signs){
      k.box(p.green2,s*.771,.212,0,.088,.41,.316);
    }
    k.detail(1,()=>{
      // The front rail is profiled under the knees. Flat planks carry
      // the seating datum, including at both occupied positions.
      for(let j=0;j<5;j++)k.box(p.oak,0,.428,-.194+j*.097,w,.044,.089,{v:j*.349,metric:false,swap:true,step:.327});
      for(let j=0;j<3;j++)k.box(p.oak,0,.601+j*.102,-.239-j*.019,w,.087,.046,{rot:[-.196,0,0],swap:true,v:j*.218,step:.418});
      for(const s of signs){
        const x=s*.771;
        k.box(p.green,x,.044,0,.149,.087,.471);
        k.box(p.bronze,x,.377,0,.107,.048,.468);
        k.line(p.green2,[x,.344,-.229],[x,.834,-.33],.062,.056);
        k.tube(p.green2,[[x,.344,.222],[x,.591,.222],[x,.657,.191],[x,.671,.079],[x,.686,-.292]],.028,{seg:8,segs:13});
        k.box(p.oak,x,.701,.006,.094,.036,.407,{rot:[.069,0,0],u:x+.887});
        for(const z0 of [-.17,.176])k.rod(p.zinc,[x,.046,z0],[x,.103,z0],.018,{seg:6,level:2});
      }
    });
    if(seat)k.visitor(-.187,0,.021,0,true);
    if(slot){
      const a=k.at(0,0,.019);
      const frame=origin(a.x,a.y,a.z,yaw);
      k.app.actions.add({id:slot,label:'Sit on the bench',point:frame.point(0,.45,0),radius:.411,reach:2.121,
        inspect:{eye:frame.point(0,1.218,.035),target:frame.point(.413,1.172,6.38),up:upAt(S+a.x),
          turn:1.342,lean:.792,vertical:59,horizontal:54,back:'Stand up'}});
    }
  });
}

function rainGarden(k){
  const p=k.p;
  const x=-32.643;
  // Former gravel filters. Water enters the planted beds through old
  // cast laterals above the stain line and drains through mineral media.
  for(const z of [7.719,12.396,17.128]){
    basin(k,x,z,14.317,3.817,[],{wet:true,count:58,height:.554,grade:-H});
    k.box(p.green2,x-5.114,.712,z,.166,.548,.244);
    k.detail(1,()=>{
      k.rod(p.green2,[x-7.458,.873,z],[x-3.592,.873,z],.113,{seg:14});
      k.rod(p.green,[x-3.676,.873,z],[x+5.877,.873,z],.072,{seg:9});
      k.rod(p.green2,[x+5.832,.711,z],[x+5.832,.871,z],.073);
      k.box(p.bronze,x-5.121,.76,z,.243,.119,.303);
      for(let j=0;j<6;j++){
        const x0=x-3.23+j*1.673;
        k.rod(p.bronze,[x0,.819,z],[x0,.902,z],.092,{seg:9});
        k.rod(p.green2,[x0,.157,z],[x0,.854,z],.041,{seg:8});
      }
    });
  }
  const a=x-7.486;
  k.block(a,12.461,.503,10.424,-.201,1.028);
  k.rod(p.green2,[a,.873,7.282],[a,.873,17.472],.129,{seg:10});
  k.rod(p.green2,[a,-.309,7.326],[a,.873,7.326],.128,{seg:12});
  k.rod(p.green2,[a,-.309,17.421],[a,.873,17.421],.128,{seg:12});
  for(const x0 of [-40.714,-24.748]){
    for(const z0 of [9.86,14.774])plant(k,'grass',x0,-H-.013,z0,.973);
  }
  k.shot('filters',-22.155,0,8.746,-34.064,1.145,13.285);
}

function shade(k){
  const p=k.p;
  // Reused latticework on the line of the second valve shed. The broad
  // beams bear on cast posts and the louvres actually interrupt the sun.
  for(const s of signs){
    const x=21.493*s;
    for(const z of [5.127,13.831]){
      k.frame(x,0,z,0,()=>{
        for(const j of signs){
          const x=j*1.801;
          k.circle(x,0,.219);
          k.box(p.cut,x,.207,0,.441,.413,.441);
          k.rod(p.green2,[x,.391,0],[x,3.512,0],.121,{seg:10,taper:.728});
          k.detail(1,()=>{
            k.rod(p.bronze,[x,.416,0],[x,.516,0],.171,{seg:12,taper:.816});
            k.rod(p.green,[x,3.133,0],[x,3.417,0],.116,{seg:12,taper:1.677});
            k.rod(p.brass,[x,3.101,0],[x,3.146,0],.136,{seg:12});
            k.line(p.green2,[x,2.584,0],[j*1.107,3.441,0],.091,.091);
          });
        }
        k.box(p.green2,0,3.472,0,4.297,.262,.256,{step:1.229});
      });
    }
    for(const j of signs)k.box(p.green,x+j*1.801,3.671,9.479,.197,.211,9.903,{step:1.647});
    k.detail(1,()=>{
      for(let i=0;i<23;i++){
        k.box(p.oak,x,3.872,4.681+i*.438,4.103,.204,.131,
          {rot:[.338,0,0],swap:true,faces:63,step:1.27,v:k.rng(0,1.63),tone:k.rng(.627,.815)});
      }
    });
    bench(k,x,13.394,pi,{seat:s>0});
    bench(k,x,5.669,0,{slot:s<0?'cedar-seat':null});
  }
}

function meadowEdges(k){
  const p=k.p;
  // Reused cast guideposts with a shaded light under the cap. A slot
  // drain follows the head of each grade, outside the old delivery line.
  for(const [x,z,yaw,span] of [[-43.804,0,-pi*.5,5.82],[37.804,0,pi*.5,5.82],[0,26.803,0,7.02]]){
    k.frame(x,0,z,yaw,()=>{
      for(const s of signs){
        const X=s*(span*.5-.514),Z=-.49;
        k.circle(X,Z,.117,0,.774);
        k.rod(p.green2,[X,0,Z],[X,.743,Z],.089,{seg:12,taper:.806});
        k.detail(1,()=>{
          k.rod(p.green,[X,.006,Z],[X,.114,Z],.129,{seg:14,taper:.767});
          k.rod(p.bronze,[X,.098,Z],[X,.144,Z],.103,{seg:14});
          k.rod(p.green,[X,.567,Z],[X,.626,Z],.091,{seg:14,taper:1.119});
          k.rod(p.lamp,[X,.616,Z],[X,.708,Z],.086,{seg:14,open:true});
          k.rod(p.green2,[X,.703,Z],[X,.811,Z],.124,{seg:14,taper:.496});
          k.rod(p.brass,[X,.689,Z],[X,.709,Z],.126,{seg:14});
          k.rod(p.bronze,[X,.802,Z],[X,.821,Z],.066,{seg:14,taper:.786});
        });
      }
      k.detail(1,()=>{
        k.box(p.iron,0,.003,-.126,span-.046,.008,.186,{step:.804});
        for(let j=0;j<3;j++)k.box(p.bronze,0,.008,-.188+j*.062,span-.058,.005,.036,{step:1.232});
        for(let j=1;j<7;j++)k.box(p.iron,span*(j/7-.5),.009,-.126,.018,.006,.187);
      });
    });
    for(const s of signs){
      for(let j=0;j<8;j++){
        const dx=s*(.5*span+k.rng(.409,1.524)),dz=k.rng(-1.721,2.021);
        const X=x+dx*Math.cos(yaw)+dz*Math.sin(yaw);
        const Z=z+dz*Math.cos(yaw)-dx*Math.sin(yaw);
        if(k.trees.some(p=>Math.hypot(p.x-X,p.z-Z)<.532))continue;
        plant(k,j%5?'grass':'shrub',X,-H-.017,Z,k.rng(.431,.757));
      }
    }
  }
}

export function garden(k){
  paving(k);
  for(const s of signs){
    basin(k,s*10.728,-19.541,10.811,3.12,[['pear',s*1.813,.087,1.124,s<0?0:1]],{count:31});
    bench(k,s*8.096,-21.574,pi,{seat:s===1,slot:s<0?'river-seat':null});
    basin(k,s*9.973,20.451,10.816,4.384,[['plane',s*1.236,.083,.786,s<0?0:1]],{grade:-H,count:44});
    bench(k,s*8.115,16.527,pi,{seat:s<0});
    for(const z of [-10.72,-4.799])plant(k,'shrub',s*24.976,-H-.018,z,.844);
    plant(k,'plane',s*28.912,-H-.021,-12.556,s>0?.761:.817,s>0?1:0);
    plant(k,'pear',s*34.312,-H-.012,-18.391,.918,s<0?0:1);
  }
  // Keep the rear view through the fanlight irregular. The orchard and
  // the rail viaduct continue above the water instead of a backdrop.
  for(const [id,x,z,n] of [
    ['willow',-5.899,24.921,.801],['pear',6.381,27.493,1.117],
    ['willow',31.934,7.642,.899],['plane',32.148,19.423,.779],
    ['pear',26.889,14.383,.982],['pear',-39.656,-9.672,.953],
    ['plane',-28.445,24.816,.714],['willow',-42.856,21.274,.721],
  ])plant(k,id,x,-H-.019,z,n);
  for(const [x,z] of [[28.331,-18.931],[-33.327,-7.41],[35.774,7.271],[-29.945,22.797],[26.186,21.287]]){
    for(let j=0;j<8;j++)plant(k,j%4?'grass':'shrub',x+k.rng(-2,2),-H-.013,z+k.rng(-1.2,1.2),k.rng(.58,.927));
  }
  shade(k);
  rainGarden(k);
  meadowEdges(k);
  k.visitor(3.331,0,-8.642,-.302);
  k.visitor(12.426,0,4.363,-1.61);
  k.visitor(-15.857,0,-16.267,-2.39);
  k.shot('parterre',18.054,0,-21.837,1.393,2.684,-10.995);
  k.shot('arbor',21.438,0,8.57,7.944,1.568,1.779);
  k.shot('stepside',-17.682,0,-13.977,3.251,2.182,-11.034);
  k.shot('reed',-2.111,0,21.915,-3.341,2.411,12.278);
}
