import * as T from 'three'
import {box,add,group} from '../base/form.js'
import {patch,dye,stamp} from './finishes.js'
import {books} from './books.js'

const paper=[1544,1739,472,260]
const section=(i)=>[4+512*(i%4),4+78*Math.floor(i/4),504,70]
const dimensions=(i)=>books[i].slice(1,4).map(n=>n*.001)
const PI=Math.PI

// Folded cloth wraps each thin board in three strips. Use the same corner
// stations on both edges. The two end faces stay flat and the turned-in edge
// catches a narrow highlight. Each board costs 28 triangles.
function board(c,h,d){
  const positions=[],normals=[],uv=[],idx=[]
  const r=.00046
  const corner=[[-1,-1],[1,-1],[1,1],[-1,1]]
  const append=(j,x,offset,normal)=>{
    const [a,b]=corner[j%4]
    const y=(h/2-offset)*a,z=(d/2-offset)*b
    positions.push(x,y,z)
    normals.push(...normal)
    uv.push(y,z)
  }
  for(const s of [1,-1]){
    const k=positions.length/3
    for(let i=0;i<4;i++)append(i,s*c/2,r,[s,0,0])
    if(s===1)idx.push(k,k+1,k+2,k,k+2,k+3)
    else idx.push(k,k+2,k+1,k,k+3,k+2)
  }
  const norms=[[0,0,-1],[0,1,0],[0,0,1],[0,-1,0]]
  for(let i=0;i<4;i++){
    const k=positions.length/3
    for(const j of [i,i+1]){
      append(j,-c/2,r,[-1,0,0])
      append(j,-c/2+r,0,norms[i])
      append(j,c/2-r,0,norms[i])
      append(j,c/2,r,[1,0,0])
    }
    for(let b=k;b<k+3;b++)idx.push(b,b+4,b+1,b+1,b+4,b+5)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  if(h*d>.067){
    const faces=new Uint8Array(positions.length/3).fill(2)
    faces.fill(0,0,4)
    faces.fill(1,4,8)
    g.setAttribute('chartFace',new T.BufferAttribute(faces,1))
    g.userData.lmBox=[c,h,d]
  }
  return g
}

function paperBlock(w,h,d){
  const geo=new T.BoxGeometry(w,h,d)
  const {uv}=geo.attributes
  for(let i=0;i<uv.count;i++){
    const a=uv.getX(i),b=uv.getY(i)
    // Signatures on the head, tail and fore edge of the book.
    const [u,v]=stamp(paper,b,a)
    uv.setXY(i,u,v)
  }
  geo.clearGroups()
  return geo
}

function edition(parent,m,index){
  const [title,,,,color]=books[index]
  const [w,h,d]=dimensions(index)
  const c=w>.023 ? .00215 : .00165
  const b=group(parent,title)
  b.userData.edition=index
  add(b,paperBlock(w-2*c,h-.006,d-.009),m.printed,[0,0,-.0016],null,'Signatures')
  for(const side of [-1,1]){
    const edge=board(c,h,d-.004)
    add(b,dye(edge,color),m.boards,[side*(w-c)*.5,0,-.002])
  }
  // Rounded binding between the shoulders. Leave a small hollow between the
  // spine and the edge of the paper block.
  const point=u=>{
    const t=Math.abs(2*u-1)
    return [w*(u-.5),d*.5-.0044*t**3]
  }
  const spine=patch(8,3,(u,v)=>{
    const [x,z]=point(u)
    return [x,h*(v-.5),z,...stamp(section(index),v,1-u)]
  })
  add(b,spine,m.printed,null,null,'Rounded spine')
  for(const s of [-1,1]){
    const cap=patch(8,1,(u,v)=>{
      const [x,z]=point(u)
      return [x,s*h*.5,z*(1-v)+(d*.5-.006)*v]
    },s<0)
    add(b,dye(cap,color),m.boards,null,null,'Headband')
  }
  if(index>=60){
    const rect=[8+504*(index-60),1257,488,714]
    const cover=patch(1,1,(u,v)=>[w/2+.00013,h*(v-.5),d*(.5-u)-.004*(1-u),...stamp(rect,u,v)])
    add(b,cover,m.printed,null,null,'Block print')
  }
  return b
}

function stand(parent,m,left,y,indices,lean,label){
  const books=group(parent,label,[left,y,0])
  const mirrored=lean<0
  let x=0
  for(let n=0;n<indices.length;n++){
    const i=indices[n], [w,h,d]=dimensions(i)
    const leaning=n===(mirrored?0:indices.length-1)
    const dz=.242+.016*Math.sin(i*1.88)+.005*Math.sin(i*.91)
    const book=edition(books,m,i)
    const a=leaning?lean:0
    const extent=w*Math.cos(a)+h*Math.abs(Math.sin(a))
    const height=h*Math.cos(a)+w*Math.abs(Math.sin(a))
    book.position.set(x+extent/2,height/2,dz-d/2)
    book.rotation.z=a
    if(n>1&&n<indices.length-2)book.rotation.y=Math.sin(i*2.26)*.0054
    x+=extent+(n===(mirrored?0:indices.length-2) ? .00004 : .00195)
  }
  // Folded, weighted stop with the long foot turned away from the books.
  const stop=mirrored?x:0, direction=mirrored?1:-1
  box(books,m.oil,[stop+.003*direction,.072,.145],[.003,.144,.135],.0009)
  box(books,m.oil,[stop+.034*direction,.0018,.145],[.064,.0036,.135],.0013)
}

function laid(parent,m,index,x,y,z,angle){
  const [w,h,d]=dimensions(index)
  const g=group(parent,'On side',[x,y+w/2,z],angle)
  const b=edition(g,m,index)
  b.rotation.z=-PI/2
  return w
}

function flat(parent,m,index,x,y,z,angle){
  const [w]=dimensions(index)
  const g=group(parent,'Reading pile',[x,y+w/2,z],angle)
  g.rotation.order='YXZ'
  g.rotation.x=-PI/2
  const b=edition(g,m,index)
  b.rotation.y=-PI/2
  if(index===62){
    // The marker emerges from the fore edge. Its tail falls over the larger
    // book below, onto the oak reading ledge.
    const path=new T.CatmullRomCurve3([
      [.021,-.11103,.002],[.021,-.116,.001],[.024,-.122,-.008],
      [.024,-.13,-.0101],[.025,-.138,-.010],[.026,-.142,-.0125],
      [.031,-.147,-.030],[.033,-.155,-.0331],[.028,-.18,-.0331]
    ].map(p=>new T.Vector3(...p)))
    const ribbon=patch(4,24,(u,v)=>{
      const q=path.getPoint(v)
      return [q.x+(u-.5)*.008,q.y+.0029*v**42*Math.abs(u-.5),Math.max(-.03345,q.z)+.00038*Math.sin(PI*u)]
    },true)
    dye(ribbon,0xae5139)
    const c=ribbon.attributes.color
    for(let i=0;i<c.count;i++)if(i%5===0||i%5===4)c.setXYZ(i,.52,.21,.083)
    add(g,ribbon,m.boards,null,null,'Silk marker')
  }
  return w
}

function display(parent,m,x,y,z){
  const [w,h,d]=dimensions(60)
  const incline=.161
  const g=group(parent,'Marsh bird folio',[x,y,z])
  const b=edition(g,m,60)
  const frame=group(g,'Pearwood easel')
  b.rotation.y=-PI/2
  b.rotation.x=-incline
  b.position.y=(h*Math.cos(incline)+w*Math.sin(incline))/2
  // A pair of tapered rests supports the back cover. The upper corners
  // touch the inclined plane at their leading arris.
  for(const side of [-1,1]){
    const height=.175
    const zj=-(height-b.position.y)*Math.tan(incline)-w*.5/Math.cos(incline)
    box(frame,m.fumed,[side*.075,height*.5,zj-.012],[.019,height,.024],.0018)
    box(frame,m.oil,[side*.075,.005,zj-.047],[.022,.01,.065],.0016,{swap:'z'})
  }
  box(frame,m.dark,[0,.047,-.028],[.14,.022,.013],.0012,{swap:'x'})
}

export function fillShelves(parent,m,lower,upper,ledge){
  const g=group(parent,'Lian’s collection')
  stand(g,m,-.679,lower,[0,1,2,3,4,5,6,7,8,9,10,11],.212,'Field reports')
  stand(g,m,.593,lower,[16,17,18,19,20,21,22,23,24,25,26,27,28,30,29],-.312,'Orchard reference')
  stand(g,m,-1.151,upper,[31,32,33,34,35,36,37,38,39,40,41],.29,'Local history')
  stand(g,m,.219,upper,[42,43,44,45,46,47,48,49,50,51,52,53,54,55],0,'Art and ornithology')
  display(g,m,-.056,upper,.185)
  let y=lower
  for(let j=0;j<4;j++){
    y+=laid(g,m,12+j,-.056+[-.002,0,.023,.007][j],y,.159+.009*Math.sin(4*j),[.01,-.017,.022,-.085][j])
  }
  y=upper
  for(let j=0;j<4;j++){
    y+=laid(g,m,56+j,.984+[0,.005,-.009,.012][j],y,.16-.007*j,[.003,-.047,-.018,.036][j])
  }
  y=ledge
  y+=flat(g,m,61,1.079,y,.416,.063)
  flat(g,m,62,1.084,y,.409,-.175)
}
