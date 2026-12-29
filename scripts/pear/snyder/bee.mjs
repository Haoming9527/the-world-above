import {axis,code as K,cross,cubic,dir,lerp,mix,move,path,plane,pi,rng,tau,V,X,Y,Z,sin,cos} from './shape.mjs'

// A red mason bee. Body axis is +X. The ventral pollen brush belongs
// to the abdomen. It is warm ochre even when the legs are almost bare.
export function mason(body,wings){
  const r=rng(862735)
  const waist=V(-1.3,.014,.032)
  const thorax=V(.05,0,0)
  const face=V(2.628,0,-.389)
  const upright=plane(Z)
  body.oval(thorax,upright,[1.86,1.57,1.56],19,15,K.thorax,{tone:(a,t)=>.98+.137*cos(a*3.+t*8.4)})
  body.oval(face,upright,[1.184,1.49,1.46],16,11,K.dark,{tone:.811,shape:(a,t)=>[1.-.041*cos(7.*a)*sin(4.*pi*t),.022*cos(7.*a+t*9.)]})
  body.oval(waist,upright,[.675,.77,.93],10,6,K.dark)
  const xAxis=plane(X,Y)
  const bristle=(origin,normal,len,width,kind,tone,comb=.42)=>{
    const brush=plane(normal)
    const side=brush.radial(r(0,tau))
    const tip=move(origin,normal,len).addScaledVector(X,-comb*len).addScaledVector(side,len*r(-.63,.63))
    body.hair(origin,tip,cross(dir(origin,tip),side),width,kind,tone)
  }
  for(let i=0;i<1870;i++){
    const a=r(0,tau),h=r(-.79,.957),t=Math.sqrt(1-h*h)
    const n=V(cos(a)*t,sin(a)*t,h)
    const p=V(n.x*1.827,n.y*1.536,n.z*1.532)
    const blond=h<.09||n.x<-.41||r()<.34
    bristle(p,n,r(.241,.659),r(.017,.044),blond?K.fleece:K.thorax,r(.397,1.05))
  }
  for(let j=0;j<6;j++){
    const center=V(-1.92-j*.554,0,.223-.081*j)
    const radius=[1.176,1.43,1.45,1.352,1.049,.666][j]
    const height=radius*.934
    const part=j<3?K.band:K.dark
    body.oval(center,xAxis,[radius,height,.76],14,7,part,{
      tone:(a,t)=>.879+.196*t,shape:(a,t)=>[1.-.13*t]
    })
    for(let i=0;i<321;i++){
      const a=r(0,tau)
      const n=xAxis.radial(a)
      const p=move(center,n,radius*(n.z<0?.897:.96)).addScaledVector(X,r(-.345,.127))
      const under=n.z<-.72
      bristle(p,n,r(.157,.41),r(.016,.038),under?K.fleece:part,
        under?r(1.247,1.569):j<3?r(.874,1.373):r(.653,1.044),.841)
    }
  }
  // Short velvet over the crown between the large eyes. Three ocelli
  // sit in it with a dusting of pollen over the tiny projecting setae.
  for(const [x,y] of [[.526,0],[.128,-.387],[.128,.387]]){
    const h=1.46*Math.sqrt(1-(x/1.184)**2-(y/1.49)**2)
    body.oval(face.clone().add(V(x,y,h)),upright,[.106,.103,.071],9,5,K.eye)
  }
  for(let i=0;i<930;i++){
    const a=r(0,tau),h=r(.15,1.),t=Math.sqrt(1-h*h)
    const n=V(cos(a)*t,sin(a)*t,h)
    const p=face.clone().add(V(n.x*1.181,n.y*1.482,n.z*1.458))
    bristle(p,n,r(.079,.341),r(.015,.032),K.dark,r(.743,1.412),.76)
    if(n.z>.59&&r()<.071){
      const dust=move(p,n,r(.067,.167))
      body.oval(dust,upright,[.032,.043,.043],4,2,K.pollen,{tone:r(.69,1.18)})
    }
  }
  // Narrow antennae emerge from between the eyes. Two tiny projections
  // below the scapes distinguish the female mason bee.
  for(const side of [-1,1]){
    const eye=move(face,Y,side*1.152).addScaledVector(X,.226).addScaledVector(Z,.084)
    body.oval(eye,plane(axis(V(.148,.137*side,1))),[.767,.563,1.176],15,12,K.eye)
    const nodes=[V(3.245,.33*side,.31),V(3.967,side*.39,.994),V(4.829,side*.912,1.438),V(5.427,side*1.612,1.197)]
    body.tube(path(nodes),[.068,.053],5,15,K.dark,{tone:.871})
    body.oval(nodes.at(-1),upright,[.079,.06,.052],6,4,K.dark)
    body.tube(path([V(3.252,.473*side,-.746),V(3.804,.641*side,-.572),V(4.021,.597*side,-.312)]),
      [.148,.024],5,4,K.dark)
    body.tube(path([move(face,X,.33),V(3.294,.076*side,-1.317),V(3.808,.156*side,-1.978)]),
      [.26,.089],6,4,K.dark,{tone:1.21})
    for(let i=0;i<189;i++){
      const a=r(-.57,.57),h=r(-.44,.83),t=Math.sqrt(1-h*h)
      const n=V(cos(a)*t,sin(a)*t,h)
      const p=move(face,n,1.184)
      bristle(p,n,r(.191,.472),.024,K.dark,r(1.044,1.911),-.23)
    }
    for(let j=0;j<3;j++){
      const x=[1.001,.14,-.887][j],f=[1.,-.24,-1.25][j]
      const a=V(x,side*.805,-.586)
      const b=V(x+.748*f,side*(1.99+.29*j),-.633)
      const c=V(x+1.44*f,side*(2.44+.289*j),-2.23)
      const d=V(x+2.096*f,side*(2.72+.212*j),-3.29-.28*j)
      const e=V(d.x+.21*f,d.y+side*.354,d.z-.043)
      for(const [m,n,width] of [[a,b,.143],[b,c,.116],[c,d,.072],[d,e,.047]]){
        const p=move(m,dir(m,n),-.024)
        body.tube(path([p,n]),t=>width*(1.-.283*t+.198*sin(pi*t)),5,3,K.dark)
        body.oval(n,upright,[width,width,width],6,3,K.dark)
      }
      for(let i=0;i<68;i++){
        const p=mix(b,c,r(.21,1.)),n=axis(V(-.21,side*r(.32,.96),-.37))
        bristle(move(p,n,.075),n,r(.088,.247),.016,K.fleece,r(.289,.681))
      }
    }
    for(const hind of [true,false]){
      const length=hind?4.84:6.98
      const wing=(t,x)=>{
        const spread=(.236+.844*t)*(.057+Math.sqrt(1.-(2*t-1)**2))
        const w=hind?.83:1.241
        return V((hind?-.338:.279)-t*length,
          side*((hind?.871:1.135)+(.201+.38*+!hind)*t+w*x*spread),1.1+.875*t+.183*x*x+.157*sin(pi*t)-(hind?.136:0))
      }
      wings.spread(6,24,K.wing,(x,t)=>[wing(t,x),hind?.63:.94,.04])
      const veins=[
        [[.017,0],[.42,-.71],[.81,-.867],[.969,-.2]],
        [[.004,.17],[.38,.3],[.68,.659],[.926,.81]],
        [[.34,-.61],[.45,-.24],[.57,-.27],[.74,.15],[.976,.257]],
        [[.342,.29],[.447,-.24]],[[.746,.166],[.687,.661]],[[.38,-.7],[.247,.15]]
      ]
      for(const [j,plan] of veins.entries()){
        const rail=path(plan.map(([t,x])=>wing(t,x)))
        wings.tube(rail,[j<2?.031:.018,.0111],3,plan.length*2,K.edge,{tone:r(.59,.832)})
      }
    }
  }
}
