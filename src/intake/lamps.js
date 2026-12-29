import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {TAU,OMEGA,upAt} from '../base/space.js';
import {S,here,pi,half,signs,origin} from './works.js';

function opal(k){
  const p=k.p;
  const post=(m,y0,y1,r,taper=1,seg=16)=>k.rod(m,[0,y0,0],[0,y1,0],r,{taper,seg});
  post(p.green2,-.261,-.214,.084,1.8);
  post(p.brass,-.229,-.193,.164);
  post(p.lamp,-.198,.162,.137,1.201);
  post(p.green,.163,.211,.192);
  post(p.brass,.212,.235,.202);
  post(p.green2,.231,.337,.217,.414);
  post(p.green,.331,.396,.086,.88);
  k.detail(2,()=>{
    for(let j=0;j<6;j++){
      const a=j*TAU/6,x=Math.cos(a),z=Math.sin(a);
      k.rod(p.bronze,[x*.141,-.218,z*.141],[x*.17,.183,z*.17],.009,{seg:5,open:true});
    }
    post(p.bronze,-.281,-.254,.047);
    post(p.brass,.368,.419,.055);
    for(const y of [-.093,.085])k.ring(p.bronze,0,y,0,.147+y*.071,.006,{rot:[half,0,0],seg:16,cross:4});
  });
}

export function bracket(k,x,y,z,yaw=0){
  k.frame(x,y,z,yaw,()=>{
    const p=k.p;
    k.box(p.green2,0,.183,.021,.17,.791,.089);
    k.rod(p.green,[0,.476,.012],[0,.476,-.571],.041,{seg:10});
    k.rod(p.brass,[0,.468,-.481],[0,.329,-.481],.039);
    k.tube(p.green2,[[0,-.111,0],[0,.182,-.087],[0,.36,-.203],[0,.457,-.419]],.024,{seg:6,segs:8});
    k.frame(0,0,-.481,0,()=>opal(k));
  });
}

export function lighting(k){
  const p=k.p;
  k.detail(1,()=>{
    for(const s of signs){
      for(const z of [-8,8]){
        const x=s*9.44;
        k.rod(p.bronze,[x,4.312,z],[x,7.239,z],.022,{seg:9});
        k.rod(p.green,[x,6.961,z],[x,7.213,z],.067,{seg:12,taper:2.32});
        k.frame(x,3.958,z,0,()=>opal(k));
      }
      for(const z of [-4,4]){
        bracket(k,s*4.638,2.294,z,s*half);
        // Uplight trough on the impost. The opal diffuser is kept clear
        // of the adjacent web, rebounding light from the stone soffit.
        const x=s*4.374;
        k.box(p.green2,x,3.218,z,.225,.118,.636);
        k.box(p.lamp,x,3.284,z,.202,.022,.592);
      }
      // Narrow reflectors carried on the four existing hangers wash
      // both faces of the brass governor without lighting the whole vault.
      const y=5.794,z=.674*s;
      for(const a of signs)k.box(p.green2,1.073*a,y,.495*s,.039,.043,.396);
      k.box(p.green2,0,y,z,2.218,.048,.151);
      k.box(p.lamp,0,y-.031,z,1.961,.019,.094,{faces:32});
      k.box(p.bronze,0,y-.04,z+s*.068,2.222,.099,.022);
      for(const a of signs){
        bracket(k,s*5.22,3.23,a*13.016,a<0?0:pi);
        bracket(k,s*14.669,3.114,a*4,-s*half);
      }
    }
  });
}

const axle=4.112;
export function timepiece(k){
  const p=k.p;
  // 6th Works, the speed chronometer. Park the axle on the habitat axis
  // direction. One hand turns each local spin period. The frame, weights
  // and bearings hang from the ribs, leaving the light well unobstructed.
  k.detail(1,()=>{
    k.ring(p.green2,0,axle,0,1.376,.104,{seg:72,cross:11});
    for(const s of signs){
      k.ring(p.brass,0,axle,.091*s,1.366,.027,{seg:64});
      k.ring(p.bronze,0,axle,.033*s,1.484,.028,{seg:64});
      k.rod(p.green,[s*1.401,axle,0],[s*.071,axle,0],.036);
      k.rod(p.green2,[0,axle+s*1.411,0],[0,axle,0],.031);
      for(const side of signs){
        const a=[s*.868,axle+1.063,side*.076],b=[s*1.493,7.075,side*.888];
        k.rod(p.bronze,a,b,.029,{seg:9});
        k.rod(p.brass,[b[0],6.962,b[2]],b,.095,{seg:12,taper:1.297});
        k.orb(p.green2,...a,.094,{seg:10,rows:6});
      }
      k.rod(p.green,[s*.916,axle-.919,0],[s*.133,axle-.137,0],.019);
      k.rod(p.green,[s*.916,axle+.919,0],[s*.133,axle+.137,0],.019);
    }
    k.rod(p.bronze,[0,axle,-.176],[0,axle,.182],.217,{seg:32});
    k.rod(p.brass,[0,axle,-.227],[0,axle,.236],.138,{seg:28});
    for(let j=0;j<60;j++){
      const t=TAU*j/60,a=Math.sin(t),b=Math.cos(t),major=j%5===0;
      const r=major?1.139:1.221;
      k.rod(major?p.lustre:p.brass,[1.297*a,axle+1.297*b,0],[r*a,axle+r*b,0],major?.022:.012,{seg:6});
    }
    k.ring(p.brass,0,axle,0,1.229,.016,{seg:64,cross:5});
    k.rod(p.bronze,[0,axle-1.412,0],[0,axle-1.644,0],.051);
    k.orb(p.brass,0,axle-1.664,0,[.108,.126,.108],{seg:18,rows:9});
  });
  k.shot('clock',0,0,-8.275,0,axle,0);
}

function hands(){
  const material=new T.MeshStandardMaterial({name:'Governor • counterbalanced arm',vertexColors:true,roughness:.312,metalness:.653});
  const parts=[];
  function add(g,pos,c,rot=0){
    const tint=new T.Color(c);
    const rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(g.rotateZ(rot).translate(...pos));
  }
  for(const s of signs){
    add(new T.CylinderGeometry(.018,.043,1.681,9),[0,.343,.229*s],0xd09848);
    add(new T.CylinderGeometry(.058,.058,.128,24).rotateX(half),[0,0,.299*s],0xeebc73);
    add(new T.SphereGeometry(.102,24,14),[0,1.082,.229*s],0xf3c986);
    add(new T.TorusGeometry(.116,.011,7,32),[0,1.082,.229*s],0x67431f);
    add(new T.CylinderGeometry(.147,.147,.097,24).rotateX(half),[0,-.443,.229*s],0x994422);
    add(new T.TorusGeometry(.116,.021,7,32),[0,-.443,.277*s],0xd6af6f);
  }
  const geometry=mergeGeometries(parts);
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Governor • one turn every 101.52 seconds';
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

export function governor(k){
  const rotor=hands(),frame=origin(0,axle);
  frame.align(rotor);k.out.add(rotor);
  const pos=here(0,1.062,-6.964);
  k.app.actions.add({id:'rim-clock',label:'Watch the spin clock',point:pos,radius:.221,reach:2.02,
    enabled:({p})=>p.z<pos.z,
    inspect:{eye:here(0,1.644,-7.645),target:here(0,axle,0),vertical:30,horizontal:32,turn:.548,back:'Step back',up:upAt(S)}});
  return function update(near){
    rotor.visible=near;
    if(near){
      rotor.quaternion.copy(frame.q);
      rotor.rotateZ(.51+OMEGA*k.app.time.elapsed);
    }
  };
}
