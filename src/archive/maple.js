import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {add,box,group,turn,peg} from '../base/form.js'
import {rng} from '../base/space.js'
import {patch,PI,TAU,sides,tint,V,print} from './craft.js'

const tray=.716
function stand(root,m){
  for(const side of sides){
    const s=group(root,'Folded support',[side*.229,.459,0])
    for(const t of sides){
      box(s,m.dark,[0,.108,t*.104],[.028,.216,.029],.0018)
      box(s,m.brass,[0,.012,t*.104],[.029,.024,.03])
    }
    box(s,m.fumed,[0,.031,0],[.031,.026,.22])
    box(s,m.dark,[0,.2215,0],[.042,.024,.237])
    box(root,m.fumed,[0,.678,side*.094],[.518,.036,.026],0,{swap:'x'})
  }
  box(root,m.fumed,[0,tray-.012,0],[.706,.024,.324],.004,{swap:'x'})
  for(const s of sides){
    box(root,m.brass,[0,tray-.041,s*.132],[.268,.048,.05])
    print(root,m,'maple',[0,tray-.041,s*.1577],[.247,.043],[0,s<0?PI:0,0])
  }
}

function pot(parent,m){
  const g=group(parent,'Moss and stone')
  const glaze=turn(g,m.iron,[0,0,0],[
    [.014,.012],[.155,.012],[.191,.017],[.222,.071],[.238,.081],[.238,.093],[.217,.094],[.208,.059]
  ],36)
  glaze.scale.z=.589
  for(const s of sides)for(const t of sides){
    box(g,m.charcoal,[s*.121,.0065,t*.053],[.038,.013,.024],.002)
  }
  const soil=turn(g,m.pigment,[0,0,0],[
    [.014,.04],[.217,.062],[.216,.083],[.175,.097],[.092,.102],[.001,.106]
  ],36)
  soil.scale.z=.587
  tint(soil,0x493529)
  const r=rng(6204)
  function stone(x,y,z,a,b,c,color,n){
    const raw=new T.IcosahedronGeometry(1,n)
    raw.deleteAttribute('normal')
    const g=mergeVertices(raw)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
      const s=1+.113*Math.cos(4*u+6*v-4*w)+.105*Math.sin(8*w+2*v)+.049*Math.sin(14*u+9*w+7*v)
      p.setXYZ(i,s*u*a,(v-.083*Math.cos(u*5.7+w*3.3))*s*b,w*s*c)
    }
    g.computeVertexNormals()
    return add(parent,tint(g,(i,p)=>{
      const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
      const d=Math.sin(u*83+w*62+v*43)
      const col=new T.Color(color)
      return col.multiplyScalar(1.05+.261*d+1.04*v)
    }),m.rind,[x,y,z])
  }
  const rock=stone(-.037,.146,.006,.121,.099,.078,0xb5aa8f,5)
  rock.name='Root stone'
  rock.updateMatrix();rock.matrixWorld.copy(rock.matrix)
  soil.name='Soil'
  soil.updateMatrix();soil.matrixWorld.copy(soil.matrix)
  stone(-.123,.108,-.008,.049,.038,.066,0x918676,2)
  stone(.039,.105,.02,.062,.054,.059,0x998879,2)
  for(let i=0;i<16;i++){
    const angle=i*TAU/16
    const x=.143*Math.cos(angle),z=.078*Math.sin(angle)
    const c=r()<.46?0x737635:0x59612e
    const [hit]=new T.Raycaster(V(x,.364,z),V(0,-1,0)).intersectObject(soil)
    const rise=r(.02,.36),w=r(.024,.051),h=r(.008,.025)
    stone(x,hit.point.y+h*rise,z,w,h,r(.018,.033),c,1).name='Moss'
  }
  return rock
}

function limb(parent,m,seq,start,end,n,segments,seed=1,label='Bough'){
  const path=new T.CatmullRomCurve3(seq.map(p=>V(...p)))
  const frames=path.computeFrenetFrames(segments,false)
  const centers=Array.from({length:segments+1},(_,i)=>path.getPointAt(i/segments))
  const g=patch(n,segments,(u,v,i,j)=>{
    const t=u*TAU+seed
    const r=(((1-v)**1.23)*(start-end)+end)*(1+.086*Math.sin(t*5+v*3.16))
    const pt=centers[j].clone().addScaledVector(frames.normals[j],r*Math.cos(t))
      .addScaledVector(frames.binormals[j],r*Math.sin(t))
    return [...pt.toArray(),u*start*TAU,v*path.getLength()]
  })
  const shade=new T.Color(0xbd9c78)
  tint(g,(i)=>shade.clone().multiplyScalar(.859+.187*Math.cos(i*1.827)+.083*Math.sin(i)))
  add(parent,g,m.rind,[0,0,0],null,label)
  // Return the actual piecewise trunk axis. Joining a twig to the unmeshed
  // spline or to a chord between knots can leave a gap on a tight elbow.
  const len=path.getLengths((seq.length-1)*24)
  function node(i,f=.0){
    const a=len[24*i]
    const t=(f?(1-f)*a+f*len[24*i+24]:a)*segments/len[len.length-1]
    const j=Math.min(Math.floor(t),segments-1)
    return centers[j].clone().lerp(centers[j+1],t-j)
  }
  return node
}

