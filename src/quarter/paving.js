import * as T from 'three';
import {Y,TAU,toXYZ,rng,smooth,clamp,mix} from '../base/space.js';
import {surveyCuts,verge,aggregate,mixVerge} from './shoulder.js';
import {runnel,channelsFor,courses} from './drain.js';
import {Frame} from '../quay/works.js';

// Setting-out on the cylindrical datum. Each course has two named edges
// in the survey. The same ruled strips drive render, walk and ground cover.
export const datum=.08;
export const shz=(s,z,yaw=0,h=datum)=>new Frame(s,h,z,yaw);
export const pi=Math.PI,half=pi*.5,side=[-1,1];
export const mainAxis=82+2/3;
export const bridgeEnd=[143.13902,52.53995],axis=[.983506149,-.1808746941];
export const eastCentre=x=>bridgeEnd[1]+(x-bridgeEnd[0])*axis[1]/axis[0];
export const bendZ=eastCentre(mainAxis),crossZ=62.946;
export const westRail=-173.64,outer=-71.366,willowX=50.177;

const up=new T.Vector3(),v=new T.Vector3();
const KERB=.177;
const styles={
  court:[['limestone',.118,.747],['paving',.279,.744],['cinder',.041,.794],['paving',0,.942]],
  lane:[['limestone',.117,.83],['cinder',.096,.774],['paving',0,.871]],
  strand:[['limestone',.212,.816],['paving',.894,.833],['cinder',.093,.915],['tread',.177,.574],['paving',0,.868]],
  road:[['limestone',.164,.79],['paving',1.636,.869],['tread',.174,.663],['cinder',.194,.816],['paving',0,.728]],
  trail:[['bank',.161,1.045],['trail',0,.993]],
  soil:[['bank',.14,1.16],['trail',0,.855]],
  quay:[['cinder',.119,.936],['tread',.166,.647],['paving',0,.879]],
  clay:[['limestone',.104,.735],['cinder',.042,.721],['brick',0,1.009]],
  stone:[['limestone',0,.781]],
  hall:[['tread',0,.639]]
};
const surfaceMap={'soil':'grass','trail':'grass','stone':'tile','clay':'tile','hall':'tile'};

