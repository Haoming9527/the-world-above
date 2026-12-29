import * as T from 'three'
import {add,box,cyl,group} from '../base/form.js'
import {rng} from '../base/space.js'
import {PI,sides,tint,bindingUV,patch,print,border,openFace} from './craft.js'
import {catalogue} from './catalogue.js'

const bay=1.234,span=1.138,depth=.374,pitch=.352,ledge=.572
const centre=7.077
const hues=[0x53604c,0x715349,0x4e5d68,0x6d6b55]
const section=i=>i<2?1:-1
const subjectNames=['Botany','Local history','Printed arts','Water records']

function size(i){return catalogue[i].slice(1,4).map(a=>a*.001)}

// A book seen at arm's length has a curved cloth back, a cut paper edge and
// a slight overhang at each board. Each keeps its own outline in the shelf run.
export function volume(parent,m,id){
  const [w,h,d]=size(id),color=catalogue[id][4]
  const root=group(parent,catalogue[id][0])
  const cover=.0023,a=w*.5,b=h*.5,c=d*.5
  const P=[],C=[],N=[],U=[],idx=[]
  function face(normal,points,colour){
    const col=new T.Color(colour)
    const n=P.length/3
    idx.push(n,n+1,n+3,n+3,n+1,n+2)
    for(const pt of points){
      P.push(...pt);N.push(...normal);U.push(pt[0],pt[1]);C.push(col.r,col.g,col.b)
    }
  }
  const pin=cover*.98
  face([1,0,0],[[a,-b,c-.003],[a,-b,-c],[a,b,-c],[a,b,c-.003]],color)
  face([-1,0,0],[[-a,-b,-c],[-a,-b,c-.003],[-a,b,c-.003],[-a,b,-c]],color)
  // At the head and foot the millboard lips occlude the first sheets.
  const paper=0xc7bda4
  function pageBlock(sign){
    const y=b*sign,z=c-.003
    const p=[[-a+pin,y,z],[a-pin,y,z],[a-pin,y,-c],[-a+pin,y,-c]]
    if(sign===-1)p.reverse()
    face([0,sign,0],p,paper)
    // Bind off the head and tail of the projecting cloth spine. Its five
    // points must follow the curved back used on the standing face.
    const offset=P.length/3
    const band=new T.Color(color)
    for(let j=0;j<=4;j++){
      const u=sign>0?j/4:1-j/4
      const x=(u-.5)*w,z=c-.003*Math.abs(2*u-1)**3
      P.push(x,y,z);N.push(0,sign,0);U.push(x,z);C.push(band.r,band.g,band.b)
      if(j>1)idx.push(offset,offset+j-1,offset+j)
    }
  }
  for(const s of sides){
    pageBlock(s)
    const y=b*s
    for(const q of sides){
      const x=a*q
      const pp=[[x,y,c-.003],[x-q*pin,y,c-.003],[x-q*pin,y,-c],[x,y,-c]]
      face([0,s,0],-q===s?pp:pp.reverse(),color)
    }
  }
  face([0,0,-1],[[a,-b,-c],[-a,-b,-c],[-a,b,-c],[a,b,-c]],paper)
  const g=new T.BufferGeometry()
  for(const [k,v,n] of [['position',P,3],['color',C,3],['uv',U,2],['normal',N,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,n))
  g.setIndex(idx)
  add(root,g,m.pigment)
  const rounded=patch(4,1,(u,v)=>{
    const t=Math.abs(u*2-1)
    return [(u-.5)*w,(v-.5)*h,c-.003*t**3,...bindingUV(id,1-v,u)]
  })
  add(root,rounded,m.binding,null,null,'Spine')
  root.userData.volume=id
  return root
}

function boxFile(root,m,id,w,h,d,color,centre,swivel=false){
  const q=tint(box(root,m.grain,[0,h/2,0],[w,h,d]),color)
  openFace(q)
  const a=swivel?.011:.1035,b=swivel?.0895:.0125
  const z=d/2
  for(const s of sides){
    const rect=(x0,x1,y0,y1)=>{
      const g=patch(1,1,(u,v)=>{
        const x=x0+(x1-x0)*u,y=y0+(y1-y0)*v
        return [x,y,z,x+w/2,y]
      })
      add(root,tint(g,color),m.grain)
    }
    if(s>0){
      rect(-w/2,w/2,centre+b,h)
      rect(a,w/2,centre-b,centre+b)
    }else {
      rect(-w/2,w/2,0,centre-b)
      rect(-w/2,-a,centre-b,centre+b)
    }
  }
  print(root,m,id+216,[0,centre,z],swivel?[2*b,2*a]:[2*a,2*b],swivel?[0,0,-PI/2]:null)
}

function file(parent,m,index,left,y,kind,r){
  const color=[0xa19375,0xb2aa90,0x7b715c,0x969783,0xc0ae91][kind%5]
  const x=left+.167
  const caseRoot=group(parent,'Clamshell',[x,y,.184+r(-.006,.006)])
  boxFile(caseRoot,m,index,.324,.110,.263,color,.052)
  tint(box(caseRoot,m.grain,[0,.124,0],[.334,.028,.270]),color)
  box(caseRoot,m.charcoal,[.131,.052,.133],[.022,.009,.003])
  return .334
}

function vertical(parent,m,left,y,w,kind,id,rng){
  const h=rng(.272,.307)
  const boxfile=group(parent,'Cloth slipcase',[left+w/2,y,.191+rng(-.005,.005)])
  boxFile(boxfile,m,id,w,h,.229,hues[kind],h*.56,true)
  box(boxfile,m.charcoal,[0,.032,.115],[.016,.011,.002])
}

function stop(root,m,x,y,d){
  const g=group(root,'Weighted bookend',[x,0,0])
  box(g,m.iron,[d*.0016,.095+y,.179],[.0032,.19,.167])
  box(g,m.iron,[d*.027,.002+y,.179],[.054,.004,.167])
}

function row(root,m,topic,side,j,index){
  const r=rng(4321+topic*451+side*118+j*53)
  const y=ledge+j*pitch
  const shelf=group(root,'Shelf '+(j+1),[0,y,0])
  const base=54*topic,mod=(j+topic*3+side*2)%4
  const seq=(a,b)=>Array.from({length:b-a},(_,i)=>base+a+i)
  const order=[
    [seq(18,32),seq(0,5),seq(5,18),seq(32,44)],
    [seq(44,54),seq(12,17),seq(1,10),seq(32,39)]
  ][side][mod]
  const next=()=>index.next++
  let x=-span/2+.009
  const width=order.reduce((a,k)=>a+size(k)[0]+.0019,0)
  const piles=Math.min(2,Math.floor((span-width-.081)/.349))
  const atStart=(j+topic+side)%2===0
  function boxes(){
    for(let i=0;i<piles;i++){
      file(shelf,m,next(),x,0,topic+i+j,r)
      if(i>0||j!==2)file(shelf,m,next(),x,.138,topic+i+j+1,r)
      x+=.349
    }
  }
  if(atStart)boxes()
  const free=span-width-.081-piles*.349
  const count=free<.084?0:Math.floor(free/.096)
  const caseWidth=(free-.027)/Math.max(1,count)
  for(let i=0;i<count;i++){
    vertical(shelf,m,x,0,caseWidth,topic,next(),r)
    x+=caseWidth+.0024
  }
  if(count)x+=.008
  for(let i=0;i<order.length;i++){
    const k=order[i]
    const [w,h,d]=size(k)
    const book=volume(shelf,m,k)
    const serial=k-base>=18
    const z=serial?.288+.007*Math.sin(k*1.31):r(.257,.305)
    book.position.set(x+w/2,h/2,z-d/2)
    x+=w+.0019
  }
  stop(shelf,m,x-.0014,0,1)
  x+=.064
  if(!atStart)boxes()
  shelf.userData.limit=x
}

function casework(parent,m,topic,i,index){
  const g=group(parent,'Collection '+(topic+1),[(i-.5)*bay,0,0])
  box(g,m.dark,[0,.069,.162],[bay-.065,.138,.310])
  box(g,m.fumed,[0,.315,.17],[bay-.044,.388,.306])
  for(const s of sides){
    box(g,m.fumed,[s*.5925,1.047,.187],[.046,1.860,.374],.002,{u:topic*.108+i*.047})
    box(g,m.oak,[s*.285,.327,.342],[.562,.388,.028],.002,{u:topic*.239+i*.393,v:s*.453})
    cyl(g,m.brass,[s*.038,.395,.369],.013,.027,9,.011,[PI/2,0,0])
  }
  box(g,m.dark,[0,1.238,.019],[span,1.437,.026])
  for(let j=0;j<5;j++){
    const y=ledge+j*pitch
    box(g,m.fumed,[0,y-.018,.197],[span,.036,.346],.001,{swap:'x',u:.361*j,v:topic*.581})
    box(g,m.oak,[0,y-.019,.3685],[span,.038,.011],0,{swap:'x',u:1.247+j*.073,v:.217*j})
    if(j<4)row(g,m,topic,i,j,index)
  }
}

function run(parent,m,blocks,topic,z){
  const s=section(topic)
  const g=group(parent,subjectNames[topic],[-s*centre,0,z],s*PI/2)
  const index={next:24+topic*34}
  for(const i of [0,1])casework(g,m,topic,i,index)
  if(index.next>24+(topic+1)*34)throw Error("File index exceeded")
  box(g,m.iron,[0,2.053,.204],[bay*2,.148,.369])
  box(g,m.fumed,[0,2.154,.231],[bay*2+.062,.058,.458],.005,{swap:'x',v:.472*topic})
  box(g,m.brass,[0,2.05,.404],[.526,.115,.019])
  print(g,m,'topic'+topic,[0,2.051,.414],[.472,.105])
  box(g,m.ribbon,[0,2.119,.423],[2.367,.012,.055])
  box(g,m.iron,[0,2.097,.458],[2.391,.056,.012])
  blocks.push([-s*(centre-.228),z,.477,bay*2+.046])
}
export function stacks(room,m,blocks){
  const root=group(room,'Open shelves')
  run(root,m,blocks,0,-2.925)
  run(root,m,blocks,1,-6.862)
  run(root,m,blocks,2,-3.245)
  run(root,m,blocks,3,-6.981)
  const poster=group(root,'Public notice',[-7.179,0,-4.892],PI/2)
  border(poster,m,'poster',0,1.581,.01,.736,1.024,.028)
  const show=group(root,'Small print',[7.179,0,-5.116],-PI/2)
  border(show,m,'river',0,1.626,.01,.572,.848,.026)
}
