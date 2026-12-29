import * as T from 'three'
import { box, cylinder, group, lathe, mesh, patch, rod, roundPath, slab, tube, V } from './parts.js'

const TAU=2*Math.PI
function random(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

function loaf(parent,m) {
  const cut=.67
  function profile(u,v) {
    const a=TAU*(u-.75), q=2*v-1
    const f=Math.pow(Math.max(2e-8,1-Math.abs(q)**2.55),.43)
    const ripple=.00077*Math.sin(13*a+37*v)+.00101*Math.cos(7*a+53*v)
      + .00075*Math.sin(35*a+27*v)+.00125*Math.sin(9*a-23*v)
    const U=v, H=1-u
    const dist=Math.min(...[.26,.5,.74].map(c=>Math.hypot((U-c-.75*(H-.25))/.04,(H-.25)/.136)))
    const score=.005*Math.exp(-((dist-1.3)**2)*8)-.008*Math.exp(-(dist**2))
    const y=.037+(.064+ripple+score)*Math.cos(a)*f
    const z=(.079+ripple*.84+score)*Math.sin(a)*f+.003*Math.sin(v*7)
    return [Math.max(0,y),z]
  }
  const cutFace=(target,x,rev) => {
    const scale=(u,v)=>{
      const [y,z]=profile(u,cut)
      return [.041+(y-.041)*v,z*v]
    }
    const rim=patch(56,1,(u,v)=>{
      return [x,...scale(u,1-.057*v),.064+.08*v,u]
    },{reverse:rev,round:true})
    mesh(target,m.crust,rim)
    const crumb=patch(56,2,(u,v)=>{
      const [y,z]=scale(u,.943*(.0001+.9999*v))
      return [x,y,z,z/.168+.5,y/.119+.04]
    },{reverse:!rev,round:true})
    mesh(target,m.crumb,crumb)
  }
  const lo=group(parent,[-.054,.026,-.036],[0,.131,0],'Sourdough loaf')
  // Separate UV islands for the heel and the side. The cap's texture
  // feathers to the side UVs at the ring. Share normals across the join.
  const seam=.056
  const heel=patch(56,8,(u,w)=>{
    const v=w*w*seam
    const [y,z]=profile(u+.25,v)
    return [(2*v-1)*.157,y,z,.875+(z-.00115)*2.06,.52+(y-.037)*2.06]
  },{round:true})
  const outer=patch(56,42,(u,w)=>{
    const v=seam+w*(cut-seam)
    return [(2*v-1)*.157,...profile(u+.25,v),v,u+.25]
  },{round:true})
  for(let i=0;i<=56;i++) {
    const a=heel.attributes.normal, b=outer.attributes.normal, k=8*57+i
    const n=V().fromBufferAttribute(a,k).add(V().fromBufferAttribute(b,i)).normalize()
    a.setXYZ(k,n.x,n.y,n.z)
    b.setXYZ(i,n.x,n.y,n.z)
  }
  mesh(lo,m.crust,heel)
  mesh(lo,m.crust,outer)
  cutFace(lo,(2*cut-1)*.157,false)
  const slice=group(parent,[.119,.026,-.032],[0,-.148,Math.PI/2],'Freshly cut slice')
  const skirt=patch(56,1,(u,v)=>[v*.017, ...profile(u,cut),cut+v*.052,u],{round:true})
  mesh(slice,m.crust,skirt)
  cutFace(slice,.017,false)
  cutFace(slice,0,true)
}

function cuttingBoard(parent,m,rand) {
  const g=group(parent,[.376,.91,.421],[0,.092,0],'Morning bread')
  const shape=roundPath(new T.Shape(),-.249,-.146,.498,.292,.026)
  shape.holes.push(roundPath(new T.Path(),.213,-.066,.017,.132,.0085))
  const board=slab(g,m.ash,shape,0,.026,.003)
  const uv=board.geometry.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getY(i)+.23,uv.getX(i)+.47)
  // Carving marks are concentrated under the bread rather than tiled on all timber.
  for(let i=0;i<22;i++) {
    const p=.010+.173*rand(), z=-.087+.096*rand()
    rod(g,m.matte,[p,.02605,z],[p+.018*rand(),.02605,z+(.051+.064*rand())],.00015,4,0xb4956c)
  }
  loaf(g,m)
  const knife=group(g,[.024,.026,.097],[0,-.132,0],'Paring knife')
  box(knife,m.dark,[.118,.017,.024],[.100,.0085,0],.005,'x')
  for (let j=0;j<3;j++) cylinder(knife,m.steel,.0025,.001,[.064+.034*j,.0169,0],12)
  const outline=new T.Shape()
  outline.moveTo(.043,-.014)
  outline.lineTo(-.028,-.014)
  outline.bezierCurveTo(-.092,-.014,-.108,.003,-.121,.014)
  outline.lineTo(.043,.014)
  outline.closePath()
  slab(knife,m.steel,outline,.00499,.0022,.0004).rotation.z=.041
  // Socket and bolster join the blade and handle.
  box(knife,m.chrome,[.019,.014,.022],[.039,.007,0],.002)
  // Leave the outline of each cut piece clear. Scattered fragments collect
  // in the gap beside the heel of the knife and around the loose slice.
  const scatter=random(4851)
  for(let j=0;j<117;j++) {
    const px=-.011+scatter()*.161, pz=-.114+scatter()*.186
    const dx=px-.119, dz=pz+.032
    const sy=-(dx*.989+dz*.148), sz=-dx*.148+dz*.989
    if (sy>-.005 && Math.hypot((sy-.037)/.071,sz/.086)<1) continue
    if ((px+.054)*.991-(pz+.036)*.131<.058) continue
    const r=.00045+Math.pow(scatter(),2)*.00222
    const geo=new T.IcosahedronGeometry(r,0)
    geo.scale(1.36,.72,.83)
    mesh(g,m.matte,geo,[px,.026+r*.63,pz],j%3===0?0x97532b:0xc89153,[0,scatter()*Math.PI,.113])
  }
}

