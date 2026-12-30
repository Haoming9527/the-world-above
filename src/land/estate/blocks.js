import * as T from 'three';
import {R,C,L,toXYZ} from '../../base/space.js';
import {cladding as F,bays,moduleHeight,wall} from './plans.js';
export {cladding} from './plans.js';

// The primary volumes and the sun atlas share vertex positions. This includes
// the pitched roof extending past the wall right up to the rain gutter.
const profiles=new Map();
export function solid(id){
  if(profiles.has(id))return profiles.get(id);
  const g=new T.InstancedBufferGeometry();
  const p=[],n=[],uv=[],extension=[],index=[];
  function face(v,dir,coords,mode=0){
    const k=p.length/3;
    for(let j=0;j<v.length;j++){
      p.push(...v[j]);n.push(...dir);uv.push(...coords[j]);
      extension.push(mode);
    }
    for(let j=1;j+1<v.length;j++)index.push(k,k+j,k+j+1);
  }
  const outline=[];
  if(id>0){
    const r=id===1?.122:id===2?.321:.5,segments=id===1?3:id===2?5:8;
    for(let s=0;s<4;s++)for(let j=0;j<(r===.5?segments:segments+1);j++){
      const a=(s+j/segments)*Math.PI*.5;
      const c=Math.cos(a),t=Math.sin(a);
      outline.push([(s===0||s===3?1:-1)*(.5-r)+c*r,(s<2?1:-1)*(.5-r)+t*r,c,t]);
    }
  }else outline.push([.5,.5],[-.5,.5],[-.5,-.5],[.5,-.5]);
  let wrap=0;
  for(let j=0;j<outline.length;j++){
    const a=outline[j],b=outline[(j+1)%outline.length];
    wrap+=Math.hypot(b[0]-a[0],b[1]-a[1]);
  }
  let u=0;
  for(let j=0;j<outline.length;j++){
    const a=outline[j],b=outline[(j+1)%outline.length];
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]),step=d/wrap;
    const v=[[a[0],0,a[1]],[a[0],1,a[1]],[b[0],1,b[1]],[b[0],0,b[1]]];
    const k=p.length/3;
    face(v,[(b[1]-a[1])/d,0,(a[0]-b[0])/d],[[u,0],[u,1],[u+step,1],[u+step,0]],id===3?-2-j:0);
    if(id>0)for(let h=0;h<4;h++){
      const q=h<2?a:b;n[3*(k+h)]=q[2];n[3*(k+h)+2]=q[3];
    }
    u+=step;
  }
  if(id<0){
    const uv4=[[0,0],[1,0],[1,1],[0,1]];
    for(const s of [-1,1]){
      const a=s*.5,q=[[a,1,a],[a,1,-a],[a,2,0]];
      if(id===-2){
        const endUV=[[0,0],[1,0],[.5,1]];
        face(q,[s,1,0],endUV,1);
        face(q.slice().reverse(),[-s,-1,0],endUV,-1);
        face([q[0],q[1],q[1],q[0]],[s,0,0],uv4,2);
      }else face(q,[s,0,0],[[0,0],[1,0],[.5,1]]);
      const top=[[-a,1,a],[a,1,a],[a,2,0],[-a,2,0]];
      face(top,[0,1,s],uv4,1);
      face(top.slice().reverse(),[0,-1,-s],uv4,-1);
      face([top[0],top[1],top[1],top[0]],[0,0,s],uv4,2);
      if(id!==-2)for(const end of [-1,1]){
        const j=end>0?1:0;
        const q=top[j],t=top[3-j];
        face(end>0?[q,t,t,q]:[t,q,q,t],[s*end,0,0],uv4,2);
      }
    }
  }else{
    const pts=outline.map(([x,z])=>[x,1,z]).reverse();
    face(pts,[0,1,0],pts.map(([x,y,z])=>[x+.5,z+.5]));
  }
  if(id>=0){
    const pts=outline.map(([x,z])=>[x,0,z]);
    face(pts,[0,-1,0],pts.map(([x,y,z])=>[x+.5,z+.5]));
  }
  g.setIndex(index);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('overhang',new T.Float32BufferAttribute(extension,1));
  profiles.set(id,g);return g;
}

export const structureVertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 fSite;  // s, elevation, z, azimuth
attribute vec4 fSize;  // width, height, depth, roof rise
attribute vec4 fTint;
attribute vec4 fForm;  // 32 * lease + cladding, local x & z, buried foundation
varying vec3 vReflect; // offset on the lease, lease number (one based)
attribute vec4 fGrid;
attribute float overhang;
varying vec3 vP;
varying vec3 vN;
varying vec3 vLocal;
varying vec2 vSide;
flat varying vec4 vTint;
flat varying vec4 vInfo;
flat varying vec4 vGrid;
flat varying vec4 vInfo2;
#if PROFILE < 0
  flat varying vec4 vEave;
