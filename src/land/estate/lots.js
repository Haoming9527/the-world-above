import * as T from 'three';
import {groundCourses,wards} from './frontages/surface.js';
import {surveyFrontages} from './frontages/index.js';
import {shortlist} from './lookout.js';
import {R,C,L} from '../../base/space.js';

// The same index locates footings on the exact terrain sample and neighbours
// in the glazing. Four 24-bit integers share a texel in the directory.
// Addressing is explicit because blends between parcels would move a wall.
const NX=512,NZ=640,W=1024;
const count=NX*NZ;
export const LIP=.154;
export function lots(total){
  const address=new Array(count),table=new Float32Array(total*12);
  let span=0,max=0;
  function add(a){
    const c=Math.cos(a.yaw),s=Math.sin(a.yaw),index=a.id*12;
    const W=a.sw*.5+LIP,D=a.sd*.5+LIP;
    const broad=(a.apronFloors??a.floors)>4||a.w>32;
    const apron=broad?2.307:a.kind===3?.514:.73+a.seed*.477;
    // Carry the volume-equivalent rise in centimetres. A hip at
    // either end removes two small wedges from the gable prism.
    // The fractional byte leaves every integer entrance flag intact.
    const rise=a.rise?a.rise*(.5-(a.hip||0)/(3*a.sw)):0;
    const plan=Math.round(rise*100)/256+a.door+(broad?4:0)+(a.path?8:0)+Math.round(apron*100)*16;
    table[index]=a.x;table[index+1]=a.z;table[index+2]=W;table[index+3]=D;
    table[index+4]=c;table[index+5]=s;table[index+6]=a.level;table[index+7]=a.h;
    table[index+8]=a.mass.r;table[index+9]=a.mass.g;table[index+10]=a.mass.b;
    table[index+11]=plan;
    const rx=(Math.abs(c)*W+Math.abs(s)*D+5.1)/(1-a.level/R);
    const rz=Math.abs(s)*W+Math.abs(c)*D+5.1;
    const x0=Math.floor((.5+(a.x-rx)/C)*NX),x1=Math.floor((.5+(a.x+rx)/C)*NX);
    const z0=Math.max(0,Math.floor((.5+(a.z-rz)/L)*NZ)),z1=Math.min(NZ-1,Math.floor((.5+(a.z+rz)/L)*NZ));
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const key=(x&(NX-1))+z*NX;
      const list=address[key]??(address[key]=[]);
      list.push(a.id);span++;
      max=Math.max(max,list.length);
    }
  }
  function finish(solids=null){
    if(max>=64||span>=262144)throw Error('A ward outgrew its cadastral page');
    const entries=count+table.length;
    const mirrors=Math.ceil((entries+span)/4);
    const cores=mirrors+4*total;
    const gates=surveyFrontages(),top=4*cores+(solids?.length??0);
    const rows=Math.ceil((top+gates.memory)/(4*W));
    const data=new Float32Array(W*rows*4);
    data.set(table,count);
    if(solids)data.set(solids,4*cores);
    const frontages=gates.pack(data,top);
    let tail=entries;
    for(let i=0;i<count;i++){
      const list=address[i];if(!list)continue;
      data[i]=(tail-entries)*64+list.length;
      for(const id of list)data[tail++]=id;
    }
    const map=new T.DataTexture(data,W,rows,T.RGBAFormat,T.FloatType);
    map.name='Parcels · thresholds and reflected volumes';map.needsUpdate=true;
    const u={uLots:{value:map},uLotBegin:{value:entries},uMirrorBegin:{value:mirrors},uCoreBegin:{value:solids?cores:-1}};
    u.uFrontages={value:new T.Vector2(frontages.head,frontages.links)};
    // Return the signed offset from the nearest occupied wall and its
    // drained apron. Beyond the 5 m index margin, clearance is unbounded.
    function clearance(s,z){
      const x=Math.floor((s/C+.5)*NX)&511,y=Math.floor((z/L+.5)*NZ);
      if(y<0||y>=NZ)return Infinity;
      const header=data[x+y*NX],at=entries+(header>>6),end=at+(header&63);
      let best=frontages.clearance(s,z);
      for(let j=at;j<end;j++){
        const k=count+12*data[j];
        const dx=(R-data[k+6])*Math.sin((s-data[k])/R);
        const dz=z-data[k+1],c=data[k+4],a=data[k+5];
        const X=c*dx-a*dz,Z=a*dx+c*dz;
        const u=Math.abs(X)-data[k+2],v=Math.abs(Z)-data[k+3];
        const side=u>v?(X<0?3:1):(Z<0?2:0);
        const off=Math.abs(u>v?Z:X),code=data[k+11];
        let apron=(code>>4)*.01;
        if(side===(code&3)&&off<((code&4)?1.865:1.143))apron=Math.max(apron,1.46);
        best=Math.min(best,Math.max(u,v)-apron);
      }
      return best;
    }
    const seen=new Uint32Array(total);
    let pass=0;
    function visit(s,z,radius,cb){
      const x0=Math.floor(((s-radius)/C+.5)*NX),x1=Math.floor(((s+radius)/C+.5)*NX);
      const z0=Math.max(0,Math.floor(((z-radius)/L+.5)*NZ));
      const z1=Math.min(NZ-1,Math.floor(((z+radius)/L+.5)*NZ));
      if(++pass===4294967296){pass=1;seen.fill(0)}
      for(let y=z0;y<=z1;y++)for(let x=x0;x<=x1;x++){
        const h=data[(x&511)+y*NX],at=entries+(h>>6),end=at+(h&63);
        for(let j=at;j<end;j++){
          const home=data[j];if(seen[home]===pass)continue;
          seen[home]=pass;cb(home);
        }
      }
    }
    const parcel={u,frontages,table:data.subarray(count,entries),count:total,span,max,bytes:data.byteLength,clearance,visit};
    shortlist(parcel,data,mirrors*4);
    return parcel;
  }
  return {add,finish};
}

