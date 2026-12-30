import * as T from 'three'
import {bend,placeOnRim,rng,WATER,mod,toXYZ} from '../base/space.js'
import {avenue} from './park/trees.js'

// Local vertex batches. Only mobile objects and repeated viaduct bays need
// independent transforms. Rim bending happens once for all stationary geometry.
const steel=0x435258,cream=0xe1dbca,glass=0x254454,saffron=0xe79739,oak=0xab7953
const unit=new T.BoxGeometry()
function batch(){
  const pos=[],rgb=[],tri=[],c=new T.Color()
  function vertex(x,y,z,tint){
    pos.push(x,y,z)
    c.setHex(tint)
    rgb.push(c.r,c.g,c.b)
  }
  function box(x,y,z,w,h,d,tint,roll=0){
    const {position:p}=unit.attributes,k=pos.length/3
    const a=Math.cos(roll),b=Math.sin(roll)
    for(let i=0;i<p.count;i++){
      const dx=w*p.getX(i),dy=d*p.getZ(i)
      vertex(x+dx*a-dy*b,y+h*p.getY(i),z+dx*b+dy*a,tint)
    }
    for(const i of unit.index.array)tri.push(i+k)
  }
  // Longitudinal hull sections at x, height, half breadth and half depth.
  function loft(z,rows,tint){
    const k=pos.length/3
    for(let i=0;i<rows.length;i++){
      const [x,y,d,h]=rows[i]
      for(let j=0;j<12;j++){
        const a=Math.PI*(j+.5)/6
        const rounded=v=>Math.sign(v)*Math.pow(Math.abs(v),.58)
        vertex(x,y+h*rounded(Math.cos(a)),z+d*rounded(Math.sin(a)),tint)
        if(i){
          const p=k+12*i+j,q=k+12*i+(j+1)%12
          tri.push(p-12,q-12,p,p,q-12,q)
        }
      }
    }
    const end=k+12*(rows.length-1)
    for(let i=1;i<11;i++)tri.push(k,k+i+1,k+i,end,end+i,end+i+1)
  }
  function mesh(curve=false){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(tri)
    g.computeVertexNormals()
    if(curve)bend(g)
    return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.12}))
  }
  return {box,loft,mesh}
}

function causeway(app,shade){
  const bay=batch(),b=bay.box
  b(0,6.16,0,24.01,1.11,4.26,0x958f84)
  b(0,6.77,0,24.01,.38,7.25,0xbcb3a1)
  b(0,3,0,1.46,6.1,1.98,0xa7a091)
  b(0,.4,0,1.77,.82,2.25,steel)
  for(const side of [-1,1]){
    b(0,7,side*3.53,24,.48,.19,cream)
    b(0,7.29,side*3.53,24,.138,.195,saffron)
    b(0,5.62,side*1.46,1.71,.88,1.33,0x918c80)
    b(0,6.34,side*2.24,24,.23,.23,steel)
    for(let offset of [-.76,.76])b(0,7.06,side*(1.74+offset),24,.2,.145,steel)
    for(let x=-11.5;x<12;x++)b(x,7,side*1.74,.24,.105,2.12,0x7f776b)
  }
  const proto=bay.mesh(true),bridge=new T.InstancedMesh(proto.geometry,proto.material,25)
  const p=new T.Object3D()
  for(let j=-12;j<=12;j++){
    const x=j*24+12
    placeOnRim(p,x,0,-65)
    p.updateMatrix()
    bridge.setMatrixAt(j+12,p.matrix)
    app.barriers.box(x,-65,1.77,2.25)
    shade(x,-65,3.27,3.68,.86)
    shade(x,-65,18,7,.44)
    shade(x+12,-65,18,7,.39)
  }
  bounce(bridge,app)
  app.scene.add(bridge)
}

