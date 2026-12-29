import {F,N,U,W,at,axis,code as K,cross,cubic,dir,lerp,mix,move,plane,pi,radial,rng,tau,V,X,Y,Z,sin,cos,smooth} from './shape.mjs'
import {cluster,leaf} from './stem.mjs'

// The first flower is lateral in a corymb. Small pedicel offsets at the
// short axis bring later flowers up around it over the following days.
export const buds=[
  [-16.56,10.41,-6.03,4.21], [16.48,15.23,-11.7,3.66], [22.013,-5.69,-5.18,4.67],
  [-24.34,-3.83,-6.54,3.41], [-8.07,21.31,-11.37,3.23]
]
const petals=[
  [.187,13.62,10.95,.255,.128], [1.416,14.31,10.17,.53,-.674],
  [2.73,13.86,11.31,.471,-1.12], [3.988,14.26,10.91,.207,.61],
  [5.245,14.08,11.33,.367,-.77]
]
function corolla(model,level){
  const n=[29,10,4][level],m=[36,11,4][level]
  for(const [j,[a,length,breadth,open,skew]] of petals.entries()){
    const major=radial(a),side=radial(a+pi*.5)
    const phase=1.039+j*3.731
    model.spread(n,m,K.petal,(x,v)=>{
      const t=.5-.5*cos(pi*v)
      const spread=(.033+.971*sin(pi*v))*(.452+1.006*t)
      const perimeter=.041*sin(17*t+1.2*x+phase)+.016*cos(42*t+2.8*x+7*phase)
      const reach=1.827+(length-.806)*t
      const w=breadth*.5*spread*x*(1.+perimeter+.048*x*sin(3*t+phase))
      const notch=(j%2?.493:.18)*Math.exp(-Math.pow(9*(t-.985),2))*cos(.987*w+phase)
      const radialReach=reach+.162*skew*w-.011*w*w+notch
      const tangential=w+skew*t*t+.354*sin(pi*t)*cos(phase+4*t)
      const curl=(.514+.384*j)*sin(2.4*t+phase)
      const folds=.063*sin(13*x+1.54*t+phase)+.041*sin(27*x+.842*t+7.6*phase)+.039*cos(18*t*x+phase)
      const veil=t*t*(.199*sin(1.21*w+phase)+.066*sin(4.33*w-2.47*phase))
      const edgeLift=spread*(x*x*(1.09+.643*sin(5.6*t+phase))+.172*x*x*x+folds)
      const rise=.24+open*length*t+1.27*sin(1.18*pi*t)+.44*curl*t+edgeLift+veil+(.61*skew+.214)*w*.527
      const p=move(F,major,radialReach).addScaledVector(side,tangential).addScaledVector(N,rise)
      const tone=.924+.059*cos(phase)+.048*t-.025*sin(x*9.2+phase)
      return [p,tone,t*t*.19,.5+.5*x,t]
    })
  }
  // Nectar lies in a shallow cup with five green openings.
  const rings=[[-3.13,.81],[-2.17,1.73],[-.94,2.23],[-.1,2.51],[.27,2.11],[.12,1.8],[-.17,1.29],[-.32,.63]]
  let last
  for(let i=0;i<rings.length;i++){
    const [h,r]=rings[i],ids=[]
    const sides=level?10:35
    for(let k=0;k<sides;k++){
      const a=tau*k/sides
      const p=move(F,N,h+.116*sin(5*a+.61)).addScaledVector(radial(a),r*(1.+.051*sin(5*a+.587)))
      ids.push(model.add(p,k/sides,i/(rings.length-1),K.throat,.84+.22*i/(rings.length-1)))
    }
    if(!i)model.cap(ids,model.add(move(F,N,-3.19),.5,0,K.throat),false)
    model.ring(ids,last)
    last=ids
  }
  model.cap(last,model.add(move(F,N,-.37),.5,1,K.throat),true)
  if(level===2)return
  const rnd=rng(431)
  // Two less regular arcs of stamens inevitably differ in height as they
  // open. A short connective joins the two red pollen sacs to one filament.
  for(let j=0;j<20;j++){
    const a=tau*j/20+rnd(-.103,.103),v=radial(a),s=radial(a+pi*.5)
    const odd=j%2===1
    const upper=odd?rnd(3.36,5.57):rnd(5.11,7.021)
    const stemWidth=rnd(.123,.153)
    const r=odd?rnd(1.913,2.25):rnd(2.04,2.37)
    const spread=odd?rnd(2.156,3.792):rnd(4.323,5.761)
    const base=move(F,v,r)
    const p=move(F,N,upper).addScaledVector(v,spread).addScaledVector(s,rnd(-.512,.462))
    const curve=cubic(base,move(base,N,1.31).addScaledVector(v,.682),
      move(p,N,-rnd(1.43,2.16)).addScaledVector(s,rnd(-.35,.35)).addScaledVector(v,-rnd(.26,1.179)),p)
    model.tube(curve,[stemWidth,stemWidth*.735],level?4:7,level?3:8,K.thread,{tone:rnd(.83,1.08),wind:.046})
    const tangent=axis(move(s,v,rnd(-.91,.824)).addScaledVector(N,rnd(-1.044,.863)))
    const frame=plane(tangent,v)
    const stain=rnd(.695,1.361)
    const out=rnd(.527,.762)
    const dry=j===2||j===8||j===11||j===15
    const splay=[rnd(.102,.21),rnd(.102,.21)]
    if(level){
      model.oval(p,frame,[.41,.37,out],6,4,K.anther,{tone:(dry?.65:.94)*stain,wind:.047})
      if(dry)for(let i=0;i<19*3;i++)rnd()
      continue
    }
    const lobe=rng(1471+j*97)
    // At the inner end the two pollen sacs share a bulbous connective.
    // Each theca splays and narrows toward its outer seam.
    model.oval(move(p,tangent,-out*.436),frame,[.365,.253,.291],9,6,K.anther,{tone:.74*stain,wind:.047})
    const pigment=stain*(dry?.671:.944)
    for(const sign of [-1,1]){
      const center=move(p,frame.u,.188*sign).addScaledVector(tangent,lobe(-.079,.092))
      const angle=axis(move(tangent,frame.u,sign*splay[(sign+1)/2]).addScaledVector(frame.v,lobe(-.249,.187)))
      model.oval(center,plane(angle,frame.u),[lobe(.242,.299),lobe(.239,.301),out*lobe(.762,1.031)],11,9,K.anther,{
        tone:(a,t)=>pigment*(.712+.378*sin(t*pi)),wind:.047,
        shape:(a,t)=>[1.26-.116*sin(pi*t)**8-.167*t+.096*sin(4*a+3.*t)+.127*sin(2.*a+3.*t),
          .126*cos(2*a+.18*t)*sin(pi*t),.873+.179*cos(2*a+.43*t)]
      })
    }
    // Just a few ripe openings on the tips. The other thecae still
    // contain their pollen. Grains are on the scale of tens of microns.
    if(dry)for(let i=0;i<19;i++){
      const axial=rnd(-.47,.47)
      const pos=move(p,frame.w,axial).addScaledVector(frame.v,.265-.25*axial*axial)
      pos.addScaledVector(frame.u,rnd(-.11,.11))
      model.oval(pos,frame,[.026,.029,.031],4,2,K.pollen,{tone:rnd(.81,1.13),wind:.047})
    }
  }
  for(let j=0;j<5;j++){
    const a=tau*j/5+.386,v=radial(a),s=radial(a+pi*.5)
    const base=move(F,N,-.49).addScaledVector(v,.41)
    const p=move(F,N,rnd(3.74,5.68)).addScaledVector(v,rnd(.789,1.39)).addScaledVector(s,rnd(-.542,.62))
    const center=cubic(base,move(base,N,2.44),move(p,N,-1.067).addScaledVector(v,-.65),p)
    model.tube(center,[.185,.092],level?4:8,level?3:7,K.style,{tone:rnd(.73,1.13),wind:.04})
    model.oval(p,plane(center.getTangent(1.),v),[.216,.198,.144],level?5:9,level?3:6,K.style,
      {tone:.68,wind:.04})
  }
}

