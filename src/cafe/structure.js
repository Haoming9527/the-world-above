import {add,box,cyl,group,peg,quad,turn,wire} from '../base/form.js'
import {PI,disk,label,patch,flat} from './common.js'

export const deck=.94
export const back=-2.675
const yAxis=[0,0,PI*.5], face=[PI*.5,0,0]
const horizontal={swap:'x'}
const left=-4.186,right=3.640,centre=(left+right)/2

function servingBar(parent,m){
  const b=group(parent,'Counter')
  const w=right-left
  box(b,m.dark,[centre,.047,.113],[w-.128,.094,.588])
  box(b,m.fumed,[centre,.477,.136],[w,.810,.660],.005,horizontal)
  box(b,m.kiln,[centre,.455,.479],[w,.728,.026],0,{name:'Dipped tiles'})
  box(b,m.copper,[centre,.081,.481],[w+.006,.020,.035],.0026)
  box(b,m.brass,[centre,.823,.488],[w+.006,.008,.030])
  box(b,m.dark,[centre,.854,.502],[w+.008,.054,.086],.003,horizontal)
  box(b,m.fumed,[centre,.892,.1875],[w+.013,.022,.806],.003,horizontal)
  for(const x of [left+.014,right-.014]){
    box(b,m.fumed,[x,.455,.479],[.028,.728,.028],.002)
  }
  box(b,m.glow,[centre,.878,.565],[w-.11,.006,.016])
  // Worktop split at the service bays, with expansion joints through the lip.
  const cuts=[left-.007,left+24*.091,left+47*.091,left+67*.091,right+.007]
  for(let j=1;j<cuts.length;j++){
    const a=cuts[j-1],z=cuts[j]
    if(j>1)box(b,m.oil,[a,.455,.491],[.0052,.725,.003])
    box(b,m.stone,[(a+z)*.5,.9215,.1875],[z-a-.0018,.037,.825],.0028,
        {u:1.789+j*.237,v:.53*j,name:'Service stone'})
  }
  // Individual oak drawers and stainless service pulls on the staff side.
  for(let j=0;j<11;j++){
    const x=left+(j+.5)*w/11
    box(b,m.oak,[x,.478,-.203],[w/11-.005,.779,.018],0,{u:x,v:.183})
    box(b,m.metal,[x,.809,-.218],[.197,.021,.012])
  }
}

function slidingLeaves(parent,m){
  const base=.944,yh=2.313,h=yh-base,mid=(base+yh)/2
  for(const side of [-1,1]){
    const root=group(parent,'Concertina glass')
    const hinge=side<0?left+.025:right-.025
    const a=.502,dx=.142,dy=Math.sqrt(a*a-dx*dx)
    for(let i=0;i<4;i++){
      const x=hinge-side*dx*(i+.5)
      const lead=i%2===0
      const z=.385-dy/2
      const f=group(root,'Casement',[x,mid,z],Math.atan2(lead?dy:-dy,-side*dx))
      for(const sign of [-1,1]){
        box(f,m.fumed,[sign*(a/2-.013),0,0],[.026,h,.027],.0017)
        box(f,m.oil,[0,sign*(h/2-.0195),0],[a-.052,.039,.025])
      }
      quad(f,m.glass,[0,0,0],[a-.052,h-.078])
      if(i){
        for(const sy of [-1,1]){
          cyl(f,m.brass,[-a*.5,sy*.435,0],.013,.078,10)
        }
      }
    }
  }
  box(parent,m.copper,[centre,2.328,.368],[right-left,.024,.052])
}

