import * as T from 'three';
import {R,toSHZ,toXYZ} from '../../base/space.js';
import {bays,wall,cladding as F,moduleHeight,estate} from './plans.js';
import {highRise,lowRise} from './landmarks.js';
import {wallCut} from './horizon.js';
import {seat} from './folds.js';
import {LIP} from './lots.js';
import {fittings} from './smith.js';
import {opening,estateKey,shopFront,sunScreen} from './openings.js';
import {aperture,glazing,shutters,solarScreen,doorHood,profileDepth,uncut} from './joinery.js';
import {linings} from './lining.js';
import {tiling} from './courses.js';
import {castings} from './cast.js';

const span=24,fields=['iAnchor','iAxes','iSizes','iFace','iBody','iBase'];
export function packet(group,name,capacity,geometry,material,depth,names=fields){
  const stride=names.length*4;
  let buffer;
  function allocate(count){
    buffer=new T.InstancedInterleavedBuffer(new Float32Array(count*stride),stride);
    buffer.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<names.length;i++){
      geometry.setAttribute(names[i],new T.InterleavedBufferAttribute(buffer,4,i*4));
    }
  }
  allocate(capacity);
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Lease · '+name;
  mesh.matrixAutoUpdate=false;
  mesh.frustumCulled=false;
  mesh.userData.depthOnly=true;
  mesh.renderOrder=-2;
  if(depth){
    mesh.castShadow=true;
    mesh.customDepthMaterial=depth;
  }
  group.add(mesh);
  return {
    mesh,name,capacity,n:0,
    // Only an explicit quality increase can grow a packet. Discard its
    // old GL binding before the refill. The mesh (and shadow registration)
    // remains the same, and a decrease reuses the resident allocation.
    reserve(count){
      if(count<=capacity)return;
      geometry.dispose();
      this.capacity=capacity=count;
      allocate(count);
    },
    push(data){if(this.n<capacity)buffer.array.set(data,this.n++*stride)},
    flush(start=0){
      geometry.instanceCount=this.n;
      mesh.visible=!!this.n;
      if(this.n>start){
        // A pending range can belong to a culled main pass. Preserve it
        // until WebGL has actually copied the shared prefix to the card.
        if(start&&buffer.updateRanges.length)start=Math.min(start,Math.floor(buffer.updateRanges[0].start/stride));
        buffer.clearUpdateRanges();buffer.addUpdateRange(start*stride,(this.n-start)*stride);
        buffer.needsUpdate=true;
      }
    }
  };
}

// Store only occupied surfaces, in the same order as the low-frequency
// shell. A seed and a plan always regenerate the same set of openings.
export function design(survey,id){
  const a=estate(survey,id),facades=[],details=[];
  const painter=new T.Color();
  const b={part(kind,color,w,h,d,x=0,lift=0,z=0,profile=0,roof=0,foundation=0,level=0,options={}){
    if(!(w>0&&h>0&&d>0))return;
    const rgb=(typeof color==='number'?painter.setHex(color):color).toArray();
    details.push({kind,rgb,w,h,d,x,lift,z,profile,roof,foundation,level,options});
    if(profile===3&&(kind===F.terrace||kind===F.tower||kind===F.lantern)){
      const count=32,rise=options.floors??0;
      const floors=rise||Math.max(1,Math.round(h/moduleHeight(kind)));
      const story=h/floors,style=options.style??0;
      const step=Math.PI*2/count,length=Math.sin(step*.5),shrink=Math.cos(step*.5);
      const angle=i=>Math.atan2(d*Math.cos((i+.5)*step),w*Math.sin((i+.5)*step));
      for(let j=0;j<count;j++){
        const u=(j+.5)*step,co=Math.cos(u),si=Math.sin(u);
        const width=length*Math.hypot(w*si,d*co);
        const side=j+4,cols=bays(width,kind),unit=width/cols;
        const turn=angle(j),view=a.yaw+turn;
        const left=LIP*Math.abs(Math.tan(.5*(turn-angle(j+1))));
        const right=LIP*Math.abs(Math.tan(.5*(turn-angle(j-1))));
        facades.push({
          kind,rgb,side,style,cols,floors,door:false,unit,story,foundation,left,right,
          x:x+.5*w*co*shrink,z:z+.5*d*si*shrink,y:lift,width,h,
          tenant:options.tenant,cos:Math.cos(view),sin:Math.sin(view),
          opening:opening(kind,style,unit,story,false),entry:null
        });
      }
      return;
    }
    if(!wall(kind)||profile>0)return;
    const floors=options.floors||Math.max(1,Math.round(h/moduleHeight(kind)));
    for(let side=0;side<4;side++){
      if(kind===F.loft&&side!==options.style)continue;
      const sign=side>=2?-1:1;
      const door=options.door===side;
      const width=side&1?d:w,depth=side&1?w:d;
      const cols=bays(width,kind,door||options.door===((side+2)&3));
      const entryColumn=door?cols>>1:options.passage?.side===side?options.passage.column:-1;
      const angle=a.yaw+side*Math.PI*.5;
      const unit=width/cols,story=h/floors;
      const style=options.gallery===side?Math.floor(options.inlay*.25):options.style??0;
      facades.push({
        kind,rgb,side,style,cols,floors,door,entryColumn,unit,story,foundation,tenant:options.tenant,
        upper:options.gallery!==undefined||kind===F.loft&&options.inlay===1||!!options.levels&&lift>0,
        sliding:!!options.sliding,
        x:x+(side&1?depth*sign*.5:0),z:z+(side&1?0:depth*sign*.5),
        y:lift,width,h,cos:Math.cos(angle),sin:Math.sin(angle),
        opening:opening(kind,style,unit,story,false),entry:entryColumn>=0?opening(kind,style,unit,story,true):null
      });
    }
  }};
  if(a.higher)highRise(b,a);else lowRise(b,a);
  const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
  const X=Math.cos(a.x/R),Y=Math.sin(a.x/R),origin=toXYZ(a.x,a.level,a.z);
  for(const face of facades){
    const dx=face.x*c+face.z*s;
    face.origin=new T.Vector3(origin.x+dx*X-face.y*Y,origin.y+dx*Y+face.y*X,origin.z+face.z*c-face.x*s);
    if(face.foundation>.0&&a.retaining>face.opening.sill-.26){
      const point=new T.Vector3();
      const grade=new Float32Array(face.cols);
      for(let j=0;j<face.cols;j++){
        const center=face.unit*(j+.5-face.cols*.5);
        grade[j]=-Infinity;
        for(const u of [-.5,0.,.5]){
          const t=center+face.opening.width*u,v=.202;
          const x=face.cos*t+face.sin*v;
          point.set(face.origin.x+X*x,face.origin.y+Y*x,face.origin.z+face.cos*v-face.sin*t);
          toSHZ(point,point);
          grade[j]=Math.max(grade[j],survey.height(point.x,point.z)-point.y);
        }
      }
      face.grade=grade;
    }
  }
  return {a,facades,details,c,s,X,Y,origin};
}