function sepal(model,level,center,frame,a,width,height,seed,closed){
  const rnd=rng(seed),v=frame.radial(a),s=frame.radial(a+pi*.5),n=frame.w
  const reach=rnd(.839,1.22)*height
  const sweep=rnd(-.49,.69),curl=rnd(-.53,.16)
  function tissue(x,t){
    const arch=sin(pi*t)
    const w=width*(.031+(1.-.953*t)*(.759+1.086*arch))
    const h=closed?(-1.115+1.49*t)*height:-1.74+1.39*t+reach*curl*t*t
    const d=closed?(height*(.436+1.082*t+.273*arch-.382*t*t)):(1.71+reach*t*.866)
    const p=move(center,n,h+x*x*.18*arch).addScaledVector(s,x*w+sweep*t*t)
      .addScaledVector(v,d-(closed?.51:.12)*x*x*arch)
    return [p,.76+.235*t+.073*x,.026*t]
  }
  model.spread(level?2:5,level?3:9,K.sepal,tissue)
  if(!level)for(let i=0;i<(closed?17:24);i++){
    const sign=i%2?-1:1,t=rnd(.07,.97)
    const p=tissue(sign,t)[0]
    const tip=move(p,s,sign*rnd(.051,.185)).addScaledVector(v,rnd(.01,.112)).addScaledVector(n,rnd(-.053,.079))
    model.hair(p,tip,axis(move(n,v,rnd(-.24,.31))),.0083,K.hair,rnd(.731,1.211),.026*t)
  }
}

