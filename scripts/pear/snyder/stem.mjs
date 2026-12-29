import {axis,at,code as K,cross,cubic,dir,lerp,mix,move,path,plane,pi,rng,smooth,tau,V,X,Y,Z,sin,cos} from './shape.mjs'

export const cluster=at(-3,-8,-25)
const upper=[
  [0,-36,0],[-1,0,1],[-1.5,27,2],[1,58,3],[2.1,178,3],
  [3.4,225,3.7],[2.9,247,4.7],[4.1,264,6.2],[7.25,277,8.4],
  [12.4,306,11.2],[13.1,342,12.5],[11.4,469,14.1],[4,583,15.8],
  [-5,719,17.2],[-1,828,22],[5.7,913,27],[8.6,1006,26],
  [8.6,1109,24],[4,1204,16.4],[6.2,1265,17.3],[6,1368,18],
  [6,1427,18],[6,1482,18],[14,1533,10],[21,1578,3],[26,1595,-.8]
]
const leader=path(upper.map(p=>V(...p)))
export function root(h){
  let l=0,r=1
  for(let k=0;k<23;k++){
    const t=(l+r)*.5
    if(leader.getPoint(t).y>h)r=t
    else l=t
  }
  return leader.getPoint((l+r)*.5)
}
function width(h){
  if(h<256){
    return 13.42-2.879*smooth(h,0,255)+7.02*(1-smooth(h,-14,46))+2.17*smooth(h,214,257)
  }
  return 12.71-3.31*smooth(h,261,321)-5.3*smooth(h,298,1376)-1.72*smooth(h,1486,1607)
}

function bark(model,level){
  const {stock,bark,scar}=K
  const n=[26,12,6][level],m=(upper.length-1)*[11,3,1][level]
  const density=width
  model.tube(leader,t=>density(leader.getPoint(t).y),n,m,bark,{
    shape(a,t,p){
      const y=p.y,scar=y-248-15*cos(a)-6*sin(a)
      const heel=1-smooth(y,0,71)
      // A single continuous surface crosses the oblique graft. The
      // new callus rises along both lips with a shallow groove between.
      const cut=scar+1.37*cos(a*4+.337*y)
      const bulge=.109*Math.exp(-cut*cut*.009)-.085*Math.exp(-cut*cut*.26)
      const fold=.075*Math.exp(-Math.abs(cut-4.1)*.17)
      const life=1-smooth(y,1310,1402)
      const r=1+life*(.064*sin(a*2+y*.004)+.04*cos(a*5-y*.012)+heel*.22*sin(5*a-.64)+bulge+fold)
      return [r,0,1.-.49*Math.exp(-cut*cut*.165)+.16*Math.exp(-((cut-4.)**2)*.146)-.22*heel]
    }
  })
  if(level>1)return
  for(let j=0;j<5;j++){
    const a=.81+j*tau/5
    const end=V(47*cos(a),-8,39*sin(a))
    model.tube(cubic(V(1,28,2),V(10*cos(a),14,11*sin(a)),V(24*cos(a),5,23*sin(a)),end),
      [8.4,2.4],level?5:9,level?3:6,stock,{tone:.78})
  }
  for(let i=0;i<3;i++){
    const h=[356,631,817][i],a=[1.96,.36,2.963][i]
    const p=root(h)
    const direction=axis(V(.8*cos(a),.38,.8*sin(a)))
    const end=move(p,direction,width(h)+1.06)
    model.tube(path([p,end]),[4.3,2.86],9,2,bark,{tone:.85})
    model.oval(move(end,direction,.15),plane(direction),[2.47,2.17,.44],11,5,scar,{tone:.84})
  }
}

export function leaf(model,level,start,direction,length,prefer,seed,options={}){
  const rnd=rng(seed)
  const {u,v,w}=plane(direction,prefer)
  const wide=v.clone().negate(),normal=u
  const size=length*rnd(.225,.293),sag=options.sag??rnd(-.32,.46)
  const stem=length*rnd(.337,.626)
  const age=options.bronze??(rnd()<.42),twist=rnd(-.46,.46)
  const end=move(start,w,stem)
  const link=cubic(start,move(start,w,.32*stem).addScaledVector(normal,-length*.043),
    move(end,w,-.33*stem).addScaledVector(normal,-length*.027),end)
  const thin=options.fine&&level===0
  const div=thin?12:level===0?6:level===1?4:2
  const bands=thin?46:level===0?13:level===1?6:3
  const curl=rnd(.22,.63),flex=rnd(.51,.88)
  const stemR=.327+.0035*length
  model.tube(link,[stemR*1.17,stemR*.594],thin?7:level?3:5,thin?5:2,K.shoot,{tone:rnd(.82,1.37)})
  function leafPoint(a,t,i,j){
    const transverse=Math.pow(Math.max(0,sin(pi*t)),.682)*(1.121-.257*t)+(thin?.018:.059)
    const teeth=(j%2?.976:1.016)
    const x=a*size*transverse*teeth
    const deviation=size*(.124*sin(4.1*t)-.23*t)
    const roll=twist*(t-.36)
    const smile=Math.abs(a)**1.36*curl*size*transverse*(.823+.271*cos(7.*t+twist*8.))
    const edge=size*.08*cos(21*t+.66)*t*transverse
    const p=move(end,w,length*t)
      .addScaledVector(wide,x*cos(roll)+deviation)
      .addScaledVector(normal,(x*sin(roll)+smile+edge)+length*(.057*sin(pi*t)-sag*t*t))
    return [p,1-.08*t+.064*a,flex*t,.5+.5*a,t]
  }
  model.spread(div,bands,age?K.bronze:K.leaf,leafPoint)
  if(thin){
    const ribs=[]
    for(let j=0;j<8;j++)ribs.push(leafPoint(0,j/8,0,j)[0])
    model.tube(path(ribs),[.176,.03],5,14,K.shoot,{tone:1.37})
    for(let j=1;j<bands-1;j++)for(const sign of [-1,1]){
      const t=j/bands,p=leafPoint(sign,t,0,j)[0]
      const q=move(p,wide,sign*rnd(.16,.52)).addScaledVector(w,rnd(.035,.343)).addScaledVector(normal,rnd(.04,.19))
      model.hair(p,q,axis(w.clone().addScaledVector(normal,rnd(-1,1))),.018,K.hair,.9,t*flex)
    }
  }
}