export function paving(ctx){
  const {K,app,planting}=ctx;
  const bands=new Map(),paint=new T.Color();
  const m={...ctx.m,trail:app.depot.field('trail',{color:0xe2dacc}),bank:app.depot.field('bank',{color:0x9f9387})};
  const root=new T.Group();root.name='Tamarind · public paths';
  const patches=[],solids=[],paths=[];
  const rand=rng(717777);
  const batch=swatch=>{
    let hit=bands.get(swatch);
    if(!hit){hit={p:[],uv:[],tri:[],col:[],edge:[],mat:swatch};bands.set(swatch,hit)}
    return hit;
  };
  const evaluate=(h,t,x,z)=>typeof h==='function'?h(t,x,z):h;
  // Endpoints run down the centreline. Crossheads give the two
  // endpoints of a width vector, with miter correction at turns.
  function ribbon(title,row0,row1,style='lane',opts={}){
    const {support=true,finish=surfaceMap[style]||'concrete',order=5,camber=0}=opts;
    const [x0,z0,u0,w0,h0]=row0,[x1,z1,u1,w1,h1]=row1;
    const dx=x1-x0,dz=z1-z0;
    const length=Math.hypot(dx,dz);
    if(length<.001)throw Error('Missing path segment '+title);
    const width=((u0+u1)*dz-(w0+w1)*dx)/length;
    if(!(width>0))throw Error('Reversed path '+title+' '+width);
    const cap=x=>x0+dx*x;
    const at=t=>z0+dz*t;
    const kU=t=>mix(u0,u1,t),kW=t=>mix(w0,w1,t);
    const surface=(t,e,x,z)=>evaluate(opts.height,t,x,z)??(mix(h0,h1,t)+camber*(1-e*e));
    const natural=style==='soil'||style==='trail';
    const h=(t,e,x,z)=>surface(t,e,x,z)+(water?water.camber(t,e):natural?verge(x,z,e):0);
    const sample=(t,e,out=v)=>{
      const x=cap(t)+kU(t)*e,z=at(t)+kW(t)*e;
      return out.set(x,h(t,e,x,z),z);
    };
    const n=Math.ceil(length/(natural?.387:(opts.step??(dx?1.533:2.946))));
    const spec=styles[style];
    const trim=spec.slice(0,-1).reduce((q,b)=>q+b[1],0);
    const ratio=Math.min(1,width*.346/(trim+.00001));
    const water=Math.min(h0,h1)>=.058?runnel(width,length,spec,ratio,style,opts):null;
    const marks=courses(n,length,water);
    const channels=[];
    let edge=-1;
    for(const [mat,w,tone] of spec){
      const delta=w*ratio*2/width;
      const close=edge+delta;
      if(w){
        channelsFor(water,width,mat,tone,edge,close,channels);
        channelsFor(water,width,mat,tone,-close,-edge,channels);
      }else channels.push([edge,-edge,mat,tone]);
      edge=close;
    }
    if(natural)channels.splice(0,channels.length,[-1,1,'trail',style==='trail'?1:.938]);
    const light=opts.tone??1;
    const offset=opts.offset??[.176,-.713];
    for(const [lo,hi,id,tint,y0=0,y1=0] of channels){
      const b=batch(m[id]);
      let segments=Math.max(1,Math.ceil((hi-lo)*width*.5/1.776));
      if(natural)segments=surveyCuts.length-1;
      if(water&&lo<0&&hi>0&&segments%2)segments++;
      paint.set(opts.color??0xffffff).multiplyScalar(tint*light);
      for(let i=0;i<marks.length;i++){
        const t=marks[i],dist=length*Math.min(t,1-t);
        const recess=water?smooth(.11,.15,dist):0;
        for(let j=0;j<=segments;j++){
          const e=natural?surveyCuts[j]:mix(lo,hi,j/segments);
          sample(t,e);
          const {x,y,z}=v;
          toXYZ(x,y+recess*mix(y0,y1,j/segments),z,up);
          const index=b.p.length/3;
          b.p.push(up.x,up.y,up.z);
          const parallel=opts.flow?t*length:(x*dx+z*dz)/length,normal=opts.flow?e*width*.5:(x*dz-z*dx)/length;
          if(natural){
            b.uv.push(x*1.181,z*1.181);
            b.edge.push((1-Math.abs(e))*Math.hypot(kU(t),kW(t)));
          }
          else b.uv.push(offset[0]+parallel,offset[1]+normal);
          // The darker strip traces damp grout at the gutter. Small
          // catchments share the same mottling across strip boundaries.
          const beyond=(1-Math.abs(e))*width*.5;
          const worn=Math.sin(x*1.614+z*.27)*Math.sin(z*2.443+x*.42);
          const damp=water?(1-smooth(0,.413,Math.abs(beyond-water.setback)))*(.195+.077*worn):0;
          const shade=natural?aggregate(x,z,e):1.-damp-.061*(1.-smooth(0,.16,beyond));
          b.col.push(paint.r*shade,paint.g*shade,paint.b*shade);
          if(i&&j){
            const a=index-segments-2;
            if(lo!==hi||length*Math.min(marks[i-1],1-marks[i-1])>.110001)b.tri.push(a,index-1,a+1);
            if(lo!==hi||dist>.110001)b.tri.push(a+1,index-1,index);
          }
        }
      }
    }
    const corners=[[x0-u0,z0-w0],[x0+u0,z0+w0],[x1+u1,z1+w1],[x1-u1,z1-w1]];
    const xs=corners.map(a=>a[0]),zs=corners.map(a=>a[1]);
    const a=Math.min(...xs)-.0001,b=Math.max(...xs)+.0001,c=Math.min(...zs)-.0001,d=Math.max(...zs)+.0001;
    const rectangular=u0===u1&&w0===w1&&(u0===0&&dz===0||w0===0&&dx===0);
    // Invert the bilinear ruled strip. Of the two possible roots of the
    // cross-product equation, the physically admissible one has a negative
    // slope. Choose the form that avoids subtracting near-equal numbers.
    const du=u1-u0,dw=w1-w0,a2=dx*dw-dz*du,b1=dx*w0-dz*u0;
    for(const t of [0,1])for(const e of [-1,1]){
      if((dz+e*dw)*kU(t)-(dx+e*du)*kW(t)<=0)throw Error('Folded path at '+title+' '+[...row0,...row1]);
    }
    function grade(x,z){
      let t=((x-x0)*dx+(z-z0)*dz)/(length*length);
      if(!rectangular){
        const bx=b1+(z-z0)*du-(x-x0)*dw,cx=(z-z0)*u0-(x-x0)*w0;
        const discriminant=bx*bx-4*a2*cx;
        if(discriminant<0)return NaN;
        const root=Math.sqrt(discriminant);
        t=bx<0?2*cx/(root-bx):(-bx-root)/(2*a2);
        if(!Number.isFinite(t))return NaN;
        if(t<-.000041||t>1.000041)return NaN;
      }
      const tx=kU(t),tz=kW(t);
      const e=((x-cap(t))*tx+(z-at(t))*tz)/(tx*tx+tz*tz);
      if(Math.abs(e)>1.000029)return NaN;
      return h(clamp(t,0,1),e,x,z);
    }
    if(support)app.ward.access.register(a,b,c,d,grade,title,finish,order);
    const footprint=rectangular?[a,c,b,d]:{s:(x0+x1)*.5,z:(z0+z1)*.5,width,depth:length,
      angle:Math.atan2(dx,dz),pad:.07};
    if(opts.grass!==true)planting.exclude.push(footprint);
    const rec={title,row0,row1,width,length,grade,sample,footprint,a,b,c,d,corners,style,water};
    patches.push(rec);
    // At the edge the top of the stone is proud of the turf. This
    // vertical course retains the bedding sand and prevents a floating lip.
    for(const j of side){
      if(opts.edges===false||Array.isArray(opts.edges)&&!opts.edges.includes(j))continue;
      const u=new T.Vector3(),w=new T.Vector3();
      const ids=style==='trail'||style==='soil'?'bank':'cinder';
      const buf=batch(m[ids]);
      let dist=0;
      const colour=style==='soil'?.377:.57;
      for(let i=0;i<marks.length;i++){
        const t=marks[i];
        sample(t,j,u);if(i)dist+=u.distanceTo(w);
        w.copy(u);const a=buf.p.length/3;
        for(const s of [0,1]){
          const y=s?Math.min(-.058,u.y-.146):u.y;
          toXYZ(u.x,y,u.z,up);buf.p.push(up.x,up.y,up.z);
          buf.col.push(colour,colour,colour);buf.uv.push(dist+.0877,y+.166);
        }
        if(i){
          if(j<0)buf.tri.push(a-2,a-1,a,a,a-1,a+1);
          else buf.tri.push(a-2,a,a-1,a-1,a,a+1);
        }
      }
    }
    return rec;
  }
  function across(name,left,right,z,width,style,h0=datum,h1=h0,opt){
    return ribbon(name,[left,z,0,-width*.5,h0],[right,z,0,-width*.5,h1],style,opt);
  }
  function along(name,x,a,b,width,style,h0=datum,h1=h0,opt){
    return ribbon(name,[x,a,width*.5,0,h0],[x,b,width*.5,0,h1],style,opt);
  }
  function path(name,control,width,style,opts={}){
    const h=opts.h??datum;
    const points=control.map(([s,z,y=h])=>new T.Vector3(s,y,z));
    const curve=new T.CatmullRomCurve3(points,false);
    const total=curve.getLength();
    const walk=style==='soil'||style==='trail';
    const stations=walk?Math.ceil(total/.935):opts.samples||Math.max(points.length,Math.ceil(total/3.6));
    const knots=[0];
    function round(a,b,n){
      if(walk&&a>0&&b<1&&n>0&&curve.getTangentAt(a).dot(curve.getTangentAt(b))<.9986){
        const q=(a+b)*.5;round(a,q,n-1);round(q,b,n-1);
      }else knots.push(b);
    }
    for(let i=0;i<stations;i++)round(i/stations,(i+1)/stations,3);
    const rows=[];
    for(const t of knots){
      const p=curve.getPointAt(t),normal=curve.getTangentAt(t);
      const r=.5*(typeof width==='function'?width(t):width);
      const factor=r/Math.hypot(normal.x,normal.z);
      const w=[normal.z*factor,-normal.x*factor];
      const [x,z]=t===0&&opts.start?opts.start:t===1&&opts.end?opts.end:w;
      rows.push([p.x,p.z,x,z,p.y]);
    }
    const bed=[];
    let distance=0;
    for(let i=0;i<knots.length-1;i++){
      const piece=ribbon(name,rows[i],rows[i+1],style,{...opts,flow:true,offset:[distance,.159]});
      bed.push(piece);distance+=piece.length;
    }
    const data={name,curve,total,bed,rows};paths.push(data);return data;
  }
  function seal(){
    for(const {p,uv,tri,col,mat,edge} of bands.values()){
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geom.setAttribute('color',new T.Float32BufferAttribute(col,3));
      geom.setIndex(tri);geom.computeVertexNormals();geom.computeBoundingSphere();
      const m=mat.clone();m.vertexColors=true;m.userData.pavingYard=true;
      if(edge.length){
        if(edge.length*3!==p.length)throw Error('Mixed verge format');
        geom.setAttribute('verge',new T.Float32BufferAttribute(edge,1));
        mixVerge(m,app.depot);
      }
      const mesh=new T.Mesh(geom,m);
      mesh.receiveShadow=true;mesh.name='Public paths · '+(mat.name||'stone');
      root.add(mesh);
    }
    bands.clear();
    app.scene.add(root);app.quay.light.decorate(root);
    return root;
  }
  return {across,along,path,ribbon,patches,paths,root,seal};
}