function closedBud(model,level,p,normal,r,index){
  const frame=plane(normal,X)
  const rnd=rng(164+index*237)
  const tint=rnd(.894,1.016)
  const length=r*rnd(.975,1.173)
  const skew=rnd(.641,.923)
  if(level){
    model.oval(p,frame,[r*.96,r,length],level===1?8:5,level===1?6:3,K.bud,{tone:tint})
  }else{
    // Successive petals overlap as their cups turn inward. Each has a
    // lip, and the white tip occupies only a small opening on the youngest.
    model.oval(move(p,frame.u,.041*r),frame,[r*.864,r*.849,length*.978],13,9,K.bud,{tone:tint*.993})
    for(let j=0;j<5;j++){
      const a=j*tau/5+index*1.32,rise=rnd(-.164,.186)
      const cap=1.443+rise*.76+.081*sin(3*index+j*.86)
      model.spread(11,15,K.bud,(x,v)=>{
        // The white tips are folded, with round corners tucked under the
        // following petal. Angular separation decreases at both ends.
        const t=.5-.5*cos(pi*v)
        const taper=(.105+.895*Math.sqrt(1.-Math.min(1.,t**9)))
        const l=x*taper
        const corner=t**3*l*l
        const angle=-1.14+t*(1.14+cap)-.182*corner+.092*l*t+.025*cos(l*5.+3.*t+j)*t*t
        const h=sin(angle)*(1.+.019*cos(4*l+4*t+j)*t*t)
        const width=.891-.091*l+.038*cos(1.8*t+l*4.+j)+.454*t
        const d=r*(cos(angle)*(.968+.118*l+.039*sin(2.7*l+j+t))+.052*t+.018*sin(j*4.6+index+t*2.4))
        const side=frame.radial(a+l*width+skew*(t-.5))
        const q=move(p,normal,length*h).addScaledVector(side,d).addScaledVector(frame.u,.097*r*t*t)
        return [q,tint*(.967+.063*cos(x*2.18+j)),.032*t,.5+.5*x,t]
      })
    }
  }
  if(level>1)return
  model.oval(move(p,normal,-length*.786),frame,[.818*r,.806*r,.584*r],level?6:10,level?3:7,K.sepal,{tone:.88})
  for(let k=0;k<5;k++){
    sepal(model,level,p,frame,1.31*index+tau*k/5,r*.377,r,565+index*14+k,true)
  }
}

