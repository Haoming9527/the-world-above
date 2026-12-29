import {Float32BufferAttribute,InstancedBufferGeometry,Vector3} from 'three'

// A short-straw bread wheat. Positions are local metres. The stem tips
// take the same load as their spikelets, so wind can bend the whole
// plant by elevation. The spike axis and old leaf bases remain attached.
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const along=(a,b,d)=>a.clone().addScaledVector(b,d)
const tint=(a,q)=>a.map(c=>c*q)
const lerp=(a,b,t)=>a.map((c,i)=>c+t*(b[i]-c))
const upright=v(0,1,0)

function plant(seed){
  let state=(Math.imul(seed,0x7feb352d)^786423)>>>0
  function rand(lo=0,hi=1){
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return lo+(hi-lo)*state/4294967296
  }
  // Tillers extend from one crown. A more mature stem has a firmer
  // upper leaf, a heavier ear, and less green left on the main shaft.
  return [0,1,2].map(i=>{
    const sweep=2.0943951*i+rand(-.37,.37)
    const load=[.57,.15,.984][i]+rand(-.13,.13)
    const height=[.734,.684,.707][i]+rand(-.014,.016)
    const head=rand(.074,.083)
    const radius=rand(.00546,.00656)
    const fade=rand(.368,.846)+.119*load
    return {
      sweep,height,head,radius,
      stalk:lerp([.182,.218,.067],[.469,.304,.076],fade),
      hull:tint(lerp([.339,.313,.083],[.607,.341,.109],fade),rand(.714,1.069)),
      spread:rand(.012,.033),offset:rand(.005,.008),
      nod:rand(.088,.18)+.14*load,
      drop:.185+1.001*load,twist:rand(-1.21,1.91),
      lean:rand(-.013,.012),
      leaves:[0,1,2].map(j=>({
        turn:sweep+Math.PI*j+rand(-.89,.28),
        width:rand(.009,.0145),length:rand(.122,.164),
        tip:rand(2.62,3.37)-.46*j,
        curl:rand(.84,2.82)*(rand()<.5?-1:1),
        cast:rand(-.043,.043)
      })),
      nodes:Array.from({length:15},(_,k)=>({
        angle:rand(-.15,.15),
        husk:rand(.884,1.124)*(.668+.332*Math.sin((k+.884)*Math.PI/15)),
        tone:rand(.81,1.17),
        whisker:rand(.021,.04)*(.69+.62*k/14),
        bend:rand(.108,.455)
      }))
    }
  })
}

function shape(data,p,n,c){
  const id=data.p.length/3
  data.p.push(p.x,p.y,p.z)
  n.normalize()
  data.n.push(n.x,n.y,n.z)
  const limit=.894/Math.max(.894,c[0],c[1],c[2])
  data.c.push(c[0]*limit,c[1]*limit,c[2]*limit)
  return id
}

// Smooth-shaded triangular internodes. At walking height the shaft is
// only a few samples wide. Keep the rim and normals continuous.
function tube(data,rows,cap=false){
  let last
  for(const {p,u,b,r,c} of rows){
    const ring=[]
    for(let j=0;j<3;j++){
      const a=j*2.0943951
      const normal=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(b,Math.sin(a))
      ring.push(shape(data,along(p,normal,r),normal,c))
    }
    if(last)for(let j=0;j<3;j++){
      const k=(j+1)%3
      data.i.push(last[j],ring[j],last[k],last[k],ring[j],ring[k])
    }
    last=ring
  }
  if(cap){
    const {axis,c}=rows.at(-1)
    for(const j of [0,2,1]){
      const p=v().fromArray(data.p,3*last[j])
      data.i.push(shape(data,p,axis.clone(),c))
    }
  }
}