function train(){
  const cars=batch(),b=cars.box
  for(let i=-2;i<=2;i++){
    const x=i*12
    cars.loft(0,[[-5.97,1.41,1.21,1.15],[-5.64,1.45,1.48,1.35],
      [5.64,1.45,1.48,1.35],[5.97,1.41,1.21,1.15]].map(([s,...r])=>[x+s,...r]),cream)
    b(x,.25,0,11.79,.42,1.92,steel)
    b(x,2.86,0,8.7,.14,1.51,steel)
    for(const side of [-1,1]){
      b(x,.84,side*1.425,11.38,.32,.088,saffron)
      for(let pane=-4;pane<=4;pane++){
        b(x+pane*1.23,1.74,side*1.434,1.145,1.23,.077,glass)
        if(Math.abs(pane)===3)b(x+pane*1.23,1.29,side*1.47,.044,2.29,.041,steel)
      }
      if(i*side===2){
        const rows=[[5.66,1.38,1.466,1.31],[7.46,1.1,1.34,1.11],[8.25,.91,.95,.78],[8.56,.8,.34,.4]]
          .map(([s,...rest])=>[x+side*s,...rest])
        cars.loft(0,side===1?rows:rows.reverse(),glass)
        b(x+side*7,.67,0,2.25,.35,2.71,saffron)
      }
    }
  }
  return cars.mesh(true)
}

function ferry(roof){
  const vessel=batch(),b=vessel.box
  vessel.loft(0,[[-6,.15,1.32,.65],[-4,.15,1.86,.75],[3.6,.21,1.86,.79],[5.7,.51,1.16,.68],[6.73,.76,.14,.56]],cream)
  vessel.loft(0,[[-4,1.53,1.22,.72],[-3.6,1.58,1.45,.87],[2.74,1.58,1.45,.87],[3.64,1.39,1.26,.6]],glass)
  b(-.56,2.39,0,6.58,.18,3.04,roof)
  b(.86,2.6,0,1.03,.32,.62,cream)
  b(.86,3.18,0,.085,1.15,.085,steel)
  for(let side of [-1,1]){
    for(let x=-3.2;x<3;x+=1.04)b(x,1.6,side*1.417,.086,1.48,.075,cream)
    b(-.17,.467,side*1.795,8.13,.135,.091,roof)
  }
  const boat=vessel.mesh()
  const wake=batch()
  for(let side of [-1,1])for(let j=0;j<3;j++){
    wake.box(-7-j,.045,side*(3+j*.53),16,.013,.135+j*.1,0xc7ebe2,-side*.254)
  }
  const foam=wake.mesh()
  foam.material.transparent=true
  foam.material.opacity=.42
  foam.material.depthWrite=false
  boat.add(foam)
  return boat
}

