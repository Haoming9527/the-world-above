// A small number of streams carry the public works. Geometry is metric in
// the working tangent frame. Distant patches are curved before they leave
// the builder. No individual scene nodes are kept for the small fittings.
import * as T from 'three';
import {X,Y,Z,R,C,TAU,mix,clamp,toXYZ,toSHZ,groundQuat,wrap} from '../base/space.js';
import {group} from '../base/form.js';
const north=new T.Vector3(0,0,-1);
const V=new T.Vector3(),W=new T.Vector3(),D=new T.Vector3(),Q=new T.Quaternion(),Q1=new T.Quaternion();
const B=new T.Matrix4(),M=new T.Matrix4(),E=new T.Euler(0,0,0,'YXZ');
const one=new T.Vector3(1,1,1);
const dark=new T.Color(),tint=new T.Color();

export class Frame {
  constructor(s=0,h=0,z=0,angle=0){
    this.p=toXYZ(s,h,z);
    this.q=groundQuat(s).multiply(Q.setFromAxisAngle(Y,angle));
    this.a=angle;
    this.mat=new T.Matrix4().compose(this.p,this.q,one);
  }
  static matrix(mat,angle){
    const frame=new Frame();
    frame.mat.copy(mat);frame.p.setFromMatrixPosition(mat);frame.q.setFromRotationMatrix(mat);frame.a=angle;
    return frame;
  }
  offset(x,y,z,yaw=0){
    B.makeRotationY(yaw).setPosition(x,y,z);
    return Frame.matrix(M.multiplyMatrices(this.mat,B),this.a+yaw);
  }
  point(x,y,z,p=new T.Vector3()){return p.set(x,y,z).applyMatrix4(this.mat)}
  intrinsic(x,y,z,p=new T.Vector3()){return toSHZ(this.point(x,y,z,V),p)}
  align(node){
    node.position.copy(this.p);node.quaternion.copy(this.q);return node;
  }
  place(node,x=0,y=0,z=0,angle=0){return this.offset(x,y,z,angle).align(node)}
}