export const parcelGLSL=/* glsl */`
uniform highp sampler2D uLots;
uniform highp int uLotBegin;
vec4 parcelAt(int index){return texelFetch(uLots,ivec2(index&1023,index>>10),0);}
int parcelIndex(int index){return int(parcelAt(index>>2)[index&3]);}
ivec2 lotCell(ivec2 tile){
  if(tile.y<0||tile.y>=640)return ivec2(0);
  int rec=parcelIndex((tile.x&511)+512*tile.y);
  int at=uLotBegin+(rec>>6);
  return ivec2(at,at+(rec&63));
}
ivec2 lotCellAt(vec2 p){return ivec2(floor(p*vec2(.03183098861837907,.03125)+vec2(256.,320.)));}
int lotOffset(int j){return 81920+3*parcelIndex(j);}
vec2 projectLot(vec2 delta,vec2 cs,float height){
  delta.x=(worldR-height)*sin(delta.x/worldR);
  return mat2(cs.x,cs.y,-cs.y,cs.x)*delta;
}
`;
const lantern=/* glsl */`
${parcelGLSL}
vec3 porchGain(float d,float along,float dist){
  float reach=1.-smoothstep(93.,195.,dist);
  vec3 bulb=vec3(1.,.538,.225)*uNight;
  float core=exp(-.977*along*along-.589*(d-.621)*(d-.621));
  return bulb*core*.146*reach;
}
`;
const pavingGLSL=/* glsl */`
${lantern}
vec3 porchLight(vec2 loc,float y,float dist){
  if(dist>=195.||uNight<=.001)return vec3(0.);
  ivec2 span=lotCell(lotCellAt(loc));
  vec3 light=vec3(0.);
  for(int j=span.x;j<span.y;j++){
    int k=lotOffset(j);
    vec4 lease=parcelAt(k),pose=parcelAt(k+1);
    int face=int(parcelAt(k+2).w)&3;
    vec2 uv=projectLot(loc-lease.xy,pose.xy,y);
    vec2 delta=abs(uv)-lease.zw;
    int side=delta.x>delta.y?(uv.x<0.?3:1):(uv.y<0.?2:0);
    if(face!=side)continue;
    float d=max(delta.x,delta.y);
    if(d>4.77)continue;
    float along=delta.x>delta.y?uv.y:uv.x;
    light+=porchGain(d,along,dist);
  }
  return light;
}
`;
const apronGLSL=/* glsl */`
${lantern}
${wards}
float apronLine(float d,float width,float px){
  return clamp((width-abs(d))/max(px,.001)+.5,0.,1.)*min(1.,width*2./max(px,.001));
}
void footprint(vec2 loc,float dist,float y,vec2 px,inout vec3 base,inout vec3 sky,inout float solar,out vec3 footLamp){
  footLamp=vec3(0.);
  if(dist>1480.)return;
  ivec2 span=lotCell(lotCellAt(loc));
  float best=4.787;
  int chosen=-1;
  vec2 lane,axis;
  for(int j=span.x;j<span.y;j++){
    int off=lotOffset(j);
    vec4 lease=parcelAt(off),pose=parcelAt(off+1);
    vec2 uv=projectLot(loc-lease.xy,pose.xy,y);
    vec2 q=abs(uv)-lease.zw;
    float d=max(q.x,q.y);
    if(d<best){best=d;chosen=off;lane=uv;axis=q;}
  }
  if(chosen<0)return;
  vec4 info=parcelAt(chosen+2);
  int plan=int(info.w),face=plan&3;
  bool broad=(plan&4)!=0;
  float reach=float(plan>>4)*.01;
  float pixel=max(.001,.61*max(px.x,px.y));
  float fade=1.-smoothstep(783.,1450.,dist);
  float x=axis.x>axis.y?lane.y:lane.x;
  int k=axis.x>axis.y?(lane.x<0.?3:1):(lane.y<0.?2:0);
  float clearance=(face==k)?abs(x):11.;
  float pad=broad?1.865:1.143;
  float stoop=apronLine(clearance,pad,pixel);
  float limit=mix(reach,max(reach,1.46),stoop);
  float gap=best-limit;
  float shoulder=(1.-smoothstep(-pixel,pixel,gap))*fade;
  float d=max(0.,best);
  // A wall removes a broad lobe of skylight. The eaves and the stone
  // apron darken the narrow contact at the base more quickly. Taper the
  // broader term before reaching the end of the parcel directory.
  vec4 pose=parcelAt(chosen+1);
  float rise=clamp(pose.w*.376,.714,4.239);
  float cut=(1.-d*inversesqrt(d*d+rise*rise))*(1.-smoothstep(3.427,4.786,d));
  float amount=.321*cut+.262*exp(-1.418*d)+.213*exp(-4.678*d);
  if(shoulder>.001){
    vec2 pitch=vec2(1.217,.624);
    vec2 st=vec2(x,d);
    vec2 tile=st/pitch;
    tile.x+=mod(floor(tile.y),2.)*.5;
    vec2 grout=abs(fract(tile+.5)-.5)*pitch;
    float joint=apronLine(min(grout.x,grout.y),.004,pixel);
    float curb=max(apronLine(gap+.128,.009,pixel),apronLine(d-.281,.008,pixel));
    float drain=apronLine(d-.238,.024,pixel);
    float pores=r21(floor(tile))*2.-1.;
    float tint=r21(parcelAt(chosen).xy);
    vec3 granite=mix(vec3(.138,.118,.096),vec3(.242,.207,.163),tint);
    granite=mix(granite,vec3(.24,.236,.217),broad?.463:.04);
    float ward=worksWard(loc);
    if(broad&&ward>.001){
      // Sheltered wall course, exposed limestone drip and an alternating
      // run of stone at the entrance. Keep the original 2.31 m width.
      float chase=apronLine(d-.294,.239,pixel);
      float doorway=apronLine(clearance,2.52,pixel);
      vec3 cap=mix(vec3(.308,.277,.224),vec3(.468,.421,.355),smoothstep(16.,57.,pose.w));
      cap*=1.-.578*chase-.282*apronLine(d-.65,.044,pixel);
      cap*=1.+.137*doorway;
      granite=mix(granite,cap*(.948+.108*tint),ward);
    }
    float pale=1.-smoothstep(.031,.189+.217*pixel,abs(gap+.127));
    float bands=1.-.155*joint-.484*curb-.45*drain+.062*pores+.133*pale;
    // Repeated trips from the entrance brighten the centres of the
    // pavers. Along the eave the stone holds moisture a little longer.
    float buff=exp(-.73*clearance*clearance)*smoothstep(.04,.39,d);
    bands*=.886+.182*buff+.114*tint;
    bands*=.98+.4*(base.g-.135);
    base=mix(base,granite*bands,shoulder);
  }
  float pool=1.-smoothstep(2.8,4.5,d);
  float damp=(1.-smoothstep(.0,.378,d))*(1.-stoop);
  base*=1.-.149*damp*fade;
  sky*=1.-amount*fade;
  sky+=info.rgb*(.063*pool*fade)*uSkylight;
  // The entrance keeps a low amber pool after the shop windows close.
  footLamp=base*porchGain(d,clearance,dist);
}
`;