function jambs(parent,m){
  const front=group(parent,'Shop front')
  box(front,m.fumed,[0,3.715,.05],[11.59,.250,.492],.004,horizontal)
  for(const x of [left-.073,right+.073,-5.71,5.71,4.91]){
    box(front,m.dark,[x,1.795,.111],[.146,3.590,.345],.004)
    box(front,m.oak,[x,1.795,.289],[.125,3.590,.012])
    box(front,m.copper,[x,.164,.135],[.151,.328,.358],.004)
    box(front,m.oil,[x,.333,.135],[.159,.012,.367])
  }
  box(front,m.dark,[0,2.618,.132],[11.43,.562,.304],.004,horizontal)
  box(front,m.fumed,[0,2.612,.297],[11.525,.524,.030],.003,horizontal)
  for(const y of [2.335,2.898]){
    box(front,m.oak,[0,y,.308],[11.552,.041,.052],.004,horizontal)
  }
  box(front,m.copper,[centre,2.927,.459],[4.076,.027,.304],.005,horizontal)
  box(front,m.oil,[centre,2.901,.597],[4.076,.043,.022])
  box(front,m.glow,[centre,2.906,.547],[3.902,.015,.044])
  box(front,m.copper,[centre,2.614,.327],[3.975,.502,.030],.004,horizontal)
  label(front,m,'name',[centre,2.614,.3428],[3.904,.4726])
  // Continuous toplights. Recessed metal glazing channels keep the top
  // rail narrow enough for the retracted fabric roller above.
  box(front,m.dark,[0,3.529,.079],[11.23,.117,.144])
  for(let i=0;i<18;i++){
    const x=(i-8.5)*.621
    quad(front,m.glass,[x,3.264,.201],[.604,.626])
    box(front,m.fumed,[x-.3105,3.264,.21],[.033,.69,.129])
  }
  box(front,m.fumed,[5.589,3.264,.21],[.033,.69,.129])
  // Recessed menu case on the solid end of the counter.
  box(front,m.plasterWarm,[-4.984,1.163,.075],[1.306,2.326,.265])
  box(front,m.fumed,[-4.984,.384,.217],[1.306,.768,.026])
  for(let i=0;i<13;i++){
    box(front,m.dark,[-5.584+i*.1,.418,.237],[.046,.719,.02])
  }
  box(front,m.copper,[-4.984,.045,.233],[1.304,.09,.034])
  box(front,m.oak,[-4.984,.779,.241],[1.308,.033,.083],.002,horizontal)
  const menu=group(front,'Morning tariff',[-4.985,1.554,.254])
  box(menu,m.fumed,[0,0,0],[.995,1.270,.083],.006)
  box(menu,m.copper,[0,0,.044],[.951,1.231,.009])
  label(menu,m,'menu',[0,0,.049],[.908,1.180])
  quad(menu,m.glass,[0,0,.056],[.927,1.199])
  for(const x of [-.456,.456])for(const y of [-.598,.598]){
    cyl(menu,m.brass,[x,y,.061],.008,.011,12,.008,face)
  }
  // Closed staff entrance. A glazed top half borrows light from the apron.
  const door=group(front,'Kitchen entrance',[4.312,0,.18])
  const width=1.05
  for(const side of [-1,1])box(door,m.fumed,[side*(width*.5-.052),1.153,0],[.10,2.306,.080],.0026)
  for(const [y,h] of [[.552,1.10],[2.247,.118]]){
    box(door,m.fumed,[0,y,0],[width-.20,h,.080],.002,horizontal)
  }
  box(door,m.copper,[0,.116,.045],[width-.033,.198,.011])
  box(door,m.oak,[0,.624,.041],[.801,.761,.021],.0027)
  quad(door,m.glass,[0,1.645,.016],[width-.2,1.086])
  box(door,m.fumed,[0,1.532,.017],[width-.2,.045,.05])
  label(door,m,'service',[0,.843,.062],[.352,.144],null,.018)
  for(const y of [.847,1.077])cyl(door,m.brass,[-.464,y,.087],.021,.097,14,.021,face)
  cyl(door,m.fumed,[-.464,.962,.135],.022,.274,18)
  box(door,m.copper,[0,.007,0],[width,.014,.216])
  // Ventilated library where families leave rinsed jars.
  const bay=group(front,'Jar library',[5.31,0,.055])
  box(bay,m.fumed,[0,1.163,.008],[.654,2.326,.245])
  box(bay,m.kiln,[0,.426,.152],[.647,.852,.044])
  box(bay,m.stone,[0,.864,.233],[.658,.024,.533],.003)
  box(bay,m.metal,[0,1.095,.143],[.576,.377,.036],.004)
  box(bay,m.copper,[0,1.272,.169],[.579,.052,.051])
  label(bay,m,'notice',[0,1.806,.179],[.503,.7865],null,.055)
}