function calyx(model,level){
  const frame=plane(N,U)
  if(level===2)return
  for(let k=0;k<5;k++){
    const a=petals[k][0]+.629
    sepal(model,level,F,frame,a,1.417,6.26,3626+k,false)
  }
  if(level)return
  const hairs=rng(719)
  for(let i=0;i<237;i++){
    const a=hairs(0,tau),r=hairs(.64,1.927)
    const p=move(F,radial(a),r).addScaledVector(N,(r-1.16)*.434-.244)
    const q=move(p,N,hairs(.143,.394)).addScaledVector(radial(a+hairs(-.872,.881)),hairs(-.156,.081))
    model.hair(p,q,radial(a+pi*.5),.0114,K.hair,hairs(1.09,1.59))
  }
  const rnd=rng(82)
  for(let i=0;i<163;i++){
    const a=rnd(0,tau),t=rnd(.08,.91),r=lerp(1.022,2.256,t)
    const p=move(F,N,-3.17+3.178*t).addScaledVector(radial(a),r)
    const q=move(p,radial(a),rnd(.15,.479)).addScaledVector(N,rnd(.015,.39))
    model.hair(p,q,radial(a+pi*.5),.0091,K.hair,rnd(.87,1.09))
  }
}

export function blossom(model,level){
  const rnd=rng(2033)
  const targets=[F,...buds.map(item=>at(...item))]
  const axisEnd=at(-4,-2,-21)
  model.tube(pathTo(axisEnd),[2.57,1.097],level?6:11,level?3:7,K.shoot)
  function pathTo(end){return cubic(cluster,move(cluster,N,2.),move(end,W,-2.11),end)}
  for(const [i,p] of targets.entries()){
    const start=mix(cluster,axisEnd,i/6)
    const toward=dir(start,p)
    const direction=i?axis(move(toward,Y,.353).addScaledVector(N,.38)):N
    const reach=i?buds[i-1][3]:2.9
    const end=move(p,direction,-.816*reach)
    let bend=radial(i*1.7)
    bend=axis(move(bend,Y,-.656))
    const pedicel=cubic(start,move(start,toward,7.2).addScaledVector(bend,3.276),move(end,direction,-7.36),end)
    const width=i?.491:.614
    model.tube(pedicel,t=>width*(1.23-.347*t+.714*smooth(t,.81,1.)),level?5:9,level?5:15,K.shoot,
      {tone:(a,t)=>.918+.124*t+.021*sin(a*7+t*.41)})
    if(!level)for(let j=0;j<79;j++){
      const a=rnd(0,tau),t=rnd(.071,.992),q=pedicel.getPoint(t),ax=pedicel.getTangent(t)
      const side=plane(ax).radial(a)
      const root=move(q,side,width*(1.17-.347*t+.714*smooth(t,.81,1.)))
      const tip=move(root,side,rnd(.05,.276)).addScaledVector(ax,rnd(.073,.298))
      model.hair(root,tip,cross(side,ax),.0091,K.hair,rnd(.74,1.15))
    }
    if(i)closedBud(model,level,p,direction,reach,i)
  }
  corolla(model,level)
  calyx(model,level)
  // An opening made by a folded pair of leaves lets the bee approach
  // the newly open flower from the outer edge of the row.
  const leaves=[
    [-1.07,.48,-.47,29.3],[-.72,-.71,-.35,24.3],
    [.89,.27,-.36,28.9],[.78,-.54,-.19,27.3],
    [-.18,.95,-.61,29.22],[-.12,-.45,.53,21.1],
    [-.78,.29,-.04,18.022]
  ]
  for(const [j,[x,y,z,length]] of leaves.entries()){
    const direction=axis(move(move(U.clone().multiplyScalar(x),W,y),N,z))
    const root=move(cluster,N,-j*.597).addScaledVector(W,-j*.612)
    leaf(model,level,root,direction,length,move(N,Y,.24),1328+j,{fine:true,sag:.126+.165*sin(3.439*j)})
  }
}