const shapeID=new Map();
function surface(g,type,source,profile){
  const mat=source.clone();
  mat.color.set(0xffffff);
  mat.roughness=1;mat.metalness=1;
  const luminous=source.emissive?.getHex()!==0;
  if(!luminous)mat.emissiveIntensity=0;
  mat.name='Masonry · '+(source.userData?.surface||source.name||'paint');
  const key=type==='box'||type==='soil'?'box':type.startsWith('t')?'lathe':'face';
  mat.userData.inhabited=key==='face'&&!!source.userData.privateGlass;
  mat.customProgramCacheKey=()=> 'works-surface-3-'+key+(profile?'-stock':'');
  const uv=T.ShaderChunk.uv_vertex
    .replace('vec3( MAP_UV, 1 )','vec3( placeUV, 1 )')
    .replace('vec3( NORMALMAP_UV, 1 )','vec3( placeUV, 1 )')
    .replace('vec3( ROUGHNESSMAP_UV, 1 )','vec3( placeUV, 1 )');
  mat.onBeforeCompile=program=>{
    program.vertexShader='attribute vec4 panelFinish;varying vec2 layerFinish;\n'+program.vertexShader
      .replace('#include <uv_vertex>',`
        vec3 extents=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 metres=${key==='box'?'abs(normal.x)>.51?extents.zy:abs(normal.y)>.51?extents.xz:extents.xy':key==='lathe'?'vec2(3.141593*extents.x,extents.y)':'extents.xy'};
        vec2 placeUV=uv*metres;
        ${profile?`
          // On a Z rafter the grain follows U on the cheek, V on
          // the soffit. On an X header it follows U on both faces.
          bool exchange=panelFinish.w<0.;
          if(panelProfile.x>0.){
            bool alongZ=panelProfile.x>1.;
            float end=alongZ?normal.z:normal.x;
            if(abs(end)>.51)placeUV.x+=placeUV.y*end*(.24+.43*fract(panelFinish.x));
            exchange=alongZ==(abs(normal.x)>.51);
          }
          vec2 local=(uv-.5)*metres;
          workEdge=panelProfile.y>0.?vec4(local,.5*metres)/panelProfile.y:vec4(0.,0.,2.,2.);
          if(exchange){
            placeUV=placeUV.yx;
            workEdge=workEdge.yxwz;
          }
        `:'if(panelFinish.w<0.)placeUV=placeUV.yx;'}
        placeUV+=panelFinish.xy;
        layerFinish=vec2(panelFinish.z,abs(panelFinish.w));
        ${uv}
      `);
    program.fragmentShader='varying vec2 layerFinish;\n'+program.fragmentShader
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=layerFinish.x;')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=layerFinish.y;');
    if(profile){
      const edge='varying vec4 workEdge;\n';
      program.vertexShader='attribute vec2 panelProfile;'+edge+program.vertexShader;
      program.fragmentShader=edge+program.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          // Ease a few millimetres of each arris in the existing
          // normal-map basis. Filter the turn as it falls below a pixel.
          vec2 distanceToEdge=workEdge.zw-abs(workEdge.xy);
          vec2 footprint=fwidth(workEdge.xy);
          if(min(distanceToEdge.x,distanceToEdge.y)<1.){
            vec2 slope=sign(workEdge.xy)*(1.-smoothstep(vec2(.0),vec2(1.),distanceToEdge));
            slope/=max(footprint,vec2(1.));
            normal=normalize(normal+tbn[0]*slope.x+tbn[1]*slope.y);
          }
        #endif
      `);
    }
  };
  return mat;
}

const primitives=new Map();
function shell(type){
  let g=primitives.get(type);
  if(!g){
    if(type==='box')g=new T.BoxGeometry(1,1,1);
    // A planting surface uses the planar cap projection in both axes.
    // Its radius and depth are independent of the visible soil thickness.
    else if(type==='soil')g=new T.CylinderGeometry(.5,.5,1,48,1,false);
    else if(type==='face')g=new T.PlaneGeometry(1,1);
    // Rolled riser elbows have the same bend radius in plan and in
    // elevation. Share their tangent rings with 16-sided stock pipe.
    else if(type==='elbow')g=new T.TorusGeometry(1,.36,16,16,Math.PI*.5);
    else if(type[0]==='t'){
      const [segments,taper]=type.slice(1).split(':').map(Number);
      g=new T.CylinderGeometry(.5*taper,.5,1,segments,1,false);
    }else throw Error('Unknown profile '+type);
    g.clearGroups();primitives.set(type,g);
  }
  const copy=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(g.attributes))copy.setAttribute(name,attr);
  copy.setIndex(g.index);
  return copy;
}

// One stream can hold coloured render, oxidised copper, rubber and brushed
// trim when they share the same surface maps. Only draw near detail within
// resolving distance. Copies in a shadow view keep their own instance list.
export function works(app,{parent=app.scene,light=app.quay.light,name='Quayside',depth=true}={}){
  const root=group(parent,name);
  const groups=new Map(),stock=[];
  const ranges=[Infinity,1250,350,115,42];
  const parts=[];
  let quality=app.settings.tier,nParts=0;
  let frame=new Frame(),band=0,sub=0;
  function bucket(type,mat,level){
    const k=[type,mat.map?.id??0,mat.normalMap?.id??0,mat.roughnessMap?.id??0,
      mat.transparent||mat.userData.privateGlass?mat.id:0,mat.side,mat.emissive?.getHex()?mat.id:0,level].join('.');
    if(!groups.has(k))groups.set(k,{type,mat,level,matrix:[],color:[],paint:[],subsets:new Map()});
    return groups.get(k);
  }
  const a={
    group:root,parts,stock,
    set(origin){frame=origin;return a},
    origin(s=0,h=0,z=0,yaw=0){frame=new Frame(s,h,z,yaw);return a},
    at(x,y,z,angle=0){return frame.offset(x,y,z,angle)},
    get frame(){return frame},
    detail(l){band=l;return a},
    patch(i){sub=i;return a},
    item(type,mat,place,{level=band,tone=1,color=null,u=null,v=null,swap=false,grain=null,roundover=0}={}){
      const store=bucket(type,mat,level),m=place.elements;
      const i=store.color.length/3;
      if(!(store.subsets.has(sub)))store.subsets.set(sub,[]);
      store.subsets.get(sub).push(i);
      store.matrix.push(...m);
      tint.copy(mat.color);
      if(color!==null)tint.multiply(dark.set(color));
      store.color.push(tint.r*tone,tint.g*tone,tint.b*tone);
      const x=m[12],y=m[13],z=m[14];
      // Only the batches using a shaped finish receive the additional
      // stream. The profile belongs to the instance, like its stain.
      const axis=grain==='x'?1:grain==='z'?2:0;
      if((axis||roundover)&&!store.profile)store.profile=new Array(i*2).fill(0);
      store.profile?.push(axis,roundover);
      store.paint.push(u??(x*.713+y*.216)%4.83,v??(z*.268+y*.412)%3.79,mat.roughness,(swap?-1:1)*Math.max(.00001,mat.metalness));
      nParts++;
      return a;
    },
    box(mat,x,y,z,w,h,d,opt={}){
      if(Math.min(w,h,d)<=0)throw Error('Non-positive masonry dimension');
      if(opt.rot)Q.setFromEuler(E.set(...opt.rot,'YXZ'));
      else if(opt.quat)Q.copy(opt.quat);
      else Q.setFromAxisAngle(Y,opt.yaw||0);
      B.compose(V.set(x,y,z),Q,D.set(w,h,d));
      return a.item('box',mat,M.multiplyMatrices(frame.mat,B),opt);
    },
    post(mat,x,y,z,r,h,opt={}){
      if(opt.rot)Q.setFromEuler(E.set(...opt.rot,'YXZ'));
      else Q.setFromAxisAngle(Y,opt.yaw||0);
      B.compose(V.set(x,y,z),Q,D.set(2*r,h,2*r));
      return a.item('t'+(opt.seg||16)+':'+(opt.taper||1),mat,M.multiplyMatrices(frame.mat,B),opt);
    },
    peg(mat,start,end,r,opt={}){
      V.fromArray(start);W.fromArray(end);
      D.subVectors(W,V);const length=D.length();
      if(length<.0001)throw Error('Zero span');
      Q.setFromUnitVectors(Y,D.normalize());
      B.compose(V.lerp(W,.5),Q,D.set(2*r,length,2*r));
      return a.item('t'+(opt.seg||12)+':'+(opt.taper||1),mat,M.multiplyMatrices(frame.mat,B),opt);
    },
    pane(mat,x,y,z,w,h,yaw=0,opt={}){
      if(opt.rot)Q.setFromEuler(E.set(...opt.rot,'YXZ'));
      else Q.setFromAxisAngle(Y,yaw);
      B.compose(V.set(x,y,z),Q,D.set(w,h,1));
      return a.item('face',mat,M.multiplyMatrices(frame.mat,B),opt);
    },
    block(x,y,z,w,h,d,yaw=0,condition=null){
      const p=frame.intrinsic(x,y,z);
      app.barriers.box(p.x,p.z,w,d,p.y-h/2,p.y+h/2,frame.a+yaw,condition);return a;
    },
    solidPost(x,y,z,r,h){
      const p=frame.intrinsic(x,y,z);
      app.barriers.post(p.x,p.z,r,p.y-h/2,p.y+h/2);return a;
    },
    get count(){return nParts}
  };
  function commit(){
    for(const kit of groups.values()){
      const {type,mat,level}=kit;
      const n=kit.color.length/3;
      const geometry=shell(type);
      const material=surface(geometry,type,mat,!!kit.profile);
      if(kit.profile)geometry.setAttribute('panelProfile',new T.InstancedBufferAttribute(new Float32Array(kit.profile),2));
      const mesh=new T.InstancedMesh(geometry,material,n);
      mesh.name=name+' · '+type+' × '+n;
      mesh.castShadow=!mat.transparent&&depth&&level<4;
      mesh.receiveShadow=depth;
      mesh.matrixAutoUpdate=false;
      mesh.instanceMatrix.array.set(kit.matrix);
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(kit.color),3);
      const finish=new T.InstancedBufferAttribute(new Float32Array(kit.paint),4);
      geometry.setAttribute('panelFinish',finish);
      mesh.computeBoundingBox();mesh.computeBoundingSphere();
      if(mat.transparent)mesh.renderOrder=3;
      root.add(mesh);stock.push(mesh);
      if(depth&&!mat.transparent&&level<2&&app.shadows)app.shadows.add(mesh);
      const part={mesh,level,limit:ranges[level]};
      parts.push(part);
    }
    light?.decorate(root);groups.clear();
    return a;
  }
  function update(camera){
    const eye=camera.position;
    const scale=[.51,.72,1,1.43][quality];
    for(const {mesh,level,limit} of parts){
      if(!level)continue;
      mesh.visible=mesh.boundingBox.distanceToPoint(eye)<scale*limit;
    }
    for(const item of stock){
      if(item.isInstancedMesh&&item.visible&&!item.material.transparent&&depth)
        item.castShadow=item.boundingBox.distanceToPoint(eye)<33;
    }
  }
  return Object.assign(a,{commit,update,setQuality(n){quality=n}});
}
