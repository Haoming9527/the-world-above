import {R,toXYZ} from '../../base/space.js';
import {cladding as F} from './plans.js';

// A tower's footprint is only a culling primitive. A traced ray can pass
// through the opening between wings, hit a neighbour's much smaller upper
// storey or turn back onto another part of its own court. Copy the occupied
// solids directly from the submitted static geometry while it is unpacked.
const wordCount=3,header=4;
export function corePlans(parts,high,count){
  const plans=new Map(high.map(a=>[a.id,{a,runs:[],neighbours:[]}]));
  for(const {data,level,profile} of parts.batches.values()){
    if(level||profile<0)continue;
    for(let i=0;i<data.length;i+=20){
      const code=data[i+12],id=(code>>5)-1,plan=plans.get(id);
      if(!plan)continue;
      const {a,runs}=plan;
      const kind=code&31;
      const w=data[i+4],h=data[i+5],d=data[i+6];
      if(Math.min(w,d)<1.25||h<(kind===F.cap?.43:1.4))continue;
      if(kind===F.cap&&Math.min(w,d)<4.)continue;
      if(Math.abs(a.yaw-data[i+3])>.0001)continue;
      const x=data[i+13],y=data[i+1]-a.level+h*.5,z=data[i+14];
      runs.push([x,y,z,profile,w*.5,h*.5,d*.5,kind,
        data[i+8],data[i+9],data[i+10],data[i+18]]);
    }
  }
  let words=Math.ceil(count/4),sections=0;
  for(const p of plans.values()){
    p.head=words;
    words+=header+wordCount*p.runs.length;
    sections+=p.runs.length;
  }
  const data=new Float32Array(words*4);
  for(const {a,head,runs,neighbours} of plans.values()){
    data[a.id]=head;
    const P=toXYZ(a.x,a.level+a.h*.5,a.z);
    for(const q of plans.values()){
      if(q.a.id===a.id)continue;
      const d=toXYZ(q.a.x,a.level+a.h*.5,q.a.z).distanceTo(P);
      if(d<270)neighbours.push({index:q.head,d,site:q.a.id});
    }
    neighbours.sort((x,y)=>x.d-y.d);
    data.set(neighbours.slice(0,4).map(n=>n.index),4*head);
    const c=Math.cos(a.x/R),s=Math.sin(a.x/R);
    const origin=toXYZ(a.x,a.level,a.z);
    const w=Math.max(...runs.map(r=>Math.abs(r[0])+r[4]));
    const d=Math.max(...runs.map(r=>Math.abs(r[2])+r[6]));
    const h=Math.max(...runs.map(r=>r[1]+r[5]));
    data.set([origin.x,origin.y,origin.z,runs.length,c,s,Math.cos(a.yaw),Math.sin(a.yaw),
      w+.034,h*.5,d+.034,a.id],4*(head+1));
    for(let j=0;j<runs.length;j++)data.set(runs[j],4*(head+header+j*wordCount));
  }
  return {data,plans,sections};
}