export function shell(room,m){
  const root=group(room,'Street and counter')
  servingBar(root,m)
  jambs(root,m)
  slidingLeaves(root,m)
  return root
}

function awningPanel(parent,m,a,b,index){
  const g=group(parent,'Cotton shade '+(index+1))
  const n=37
  const drape=(u,v,i,j,inside)=>{
    const x=a+u*(b-a)
    const phi=(x+.15)*Math.PI*2/.47
    const loose=Math.sin(Math.PI*u)
    let y,z,t
    if(j<=8){
      const s=j/8
      t=s*.816
      z=.431+1.911*s
      y=3.563-.624*s-.064*Math.sin(Math.PI*s)*(1+.19*loose)
        +.0028*Math.sin(phi)*Math.sin(Math.PI*s)
      if(inside)y-=.0029
    }else if(j<=12){
      const s=(j-8)/4*Math.PI/2,r=inside?.029:.0319
      t=.816+.032*(j-8)/4
      y=2.9071+r*Math.cos(s)
      z=2.342+r*Math.sin(s)
    }else{
      const s=(j-12)/4
      t=.848+s*.152
      y=2.9071-s*(.267+.005*Math.sin(phi+.24)+.009*loose)
      z=2.3739+(.004*Math.sin(phi+.62)+.0061*Math.sin(phi*2.1))*s-.018*s*loose
      if(inside)z-=.0029
    }
    return [x,y,z,(x+.043)/.94,1-t]
  }
  for(const inside of [false,true]){
    const geo=patch(n,16,(u,v,i,j)=>drape(u,v,i,j,inside),!inside)
    add(g,geo,m.cloth,null,null,inside?'Shade underside':'Weather face')
  }
  // Sewn side return and a doubled lower hem wrap the cut edges.
  for(const i of [0,n]){
    const edge=patch(1,16,(u,v,k,j)=>drape(i/n,v,i,j,!!k),!!i)
    add(g,edge,m.cloth)
  }
  const hem=patch(n,1,(u,v,i,j)=>drape(u,1,i,16,!!j),true)
  add(g,hem,m.cloth)
}

export function awning(room,m){
  const b=group(room,'Awning')
  box(b,m.dark,[0,3.568,.333],[11.24,.187,.168],.007,horizontal)
  cyl(b,m.copper,[.096,3.504,.433],.057,11.053,18,.057,yAxis)
  const supports=[-5.395,-1.873,1.873,5.583]
  for(let i=0;i<3;i++)awningPanel(b,m,supports[i]+.004,supports[i+1]-.004,i)
  cyl(b,m.champagne,[.094,2.907,2.342],.028,11.059,14,.028,yAxis)
  for(const x of supports){
    box(b,m.oil,[x,3.467,.411],[.113,.325,.14],.005)
    const A=[x,3.373,.468],B=[x,2.895,1.363],C=[x,2.89,2.331]
    peg(b,m.metal,A,B,.024,10,.019)
    peg(b,m.metal,B,C,.019,10)
    for(const [cx,y,z] of [A,B,C]){
      cyl(b,m.copper,[cx,y,z],.035,.066,14,.035,yAxis)
      cyl(b,m.brass,[cx,y,z],.018,.071,12,.018,yAxis)
    }
    box(b,m.copper,[x,3.635,.384],[.075,.025,.316])
  }
  // Double-sided enamel blade sign on its own stayed outrigger.
  const sign=group(b,'Enamel pear',[-5.57,0,0])
  box(sign,m.copper,[0,3.293,.35],[.190,.584,.115],.006)
  peg(sign,m.metal,[0,3.059,.407],[0,3.059,2.891],.028,12)
  peg(sign,m.metal,[0,3.511,.407],[0,3.059,2.77],.014,9)
  const diskBody=group(sign,'Enamel disc',[0,2.594,2.523],PI/2)
  cyl(diskBody,m.copper,[0,0,0],.324,.057,56,.324,face)
  for(const side of [-1,1]){
    disk(diskBody,m,'blade',[0,0,.029*side],.303,[0,side<0?PI:0,0],.00005,48,6)
    cyl(diskBody,m.brass,[side*.14,.378,0],.009,.175,10)
  }
}