async function harvest(parent,m,loadGLB,folder) {
  const bowl=group(parent,[.777,.91,.355],[0,-.09,0],'Orchard pears')
  lathe(bowl,m.ceramic,[[0,.003],[.052,.003],[.054,0],[.061,0],[.062,.004],[.077,.005],
    [.093,.009],[.104,.017],[.113,.032],[.117,.044],[.118,.051],[.117,.053],[.114,.053],
    [.113,.051],[.111,.042],[.106,.030],[.10,.020],[.089,.014],[.074,.012],[0,.012]],null,36,0xa96141)
  if (!loadGLB) return
  const model=await loadGLB(folder+'pears.glb')
  const centers=[[-.043,-.024],[.041,-.026],[.001,.050]]
  const items=[]
  model.traverse(piece=>{if(piece.isMesh) items.push(piece)})
  for (let i=0;i<items.length;i++) {
    const fruit=items[i]
    fruit.position.set(0,0,0)
    fruit.scale.setScalar([1.8,1.76,1.78][i])
    // Tilt the long stem above its neighbour without embedding either fruit.
    if (i===2) {
      fruit.rotateOnWorldAxis(V(1,0,0),.778)
      fruit.rotateOnWorldAxis(V(0,1,0),-.212)
    }
    const low=new T.Box3().setFromObject(fruit,true).min.y
    fruit.position.set(centers[i][0],.01201-low,centers[i][1])
    fruit.castShadow=fruit.receiveShadow=true
    fruit.material.userData.albedo=[.35,.243,.056]
    fruit.name='Asian pear'
    bowl.add(fruit)
  }
}

/** Paired leaves on arching stems. The long leaf axis follows each stem's tangent. */
function herbs(parent,m,rand) {
  const jar=group(parent,[.176,.91,.133],null,'Basil cuttings')
  lathe(jar,m.ceramic,[[0,.003],[.032,.003],[.035,0],[.042,0],[.046,.005],[.048,.019],
    [.048,.094],[.047,.109],[.039,.117],[.034,.12],[.034,.127],[.035,.129],
    [.034,.132],[.030,.132],[.029,.126],[.029,.117],[.038,.108],[.041,.087],[.04,.012],[0,.009]],null,26,0xb5bdab)
  cylinder(jar,m.matte,.037,.002,[0,.095,0],20,0x394033)
  const greens=[0xb2bdac,0xaaba93,0x819168,0xc8d5ac,0x879f81]
  for(let i=0;i<11;i++) {
    const a=TAU*i/11
    const span=.052+.041*rand()
    const reach=.231+.089*rand()
    const b=V(Math.cos(a)*span,0,Math.sin(a)*span*.82)
    const stem=t=>V(b.x*t*t, .09+(reach-.09)*t, b.z*t*t)
    tube(jar,m.matte,[0,.25,.5,.75,1].map(t=>stem(t).toArray()),.00128,6,5,0x778143)
    for(let j=0;j<4;j++) {
      const t=.36+.20*j+rand()*.04
      const node=stem(t)
      for(const sign of [-1,1]) {
        const len=.047*(1.2-j*.125)*(.92+rand()*.29)
        const dir=a+1.47*j+.193*rand()+sign*Math.PI*.5
        const bend=rand()*.25
        const geo=patch(4,7,(u,v)=>{
          const w=len*.285*Math.sin(v*Math.PI)*2*(u-.5)+.0002*(u-.5)
          const slope=len*((.46+bend)*v-(.63+bend)*v*v+.12*Math.sin(v*11)*w/len)
          return [len*v,slope-.22*Math.abs(w),w,u,1-v]
        })
        mesh(jar,m.leaf,geo,node.toArray(),greens[(i+j)%greens.length],[Math.cos(dir)*.221,dir,.17*j-.23+rand()*.27])
      }
    }
  }
}

export async function prepareFood(parent,m,loadGLB,folder) {
  const rand=random(89536)
  cuttingBoard(parent,m,rand)
  herbs(parent,m,random(63055))
  await harvest(parent,m,loadGLB,folder)
}
