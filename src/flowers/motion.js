import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {TAU,clamp,mix} from '../base/space.js'
import {pi,half,long,signs,frame,S,H} from './site.js'
import {enamel} from './plate.js'

const y0=3.732,y1=3.267,z0=-.743,z1=.729
const left=-2.637,right=3.042,shaftY=1.294

const wheelX=3.437,wheelZ=-.38
const endpoints=[[7.49,-3.49,0],[7.334,3.57,pi]]

// Hold each moving assembly in its own physical bearing frame, with the
// small metal and wood fittings merged by material before the first draw.
export function mechanism(name,roughness=.485,metalness=.414){
  const geos=[]
  function add(g,x,y,z,c,a=0){
    const color=new T.Color(c)
    const n=g.attributes.position.count
    const rgb=new Float32Array(n*3)
    for(let i=0;i<n;i++)color.toArray(rgb,i*3)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    geos.push(g.rotateZ(a).translate(x,y,z))
  }
  const done=()=>{
    const m=new T.MeshStandardMaterial({name,vertexColors:true,roughness,metalness})
    const g=mergeGeometries(geos)
    for(const p of geos)p.dispose()
    const obj=new T.Mesh(g,m)
    obj.name=name
    return obj
  }
  return {add,done}
}

function clocks(k){
  const b=mechanism('Minute and hour hands',.396,.394)
  const c=0x242e2a
  b.add(new T.CylinderGeometry(.016,.029,.716,7),0,.271,0,c)
  b.add(new T.SphereGeometry(.051,12,8),0,.456,0,c)
  b.add(new T.CylinderGeometry(.054,.054,.021,18).rotateX(half),0,0,0,0x73582c)
  const base=b.done()
  const hands=new T.InstancedMesh(base.geometry,base.material,8)
  hands.name='Clock hands • local solar time'
  hands.frustumCulled=false
  const sites=[]
  for(const sign of signs)for(const exterior of signs){
    const side=frame(sign*long,0,0,sign*half)
    sites.push(side.offset(0,6.426,exterior>0?.32:-.224,exterior>0?0:pi))
  }
  k.out.add(hands)
  const local=new T.Matrix4(),world=new T.Matrix4()
  let last=-1
  return function time(hour,near){
    hands.visible=near
    if(last===hour||!near)return
    const h=hour%12
    for(let i=0;i<sites.length;i++)for(let j=0;j<2;j++){
      local.makeScale(j?1:1.197,j?1:.716,1).setPosition(0,0,j*.017)
      local.premultiply(world.makeRotationZ(-TAU*(j?h%1:h/12)))
      hands.setMatrixAt(i*2+j,world.multiplyMatrices(sites[i].mat,local))
    }
    hands.instanceMatrix.needsUpdate=true
    last=hour
  }
}

export function carriage(k){
  const p=k.p
  for(let id=0;id<2;id++){
    k.frame(endpoints[id][0],0,endpoints[id][1],endpoints[id][2],()=>{
      const l=id===0?left:-2.355,r=id===0?right:2.863
      for(const x of [l,r]){
        k.board(p.green,x,3.448,-.551,.052,.558,.051)
        k.rail(p.pine,x,y0,z0,y1,z1,.064,.079)
        k.rail(p.green,x,3.019,-.551,y0,z0,.044,.057)
        k.rail(p.green,x,3.147,-.551,y1,z1,.035,.043)
        k.rod(p.bell,[x-.061,y0+.037,z0],[x+.061,y0+.037,z0],.073,{seg:10,rows:1})
      }
      k.rod(p.oak,[l,y0+.037,z0],[r,y0+.037,z0],.056,{seg:12,rows:1})
      if(id!==0)return
      k.board(p.pine,right+.013,2.497,wheelZ,.073,2.531,.081)
      k.board(p.teal,right+.013,1.324,-.464,.056,.081,.21)
      k.rod(p.green,[right,shaftY,wheelZ],[wheelX-.021,shaftY,wheelZ],.048,{seg:14,rows:1})
      k.rod(p.bell,[right,shaftY,wheelZ],[right+.099,shaftY,wheelZ],.132,{seg:22,rows:1})
      for(const s of signs){
        k.rod(p.iron,[right+.062,shaftY,wheelZ+s*.112],[right+.062,y0+.015,z0+s*.122],
          .006,{seg:6,open:true,rows:1})
      }
      k.rod(p.green,[right+.055,y0+.033,z0],[right+.077,y0+.033,z0],.119,{seg:18,rows:1})
      k.frame(right+.099,0,wheelZ,half,()=>enamel(k,'shade',0,1.758,.007,.376,.143,p.bell))
      k.block(3.204,-.431,.744,.509,-.185,2.02)
      k.shot('wheel',4.436,0,-.199,3.414,1.324,-.397)
      k.shot('awning',4.802,0,.371,.367,2.437,-.642)
    })
  }
}
function crank(){
  const b=mechanism('Shade winder',.365,.681)
  const iron=0x315146,brass=0xb38b47
  b.add(new T.TorusGeometry(.197,.013,8,30),0,0,0,iron)
  b.add(new T.CylinderGeometry(.045,.045,.079,14).rotateX(half),0,0,0,brass)
  for(let i=0;i<3;i++){
    const a=TAU*i/3
    b.add(new T.CylinderGeometry(.012,.019,.17,7),-.109*Math.sin(a),.109*Math.cos(a),0,iron,a)
  }
  b.add(new T.CylinderGeometry(.014,.014,.113,8).rotateX(half),0,.194,.053,brass)
  b.add(new T.CylinderGeometry(.019,.024,.083,13).rotateX(half),0,.194,.101,0x774825)
  return b.done()
}

