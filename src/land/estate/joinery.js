import * as T from 'three';
import {seatGLSL} from './folds.js';
import {LIP} from './lots.js';
import {dropGLSL} from './openings.js';

// Coordinates are affine functions of full panel width, rough opening,
// sill height and footing. The coefficients travel with the reusable
// section. Each instance therefore carries an actual size in metres.
const frame=(part=0,unit=0,offset=0,datum=0)=>[part,unit,offset,datum];
const inc=(a,v)=>frame(a[0],a[1],a[2]+v,a[3]);
const mid=frame(),first=frame(0,-.5),last=frame(0,.5);
const left=frame(-.5),right=frame(.5),head=frame(1,0,0,1),sill=frame(0,0,0,1);
const floor=frame(),ceiling=frame(0,1),toe=frame(0,0,0,-1);
const coat={wall:0,jamb:1,stop:2,seal:3,mullion:4,lintel:5,sill:6,drip:7,leaf:8,copper:9,glass:10,
  plinth:11,bronze:12,tread:13,rail:14,lamp:15,shutter:16,cloth:17,cassette:18};

function templater(){
  const positions=[],normals=[],coeff=[],fixed=[],indices=[];
  function point(x,y,z,coat,N){
    positions.push(x[0],y[0],z);
    coeff.push(x[1],y[1],y[3],coat);
    fixed.push(x[2],y[2]);
    normals.push(...N);
  }
  function face(side,N,a,b,c,d){
    const i=positions.length/3;
    for(const p of [a,b,c,d])point(...p,side,N);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function panel(id,a,b,c,d,z){
    face(id,[0,0,1],[a,c,z],[b,c,z],[b,d,z],[a,d,z]);
  }
  function cabinet(id,a,b,c,d,z,Z,sides='FLRBT'){
    if(sides.includes('F'))panel(id,a,b,c,d,Z);
    if(sides.includes('L'))face(id,[-1,0,0],[a,c,z],[a,c,Z],[a,d,Z],[a,d,z]);
    if(sides.includes('R'))face(id,[1,0,0],[b,c,Z],[b,c,z],[b,d,z],[b,d,Z]);
    if(sides.includes('T'))face(id,[0,1,0],[a,d,Z],[b,d,Z],[b,d,z],[a,d,z]);
    if(sides.includes('B'))face(id,[0,-1,0],[a,c,z],[b,c,z],[b,c,Z],[a,c,Z]);
    if(sides.includes('K'))face(id,[0,0,-1],[b,c,z],[a,c,z],[a,d,z],[b,d,z]);
  }
  function finish(){
    const g=new T.InstancedBufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('trim',new T.Float32BufferAttribute(coeff,4));
    g.setAttribute('scribe',new T.Float32BufferAttribute(fixed,2));
    g.setIndex(indices);g.instanceCount=0;
    return g;
  }
  return {face,panel,cabinet,finish};
}

export function aperture(walk=false,curtain=false){
  const {panel,cabinet,finish}=templater();
  const m=coat;
  panel(m.wall,first,left,floor,ceiling,LIP);
  panel(m.wall,right,last,floor,ceiling,LIP);
  if(!walk)panel(m.wall,left,right,floor,sill,LIP);
  panel(m.wall,left,right,head,ceiling,LIP);
  // Foundation follows the same local plane even across a sloping street.
  panel(m.plinth,first,last,toe,floor,LIP);
  cabinet(m.jamb,first,left,sill,head,.013,LIP,'R');
  cabinet(m.jamb,right,last,sill,head,.013,LIP,'L');
  cabinet(m.jamb,left,right,head,ceiling,.013,LIP,'B');
  if(curtain)cabinet(m.jamb,left,right,floor,sill,.013,LIP,'T');
  const broad=walk?.092:.057;
  // Quarter sawn stops lock the glazing behind a continuous rubber bed.
  for(const sign of [-1,1]){
    const x=sign<0?left:right;
    const a=sign<0?x:inc(x,-broad),b=sign<0?inc(x,broad):x;
    cabinet(m.stop,a,b,sill,head,.012,.064,sign<0?'FR':'FL');
  }
  cabinet(m.stop,inc(left,broad),inc(right,-broad),inc(head,-broad),head,.012,.064,'FB');
  cabinet(m.stop,inc(left,broad),inc(right,-broad),sill,inc(sill,broad),.012,.064,'FT');
  const w=walk?.097:.022;
  cabinet(m.mullion,frame(0,0,-w),frame(0,0,w),inc(sill,broad),inc(head,-broad),.012,.058,'FLR');
  const z=frame(walk?.853:.712,0,-.019,1);
  cabinet(m.mullion,inc(left,broad),inc(right,-broad),z,inc(z,.038),.012,.061,'FBT');
  // The bottom stone is deeper than the wall. A relieved drip edge leaves
  // the return on the underside protected from runoff.
  const a=inc(left,curtain?-.008:-.101),b=inc(right,curtain?.008:.101);
  if(curtain){
    cabinet(m.seal,left,right,inc(sill,-.053),inc(sill,.016),.059,.172,'FLRBT');
  }else if(!walk){
    cabinet(m.sill,a,b,inc(sill,-.103),sill,.026,.242);
    cabinet(m.drip,a,b,inc(sill,-.029),inc(sill,.006),.181,.261);
    cabinet(m.seal,inc(left,.044),inc(right,-.044),inc(sill,.052),inc(sill,.073),.052,.088,'FT');
  }else{
    cabinet(m.tread,a,b,toe,sill,.027,.389);
    cabinet(m.drip,inc(left,-.021),inc(right,.021),inc(sill,-.029),inc(sill,.004),.193,.381);
    for(const [a,b] of [[left,inc(mid,-.004)],[inc(mid,.004),right]]){
      cabinet(m.leaf,a,b,sill,frame(.252,0,0,1),.051,.076,'FLRT');
      cabinet(m.copper,a,b,inc(sill,.042),inc(sill,.117),.071,.083,'FLRT');
    }
    cabinet(m.seal,inc(mid,-.004),inc(mid,.004),sill,z,.049,.068,'F');
  }
  if(!curtain)cabinet(m.lintel,a,b,head,inc(head,.123),LIP-.014,.201);
  return finish();
}

export function uncut(){
  const {panel,finish}=templater();
  panel(coat.wall,first,last,floor,ceiling,LIP);
  panel(coat.plinth,first,last,toe,floor,LIP);
  return finish();
}

export function glazing(){
  const {panel,finish}=templater();
  panel(coat.glass,left,right,sill,head,.026);
  return finish();
}

export function shutters(){
  const {cabinet,finish}=templater();
  for(const sign of [-1,1]){
    const a=frame(sign<0?-.932:.526),b=frame(sign<0?-.526:.932);
    cabinet(coat.shutter,a,b,inc(sill,.023),inc(head,-.012),.172,.201,'FLRBTK');
    for(const x of [inc(a,.023),inc(b,-.023)]){
      cabinet(coat.leaf,inc(x,-.024),inc(x,.024),inc(sill,.019),inc(head,-.009),.199,.214,'FLR');
    }
    for(const y of [sill,inc(head,-.058)])cabinet(coat.leaf,a,b,y,inc(y,.052),.194,.217,'FBT');
    const j=sign<0?b:a;
    for(const y of [inc(sill,.174),inc(head,-.214)]){
      cabinet(coat.copper,inc(j,-.052),inc(j,.052),y,inc(y,.044),.153,.225,'FLRBT');
    }
  }
  return finish();
}

// A shallow roller outside the stone head. The weighted rail and cloth
// move together. The guides are fastened to the lintel and bonded to the
// pitched sill below. Curtain fabric retreats inside the insulated room.
export function solarScreen(){
  const {cabinet,finish}=templater();
  const hem=frame(1,0,0,2);
  const a=inc(left,.022),b=inc(right,-.022);
  for(const x of [a,b]){
    cabinet(coat.cassette,inc(x,-.014),inc(x,.014),sill,inc(head,.054),.209,.232,'FLR');
  }
  cabinet(coat.cassette,inc(a,-.026),inc(b,.026),inc(head,-.026),inc(head,.079),.191,.273);
  cabinet(coat.cloth,a,b,hem,inc(head,-.023),.219,.224,'FK');
  cabinet(coat.cassette,a,b,inc(hem,-.023),hem,.211,.236,'FBK');
  return finish();
}

export function doorHood(){
  const {cabinet,finish}=templater();
  const a=inc(left,-.147),b=inc(right,.147);
  const h=inc(head,.2);
  cabinet(coat.copper,a,b,h,inc(h,.093),LIP-.013,.747);
  cabinet(coat.drip,a,b,inc(h,-.013),inc(h,.093),.727,.768);
  for(const side of [-1,1]){
    const X=inc(side<0?left:right,.085*side);
    cabinet(coat.rail,inc(X,-.022),inc(X,.022),inc(h,-.16),h,.139,.52);
  }
  cabinet(coat.lamp,frame(-.276),frame(.276),inc(h,-.019),h,.323,.379);
  return finish();
}

export const joineryAttributes=/* glsl */`
attribute vec4 iAnchor;
attribute vec4 iAxes;
attribute vec4 iSizes;
attribute vec4 iFace;
attribute vec4 iBody;
attribute vec4 iBase;
attribute vec4 trim;
attribute vec2 scribe;
${seatGLSL}
${dropGLSL}
`;

export const setting=/* glsl */`
vec3 bayRight=vec3(iAxes.x*iAxes.z,iAxes.y*iAxes.z,-iAxes.w);
vec3 bayUp=vec3(-iAxes.y,iAxes.x,0.);
vec3 bayOut=vec3(iAxes.x*iAxes.w,iAxes.y*iAxes.w,iAxes.z);
float ext=trim.x<-.25?-iFace.x:trim.x>.25?iFace.y:0.;
vec3 section=vec3(position.xy*iSizes.zw+trim.xy*iSizes.xy+scribe,position.z);
section.x+=ext;
section.y+=trim.z<0.?-max(.0,iBase.z):trim.z>1.5?iFace.z-iSizes.w*iBase.z:trim.z*iFace.z;
int detail=int(trim.w+.5);
// Only the shutter fittings on the lime houses move. This setting-out
// is shared by the visible sections and the depth-only caster.
int fitFlags=int(iFace.w+.5);
bool sliding=((fitFlags>>5)&31)==0&&(fitFlags&16)!=0&&(fitFlags&1)==0;
if(sliding&&(detail==8||detail==9||detail==16)){
  vec2 centre=leafCentres(uint(round(iAnchor.w*16384.)));
  float side=sign(position.x);
  float wing=(abs(position.x)-.729)*(.49/.406);
  section.x=((side<.0?centre.x:centre.y)+side*wing)*iSizes.z+scribe.x;
  if(detail==9)section.x+=side*.064;
}
bool drum=((int(max(.0,-iBase.z)+.5)>>8)&63)>=4;
float run=((fitFlags>>5)&31)==2?rebate(drum?iSizes.w:iSizes.z):.0;
float fraction=drum?1.-(section.y-iFace.z)/iSizes.w:.5+section.x/iSizes.z;
bool facePlate=detail==0||detail==11||detail==1&&position.z>.1;
section.z+=run*(facePlate?1.:fraction);
vec3 anchor=iAnchor.xyz;
vec3 displacement=bayRight*section.x+bayUp*section.y+bayOut*section.z;
vec3 transformed=anchor+displacement;
`;

export const profileVertex=/* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
${joineryAttributes}
varying vec3 vP;
varying vec3 vOffset;
flat varying vec4 vAxes;
flat varying vec3 vN;
flat varying vec4 vBase;
flat varying vec4 vMode;
flat varying vec4 vOpening;
flat varying vec4 vBody;
void main(){
  ${setting}
  vP=transformed;
  vOffset=vec3(section.xy,position.z);
  vAxes=iAxes;
  vec2 slope=(drum?vec2(.0,-run/iSizes.w):vec2(run/iSizes.z,.0));
  vec2 tangent=facePlate?normal.xy:normal.xy-slope*normal.z;
  vN=bayRight*tangent.x+bayUp*tangent.y+bayOut*normal.z;
  vBase=iBase;
  vMode=vec4(trim.w,iFace.w,iAnchor.w,iBody.w);
  vOpening=vec4(iSizes.zw,iFace.z,iSizes.y);
  vBody=vec4(iBody.rgb,iSizes.x);
  vec3 delta=(anchor-cameraPosition)+displacement;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*delta,1.);
  #include <logdepthbuf_vertex>
}
`;

export function profileDepth(){
  const depth=new T.MeshDepthMaterial();
  depth.side=T.FrontSide;
  depth.customProgramCacheKey=()=> 'housing-sections-v3';
  depth.onBeforeCompile=s=>{
    s.vertexShader=joineryAttributes+s.vertexShader.replace('#include <begin_vertex>',setting);
  };
  return depth;
}