export const belt=[39,64,86,117];
const limit=[1452,2700,4311,6980];
const slots=new Float32Array(span);
const loc=new T.Vector3(),delta=new T.Vector3();
export function near(survey,parcel,group,uniforms,depot,windows,stats){
  const {paint,glass}=linings(uniforms,depot,windows);
  const depth=profileDepth();
  const compact=depot.compact;
  const cap=compact?limit[0]:limit[3];
  const solid=packet(group,'Renders and joinery',cap,aperture(),paint,depth);
  const glazed=packet(group,'Curtain wall',Math.ceil(cap*.55),aperture(false,true),paint,depth);
  // Even a compact session can visit the longest belt after a settings
  // change. The bound on each subset is independent of the main budget.
  // scripts/estate/bay-budget.mjs checks the entire inhabited chart.
  const doors=packet(group,'Thresholds',80,aperture(true),paint,depth);
  const panes=packet(group,'Views through rooms',cap,glazing(),glass,depth);
  const blank=packet(group,'Retaining walls',160,uncut(),paint,depth);
  const blinds=packet(group,'Open shutters',920,shutters(),paint,depth);
  const hoods=packet(group,'Porch hoods',80,doorHood(),paint,depth);
  const shades=packet(group,'Exterior roller blinds',720,solarScreen(),paint,depth);
  const list=[solid,glazed,doors,panes,blinds,hoods,blank,shades];
  const hardware=fittings(group,uniforms,depot,packet,stats);
  const shadows=castings(group,packet,stats);
  const installed=tiling(group,uniforms,depot,packet,stats);
  const ledger=new Map(),rank=[];
  const totals=stats.millwork={};
  let last=-1,pass=0;
  function instance(e,f,col,row){
    const {a,X,Y}=e;
    const {kind,style,rgb,unit,story,cos:c,sin:s,side,cols,floors,origin}=f;
    const x=(col+.5-.5*cols)*unit,y=row*story;
    const entry=row===0&&col===f.entryColumn;
    const p=entry?f.entry:f.opening;
    const top=row===floors-1;
    const code=(f.foundation>0||f.upper)&&parcel.horizon?parcel.horizon[4*a.id+side]:0;
    const hit=wallCut(code,x,f.y+y+.5*story,f.width,a.h);
    const flags=16384*hit+(entry?1:0)+(f.sliding?16:0)+2*style+32*kind+(top?1024:0)+(f.door?2048:0)+(shopFront(a,f,col)?8192:0);
    const key=estateKey(a,side,col,row,f.tenant);
    slots[0]=origin.x+x*X*c-y*Y;
    slots[1]=origin.y+x*Y*c+y*X;
    slots[2]=origin.z-x*s;
    slots[3]=key;
    slots[4]=X;slots[5]=Y;slots[6]=c;slots[7]=s;
    slots[8]=unit;slots[9]=story;slots[10]=p.width;slots[11]=p.height;
    const extension=kind===F.tower?1+seat(side>=4?p.height:p.width)/LIP:1;
    slots[12]=col===0?(f.left??LIP)*extension:0;slots[13]=col===cols-1?(f.right??LIP)*extension:0;
    slots[14]=p.sill;slots[15]=flags;
    slots[16]=rgb[0];slots[17]=rgb[1];slots[18]=rgb[2];slots[19]=f.tenant??a.seed;
    slots[20]=x;slots[21]=f.y+y;slots[22]=row===0?f.foundation:0;slots[23]=a.id;
    // Elevated suites have no buried footing. Reuse that word to carry
    // the same address as the shell, including the individual oval chords.
    if(kind===F.tower||kind===F.terrace)slots[22]=-(16384*row+side*256+col);
    if(!entry&&f.grade&&f.grade[col]+.118>y+p.sill){
      slots[15]=flags+4096;blank.push(slots);return;
    }
    if(entry){
      doors.push(slots);
      const freight=kind===F.shed&&a.h>=5.2&&a.kind!==3;
      if(f.door&&!freight&&p.height+.309<story)hoods.push(slots);
    }else{
      if((kind===F.tower||kind===F.lantern)&&glazed.n<glazed.capacity)glazed.push(slots);
      else solid.push(slots);
      if(kind===F.lime&&style<5)blinds.push(slots);
    }
    panes.push(slots);
    if(!entry&&((kind===F.lime&&style>=5)||(kind===F.ceramic&&style!==10&&style!==11)||kind===F.brick)){
      const drop=sunScreen(key);
      if(drop>0){slots[22]=drop;shades.push(slots)}
    }
  }
  const prior=new T.Vector3();
  function faceRange(e,f,eye,range,total){
    delta.subVectors(eye,f.origin);
    const r=delta.x*e.X+delta.y*e.Y;
    const n=r*f.sin+delta.z*f.cos;
    if(n<-.82||n>range)return;
    const t=r*f.cos-delta.z*f.sin;
    const u=delta.y*e.X-delta.x*e.Y;
    const du=Math.max(0,-u,u-f.h),dt=Math.max(0,Math.abs(t)-.5*f.width);
    const sq=range*range-n*n;
    if(du*du+dt*dt>sq)return;
    const {cols,floors,unit,story}=f;
    const reach=Math.sqrt(sq-dt*dt);
    const bottom=Math.max(0,Math.floor((u-reach)/story)),top=Math.min(floors-1,Math.floor((u+reach)/story));
    for(let j=bottom;j<=top&&panes.n<total;j++){
      const dy=Math.max(0,j*story-u,u-(j+1)*story);
      const offset=Math.sqrt(Math.max(0,sq-dy*dy));
      const start=Math.max(0,Math.floor((t-offset)/unit+.5*cols));
      const end=Math.min(cols-1,Math.floor((t+offset)/unit+.5*cols));
      for(let i=start;i<=end&&panes.n<total;i++)instance(e,f,i,j);
    }
  }
  function update(eye,quality){
    if(last===quality&&prior.distanceToSquared(eye)<2.85*2.85){
      installed(eye,quality,rank,loc);return;
    }
    prior.copy(eye);last=quality;pass++;
    for(const m of list)m.n=0;
    rank.length=0;
    const range=belt[quality],extras=range*1.437,total=Math.min(cap,limit[quality]);
    toSHZ(eye,loc);
    if(loc.y<660)parcel.visit(loc.x,loc.z,extras*1.21,id=>{
      const k=id*12,P=parcel.table;
      if(Math.abs(loc.y-P[k+6]-P[k+7]*.5)>P[k+7]*.5+extras+13.)return;
      const dx=(R-loc.y)*Math.sin((loc.x-P[k])/R),dz=loc.z-P[k+1],c=P[k+4],s=P[k+5];
      const u=Math.max(0,Math.abs(dx*c-dz*s)-P[k+2]),v=Math.max(0,Math.abs(dx*s+dz*c)-P[k+3]);
      const d=u*u+v*v;
      if(d>(extras+2)*(extras+2))return;
      let e=ledger.get(id);
      if(!e){e=design(survey,id);ledger.set(id,e)}
      e.pass=pass;e.distance=d;rank.push(e);
    });
    rank.sort((a,b)=>a.distance-b.distance);
    for(const e of rank){
      if(panes.n>=total||e.distance>(range+2)*(range+2))break;
      for(const f of e.facades)faceRange(e,f,eye,range,total);
    }
    hardware.update(rank,quality,extras,loc);
    shadows(eye,rank);
    installed(eye,quality,rank,loc);
    if(ledger.size>410)for(const [i,e] of ledger)if(pass-e.pass>3)ledger.delete(i);
    for(const m of list){m.flush();totals[m.name]=m.n}
    totals.sites=rank.length;totals.held=ledger.size;
  }
  return {update,rank};
}