// One sheet unwinds from the high roller. Changing its deployed length
// also moves the sewn hem and the shadow across the flowers.
function blind(k,id){
  const fixed=!!id
  const [x,z,r]=endpoints[id]
  const ground=frame(x,0,z,r)
  const a=fixed?-2.33:left+.011,b=fixed?2.827:right-.011
  const material=k.app.depot.surface('linen',{color:fixed?0xe5d1ad:0xf2dfba})
  material.vertexColors=true
  material.side=T.DoubleSide
  const w=b-a,n=66,m=19,g=new T.PlaneGeometry(w,z1-z0,n,m)
  const {position:p,uv}=g.attributes
  const rgb=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const col=i%(n+1),row=Math.floor(i/(n+1)),u=col/n
    const slub=(col%11===0?.76:1)*(.982+.022*Math.cos(u*265))
    const c=new T.Color(row===18||col===1||col===n-1?(fixed?0x965244:0x3d7364):0xffffff).multiplyScalar(slub)
    c.toArray(rgb,i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(rgb,3))
  const obj=ground.align(new T.Mesh(g,material))
  obj.name=fixed?'M. Serra • shade':'Vela • linen sunblind'
  k.out.add(obj)
  const shadow=k.app.shadows.add(obj,{side:T.DoubleSide})
  function stretch(amount){
    const extension=mix(.111,1,amount)
    for(let i=0;i<p.count;i++){
      const col=i%(n+1),row=Math.floor(i/(n+1)),u=col/n,v=Math.min(row/17,1)*extension
      const X=mix(a,b,u),Z=mix(z0,z1,v)
      const edge=Math.max(0,row-17)*.5
      const c=Math.sin(pi*u*6)**2
      const drape=.053*Math.sin(pi*v/extension)*Math.sin(pi*u)*extension
      const sag=.011*c+.009*Math.sin(88*u+v*4.39)*Math.sin(pi*v/extension)
      const Y=mix(y0+.086,y1+.041,v)-drape-sag-edge*(.124+.047*c)
      p.setXYZ(i,X,Y,Z+.018*Math.sin(edge*pi))
      uv.setXY(i,u*w,v*(z1-z0)+.135*edge)
    }
    g.computeVertexNormals()
    g.computeBoundingSphere()
    p.needsUpdate=uv.needsUpdate=true
    shadow.boundingSphere=g.boundingSphere
  }
  stretch(fixed?.952:0)
  return {obj,stretch}
}

export function animateHouse(k){
  const clock=clocks(k)
  const a=blind(k,0),b=blind(k,1)
  const hub=frame(endpoints[0][0]+wheelX,shaftY,endpoints[0][1]+wheelZ,half)
  const bearing=hub.align(new T.Group())
  const wheel=crank()
  bearing.name='Swift House • blind bearing'
  bearing.add(wheel);k.out.add(bearing)
  const state={amount:0,want:0}
  k.app.actions.add({id:'flower-roll',point:hub.p,reach:2.011,radius:.254,
    label:()=>state.want?'Wind up the sunblind':'Shade the tulips',sound:'flower-roll',
    enabled:user=>user.p.x>endpoints[0][0]+wheelX+S-.319&&Math.abs(user.p.y-H)<.28,
    use(){
      if(state.amount!==state.want)return false
      state.want=1-state.want
    }})
  let last=0
  const update=(d,dt)=>{
    clock(k.app.time.hour,d<127)
    a.obj.visible=b.obj.visible=d<92
    bearing.visible=d<41
    if(state.amount===state.want)return
    state.amount=clamp(state.amount+dt*(state.want?1:-1)/1.335,0,1)
    const t=state.amount**2*(3-2*state.amount)
    a.stretch(t)
    wheel.rotation.z=-t*TAU*1.54
    if(Math.abs(t-last)>.049||state.amount===state.want){
      k.app.shadows.dirty()
      last=t
    }
  }
  return {update,state,hub,wheel,shade:a.obj}
}
