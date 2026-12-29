import * as T from 'three'
import {add,box,luminary,material,quad} from '../base/form.js'
import {folio,notices} from './folio.js'
import {pocket,size} from './pocket.js'

export const PI=Math.PI,TAU=PI*2,flat=[-PI/2,0,0],V=(...v)=>new T.Vector3(...v)
export const sides=[-1,1]
export function palette({surface,field,loader,compact},m){
  function printed(file,label,albedo){
    const folder=compact&&file!=='notices'?'/archive/compact/':'/archive/'
    const map=loader.load(folder+file+'.webp')
    map.name=label
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=compact?4:8
    const mat=material(0xffffff,.728,0,{map,name:label})
    mat.userData.albedo=albedo
    return mat
  }
  // The old pump room is painted. Only wear rings and fittings are bare metal.
  function paint(tint){
    const p=surface('steel',{metalness:.137,color:tint,roughness:.951,normalScale:.34})
    p.name='Stove enamel'
    return p
  }
  function light(name,temperature,face,power,day){
    const l=luminary(temperature,face,0xf1e3be)
    l.name=name
    l.userData={bakePower:power,lantern:day}
    return l
  }
  const paper=printed('folio','Quay lithographs',[.518,.446,.315])
  const plate=paper.clone()
  plate.name='Illuminated drum'
  const notice=printed('notices','Entrance plates',[.218,.171,.09])
  notice.roughness=.464
  notice.metalness=.244
  const binding=printed('bindings','Reading copies',[.201,.136,.084])
  const flags=field('limestone',{color:0xe2deca,normalScale:.694})
  const maple=loader.load('/archive/maple.webp')
  maple.colorSpace=T.SRGBColorSpace
  maple.anisotropy=compact?2:4
  const leaves=material(0xffffff,.557,0,{name:'April maple',vertexColors:true,side:T.DoubleSide,map:maple,alphaTest:.411})
  leaves.userData.albedo=[.417,.551,.286]
  const globe=light('Hall opal',0xffd2a3,2.83,11.3,.38)
  const opal=new Uint8Array(64*4)
  for(let i=0;i<64;i++){
    const v=i/63
    const level=226-136*v**4+25*Math.sin(v*PI)
    opal.set([level,level,level,255],i*4)
  }
  const emission=new T.DataTexture(opal,1,64)
  emission.magFilter=emission.minFilter=T.LinearFilter
  emission.needsUpdate=true
  globe.emissiveMap=emission
  return {...m,paper,binding,plate,flags,globe,notice,compact,
    brick:field('brick',{color:0xe5cabc,normalScale:.931}),
    arch:field('brick',{color:0xffcbac,normalScale:.875}),
    stone:surface('concrete',{color:0xffefd4,normalScale:.541}),
    board:surface('floor',{color:0xbba694}),
    iron:paint(0x335944),lamp:paint(0x3c6b57),
    charcoal:material(0x282a26,.487,.195,{name:'Black iron'}),
    pigment:material(0xffffff,.712,.00,{vertexColors:true,name:'Painted paper and cloth'}),
    liquor:material(0xffffff,.061,.032,{name:"Poured tea",vertexColors:true}),
    glass:material(0xe6e1c5,.163,.17,{name:'Slipware'}),
    grain:surface('linen',{vertexColors:true}),
    tube:light('Cabinet ribbons',0xffe5c8,2.5,9.16,1),
    reader:light('Reading lamps',0xffd1a1,3.10,28,.76),
    ribbon:light('Stacks',0xffcb8f,1.82,13.1,.63),
    rind:surface('concrete',{vertexColors:true,normalScale:.78}),
    leaves,
    mat:surface('weave',{color:new T.Color(1.037,.772,.548)})}
}

export function tint(o,hex){
  const g=o.geometry??o,c=new T.Color(),n=g.attributes.position.count
  const a=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    c.set(typeof hex==='function'?hex(i,g.attributes.position):hex)
    c.toArray(a,i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(a,3))
  return o
}

export function patch(nx,ny,fn,flip=false){
  const p=[],uv=[],ix=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const [x,y,z,s,t]=fn(i/nx,j/ny,i,j)
    p.push(x,y,z);uv.push(s??i/nx,t??j/ny)
    if(!i||!j)continue
    const d=j*(nx+1)+i,b=d-nx-1,c=d-1,a=b-1
    if(flip)ix.push(a,c,b,c,d,b)
    else ix.push(a,b,c,b,d,c)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix);g.computeVertexNormals()
  return g
}

export function inkUV(id,u,v,compact=false){
  if(notices[id]){
    const [x,y,w,h]=notices[id]
    return [(x+w*u)/384,1-(y+(1-v)*h)/704]
  }
  if(compact){
    const [x,y,w,h]=pocket[id]
    return [(x+w*u)/size[0],1-(y+(1-v)*h)/size[1]]
  }
  const [x,y,w,h]=folio[id]
  return [(x+w*u)/2048,1-(y+(1-v)*h)/2048]
}
export function bindingUV(id,u,v){
  if(id<216)return [(4+284*(id%6)+276*u)/1704,1-(3+39*Math.floor(id/6)+33*(1-v))/2048]
  const n=id-216
  return [(4+213*(n%8)+205*u)/1704,1-(1407+30*Math.floor(n/8)+24*(1-v))/2048]
}
export function print(parent,m,id,p,size,rot){
  const isBook=Number.isInteger(id)
  const mat=isBook?m.binding:notices[id]?m.notice:m.paper
  const q=quad(parent,mat,p,size,rot,false,isBook?'Label '+id:id)
  const {uv}=q.geometry.attributes
  for(let i=0;i<uv.count;i++){
    const uv2=(isBook?bindingUV:inkUV)(id,uv.getX(i),uv.getY(i),m.compact)
    uv.setXY(i,...uv2)
  }
  return q
}
export function roundPrint(parent,m,id,p,r,steps=48){
  const g=patch(steps,3,(u,v)=>{
    const a=u*TAU,s=.0001+v*(r-.0001),x=Math.cos(a)*s,y=Math.sin(a)*s
    return [x,y,0,...inkUV(id,.5+x/(2*r),.5+y/(2*r),m.compact)]
  },true)
  g.userData.lmPlane=[2*r,2*r]
  return add(parent,g,m.paper,p,null,id)
}

export function border(root,m,id,x,y,z,w,h,frame=.025){
  openFace(box(root,m.fumed,[x,y,z+.009],[w,h,.018]))
  print(root,m,id,[x,y,z+.018],[w,h])
  for(const s of sides){
    box(root,m.dark,[x,y+s*(h+frame)/2,z+.016],[w+frame*2,frame,.032],.0016,{swap:'x'})
    box(root,m.dark,[x+s*(w+frame)/2,y,z+.016],[frame,h,.032],.0016)
  }
}

// Cut the front completely out of a box. Adjoining paper, cloth and metal
// panels then meet at a common edge. No backboard competes with a print at
// low depth precision or picks up a dark border from lightmap filtering.
export function openFace(mesh){
  const {index,attributes:{normal}}=mesh.geometry
  mesh.geometry.setIndex(Array.from(index.array).filter(i=>normal.getZ(i)<.99))
  return mesh
}