function scales(model,base,direction,length,radius,level,seed){
  const frame=plane(direction),r=rng(seed)
  const center=move(base,frame.w,length*.43)
  model.oval(center,frame,[radius,radius*.86,length*.5],level?5:8,level?3:6,K.scale,{
    tone:(a,t)=>.8+.24*t+.155*sin(3*a+3.41*t),shape:(a,t)=>[1.17-.51*t]
  })
  if(level)return
  for(let i=0;i<3;i++){
    const side=frame.radial(i*2.4-.1)
    const up=axis(move(frame.w,side,.18))
    const p=move(base,side,radius*.735).addScaledVector(frame.w,length*r(.24,.36))
    model.oval(p,plane(up,side),[.32*radius,.585*radius,length*.311],7,5,K.scale,{tone:r(.55,.827)})
  }
}

export function stem(model,level){
  bark(model,level)
  const rand=rng(764)
  const axes=[
    [673,V(-79,710,34),V(-152,821,80),V(-173,916,89),5.06],
    [854,V(91,891,-47),V(221,967,-82),V(249,1102,-92),4.68],
    [951,V(-83,1006,38),V(-155,1092,-52),V(-169,1195,-128),3.93],
    [1032,V(16,1068,81),V(7,1109,121),V(-39,1160,169),3.79],
    [1154,V(-32,1220,13),V(-105,1292,-13),V(-129,1394,-38),3.16],
    [1121,V(56,1163,46),V(90,1195,143),cluster,4.72]
  ]
  for(const [i,[h,a,b,c,r]] of axes.entries()){
    const flowering=i===axes.length-1
    const rail=cubic(root(h),a,b,c)
    const m=level===0?17:level===1?8:4
    model.tube(rail,t=>lerp(r,flowering?2.82:1.36,t)+.36*(1-smooth(t,.0,.15)),[10,6,4][level],m,K.bark,{
      shape:(u,t)=>[1.+.049*sin(3*u+.63*t)+.035*sin(2*u+2.3*t),0,.893+.134*t]
    })
    for(let j=0;j<6;j++){
      const t=.196+.153*j+rand(-.031,.027)
      const p=rail.getPoint(t),tangent=rail.getTangent(t)
      const outward=plane(tangent).radial(j*2.39996+i)
      const direction=axis(move(tangent,outward,.88+.5*sin(i+j)))
      const bud=move(p,outward,lerp(r,1.36,t)-.71)
      if(level!==2&&!flowering)scales(model,bud,direction,3.77,1.47,level,8*i+j)
      if(j<2||flowering&&j>3)continue
      for(let k=0;k<(j===5?5:2);k++){
        if(i===4&&j!==5)continue
        const forward=move(tangent,plane(tangent).radial(2.399*k+.76*i+j),1.+.71*sin(i+j+k))
        leaf(model,level,p,forward,(i===4?18.:37.)+(j===5?8.:6.)*sin(i+3*k+4*j),Y,733+193*i+41*j+k)
      }
    }
  }
  const crown=root(1584)
  for(let k=0;k<5;k++){
    const a=2.39996*k
    leaf(model,level,crown,V(cos(a)*1.75,.46,sin(a)*1.75),23+3*cos(k),Y,295+k,{sag:.346})
  }
  if(level<2){
    for(let i=0;i<17;i++){
      const h=397+i*66+6*sin(i*8.47)
      const a=i*2.399
      const flank=V(cos(a),0,sin(a))
      const p=move(root(h),flank,width(h)-.45)
      const o=axis(move(Y,flank,.33))
      scales(model,p,o,5.36,1.59,level,438+i)
    }
    scales(model,root(1594),dir(root(1557),root(1595)),15.86,3.89,level,2228)
    // Three small leaf rosettes from the leader.
    for(const [i,h] of [473,593,786,873,974,1117,1249,1528].entries()){
      const a=i*2.39996
      for(let j=0;j<3;j++){
        const p=root(h)
        const m=V(cos(a+j*.7),.58,sin(a+j*.7))
        leaf(model,level,p,m,(h>1200?25:38)+6*sin(i+j),Y,1844+i*7+j)
      }
    }
  }
}