function lamina(data,base,leaf,stem,rank,count,fold){
  const {turn,width,length,tip,curl,cast}=leaf
  const side=v(-Math.sin(turn),0,Math.cos(turn))
  const out=v(Math.cos(turn),0,Math.sin(turn))
  const dry=[.284,.149,.051]
  const living=lerp([.144,.178,.038],stem.stalk,.59)
  const centre=base.clone()
  let left,right,rib
  for(let j=0;j<=count;j++){
    const t=j/count
    // Each blade gradually twists through the arch of its midrib.
    const a=.32+(tip-.32)*t
    const tangent=along(upright.clone().multiplyScalar(Math.cos(a)),out,Math.sin(a))
    const cross=side.clone().applyAxisAngle(tangent,curl*t*t)
    const normal=tangent.clone().cross(cross)
    if(j){
      const half=a-.5*(tip-.32)/count
      centre.addScaledVector(out,Math.sin(half)*length/count)
        .addScaledVector(upright,Math.cos(half)*length/count)
        .addScaledVector(side,cast/count*t)
    }
    const scale=width*(.5-.41*Math.pow(t,2.2))*(j?1:.27)
    const c=lerp(living,dry,Math.min(.98,.85-.32*rank+.53*t*t))
    if(j===count){
      const point=shape(data,centre,normal,tint(c,.79))
      if(fold)data.i.push(left,point,rib,rib,point,right)
      else data.i.push(left,point,right)
      break
    }
    const l=shape(data,along(centre,cross,-scale),along(normal,cross,-.33),tint(c,.86))
    const r=shape(data,along(centre,cross,scale),along(normal,cross,.33),c)
    if(fold){
      const mid=shape(data,along(centre,normal,.225*scale),normal,tint(c,1.17))
      if(j)data.i.push(left,l,rib,rib,l,mid,rib,mid,right,right,mid,r)
      rib=mid
    }else if(j)data.i.push(left,l,right,right,l,r)
    left=l;right=r
  }
}

function awn(data,from,beard,across,n,fine,c,root){
  const a=root??shape(data,from,n.clone(),c)
  const b=shape(data,along(from,across,2*fine),n.clone(),tint(c,.91))
  const d=shape(data,beard,n.clone(),tint(c,1.21))
  data.i.push(a,d,b)
}

// The lower pair of florets are large enough to see at close range.
// Give each one its own ridge and point. They nest around the rachis
// and lie over the foot of the next pair.
function florets(data,j,axis,p,ray,rim,w,mark,c,arc){
  const tips=[]
  const crotch=along(along(p,axis,.003),ray,.539*w)
  for(const side of [-1,1]){
    const tilt=.74+mark.angle*side*.973
    const outward=along(ray,rim,side*tilt).normalize()
    const across=outward.clone().cross(axis).normalize()
    const delta=(.000704+.0017*mark.angle)*side
    const station=(h,u,v)=>along(along(along(along(p,axis,h+delta),ray,u*w),rim,v*w*side),arc,.5*h*h)
    const normal=(a,t)=>along(along(outward,across,a),axis,t)
    const muzzle=station(.01444,.819,.677+mark.angle*.77)
    const shoulder=station(.00344,.204,.18)
    const lap=station(.00821,.328,.319)
    const pigment=tint(c,side===1?1.105:.881)
    const base=shape(data,p,normal(0,-1.26),tint(pigment,.259))
    const keel=shape(data,station(.00646,.846,.587),outward.clone(),tint(pigment,1.296))
    const tip=shape(data,muzzle,normal(0,1.39),tint(pigment,1.09))
    const a=shape(data,along(shoulder,across,-.514*w),normal(-1.7,-1.07),tint(pigment,.357))
    const b=shape(data,along(shoulder,across,.514*w),normal(1.7,-1.07),tint(pigment,.482))
    const l=shape(data,along(lap,across,-.659*w),normal(-1.89,.49),tint(pigment,.677))
    const r=shape(data,along(lap,across,.659*w),normal(1.89,.49),tint(pigment,.758))
    data.i.push(base,a,keel,base,keel,b,keel,a,l,keel,r,b,keel,l,tip,keel,tip,r)
    tips.push(tip)
    const length=mark.whisker*(side<0?.753+mark.angle:1.07)
    const through=along(muzzle,axis,length)
    through.addScaledVector(ray,.75*mark.bend*length).addScaledVector(rim,(side*.15+mark.angle)*length)
    const breadth=along(across,outward,.86*Math.cos(j*1.928)).normalize()
    awn(data,muzzle,through,breadth,outward,.000326,pigment,tip)
  }
  const join=shape(data,crotch,ray.clone(),tint(c,.24))
  data.i.push(join,tips[0],tips[1])
}

