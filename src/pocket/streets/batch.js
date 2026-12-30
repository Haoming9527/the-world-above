import * as T from 'three';
import {groundQuat,toXYZ,rng} from '../../base/space.js';

function canvas(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'));
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

// Reuse one two-storey sheet of actual sill, blind, mullion and glazing
// proportions. The projecting slab edges and end screens are separate solids.
function sash(g){
  const random=rng(8231);
  g.fillStyle='#aaa091';g.fillRect(0,0,512,256);
  for(let y=0;y<256;y+=128)for(let x=0;x<512;x+=64){
    g.fillStyle='#383833';g.fillRect(x+2,y+2,60,112);
    const grad=g.createLinearGradient(0,y,0,y+110);
    grad.addColorStop(0,'#374246');grad.addColorStop(.35,'#749097');grad.addColorStop(1,'#32413f');
    g.fillStyle=grad;g.fillRect(x+4,y+6,56,104);
    if(random()<.59){
      const h=random(19,98);
      g.fillStyle=random()<.5?'#918978':'#cbc0ae';g.fillRect(x+4,y+6,56,h);
      g.fillStyle='rgba(51,41,30,.26)';
      for(let j=8;j<h+6;j+=3)g.fillRect(x+4,y+j,56,1);
    }
    g.fillStyle='#323432';g.fillRect(x+31,y+4,2,106);g.fillRect(x,y+79,64,3);
    g.fillStyle='#e6dfcb';g.fillRect(x,y+113,64,3);
    g.fillStyle='#72695d';g.fillRect(x,y+125,64,3);
    const shade=g.createLinearGradient(0,y,0,y+50);
    shade.addColorStop(0,'rgba(0,0,0,.77)');shade.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=shade;g.fillRect(x,y,64,50);
  }
}

// Scale texture UVs in metres, independent of the instance's local frame.
function metric(m){
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 face=vec2(abs(normal.x)>.5?span.z:span.x,abs(normal.y)>.5?span.z:span.y);
      vec2 runningUV=uv*face;
      #define uv runningUV
      #include <uv_vertex>
      #undef uv
    `);
  };
  return m;
}

export function stock(app){
  const root=new T.Group();
  root.name='Tamarind • street and residential courts';app.scene.add(root);
  const box=new T.BoxGeometry(),pole=new T.CylinderGeometry(.5,.5,1,12),plane=new T.PlaneGeometry();
  plane.rotateX(-Math.PI/2);
  const windows=canvas(512,256,sash);
  windows.wrapS=windows.wrapT=T.RepeatWrapping;
  windows.repeat.set(1/13.6,1/6.72);
  const contact=canvas(128,128,g=>{
    for(let i=0;i<24;i++){
      g.fillStyle='rgba(15,10,7,.041)';g.fillRect(i+1,i+1,126-2*i,126-2*i);
    }
  });
  const slate=app.depot.surface('terrazzo',{roughness:.94,normalScale:.55,vertexColors:true});
  const mats={
    stone:metric(app.depot.surface('concrete',{normalScale:.6})),
    wood:metric(app.depot.surface('oak',{normalScale:.6})),
    sash:metric(new T.MeshStandardMaterial({map:windows,roughness:.39,metalness:.19})),
    metal:new T.MeshStandardMaterial({roughness:.48,metalness:.32}),
    glass:new T.MeshStandardMaterial({roughness:.22,metalness:.36}),
    lamp:new T.MeshStandardMaterial({emissive:0xffcd8f,emissiveIntensity:.1}),
    shade:new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false,toneMapped:false})
  };
  const buckets=new Map(),close=[];
  const pos=new T.Vector3(),q=new T.Quaternion(),twist=new T.Quaternion(),scale=new T.Vector3();
  const xaxis=new T.Vector3(1,0,0);
  let pin=0,sector='home';
  function base(x=0,key='home'){pin=x;sector=key}
  // Pin each building to a single tangent plane at the surveyed entrance.
  function add(finish,tint,x,y,z,w,h,d,tilt=0,geom=box){
    const key=sector+'/'+finish+'/'+geom.id;
    let bin=buckets.get(key);
    if(!bin){bin={geom,mat:mats[finish],data:[]};buckets.set(key,bin)}
    groundQuat(pin,q);pos.set(x-pin,y,0).applyQuaternion(q);
    toXYZ(pin,0,z,scale);pos.add(scale);
    if(tilt)q.multiply(twist.setFromAxisAngle(xaxis,tilt));
    const matrix=new T.Matrix4().compose(pos,q,scale.set(w,h,d));
    bin.data.push({matrix,tint});
  }
  const post=(mat,c,x,y,z,r,h)=>add(mat,c,x,y,z,r*2,h,r*2,0,pole);
  function shade(x,z,w,d,height=.157){
    const saved=pin;pin=x;
    add('shade',0xffffff,x,height,z,w,1,d,0,plane);pin=saved;
  }
  function finish(){
    const color=new T.Color();
    for(const [key,{mat,geom,data}] of buckets){
      const mesh=new T.InstancedMesh(geom,mat,data.length);
      for(let i=0;i<data.length;i++){
        const {matrix,tint}=data[i];
        mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(tint));
      }
      mesh.name=key;mesh.receiveShadow=mat!==mats.shade;
      mesh.castShadow=mesh.receiveShadow&&mat!==mats.glass&&mat!==mats.lamp;
      mesh.computeBoundingSphere();
      root.add(mesh);
      if(key.startsWith('detail/'))close.push(mesh);
    }
    buckets.clear();
    return {update(camera){
      const p=camera.position;
      const near=p.y<39&&p.x*p.x+(p.z+10)**2<74**2;
      for(const o of close)o.visible=near;
      mats.lamp.emissiveIntensity=.14+(app.rig?.uniforms?.uNight.value??0)*2.8;
    }};
  }
  return {add,post,shade,base,root,finish,slate,canvas};
}