export const coreGLSL=/*glsl*/`
uniform highp int uCoreBegin;
int courtOf(int owner){
  return owner<0||uCoreBegin<0?0:parcelIndex(4*uCoreBegin+owner);
}
vec4 courtAt(int address){return parcelAt(uCoreBegin+address);}

// Circular laboratories are set out as chords. Their analytical envelope
// slightly rounds the vertical seams. Service housings use a rectangular
// proxy, including those with small radiused corners.
float courtHit(vec3 p,vec3 ray,vec3 h,bool oval,out vec3 face){
  float t=slabHit(p,ray,h,face);
  if(!oval||t>=1.e3)return t;
  vec2 a=p.xz/h.xz,b=ray.xz/h.xz;
  float ab=dot(a,b),bb=max(1.e-10,dot(b,b)),det=ab*ab-bb*(dot(a,a)-1.);
  if(det<0.)return 1.e3;
  float edge=(-ab-sqrt(det))/bb;
  if(edge>t){
    if(abs(p.y+ray.y*edge)>h.y)return 1.e3;
    face=vec3(normalize((a+b*edge)/h.xz),0.).xzy;
    return edge;
  }
  vec2 q=a+b*t;
  return dot(q,q)>1.0001?1.e3:t;
}
mat3 courtAxes(vec4 f){
  return mat3(vec3(f.x*f.z,f.y*f.z,-f.w),vec3(-f.y,f.x,0.),vec3(f.x*f.w,f.y*f.w,f.z));
}

vec3 courtLight(vec3 p,vec3 ray,int section,float t,vec3 uv,vec3 face,vec3 normal){
  vec4 size=courtAt(section+1),finish=courtAt(section+2);
  vec3 Q=p+ray*t,L=dirLight(Q),U=groundUp(Q);
  float cosine=max(.0,dot(normal,L));
  float visible=cosine>0.?shadowVisibility(Q,normal)*solarAccess(estateCoords(Q),U,L):.0;
  vec3 beam=visible*cosine*uFlux;
  float level=face.y;
  vec3 ambient=uSkylight*(.385+.411*level);
  vec3 mortar=finish.rgb;
  vec3 diffuse=mortar*(ambient+beam/hPi);
  if(abs(level)>.1)return level>.0?diffuse*.76:finish.rgb*uSkylight*.16;
  int kind=int(size.w);
  if(kind!=1&&kind!=2&&kind!=15&&kind!=16&&kind!=17&&kind!=20)return diffuse;
  if(kind==2||kind==20)mortar=vec3(.047,.058,.067);
  float pitch=kind==2?2.34:kind==17?2.14:kind==15?3.41:3.68;
  bool side=abs(face.x)>.5;
  vec2 extent=2.*vec2(side?size.z:size.x,size.y);
  vec2 cells=vec2(max(1.,floor(extent.x/pitch+.5)),max(1.,finish.w));
  vec2 s=(vec2(side?uv.z:uv.x,uv.y)/extent+.5)*cells;
  vec2 box=kind==2?vec2(.434,.394):kind==17?vec2(.131,.36):vec2(.364,.334);
  vec2 footprint=(.393+t*.0087)*cells/extent;
  vec2 local=fract(s)-.5;
  float window=leaseRect(local,box,footprint);
  window=mix(window,4.*box.x*box.y,smoothstep(.44,1.13,max(footprint.x,footprint.y)));
  float blind=leaseRand(floor(s)+float(section));
  vec3 room=mix(vec3(.024,.031,.039),vec3(.123,.114,.087),smoothstep(.537,.879,blind));
  vec3 light=room*(ambient+beam*.092);
  light+=uNight*vec3(.138,.083,.036)*smoothstep(.83,.99,blind);
  return mix(mortar*(ambient+beam/hPi),light,window);
}
vec3 courtReflection(vec3 p,vec3 ray,vec3 ambient,int block,float limit,float distanceToEye){
  ivec4 adjacent=ivec4(courtAt(block));
  float closest=min(240.,limit);
  int section=-1;
  vec3 facing,normal,at;
  bool self=false;
  int initial=distanceToEye<180.?-1:0;
  for(int j=initial;j<4;j++){
    int site=block;
    if(j>=0)site=adjacent[j];
    if(site==0)break;
    vec4 o=courtAt(site+1);
    mat3 axes=courtAxes(courtAt(site+2));
    vec3 P=(p-o.xyz)*axes,D=ray*axes;
    if(j>=0){
      vec3 bounds=courtAt(site+3).xyz,unused;
      float t=slabHit(P-vec3(0.,bounds.y,0.),D,bounds,unused);
      if(t>=closest)continue;
    }
    int n=int(o.w);
    for(int k=0;k<n;k++){
      int item=site+4+3*k;
      vec4 pose=courtAt(item);
      vec3 dim=courtAt(item+1).xyz;
      vec3 normalAt;
      float t=courtHit(P-pose.xyz,D,dim,pose.w>2.5,normalAt);
      if(t>.185&&t<closest){
        closest=t;section=item;self=j<0;
        facing=normalAt;normal=axes*normalAt;at=P-pose.xyz+D*t;
      }
    }
  }
  if(section<0)return ambient;
  vec3 result=courtLight(p,ray,section,closest,at,facing,normal);
  result=mix(result,.49*uAir,1.-exp(-closest*uExtinction));
  float weight=(1.-smoothstep(209.,240.,closest))*(1.-smoothstep(1580.,2130.,distanceToEye));
  if(self)weight*=1.-smoothstep(141.,180.,distanceToEye);
  return mix(ambient,result,weight);
}
`;
