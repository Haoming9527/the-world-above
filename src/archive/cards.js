import * as T from 'three'
import {box,cyl,group,peg,quad,ring,turn,wire} from '../base/form.js'
import {batchRoom} from '../light/batch.js'
import {PI,TAU,sides,V,print,roundPrint,inkUV,border} from './craft.js'
import {rear} from './structure.js'

const base=-8.12,axis=1.417,cx=-.188,r=.342
const wheelX=.885,wheelY=1.103
const forward=[PI/2,0,0]

// Only the index drum and crank turn. Their local task lighting comes from
// the two slit diffusers and the opal above the cabinet. Integrate a near
// ribbon in nine pieces to preserve the falloff on a turning leaf.
function movingLight(console,o,drum){
  const mat=o.material=o.material.clone()
  const useCard=drum&&mat.name==='Illuminated drum'
  mat.customProgramCacheKey=()=>useCard?'archive-card-02':'archive-wheel-02'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.archiveFrame={value:console.matrixWorld}
    shader.fragmentShader='uniform mat4 archiveFrame;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      {
        mat4 rel=viewMatrix*archiveFrame;
        vec3 lamp=(rel*vec4(-.703,2.891,1.686,1.)).xyz-geometryPosition;
        float d2=max(.001,dot(lamp,lamp));
        vec3 L=lamp*inversesqrt(d2);
        vec3 power=vec3(1.,.714,.421)*(.254*.254*7.3)*max(dot(geometryNormal,L),0.)/(d2+.0645);
        reflectedLight.indirectDiffuse*=.137;
        reflectedLight.indirectSpecular*=.642;
        vec3 fill=power+vec3(.033,.022,.014);
        reflectedLight.indirectSpecular+=PI*power*BRDF_GGX(L,geometryViewDir,geometryNormal,material);
        ${useCard?`
        vec3 axisY=normalize(rel[1].xyz);
        float received=.0;
        for(int row=0;row<2;row++){
          float side=float(row)*2.-1.;
          vec3 edge=(rel*vec4(-.188,1.417+.399*side,.542,1.)).xyz-geometryPosition;
          for(int k=0;k<9;k++){
            vec3 l=edge+rel[0].xyz*((float(k)-4.)*.1533333);
            float rr=dot(l,l);
            float cosine=max(.0,dot(geometryNormal,l))*max(.0,dot(axisY,l)*side);
            received+=cosine*.00136663/(rr*(rr+.00136663));
          }
        }
        fill=fill*.68+vec3(1.,.813,.61)*(9.16*received);
        `:''}
        reflectedLight.indirectDiffuse+=material.diffuseColor*fill;
      }
    `)
  }
}

function mechanism(console,m){
  // Four sheets meet along a common arris. The frame clears the square's
  // circumscribed radius throughout rotation, including the registration seam.
  const roll=group(console,'Four-card drum',[cx,axis,0])
  for(let k=0;k<4;k++){
    const socket=group(roll,'Record '+(k+1))
    socket.rotation.x=k*PI/2
    const q=print(socket,m,'rain'+k,[0,0,r],[1.418,2*r])
    q.material=m.plate
    box(socket,m.dark,[0,-r+.003,r-.004],[1.43,.006,.008])
  }
  for(const d of sides){
    box(roll,m.dark,[d*.724,0,0],[.03,2*r,2*r])
    cyl(roll,m.charcoal,[d*.757,0,0],.054,.038,14,.054,[0,0,PI/2])
  }
  const hand=group(console,'Drive wheel',[wheelX,wheelY,.677])
  ring(hand,m.brass,[0,0,0],.185,.0136,[0,0,0],42)
  cyl(hand,m.brass,[0,0,0],.041,.075,24,.039,forward)
  cyl(hand,m.charcoal,[0,0,.042],.021,.009,6,.021,forward)
  for(let i=0;i<5;i++){
    const angle=TAU*i/5+.207
    peg(hand,m.brass,[.026*Math.sin(angle),.026*Math.cos(angle),0],[.183*Math.sin(angle),.183*Math.cos(angle),0],.0098,8,.0072)
  }
  const crank=group(hand,'Palm grip',[.185*Math.sin(.207),.185*Math.cos(.207),.002])
  crank.rotation.x=PI/2
  cyl(crank,m.brass,[0,.066,0],.008,.127,10)
  turn(crank,m.fumed,[0,0,0],[
    [.012,.021],[.019,.025],[.021,.036],[.019,.105],[.022,.113],[.022,.121],[.012,.126]
  ],16)
  cyl(crank,m.brass,[0,.129,0],.011,.006,14)
  for(const o of [roll,hand]){
    const joined=batchRoom(o)
    for(const part of joined.group.children)if(!part.userData.depthOnly)movingLight(console,part,o===roll)
    o.userData.dynamic=true
  }
  const wheel=V(wheelX,wheelY,base+.72)
  const duration=1.047
  let page=0,elapsed=0,steps=0
  function turnCard(){
    steps=Math.min(steps+1,2)
    return (page+steps)%4
  }
  function update(dt){
    if(!steps||dt<=0||!Number.isFinite(dt))return page
    elapsed+=dt
    while(elapsed>=duration&&steps){
      elapsed-=duration
      page=(page+1)%4;steps--
    }
    if(!steps)elapsed=0
    const t=elapsed/duration
    // The Geneva wheel dwells between slots. The crank accelerates gently,
    // then slows to a stop at its starting position.
    const phase=t*t*(3-2*t),a=TAU*phase
    const drive=T.MathUtils.clamp(a-PI,-PI/4,PI/4)
    const index=.5+2/PI*Math.atan2(Math.sin(drive),Math.SQRT2-Math.cos(drive))
    roll.rotation.x=-(page+index)*PI/2
    hand.rotation.z=-a
    return page
  }
  return {wheel,turn:turnCard,update,roll,hand,getPage:()=>page}
}

function drawer(parent,m,x,y,z,width,height,id,tag=true){
  const q=group(parent,'Flat file',[x,y,z])
  box(q,m.fumed,[0,0,-.013],[width-.005,height-.006,.026],0,{swap:'x',u:.38*id,v:1.262*id})
  box(q,m.brass,[0,.023,.004],[.169,.033,.008])
  if(tag)print(q,m,id+216,[0,.023,.0084],[.148,.020])
  else box(q,m.enamel,[0,.023,.0085],[.135,.018,.001])
  // Pressed handle and the two bolts taking its load.
  for(const s of sides)box(q,m.brass,[s*.071,-.026,.018],[.013,.014,.036])
  box(q,m.brass,[0,-.026,.037],[.156,.0125,.011],.002)
}

function cabinet(parent,m){
  const root=group(parent,'Index drum',[0,0,base])
  // Retained masonry behind the dial is part of the old pressure riser.
  const damp=group(root,'Pumping main')
  box(damp,m.brick,[0,1.958,-1.048],[2.587,3.916,1.072],0,{u:.081,v:-.002})
  box(damp,m.stone,[0,.137,-1.048],[2.673,.274,1.076])
  box(damp,m.iron,[0,3.74,-1.048],[2.712,.092,1.114])
  box(root,m.dark,[0,.078,.043],[2.369,.156,1.115])
  box(root,m.dark,[0,.455,.011],[2.466,.611,1.048])
  for(const s of sides){
    box(root,m.fumed,[s*1.189,.457,.557],[.087,.62,.062])
    box(root,m.fumed,[s*1.212,.457,-.009],[.052,.62,1.058])
  }
  box(root,m.fumed,[0,.457,.557],[.056,.62,.062])
  for(let i=0;i<3;i++)for(const s of sides)drawer(root,m,s*.587,.256+i*.196,.571,1.116,.196,(s>0?3:0)+i)
  box(root,m.oak,[0,.788,.083],[2.553,.065,1.239],.005,{swap:'x',v:.51})
  box(root,m.brass,[0,.764,.706],[2.507,.013,.009])
  // The top and bottom of the chamber sit clear of the turning corners.
  for(const y of [.875,1.982])box(root,m.iron,[0,y,.023],[2.453,.113,1.069],.003)
  for(const s of sides){
    box(root,m.iron,[s*1.178,1.427,.023],[.097,1.073,1.069],.005)
    box(root,m.brass,[s*1.196,1.431,.561],[.014,1.20,.008])
  }
  for(const [x,w] of [[-1.064,.28],[.873,.642]]){
    box(root,m.iron,[x,1.428,.535],[w,1.004,.062])
    box(root,m.iron,[x,1.418,-.051],[w-.084,.985,1.121])
  }
  for(const s of sides){
    box(root,m.iron,[cx,axis+s*.451,.527],[1.481,.11,.056])
    box(root,m.brass,[cx,axis+s*.389,.563],[1.514,.017,.014],.002)
    box(root,m.brass,[cx+s*.746,axis,.563],[.017,.782,.014],.002)
    for(const d of sides)cyl(root,m.brass,[cx+s*.787,axis+d*.413,.57],.009,.01,10,.009,forward)
  }
  for(const s of sides)box(root,m.tube,[cx,axis+s*.399,.542],[1.38,.012,.028])
  box(root,m.fumed,[0,2.059,.038],[2.532,.046,1.128],.004,{swap:'x'})
  print(root,m,'label',[cx,1.969,.563],[1.473,.1377])
  print(root,m,'wheel',[wheelX,1.598,.567],[.426,.067])
  cyl(root,m.charcoal,[wheelX,wheelY,.596],.071,.06,26,.057,forward)
  cyl(root,m.brass,[wheelX,wheelY,.632],.027,.055,22,.027,forward).name='Captured axle'
  const guide=group(root,'Observation guide',[-1.794,0,.341],.436)
  box(guide,m.iron,[0,.041,0],[.623,.082,.528],.005)
  for(const s of sides){
    cyl(guide,m.iron,[s*.243,.632,-.031],.027,1.103,12)
    cyl(guide,m.brass,[s*.243,.124,-.031],.034,.041,14)
  }
  border(guide,m,'guide',0,1.474,-.006,.675,.896,.023)
  return mechanism(root,m)
}

function gauge(parent,m){
  const g=group(parent,'Retired pressure dial',[0,2.949,base-.508])
  for(const s of sides){
    const x=s*.941
    cyl(g,m.iron,[x,-.278,.109],.061,1.2,18)
    for(const h of [-.804,-.084,.24]){
      cyl(g,m.iron,[x,h,.109],.088,.053,20)
      cyl(g,m.brass,[x,h-.019,.109],.089,.008,20)
    }
    wire(g,m.iron,[[x,.319,.109],[x,.466,.109],[x*.93,.529,.109],[x*.752,.534,.109],[x*.63,.535,-.008]],.061,9,11)
  }
  cyl(g,m.iron,[0,0,.127],.49,.255,52,.49,forward)
  cyl(g,m.brass,[0,0,.268],.48,.029,54,.469,forward)
  ring(g,m.brass,[0,0,.283],.451,.027,[0,0,0],52)
  roundPrint(g,m,'dial',[0,0,.284],.438)
  const pointer=group(g,'Parked at zero',[0,0,.297])
  pointer.rotation.z=-3*PI/4
  box(pointer,m.charcoal,[.114,0,0],[.471,.013,.008])
  cyl(pointer,m.charcoal,[0,0,.004],.047,.017,18,.047,forward)
  cyl(pointer,m.brass,[0,0,.018],.024,.014,18,.024,forward)
  box(g,m.stone,[0,-.65,.123],[2.368,.266,.245],.006)
  print(g,m,'gauge',[0,-.65,.247],[2.286,.244])
}

function rearStorage(parent,m,blocks){
  const back=group(parent,'Print room',[0,0,rear])
  for(const s of sides){
    const x=4.318*s
    const work=group(back,s<0?'Hydraulic plate':'Block impressions',[x,0,0])
    box(work,m.dark,[0,.099,.376],[3.51,.198,.536])
    box(work,m.fumed,[0,.508,.349],[3.61,.694,.519],.004)
    for(let i=0;i<3;i++){
      const x=(i-1)*1.159
      if(s<0){
        for(let j=0;j<3;j++)drawer(work,m,x,.303+j*.209,.644,1.153,.209,6+i*3+j)
      }else{
        for(let j=0;j<3;j++)drawer(work,m,x,.303+j*.209,.644,1.153,.209,15+i*3+j)
      }
    }
    box(work,m.oak,[0,.878,.374],[3.704,.058,.632],.004,{swap:'x',v:1.374})
    box(work,m.iron,[0,2.726,.136],[3.445,.051,.248],.004)
    box(work,m.ribbon,[0,2.696,.191],[3.328,.01,.084])
    if(s<0){
      border(work,m,'works',0,1.852,.006,3.036,1.548,.036)
      print(work,m,'reserve',[.071,.147,.642],[.321,.044])
    }else{
      for(let k=0;k<4;k++){
        const x=(k-1.5)*.831
        const unit=group(work,'Unlettered impression '+k,[x,1.83,.006])
        box(unit,m.dark,[0,0,.011],[.756,1.128,.022],.003)
        for(const sign of sides){
          box(unit,m.enamel,[sign*.32475,0,.031],[.0565,1.079,.018])
          box(unit,m.dark,[sign*.359,0,.032],[.03,1.085,.020])
          box(unit,m.dark,[0,sign*.542,.032],[.723,.023,.020])
        }
        box(unit,m.enamel,[0,.42275,.031],[.593,.2335,.018])
        box(unit,m.enamel,[0,-.2115,.031],[.593,.019,.018])
        box(unit,m.enamel,[0,-.40725,.031],[.593,.2645,.018])
        const face=quad(unit,m.paper,[0,.052,.040],[.593,.508],null,false)
        const uv=face.geometry.attributes.uv
        for(let i=0;i<uv.count;i++)uv.setXY(i,...inkUV('rain'+k,(25+407*uv.getX(i))/1012,(60+349*uv.getY(i))/486,m.compact))
        const description=quad(unit,m.paper,[0,-.248,.040],[.593,.054],null,false)
        const t=description.geometry.attributes.uv
        for(let i=0;i<t.count;i++)t.setXY(i,...inkUV('rain'+k,(25+407*t.getX(i))/1012,(17+37*t.getY(i))/486,m.compact))
      }
    }
    blocks.push([x,rear+.38,3.704,.649])
  }
}

export function exhibit(room,m,blocks){
  const parent=group(room,'Rain cards')
  const control=cabinet(parent,m)
  gauge(parent,m)
  rearStorage(parent,m,blocks)
  blocks.push([0,-8.484,2.675,2.223])
  blocks.push([-1.794,base+.341,.706,.562,.436])
  blocks.push([wheelX,base+.727,.397,.161])
  return control
}
