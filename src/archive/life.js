import {journal,spectacle,saucer,pencilPose} from './writing.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {add,box,cyl,group,peg,turn,wire} from '../base/form.js'
import {V,PI,TAU,sides,tint,patch,inkUV,print,flat} from './craft.js'
import {volume} from './stacks.js'
import {catalogue} from './catalogue.js'
import {crown} from './desks.js'

function notebook(root,m){
  const g=group(root,'Observation book',[journal[0],crown,journal[1]],journal[2])
  const L=.182,D=.264
  const ochre=0xc7a64e
  tint(box(g,m.grain,[0,.00155,0],[.374,.0031,.272],.0012),0x843f29)
  function point(u,v){
    const a=2*u-1,t=Math.abs(a)
    const z=(.5-v)*D
    const h=.0114+.0058*Math.sin(t*PI)+.0068*t**.39+.00081*Math.cos(v*6+2*u)
    return [a*L,h,z,...inkUV('fieldbook',u,v,m.compact)]
  }
  for(const s of sides){
    const opening=(u,v)=>point((s>0?.5:0)+u*.5,v)
    add(g,patch(15,7,opening),m.paper,[0,0,0],null,'Field notes')
    for(const edge of [0,1]){
      const leaf=patch(15,1,(u,v)=>{
        const [x,y,z]=opening(u,edge)
        return [x,.003+(y-.003)*v,z,x,y]
      },edge===1)
      add(g,tint(leaf,0xd1c5a8),m.pigment)
    }
    const fall=patch(1,9,(u,v)=>{
      const [x,y,z]=opening(s>0?1:0,v)
      return [x,.003+(y-.003)*u,z,z,y]
    },s===1)
    add(g,tint(fall,0xddccaa),m.pigment)
    for(let i=0;i<4;i++){
      tint(box(g,m.pigment,[s*(L+.00003),.0056+i*.00215,.004],[.00013,.00032,D-.012]),0xc4ab80)
    }
  }
  const tail=patch(3,17,(u,v)=>{
    const t=v*v
    return [-.102+(u-.5)*.010-.026*t,.0096*(1-t)+.0018*Math.sin(t*5),.127+.082*v,u*.01,v*.09]
  },true)
  // Let the last few millimetres curl up after touching the oak.
  const h=tail.attributes.position
  for(let i=0;i<h.count;i++)h.setY(i,Math.max(.0003,h.getY(i))+.0016*Math.max(0,h.getZ(i)-.201)/.008)
  tail.computeVertexNormals()
  add(g,tint(tail,ochre),m.grain)
}

function pencil(root,m){
  const g=group(root,'2B',[pencilPose[0],crown,pencilPose[1]],pencilPose[2])
  const h=.00372
  peg(g,m.oak,[0,h,-.061],[0,h,.083],.0036,8)
  peg(g,m.brass,[0,h,-.062],[0,h,-.07],.00372,10)
  peg(g,m.iron,[0,h,-.079],[0,h,-.069],.00345,8)
  peg(g,m.light,[0,h,.083],[0,h,.097],.0036,8,.00089)
  peg(g,m.charcoal,[0,h,.097],[0,h,.1],.00089,8,.00014)
}

function cup(parent,m){
  const [x,z,angle]=saucer
  const t=group(parent,'Orchard tea',[x,crown,z],angle)
  // A flat foot catches the true cup shadow. Sample it in a planar chart
  // and keep individual receivers on the swept rim and unglazed foot.
  turn(t,m.glass,[0,0,0],[
    [.00002,.002],[.035,.002],[.038,0],[.047,0],[.05,.0026],[.059,.0032],
    [.067,.0062],[.074,.012],[.077,.016],[.076,.0176],[.074,.017],
    [.066,.009],[.062,.007],[.058,.006],[.056,.006]
  ],48)
  const dish=new T.CircleGeometry(.056,48).rotateX(-PI/2)
  add(t,dish,m.glass,[0,.006,0])
  dish.userData.lmTop=[.114,.114,0,12]
  turn(t,m.glass,[0,.006,0],[
    [.001,.002],[.025,.002],[.026,0],[.029,0],[.03,.004],[.035,.009],[.04,.022],
    [.045,.067],[.046,.08],[.045,.081],[.042,.08],[.04,.039],[.033,.018],
    [.026,.009],[.001,.008]
  ],36)
  turn(t,m.iron,[0,.006,0],[[.0453,.07],[.0457,.073],[.0457,.074]],36)
  wire(t,m.glass,[[.042,.067,0],[.057,.071,0],[.071,.065,0],[.068,.042,0],[.054,.03,0],[.037,.03,0]],.004,7,19)
  const level=.0687
  const brew=turn(t,m.liquor,[0,level,0],[[.0419,.0018],[.0405,0],[.037,-.0002],[.000015,-.0002]],46)
  tint(brew,(i,p)=>new T.Color(0x8b4519).multiplyScalar(1.09-.51*Math.hypot(p.getX(i),p.getZ(i))/.042))
  brew.geometry.userData.lmTop=[.091,.091,.0018,11]
  return V(x,crown+level,z)
}