// Spring leaves fold along the midrib. The outer lobes turn down before
// the centre tip. Each petiole starts on the fine arm from its own bud.
function foliage(parent,m,rock){
  const p=[],c=[],uv=[],tri=[]
  const r=rng(6258)
  const shape=[[0,0],[.364,.111],[.478,.835],[.183,.763],[0,1],[-.176,.771],[-.471,.817],[-.362,.107]]
  function leaf(base,a,slope,scale,tone){
    const w=scale*r(.75,1.07),fold=r(.093,.193),arc=r(.087,.211),lean=r(-.417,.417)
    const edge=r(.67,1.29)
    const col=new T.Color(0xbfda55).lerp(new T.Color(0x639632),r(.05,.956))
    const k=p.length/3
    const point=(u,v)=>{
      const x=u*w,z=scale*(v+.035*Math.sin(v*PI))
      const h=scale*(slope*v+arc*Math.sin(v*PI)-fold*Math.abs(u)-.183*v**3+lean*u)
      p.push(base.x+Math.cos(a)*z-Math.sin(a)*x,base.y+h,base.z+Math.sin(a)*z+Math.cos(a)*x)
      uv.push(u+.5,v)
      const light=tone*edge*(.73+v*.34-.211*Math.abs(u))*(1+.44*(base.y-.333))
      c.push(col.r*light,col.g*light,col.b*light)
    }
    point(0,.393)
    for(let j=0;j<shape.length;j++){
      point(...shape[j])
      tri.push(k,k+1+j,k+1+(j+1)%shape.length)
    }
  }
  function crown(axis,b,density,spread=.069){
    for(let i=0;i<density;i++){
      const t=i*2.4+r(-.101,.101)
      const rad=spread*r(.32,1.18)
      const bud=V(b[0]+Math.cos(t)*rad,b[1]-.67*rad+r(-.012,.012),b[2]+Math.sin(t)*rad)
      const origin=axis(1,r(.473,.947))
      const twig=peg(parent,m.rind,origin.toArray(),bud.toArray(),.00175,4,.00073)
      tint(twig,0x98714f).name='Bud'
      for(let j=0;j<8;j++){
        const angle=t+j*2.4
        const stem=origin.clone().lerp(bud,1-.048*j)
        leaf(stem,angle,r(-.581,.428),r(.029,.053),r(.92,1.18))
      }
    }
  }
  const main=[
    [[-.054,.178,.042],[-.011,.267,.016],[.065,.281,.004],[.088,.337,-.012],[.047,.412,-.022],[.075,.486,-.041],[.047,.556,.01]],
    [[.051,.278,.005],[.108,.299,.027],[.127,.366,.068],[.206,.418,.073]],
    [[-.023,.24,.021],[-.089,.28,.002],[-.138,.343,-.046],[-.208,.396,-.067]],
    [[.072,.336,-.011],[.006,.346,.057],[-.073,.414,.083],[-.148,.438,.116]]
  ]
  const axes=main.map((points,i)=>limb(parent,m,points,i===0?.0375:.019,.0048,i?7:11,i?8:15,i*1.87,'Trunk'))
  // Follow the actual crags, passing from the trunk flare to a point below
  // the soil. A root over a rock must keep curving when it goes out of view.
  for(let j=0;j<8;j++){
    const a=-.29+j*TAU/8
    const path=[axes[0](0,.871).toArray()]
    for(let k=0;k<=8;k++){
      const theta=.16+k*.205,angle=a+.118*Math.sin(j-k*.82)
      const dir=V(.121*Math.sin(theta)*Math.cos(angle),.099*Math.cos(theta),.078*Math.sin(theta)*Math.sin(angle))
      const ray=new T.Raycaster(rock.position.clone().addScaledVector(dir,2.4),dir.clone().normalize().negate())
      const [hit]=ray.intersectObject(rock)
      path.push(hit.point.addScaledVector(hit.face.normal,.0016+.002*(1-k/8)).toArray())
    }
    const last=path[path.length-1]
    path.push([last[0]+.007*Math.cos(a),.08,last[2]+.007*Math.sin(a)])
    limb(parent,m,path,.0114,.0027,6,14,a,'Root')
  }
  const shoots=[
    [0,5,-.045,.540,-.019],[0,5,.092,.564,-.064],[0,5,.138,.502,.037],
    [0,6,.002,.568,.043],[0,4,-.076,.509,-.127],[0,4,.079,.469,-.157],
    [1,2,.174,.438,.135],[1,2,.237,.422,-.05],[1,3,.308,.368,.076],
    [1,2,.208,.421,-.137],[1,3,.28,.393,.12],[1,1,.146,.39,.175],
    [2,2,-.199,.395,-.145],[2,2,-.159,.485,-.037],[2,3,-.294,.384,-.041],
    [2,3,-.249,.408,.027],[3,2,-.058,.474,.159],[3,3,-.214,.381,.104],
    [3,2,.04,.463,.123],[3,3,-.141,.446,.132]
  ]
  for(const [branch,j,x,y,z] of shoots){
    const a=axes[branch](j).toArray()
    const b=[x,y-.015,z]
    const mid=[(x+a[0])*.5+r(-.021,.021),(y+a[1])*.5-.027,(z+a[2])*.5+r(-.019,.019)]
    const axis=limb(parent,m,[a,mid,b],.00586,.00184,5,4)
    crown(axis,b,9)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(tri)
  g.computeVertexNormals()
  add(parent,g,m.leaves,[0,0,0],null,'Trident foliage')
}

export function maple(room,m){
  const root=group(room,'Trident maple, 6258',[4.263,0,-.224])
  stand(root,m)
  const plant=group(root,'Rock planting',[0,tray,0])
  const rock=pot(plant,m)
  foliage(plant,m,rock)
}