// The local lighting rig has a small apartment-shaped hemisphere fill.
// The uncovered pier and transit spine also see the illuminated lining.
function bounce(mesh,app){
  const m=mesh.material
  m.onBeforeCompile=shader=>{
    shader.uniforms.skyBounce=app.rig.uniforms.uSkylight
    shader.fragmentShader='uniform vec3 skyBounce;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*skyBounce*.56;
      #include <opaque_fragment>
    `)
  }
}

function jetty(app,shade){
  const dock=batch(),b=dock.box,rand=rng(706)
  b(0,-.174,-134,7.42,.46,31,steel)
  for(let i=0;i<155;i++)b(0,.093,-118.6-i*.2,7.42,.084,.193,[0x876348,0x906950,0x82604a,0x936c54][Math.floor(rand(0,4))])
  for(let side of [-1,1]){
    for(let j=0;j<16;j++){
      const z=-119-2*j
      b(side*3.55,.66,z,.086,1.1,.086,steel)
      if(j%3===0)b(side*3.22,-2.25,z,.34,4.49,.34,steel)
    }
    for(const h of [.45,.8,1.21])b(side*3.55,h,-134,h>1?.13:.04,h>1?.09:.04,30.21,h>1?oak:steel)
    app.barriers.box(side*3.55,-134,.1,30.22)
    for(let z of [-127,-139,-146]){
      const x=2.76*side
      for(let s of [-1,1])b(x,.36,z+s*.79,.58,.43,.1,steel)
      for(let j=-2;j<=2;j++)b(x+j*.11,.588,z,.098,.072,2.02,oak)
      for(let h of [.747,.904,1.061])b(x+.267*side,h,z,.083,.139,2.02,oak)
      app.barriers.box(x,z,.61,2.04)
      shade(x,z,.74,1.76,.48,.151)
      app.actions?.add({id:'pier-seat-'+side+'-'+z,point:toXYZ(x,.76,z),radius:.64,reach:2.1,fixed:true,
        label:'Watch the ferries',inspect:{eye:toXYZ(x,1.41,z),target:toXYZ(-side*13,1,-184),
        turn:1.55,lean:.42,vertical:60,horizontal:78,back:'Stand up'}})
    }
    for(let x=14;x<215;x+=23){
      b(side*x,2.02,-112,.092,4.02,.092,steel)
      b(side*x,4.012,-112,.38,.18,.38,steel)
      b(side*x,3.77,-112,.211,.3,.211,cream)
      app.barriers.post(side*x,-112,.081)
      shade(side*x,-112,.42,.42,.59)
    }
  }
  for(const h of [.45,.8,1.21])b(0,h,-149,7.17,h>1?.09:.045,h>1?.13:.045,h>1?oak:steel)
  for(let x of [-1.18,1.18])b(x,.66,-149,.086,1.1,.086,steel)
  app.barriers.box(0,-149,7.2,.13)
  const pier=dock.mesh(true)
  const pos=pier.geometry.attributes.position
  const uv=new Float32Array(2*pos.count)
  // Use the shared interior oak plate in metres, with a different section
  // sawn from the stock for each board and bench.
  for(let i=0;i<pos.count;i++){
    uv[i*2]=pos.getX(i)+Math.floor(i/24)*.378
    uv[i*2+1]=pos.getZ(i)+pos.getY(i)
  }
  pier.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
  const oakMap=app.depot.surface('oak').map
  pier.material.map=oakMap
  pier.material.color.setRGB(2.02,3.01,5.48)
  pier.castShadow=pier.receiveShadow=true
  bounce(pier,app)
  app.scene.add(pier)
  const on=(x,z)=>Math.abs(x)<=3.71&&z< -118.5&&z>=-149.5
  app.world.places.unshift({
    support(p,y){
      if(!on(p.x,p.z)||Math.abs(.135-y)>.164)return false
      p.y=.135
      return true
    },
    floor(x,z,y){if(on(x,z)&&y>=.135)return {h:.135}},
    describe(p){if(on(p.x,p.z))return {zone:'street',title:'Aster pier',surface:'wood'}}
  })
}

export async function buildPark(app){
  const ss=[],cc=[],ii=[]
  function shade(x,z,w,d,a,y=.15){
    const n=ss.length/3
    ss.push(x,y,z)
    cc.push(.014,.012,.018,a)
    for(let i=0;i<12;i++){
      const phase=i*Math.PI/6
      ss.push(x+w*Math.cos(phase),y,z+d*Math.sin(phase))
      cc.push(.014,.012,.018,0)
      ii.push(n,n+1+(i+1)%12,n+1+i)
    }
  }
  causeway(app,shade)
  jetty(app,shade)
  const grove=await avenue(app,shade)
  const occlusion=new T.BufferGeometry()
  occlusion.setAttribute('position',new T.Float32BufferAttribute(ss,3))
  occlusion.setAttribute('color',new T.Float32BufferAttribute(cc,4))
  occlusion.setIndex(ii)
  app.scene.add(new T.Mesh(bend(occlusion),new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})))
  const east=train()
  const moving=[[east,-63.26,16,-65],[east.clone(),-66.74,-19,207],
    [ferry(0xbb5935),-172,-4.1,33],[ferry(0x148a8e),-227,6.71,-124],[ferry(0xe29d3e),-267,-8.21,174]]
  for(const [vehicle] of moving)bounce(vehicle,app)
  app.scene.add(...moving.map(m=>m[0]))
  return {update(camera){
    grove(camera)
    const t=app.time.elapsed
    for(const [mesh,z,v,start] of moving){
      const boat=z< -120
      const x=mod(start+v*t+266,532)-266
      placeOnRim(mesh,x,boat?WATER+.055*Math.sin(z+t*1.58):7.16,z,v<0?Math.PI:0)
      if(boat)mesh.rotateX(Math.sin(t*1.2+z)*.021)
    }
  }}
}