function spectacles(root,m){
  const g=group(root,'Folded spectacles',[spectacle[0],crown,spectacle[1]],spectacle[2])
  const lens=[]
  for(const s of sides){
    const point=t=>[s*.033+.025*Math.cos(t),.0069+.003*Math.sin(t),.019*Math.sin(t)]
    const points=Array.from({length:12},(_,i)=>point(TAU*i/12))
    wire(g,m.brass,points,.001046,6,29,true)
    const glass=new T.CircleGeometry(1,29)
    glass.scale(.0246,Math.hypot(.0188,.00297),1)
    glass.rotateX(Math.atan2(.019,.003))
    glass.translate(s*.033,.0069,0)
    lens.push(glass)
    box(g,m.iron,[s*.059,.0068,0],[.006,.003,.004])
    const leg=wire(g,m.charcoal,[
      [s*.059,.0066,.001],[s*.058,.0036,s*.003],[s*.054,.00166,s*.005],
      [s*.045,.00162,s*.006],[s*.021,.00158,s*.007],[-s*.034,.00155,s*.012],
      [-s*.053,.00159,s*.015]
    ],.00142,7,19)
    leg.name='Temple'
  }
  wire(g,m.brass,[[-.008,.0063,0],[-.004,.0061,-.004],[.004,.0061,-.004],[.008,.0063,0]],.0013,6,10)
  const mat=new T.MeshStandardMaterial({name:'Reading lenses',color:0xc6dbcf,roughness:.041,
    side:T.DoubleSide,transparent:true,opacity:.079,depthWrite:false})
  mat.userData.civicGlass=true
  mat.forceSinglePass=true
  const glazing=add(g,mergeGeometries(lens),mat)
  glazing.userData.skipBake=true
  return glazing
}

function bound(parent,m,p,items,yaw,cover=false){
  const stack=group(parent,'Returned books',p,yaw)
  let y=0
  for(let j=0;j<items.length;j++){
    const id=items[j],b=volume(stack,m,id)
    const [w,h,d]=catalogue[id].slice(1,4).map(a=>a*.001)
    b.position.set(.007*j,y+w/2,.004*j)
    b.rotation.order='ZXY'
    b.rotation.set(-PI/2,0,PI/2,'ZXY')
    b.rotateX(.044*j)
    if(cover&&j===items.length-1){
      const g=b.children[0].geometry
      g.setIndex(Array.from(g.index.array).filter(i=>g.attributes.normal.getX(i)<.99))
      print(b,m,'river',[w/2,0,-.0015],[d-.003,h],[0,PI/2,0])
    }
    y+=w
  }
}

function drawing(parent,m){
  const g=group(parent,'Folded section',[3.554,crown,-3.632],PI-.071)
  const sheet=patch(42,14,(u,v)=>{
    const fold=.006*Math.exp(-Math.abs(u-.5)*60)
    const edge=.0018*Math.cos(v*8+u*26)*Math.abs(2*u-1)**2
    return [(u-.5)*.678,.00022+Math.max(.00001,fold+edge+.00087*Math.sin(u*23-v*2)),(.5-v)*.347,...inkUV('works',u,v,m.compact)]
  })
  add(g,sheet,m.paper)
  const caliper=group(parent,'Dividers',[4.059,crown,-3.691],.383)
  cyl(caliper,m.brass,[0,.0058,0],.011,.0116,18)
  cyl(caliper,m.charcoal,[0,.013,0],.005,.004,6)
  for(const s of sides){
    const a=[s*.045,.00354,.149]
    peg(caliper,m.brass,[s*.0038,.0057,.007],a,.00491,8,.00343)
    peg(caliper,m.metal,a,[s*.052,.0036,.170],.00286,8,.00034)
  }
  peg(caliper,m.metal,[-.032,.008,.092],[.032,.008,.092],.00115,7)
}