function shoot(data,s,compact,detail){
  const detailed=detail&&!compact,mini=detail&&compact
  const {sweep,height,head,spread,offset,nod,drop,radius,hull,stalk}=s
  const radial=v(Math.cos(sweep),0,Math.sin(sweep))
  const side=v(-radial.z,0,radial.x)
  function shaft(t){
    const bow=Math.max(0,(t-.84)/.16)
    const p=along(v(0,height*t,0),radial,offset+spread*t+.078*height*Math.tan(nod)*bow*bow)
    p.addScaledVector(side,s.lean*t)
    const basis=radial.clone().addScaledVector(upright,-bow*Math.tan(nod)).normalize()
    const u=along(basis.clone().multiplyScalar(Math.cos(s.twist)),side,Math.sin(s.twist))
    const b=along(side.clone().multiplyScalar(Math.cos(s.twist)),basis,-Math.sin(s.twist))
    const node=detailed&&(.25===t||.52===t||.74===t)
    return {p,u,b,r:(.0031-.00126*t)*(node?1.165:1),c:tint(stalk,(.75+.25*t)*(node?.714:1))}
  }
  const collar=shaft(1).p
  const knots=compact?[0,.74,1]:detailed?[0,.25,.262,.52,.532,.74,.752,.918,1]:[0,.25,.52,.74,1]
  tube(data,knots.map(shaft))
  const levels=[.25,.52,.74],cuts=compact?[0,2,2]:detailed?[3,4,6]:[2,2,4]
  for(const [j,n] of cuts.entries()){
    if(!n)continue
    const foot=compact?shaft(0).p.lerp(shaft(.74).p,levels[j]/.74):shaft(levels[j]).p
    lamina(data,foot,s.leaves[j],s,j,n,detailed)
  }
  // An arc of constant length, bent progressively further toward the
  // tip by the weight of filling grain. The basis turns with the ear.
  function spike(t){
    const beta=nod+drop*t,phase=s.twist+.96*t
    const p=along(collar,radial,(Math.cos(nod)-Math.cos(beta))*head/drop)
    p.y+=(Math.sin(beta)-Math.sin(nod))*head/drop
    const axis=along(v(0,Math.cos(beta),0),radial,Math.sin(beta))
    const cross=along(v(0,-Math.sin(beta),0),radial,Math.cos(beta))
    const u=cross.clone().multiplyScalar(Math.cos(phase)).addScaledVector(side,Math.sin(phase))
    const b=side.clone().multiplyScalar(Math.cos(phase)).addScaledVector(cross,-Math.sin(phase))
    const reach=compact?(t>1?.00122:mini?.00391:.0081):(.00205+.00032*Math.sin(Math.PI*t))
    const r=t===0?shaft(1).r:reach
    return {p,axis,u,b,r,c:tint(hull,compact?(t===0?.62:t>1?.85:1):.55)}
  }
  const stops=compact?[0,.57,1.09]:detailed?[0,.25,.5,.75,1.03]:[0,.341,.676,1.04]
  const sections=stops.map(spike)
  tube(data,sections,true)
  // The fine axis is curved. Anchor every spikelet to the interpolated
  // polygonal centre, which can differ by a millimetre on coarser tiers.
  function anchor(t){
    let k=0
    while(stops[k+1]<t)k++
    const f=(t-stops[k])/(stops[k+1]-stops[k])
    return sections[k].p.clone().lerp(sections[k+1].p,f)
  }
  // The two rows of spikelets occupy alternate notches of the rachis.
  // One folded glume pair describes the several grains at each notch.
  const count=mini?10:15
  for(let j=0;j<count;j++){
    if(compact&&!mini&&![3,6,9,12,13].includes(j))continue
    const t=j/count
    const mark=s.nodes[Math.round(15*t)]
    const {angle,husk,tone,whisker,bend}=mark
    const {u,b,axis}=spike(t)
    const p=anchor(t)
    const sign=j%2?1:-1
    const ray=u.clone().multiplyScalar(sign).addScaledVector(b,angle+.088*sign).normalize()
    const rim=ray.clone().cross(axis).normalize()
    const w=radius*husk
    const c=tint(hull,tone)
    if(detailed){
      const arc=along(v(0,-Math.sin(nod+drop*t),0),radial,Math.cos(nod+drop*t)).multiplyScalar(drop/head)
      florets(data,j,axis,p,ray,rim,w,mark,c,arc)
      continue
    }
    const nose=along(p,axis,mini?.0174:.0153)
    nose.addScaledVector(ray,(mini?1.29:.825)*w).addScaledVector(rim,angle*w*1.69)
    let root
    if(mini){
      const back=along(along(p,axis,.0079),ray,.561*w)
      const base=shape(data,p,along(ray,axis,-1.),tint(c,.479))
      const tip=root=shape(data,nose,along(ray,axis,.6),tint(c,1.28))
      const a=shape(data,along(back,rim,-.974*w),along(ray,rim,-.85),tint(c,.778))
      const d=shape(data,along(back,rim,.974*w),along(ray,rim,.85),tint(c,1.017))
      data.i.push(base,a,tip,base,tip,d)
    }else if(!compact){
      const fill=along(p,axis,.0058)
      const base=shape(data,p,along(ray,axis,-1.22),tint(c,.30))
      const keel=shape(data,along(fill,ray,w*1.14),ray.clone(),tint(c,1.432))
      const tip=root=shape(data,nose,along(ray,axis,1.69),tint(c,1.18))
      const shoulder=along(along(p,axis,.00322),ray,-.13*w)
      const lap=along(along(p,axis,.00826),ray,.113*w)
      const a=shape(data,along(shoulder,rim,-.532*w),along(along(ray,rim,-1.94),axis,-.89),tint(c,.467))
      const d=shape(data,along(shoulder,rim,.532*w),along(along(ray,rim,1.94),axis,-.89),tint(c,.49))
      const l=shape(data,along(lap,rim,-.885*w),along(along(ray,rim,-2.13),axis,.98),tint(c,.686))
      const r=shape(data,along(lap,rim,.885*w),along(along(ray,rim,2.13),axis,.98),tint(c,.922))
      data.i.push(base,a,keel,base,keel,d,keel,a,l,keel,r,d,keel,l,tip,keel,tip,r)
    }
    if(mini?![3,6,8,9].includes(j):!compact&&j===0)continue
    const from=mini||!compact?nose:p
    const beard=along(from,axis,whisker)
    beard.addScaledVector(ray,bend*whisker).addScaledVector(rim,angle*whisker)
    const breadth=along(rim,ray,Math.sin(j*2.49)).normalize()
    const fine=compact?(mini?.000546:.000645):.000386
    awn(data,from,beard,breadth,ray,fine,c,root)
  }
}

// Each seed describes the same individual at all four resolutions.
// compact chooses the smaller pair. detailed adds spikelet relief.
export function ears(compact=false,seed=0,detailed=false){
  const data={p:[],n:[],c:[],i:[]}
  for(const s of plant(seed))shoot(data,s,compact,detailed)
  const g=new InstancedBufferGeometry()
  g.name='Wheat tillers'
  for(const [name,values] of [['position',data.p],['normal',data.n],['pigment',data.c]]){
    g.setAttribute(name,new Float32BufferAttribute(values,3))
  }
  g.setIndex(data.i)
  return g
}