// Insert before terrain irradiance is accumulated. Lighting stays in the
// habitat's own linear units. Roads then meet these returns at the same depth.
export function attachAprons(ground,parcel){
  // Roads are an equal-depth overlay. Transfer only the pool of light
  // onto that paving. The nested shader has its own base reflectance.
  ground.receiveLeases=mat=>{
    const anchor='col+=lamp*pigment;';
    if(mat.fragmentShader.includes('vec3 porchLight(')||!mat.fragmentShader.includes(anchor))return;
    Object.assign(mat.uniforms,parcel.u);
    mat.fragmentShader=mat.fragmentShader.replace('void main(){',pavingGLSL+'\nvoid main(){')
      .replace(anchor,anchor+'\n  col+=pigment*porchLight(loc,vHeight,dist);');
    mat.needsUpdate=true;
  };
  for(const part of ground.parts??[]){
    const mat=part.mesh.material;
    if(mat.fragmentShader.includes('void footprint('))continue;
    Object.assign(mat.uniforms,parcel.u);
    const start='void main(){',finish='light*=shelter.y;sky*=shelter.x;';
    if(!mat.fragmentShader.includes(finish))throw Error('Missing terrain sky term');
    mat.uniforms.uFrontRain=mat.uniforms.uWet??{value:0};
    mat.fragmentShader=mat.fragmentShader.replace(start,apronGLSL+'\n'+groundCourses+'\n'+start)
      .replace(finish,finish+`
  vec2 courseX=dFdx(loc),courseZ=dFdy(loc);
  plantedSlopes(loc,courseX,courseZ,dist,orientation,base,norm);
  vec3 footLamp;footprint(loc,dist,vHeight,fwidth(loc),base,sky,light,footLamp);
  float hard=dressGround(loc,courseX,courseZ,dist,orientation,incident,sky,light,base,norm,footLamp);
  #ifdef SOIL
    moisture*=1.-hard;
  #endif
`)
      .replace('vec3 col=max(base','vec3 col=footLamp+max(base');
    mat.needsUpdate=true;
  }
}

