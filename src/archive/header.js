// Single-stroke foundry lettering, raised 13 mm from the sign ground.
import * as T from 'three'
import {add,box,cyl,group,peg,turn} from '../base/form.js'
import {PI,sides,print,openFace} from './craft.js'

const circ=(cx,cy,rx,ry,start,end,n=14)=>Array.from({length:n+1},(_,k)=>{
  const a=start+(end-start)*k/n
  return [cx+rx*Math.cos(a),cy+ry*Math.sin(a)]
})

const glyphs={
  Q:[.823,[circ(.4115,.50,.4115,.50,0,PI*2,24),[[.50,.26],[.922,-.129]]]],
  U:[.72,[[[0,1],[0,.347],...circ(.36,.347,.36,.347,PI,PI*2,11).slice(1),[.72,1]]]],
  A:[.832,[[[0,0],[.416,1],[.832,0]],[[.128,.306],[.704,.306]]]],
  Y:[.746,[[[0,1],[.373,.512],[.746,1]],[[.373,.512],[.373,0]]]],
  R:[.67,[[[0,0],[0,1],[.393,1],...circ(.393,.726,.264,.274,PI*.5,-PI*.5,11).slice(1),[0,.452]],[[.312,.452],[.689,0]]]],
  C:[.78,[circ(.426,.5,.426,.5,PI*.1975,PI*1.8025,19)]],
  H:[.68,[[[0,0],[0,1]],[[.68,0],[.68,1]],[[0,.486],[.68,.486]]]],
  I:[.16,[[[.08,0],[.08,1]]]],
  V:[.84,[[[0,1],[.42,0],[.84,1]]]],
  E:[.624,[[[.624,0],[0,0],[0,1],[.624,1]],[[0,.497],[.554,.497]]]]
}

function stripe(root,m,points){
  const coords=[],ix=[]
  function edge(i){
    const a=points[i],b=points[i+1]
    return new T.Vector2(a[1]-b[1],b[0]-a[0]).normalize()
  }
  const n=points.length-1
  const loop=points.length>8&&Math.hypot(points[0][0]-points[n][0],points[0][1]-points[n][1])<.00001
  for(let i=0;i<=n;i++){
    const a=i>0?edge(i-1):edge(loop?n-1:0)
    const b=i<n?edge(i):edge(loop?0:n-1)
    const v=a.clone().add(b).normalize()
    v.multiplyScalar(.062/Math.max(.34,b.dot(v)))
    const p=points[i]
    for(const side of sides)for(const z of [0,.077]){
      coords.push(p[0]+side*v.x,p[1]+side*v.y,z)
    }
    if(i>=n)continue
    const k=i*4
    ix.push(k+1,k+5,k+3,k+5,k+7,k+3)
    ix.push(k,k+4,k+1,k+4,k+5,k+1,k+2,k+3,k+6,k+3,k+7,k+6)
  }
  if(!loop){
    const j=4*n
    ix.push(0,1,2,2,1,3,j,j+2,j+1,j+2,j+3,j+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setIndex(ix)
  const result=g.toNonIndexed()
  result.computeVertexNormals()
  result.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(result.attributes.position.count*2),2))
  return add(root,result,m.brass)
}

export function fascia(parent,m,far=false){
  const sign=group(parent,'Foundry letters',[0,2.773,.092])
  const board=box(sign,m.iron,[0,0,0],[2.93,.374,.067],far?0:.004)
  for(const s of sides){
    box(sign,m.brass,[0,s*.165,.036],[2.887,.006,.006])
    if(!far){
      box(sign,m.brass,[s*1.439,0,.036],[.006,.334,.006])
      for(const side of sides)cyl(sign,m.brass,[s*1.397,side*.127,.036],.008,.006,12,.008,[PI/2,0,0])
    }
    const x=s*1.116
    peg(sign,m.iron,[x,.181,0],[x,.512,0],.017,10)
    if(!far)for(const y of [.205,.432])cyl(sign,m.brass,[x,y,0],.024,.022,12)
  }
  if(far){
    openFace(board)
    print(sign,m,'facade',[0,0,.034],[2.93,.374])
    return
  }
  const title='QUAY ARCHIVE'
  let i=0
  const letters=group(sign,'Brass',[0,-.086,.0335])
  for(const char of title){
    if(char===' '){i+=.764;continue}
    const [width,parts]=glyphs[char]
    for(const line of parts)stripe(letters,m,line).position.x=i
    i+=width+.454
  }
  const size=.178
  letters.scale.setScalar(size)
  letters.position.x=-(i-.454)*size/2
}


// The cast cipher and the screws survive from the earlier works. The access
// notice is enamel over an oak backing. Each side fixes to its own brick pier.
export function plates(root,m){
  const forward=[PI/2,0,0]
  function screw(g,x,y,z){
    cyl(g,m.brass,[x,y,z+.0019],.0077,.0038,12,.0083,forward)
    const slot=box(g,m.charcoal,[x,y,z+.00392],[.011,.0015,.00024])
    slot.rotation.z=PI*(x+y*3.75)
  }
  const old=group(root,'Quay Works mark',[-2.4935,1.484,.213])
  turn(old,m.iron,[0,0,0],[
    [.198,0],[.201,.007],[.195,.016],[.188,.016],
    [.181,.023],[.165,.023],[.159,.013],[.0001,.013]
  ],42).rotation.set(...forward)
  turn(old,m.brass,[0,0,0],[
    [.186,.019],[.183,.024],[.18,.024],[.177,.022]
  ],48).rotation.set(...forward)
  for(const s of sides){
    screw(old,s*.171,0,.023)
    screw(old,0,s*.171,.023)
  }
  const rose=group(old,'Q W',[-.0671,-.093,.013])
  for(const path of glyphs.Q[1]){
    const q=stripe(rose,m,path)
    if(path.length<4)q.position.z=.0017
  }
  const w=[[-.197,.746],[.116,.185],[.363,.634],[.689,.204],[1.01,.754]]
  stripe(rose,m,w).position.z=.003
  rose.scale.set(.164,.186,.114)
  const plaque=(name,x,y,w,h)=>{
    const historic=name==='plate'
    const g=group(root,historic?'Works plate':'Public entrance',[x,y,.213])
    const slab=historic?m.brass:m.iron
    const depth=historic?.023:.034
    openFace(box(g,slab,[0,0,depth*.5],[w,h,depth]))
    const face=print(g,m,name,[0,0,depth],[w,h])
    face.geometry.userData.lmScale=2.2
    for(const s of sides){
      const r=historic?.014:.023
      box(g,m.fumed,[s*(w+r)*.5,0,depth*.613],[r,h,depth*1.226],.0023)
      box(g,m.fumed,[0,s*(h+r)*.5,depth*.613],[w+2*r,r,depth*1.226],.0023,{swap:'x'})
      for(const t of sides)screw(g,s*(w*.5-.026),t*(h*.5-.024),depth)
    }
  }
  plaque('plate',-2.4935,1.081,.512,.234)
  plaque('welcome',2.4935,1.383,.487,.668)
}