function tied(parent,m,p,angle,tag){
  const g=group(parent,'Manuscript parcel',p,angle)
  tint(box(g,m.grain,[0,.0215,0],[.271,.043,.348],.0028),0x956546)
  for(let i=0;i<5;i++){
    tint(box(g,m.pigment,[.004,.006+i*.006,.1735],[.227,.00377,.002]),0xd6c29d)
  }
  tint(box(g,m.grain,[0,.0454,0],[.276,.0048,.352]),0xbe9062)
  for(const s of sides){
    const x=s*.084
    tint(box(g,m.grain,[x,.0488,0],[.015,.002,.354]),0x794c30)
    for(const t of sides)tint(box(g,m.grain,[x,.025,t*.176],[.015,.049,.002]),0x794c30)
  }
  print(g,m,216+tag,[0,.0483,.015],[.126,.014],flat)
}

function collector(parent,m){
  // A retired collecting can and a separate dished funnel from the old station.
  const g=group(parent,'Gauge 6 collection',[3.316,.907,-9.306],.082)
  box(g,m.dark,[0,.024,0],[.951,.048,.427],.004,{swap:'x'})
  print(g,m,379,[0,.025,.214],[.289,.034])
  const body=group(g,'Catch pot',[-.274,.048,0])
  turn(body,m.iron,[0,0,0],[
    [.001,.006],[.074,.006],[.082,0],[.091,0],[.096,.005],[.096,.012],[.091,.017],[.091,.357],
    [.095,.363],[.095,.369],[.089,.372],[.085,.369],[.084,.027],[.001,.027]
  ],32)
  for(const y of [.027,.20,.357])turn(body,m.brass,[0,y,0],[
    [.09,0],[.094,.003],[.094,.016],[.091,.018]
  ],32)
  const tip=group(g,'Funnel',[-.015,.048,0])
  turn(tip,m.brass,[0,0,0],[
    [.005,0],[.012,0],[.012,.035],[.071,.076],[.085,.082],[.085,.133],
    [.095,.139],[.095,.146],[.085,.146],[.081,.092],[.011,.042],[.009,.041]
  ],36)
  // The narrow outlet nests in a mounting collar.
  turn(tip,m.iron,[0,0,0],[
    [.062,0],[.062,.008],[.031,.013],[.024,.028],[.024,.046],[.014,.046]
  ],22)
  const jug=group(g,'Dipping measure',[.25,.048,0],.192)
  turn(jug,m.iron,[0,0,0],[
    [.001,.001],[.043,0],[.058,.002],[.061,.007],[.059,.012],[.066,.225],
    [.067,.231],[.064,.233],[.061,.231],[.054,.012],[.001,.012]
  ],28)
  wire(jug,m.brass,[[.065,.205,0],[.118,.192,0],[.119,.087,0],[.060,.048,0]],.005,7,13)
  for(let i=0;i<16;i++){
    box(jug,m.brass,[0,.034+i*.0117,.0597+i*.00038],[i%5===0?.035:.019,.0015,.0018])
  }
  for(const s of sides){
    const r=s===1?.068:.061
    turn(jug,m.brass,[0,.011+(s+1)*.109,0],[[r-.002,-.002],[r,-.002],[r,.002],[r-.002,.002]],28)
  }
}

export function everyday(room,m){
  const root=group(room,'Reading in progress')
  notebook(root,m)
  pencil(root,m)
  const tea=cup(root,m)
  const glazing=spectacles(root,m)
  bound(root,m,[-5.122,crown,-3.394],[52,41,117],.169,true)
  bound(root,m,[-4.667,crown,-4.046],[74],-.512)
  bound(root,m,[4.634,crown,-3.008],[173,181],-.386)
  drawing(root,m)
  tied(root,m,[3.554,crown,-3.041],.246,161)
  tied(root,m,[-4.941,.907,-9.286],-.175,164)
  bound(root,m,[-4.286,.907,-9.305],[186,158,113,119],.214)
  collector(root,m)
  return {cup:tea,glazing}
}