#endif
void main(){
  float owner=floor(fForm.x*.03125),kind=fForm.x-32.*owner;
  vec3 size=fSize.xyz;
  float arc=fSite.x/2560.;
  float c=cos(fSite.w),s=sin(fSite.w);
  mat2 turn=mat2(c,-s,s,c);
  c=cos(arc);s=sin(arc);
  mat2 rim=mat2(c,s,-s,c);
  vec3 l=position*size,n=normal;
  if(position.y<.5)l.y=-fForm.w;
  if(position.y>1.5)l.y=size.y+fSize.w;
  #if PROFILE < 0
    vec2 ax=turn*vec2(1.,.0);
    vEave=vec4(rim*vec2(ax.x,.0),ax.y,fSize.w);
    if(abs(overhang)>.5){
      #if PROFILE == -2
        float retreat=min(size.x*.364,size.z*.534);
        l.x+=sign(l.x)*(position.y>1.5?-retreat:.263);
        if(abs(n.x)>.5&&abs(n.y)>.5)n.x*=fSize.w*(1.+.592/size.z)/(retreat+.263);
      #else
        l.x+=sign(l.x)*.263;
      #endif
      l.z+=sign(l.z)*.296;
      float crown=overhang>1.5?uv.y:step(.0,overhang);
      l.y+=-.018+crown*.146-abs(sign(l.z))*.592*fSize.w/size.z;
      if(abs(n.y)>.5)n.z*=2.*fSize.w/size.z;
    }
  #endif
  vec3 offset=vec3(0.,fSite.y+l.y,0.);
  offset.xz=turn*(l.xz+fForm.yz);
  vP=vec3(rim*vec2(offset.x,offset.y-2560.)+vec2(0.,2560.),offset.z+fSite.z);
  // offset.xz are already relative to the parcel in its unrolled frame.
  vReflect=vec3(offset.xz,owner);
  vLocal=l;vTint=fTint;
  vec4 grid=fGrid;
  vec4 walls=vec4(0.);
  #if PROFILE <= 0
  if(kind<=3.||kind==14.||kind==24.){
    walls=floor(grid/1024.);
    grid-=walls*1024.;
  }
  #endif
  float entry=mod(grid.w,8.)-1.,style=mod(floor(grid.w*.125),16.);
  float tile=floor(grid.w/128.);
  float width,columns,face=.0;
  #if PROFILE > 0
    float fillet=PROFILE==1?.122:PROFILE==2?.321:.5;
    width=(size.x+size.z)*(2.-.8584073*fillet);
    columns=fGrid.x;
    vSide=vec2((.5-uv.x)*width,l.y);
    #if PROFILE == 3
      bool ribbon=kind==2.||kind==15.||kind==20.;
      if(ribbon&&overhang<-.5){
        // Industrial drums have planar glazed facets assembled on a ring.
        // Chord lengths follow the actual oval, including the narrow ends.
        float i=-2.-overhang;
        float angle=(i+.5)*6.28318530718/32.;
        n.xz=vec2(cos(angle),sin(angle));
        vec2 axis=vec2(n.z,-n.x);
        width=.09801714033*length(axis*size.xz);
        float count=kind==2.?2.34:kind==15.?3.41:3.42;
        columns=max(1.,floor(width/count+.5));
        face=i+4.;
        vSide=vec2(sign(dot(position.xz,axis))*width*.5,l.y);
      }
    #endif
    n.xz/=size.xz;
    vGrid=vec4(width,columns,fGrid.z,0.);
  #else
    bool side=abs(normal.x)>.5;
    vSide=vec2(side?-l.z*sign(n.x):l.x*sign(n.z),l.y);
    width=side?size.z:size.x;columns=side?grid.y:grid.x;
    face=side?(n.x>.0?1.:3.):(n.z>.0?.0:2.);
    // Bits 1–12 carry the four sky samples. The upper bits identify
    // the actual door bay, including a later opening onto a terrace.
    float bay=abs(face-entry)<.25?floor(.5*columns):-1.;
    #if PROFILE == 0
      if((kind==0.||kind==1.||kind==14.)&&fSize.w>=64.){
        float passage=floor(fSize.w/64.)-1.;
        if(mod(passage,4.)==face)bay=floor(.25*passage);
      }
    #endif
    vGrid=vec4(width,columns,grid.z,bay<0.?.0:1.+8192.*bay);
    float packedFace=side?(n.x>.0?walls.y:walls.w):(n.z>.0?walls.x:walls.z);
    vGrid.w+=2.*packedFace;
  #endif
  // Horizontal terraces and service roofs use the pier layout fields
  // for the upper storey contact rectangle.
  if((tile==12.||tile==13.||tile==14.)&&normal.y>.5)vGrid=vec4(fGrid.xyz,(fract(fGrid.w/128.)-.5)*size.z);
  if((tile==12.||tile==13.)&&normal.y>.5)style=fSize.w;
  n.xz=turn*n.xz;
  n.xy=rim*n.xy;
  vN=normalize(n);
  vInfo=vec4(kind,size);
  vInfo2=vec4(overhang>1.5?2.:normal.y,style,face,normal.y>.5?tile:entry);
  // Lime has six finishes. The high bit marks a tracked shutter pair.
  if(kind==0.&&style>=8.&&normal.y==.0){
    vInfo2.y=style-8.;
    vInfo2.w=-3.;
  }
  #if PROFILE == 0
    float section=mod(fSize.w,64.);
    if(kind==1.&&section>=40.){
      // The garden cutback has sliding doors. The other three sides
      // keep the ordinary window order and share the floor datum below.
      if(mod(section,4.)==face) vInfo2.y=floor(section*.25);
      vInfo2.w=-2.;
    }
    if(kind==24.&&fSize.w==1.)vInfo2.w=-2.;
    // The split low-rise walls share one set of four sky samples
    // from grade to roof. Keep the shutter bit on both occupied parts.
    if((kind<=1.||kind==14.||kind==24.)&&grid.z>=256.&&normal.y==.0){
      float plan=floor(grid.z/16.);
      vGrid.z=mod(grid.z,16.);
      vInfo2.w=-2.*plan-(vInfo2.w==-3.?1.:0.);
    }
    if((kind==5.||kind==29.)&&fSize.w>=40.)vInfo2.y=fSize.w;
    if(kind==28.){
      vInfo2.yzw=vec3(fSize.w,turn[0].x,turn[1].x);
      vGrid=fGrid;
    }
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  #include <logdepthbuf_vertex>
}
`;

const width=20,attrs=['fSite','fSize','fTint','fForm','fGrid'];
const pigment=new T.Color(),mid=new T.Vector3();
function fit(bound,p,r){
  const {min,max}=bound;
  min.x=Math.min(min.x,p.x-r);min.y=Math.min(min.y,p.y-r);min.z=Math.min(min.z,p.z-r);
  max.x=Math.max(max.x,p.x+r);max.y=Math.max(max.y,p.y+r);max.z=Math.max(max.z,p.z+r);
}
// Both packets use precisely the same cuboid geometry. The distinction
// is made after the core survey so the reflected solids keep their order.
const trim=4;
function room(code){
  const kind=code&31;
  return wall(kind)||kind===F.lantern;
}
function batch(profile,array,box,materials,level=0){
  const base=solid(profile===trim?0:profile);
  const g=new T.InstancedBufferGeometry();
  const buffer=new T.InstancedInterleavedBuffer(array,width);
  if(level)buffer.setUsage(T.DynamicDrawUsage);
  for(const k of Object.keys(base.attributes))g.setAttribute(k,base.attributes[k]);
  for(let i=0;i<attrs.length;i++)g.setAttribute(attrs[i],new T.InterleavedBufferAttribute(buffer,4,4*i));
  g.setIndex(base.index);g.instanceCount=level?0:array.length/width;
  g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());
  const block=new T.Mesh(g,materials(profile));
  block.name='Lease · '+array.length/width+' sections';
  block.userData.isBlock=true;block.userData.detailLevel=level;
  if(level)block.frustumCulled=false;
  return block;
}
const reach=[[0,0],[485,1420],[785,1720],[1070,2130],[1440,2910]];
export class Blocks{
  constructor(){this.batches=new Map();this.partCount=0;this.calls=0;this.owner=0}
  lease(id){this.owner=id+1}
  site(s,h,z,yaw=0,seed=1){this.owner=0;this.s=s;this.h=h;this.z=z;this.yaw=yaw;this.seed=seed;return this}
  part(kind,color,w,h,d,x=0,lift=0,z=0,profile=0,roof=0,foundation=0,level=0,options={}){
    if(!(w>0&&h>0&&d>0))return;
    const size=level?192:238;
    const cell=Math.floor((this.s+C*.5)/size)*256+Math.floor((this.z+L*.5)/size);
    const key=cell*100+level*10+profile+2;
    let store=this.batches.get(key);
    if(!store)this.batches.set(key,store={profile,level,data:[],bound:new T.Box3()});
    const cw=typeof color==='number'?pigment.setHex(color):color;
    const door=options.door??-1;
    const n=wall(kind)?options.floors||Math.max(1,Math.round(h/moduleHeight(kind))):1;
    const length=profile>0?(w+d)*(2.-.8584073*(profile===1?.122:profile===2?.321:.5)):w;
    const receiver=options.receiver;
    const local=options.turn??0;
    if(local){
      const c=Math.cos(local),s=Math.sin(local);
      const v=x*c-z*s;
      z=x*s+z*c;x=v;
    }
    const exit=options.passage;
    const inlay=(options.inlay??roof)+(exit?64*(1+4*exit.column+exit.side):0);
    // Below the twelve sky bits there are ten whole bits. A split
    // section takes four for its own storeys and four for the complete
    // building. The last two distinguish lower, upper or a plinth below
    // the taller commercial storeys. A single wall keeps its old count.
    const position=lift>0?2:options.commercial?3:1;
    const rows=options.levels?n+16*options.levels+256*position:n;
    store.data.push(this.s,this.h+lift,this.z,this.yaw+local,w,h,d,inlay,
      cw.r,cw.g,cw.b,options.tenant??this.seed,kind+32*this.owner,x,z,foundation,
      receiver?receiver.w:bays(length,kind,door===0||door===2),
      receiver?receiver.d:bays(d,kind,door===1||door===3),receiver?receiver.x:rows,
      (options.tile??0)*128+(receiver?64+receiver.z/d*128:(options.style??0)*8+(options.sliding?64:0)+door+1));
    if(options.site!==undefined){
      const leases=store.leases??(store.leases=[]);
      leases.push(store.data.length-4,options.site);
    }
    if(options.transfer){
      // Four view factors for the underside of a sky bridge occupy the
      // same four words as a wall's fenestration schedule.
      const at=store.data.length-4;
      for(let k=0;k<4;k++)store.data[at+k]=options.transfer[k];
    }
    toXYZ(this.s,this.h+lift+(h+roof-foundation)*.5,this.z,mid);
    fit(store.bound,mid,Math.hypot(x,z)+.53*Math.hypot(w,h+roof+foundation,d)+.61);
    this.partCount++;
    return this;
  }
  finish(material,group,horizon=null){
    const templates=new Map();
    const template=id=>{
      if(!templates.has(id))templates.set(id,id===trim?material(0,true):material(id));
      return templates.get(id);
    };
    // Static casters stay in broad regional batches. Each small page is
    // also a view into one such batch, so it costs no duplicate storage.
    // The detail buffers are reused. A visible prefix can be submitted
    // independently, leaving the rest available to off-axis cameras.
    const near=new Map(),outer=new Map(),views=new Map();
    const detail=[];
    let primary=null;
    function claim(bucket,id,profile){
      let band=bucket.get(id);
      if(!band)bucket.set(id,band={profile,span:0,pages:[],bound:new T.Box3()});
      return band;
    }
    function enlist(band,page){
      band.pages.push(page);band.bound.union(page.bound);band.span+=page.data.length;
    }
    function pack(profile,data,level,bound,sphere){
      if(!data.length)return;
      const page={level,bound,data,sphere,held:!level};
      if(!level){
        const size=profile===-2?4860:2820;
        const key=profile+10*(Math.floor((data[0]+C*.5)/size)*256+Math.floor((data[2]+L*.5)/size));
        enlist(claim(outer,key,profile),page);
        enlist(claim(views,profile,profile),page);
      }else enlist(claim(near,profile,profile),page);
    }
    for(const {profile,level,data,bound,leases} of this.batches.values()){
      if(horizon&&leases){
        for(let i=0;i<leases.length;i+=2){
          const at=leases[i],id=leases[i+1]*4;
          for(let side=0;side<4;side++)data[at+side]+=1024*horizon[id+side];
        }
      }
      const sphere=bound.getBoundingSphere(new T.Sphere());
      if(profile!==0){pack(profile,new Float32Array(data),level,bound,sphere);continue}
      // Partition the same allocation into two stable views. A screen,
      // roof or stair encloses no visitable room. Its shader can drop
      // the expensive pane interiors. Keep one envelope for both views
      // so every fitting and its wall enter and leave the pass together.
      let split=0;
      for(let i=12;i<data.length;i+=width)if(!room(data[i]))split+=width;
      const packet=new Float32Array(data.length);
      let first=0,second=split;
      for(let i=0;i<data.length;i+=width){
        const occupied=room(data[i+12]),at=occupied?second:first;
        for(let j=0;j<width;j++)packet[at+j]=data[i+j];
        if(occupied)second+=width;
        else first+=width;
      }
      pack(trim,packet.subarray(0,split),level,bound,sphere);
      pack(0,packet.subarray(split),level,bound,sphere);
    }
    this.batches.clear();
    // Three's municipal shadow clone shares the geometry, and the probe
    // camera can look in any direction. Restore full counts immediately
    // after the colour draw. A zero count takes no WebGL draw call.
    const place=(o,band=null)=>{
      o.onBeforeRender=(renderer,scene,camera)=>{
        o.geometry.instanceCount=camera===primary?(band?.live??0):(band?.total??o.geometry.instanceCount);
      };
      const original=o.geometry.instanceCount;
      o.onAfterRender=()=>{o.geometry.instanceCount=band?.total??original};
      group.add(o);
    };
    for(const {profile,span,pages,bound} of outer.values()){
      const data=new Float32Array(span);
      let i=0;
      for(const page of pages){
        data.set(page.data,i);
        page.data=data.subarray(i,i+page.data.length);i+=page.data.length;
      }
      place(batch(profile,data,bound,template));
    }
    outer.clear();
    const bands=[...near.values(),...views.values()];
    const stats={kept:0,skipped:0,sections:0,uploads:0,capacity:0};
    for(const band of bands){
      const o=batch(band.profile,new Float32Array(band.span),band.bound,template,1);
      band.mesh=o;band.live=band.total=0;
      if(near.get(band.profile)===band){
        band.omitted=[];detail.push(o);
      }else{
        o.userData.depthOnly=true;
        stats.capacity+=band.span*4;
      }
      place(o,band);
      this.calls++;
    }
    let last=-1;
    const prior=new T.Vector3(1e8,1e8,1e8),front=new T.Vector3(1e8,1e8,1e8);
    const frustum=new T.Frustum(),projection=new T.Matrix4(),vp=new T.Matrix4();
    const direction=new T.Quaternion();
    function submit(mesh,payload,cursor){
      mesh.visible=!!cursor;
      mesh.geometry.instanceCount=cursor/width;
      if(cursor){payload.clearUpdateRanges();payload.addUpdateRange(0,cursor);payload.needsUpdate=true}
    }
    return {group,parts:this.partCount,calls:this.calls,detail,stats,
      update(eye,quality,camera){
        const change=last!==quality||prior.distanceToSquared(eye)>=24*24;
        if(change){prior.copy(eye);last=quality}
        const view=camera?.isPerspectiveCamera?camera:null;
        if(view===primary&&!change&&(!view||front.distanceToSquared(eye)<8*8&&
          Math.abs(direction.dot(view.quaternion))>.99954&&projection.equals(view.projectionMatrix)))return;
        primary=view;
        if(view){
          view.updateMatrixWorld();
          direction.copy(view.quaternion);front.copy(eye);projection.copy(view.projectionMatrix);
          frustum.setFromProjectionMatrix(vp.multiplyMatrices(projection,view.matrixWorldInverse),
            T.WebGLCoordinateSystem,view.reversedDepth);
        }
        const limits=reach[quality+1];
        stats.kept=stats.skipped=stats.sections=0;
        stats.uploads++;
        for(const band of bands){
          const {mesh,pages,omitted}=band;
          const payload=mesh.geometry.attributes.fSite.data;
          let cursor=0;
          if(omitted)omitted.length=0;
          for(let i=0;i<pages.length;i++){
            const p=pages[i];
            if(change&&omitted)p.held=p.bound.distanceToPoint(eye)<=limits[p.level-1];
            if(!p.held)continue;
            // A point on a frustum plane can move by at most the change
            // of eye position plus twice its range times sin(turn/2).
            // The reuse threshold permits 8 m and 3.48 degrees here.
            const {center,radius}=p.sphere;
            const safe=radius+8.1+.061*center.distanceTo(eye);
            let visible=!!view;
            if(view)for(const plane of frustum.planes){
              if(plane.distanceToPoint(center)<-safe){visible=false;break}
            }
            if(!visible){
              stats.skipped++;
              if(omitted)omitted.push(p.data);
              continue;
            }
            stats.kept++;
            payload.array.set(p.data,cursor);cursor+=p.data.length;
          }
          band.live=cursor/width;stats.sections+=band.live;
          if(omitted)for(const data of omitted){
            payload.array.set(data,cursor);cursor+=data.length;
          }
          band.total=omitted?cursor/width:0;
          submit(mesh,payload,cursor);
        }
      }
    };
  }
}

