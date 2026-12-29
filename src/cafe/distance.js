// Beyond the apron the fabric silhouette, counter, regulars' tables and the
// three enamel lamps stay readable. Tiny objects are grouped by their outlines.
import * as T from 'three'
import {add,box,cyl,group,material,peg,quad} from '../base/form.js'
import {batchRoom} from '../light/batch.js'
import {dye,label,PI,patch} from './common.js'
import {seats,tables} from './terrace.js'

export function distantCafe(p){
  const root=new T.Group()
  const color=material(0xffffff,.63,0,{vertexColors:true})
  color.name='Quay shop'
  const paint=(hex,x,y,z,w,h,d,rot)=>dye(box(root,color,[x,y,z],[w,h,d],0,{rot}),hex)
  const pole=(hex,x,y,z,r,h,n=9,top=r)=>dye(cyl(root,color,[x,y,z],r,h,n,top),hex)
  const mat={print:p.print.clone()}
  const glaze=p.kiln.clone()
  glaze.normalMap=null
  const stripes=p.cloth.clone()
  stripes.side=T.DoubleSide
  stripes.normalMap=null
  stripes.roughnessMap=null
  const lamp=p.glow.clone()
  const timber=0x794e34,oak=0xa97852,enamel=0x326155,tile=0x395b56,
        metal=0x38332b,dark=0x2b231d,cream=0xd8c29d,copper=0x995332

  paint(0x735744,-.27,1.607,-.450,7.83,1.453,.088)
  paint(dark,-.273,.080,.155,7.78,.16,.585)
  box(root,glaze,[-.273,.455,.248],[7.826,.728,.486])
  paint(copper,-.273,.082,.491,7.83,.026,.028)
  paint(dark,-.273,.852,.152,7.83,.072,.713)
  paint(cream,-.273,.917,.188,7.84,.047,.825)
  paint(0x795942,-.30,.605,-.424,7.808,.661,.232)
  paint(0x665446,-.30,1.227,-.404,7.808,.643,.109)
  paint(0x222723,-.65,1.55,-.351,1.803,.786,.032)
  for(const [x,w] of [[-2.753,2.347],[1.626,2.347]]){
    box(root,glaze,[x,1.288,-.318],[w,.701,.043])
    paint(oak,x,1.660,-.222,w,.039,.233)
    paint(0xe3c292,x,1.621,-.196,w,.022,.033)
  }
  paint(0x513523,3.226,1.629,-.268,.837,1.406,.183)
  paint(timber,-.552,2.014,-.312,2.057,.079,.121)
  paint(cream,-.552,1.065,-.293,2.057,.029,.248)
  for(let i=0;i<3;i++){
    const x=-1.124+.562*i,h=i===1?.307:.387
    paint(0x604d40,x,1.102+h/2,-.306,.509,h,.085)
    paint(metal,x,1.102+h-.048,-.253,.233,.046,.022)
  }
  paint(0xd3c5ab,-1.143,1.098,-.159,.414,.053,.249)
  paint(timber,-2.739,2.127,-.244,2.36,.061,.195)
  for(let i=0;i<4;i++){
    paint(dark,1.018+i*.224,1.751,-.188,.139,.159,.125)
    paint(copper,-2.857+i*.320,1.352,-.162,.136,.201,.087)
    paint(0x473024,-3.477+i*.288,1.746,-.175,.122,.177,.113)
  }
  paint(timber,-4.991,1.162,.060,1.604,2.323,.434)
  paint(oak,4.721,1.162,.041,2.145,2.323,.446)
  paint(0x4e4339,4.312,1.665,.269,.837,1.119,.022)
  paint(dark,-4.989,.377,.288,1.385,.754,.013)
  paint(oak,-4.989,.764,.279,1.414,.045,.083)
  paint(dark,5.31,1.622,.261,.603,1.42,.021)
  paint(tile,5.31,.422,.262,.606,.844,.022)
  paint(cream,5.31,.864,.300,.63,.031,.477)
  paint(oak,4.312,1.524,.284,.837,.058,.036)
  for(const x of [-5.719,-4.258,3.714,4.913,5.712]){
    paint(timber,x,1.16,.263,.125,2.32,.131)
    paint(copper,x,.15,.277,.131,.3,.132)
  }
  for(const i of [-1,1])for(let j=0;j<4;j++){
    paint(0x493628,-.273+i*(3.865-.132*j),1.633,.108,.042,1.36,.504)
  }
  paint(0x27241b,0,3.292,.106,11.574,1.083,.233)
  paint(0x644332,0,2.615,.112,11.573,.564,.398)
  paint(timber,0,3.694,.111,11.541,.257,.332)
  paint(oak,0,3.546,.280,11.251,.163,.344)
  paint(cream,-.273,2.907,.468,3.944,.027,.217)
  paint(oak,0,2.341,.318,11.514,.047,.063)
  label(root,mat,'name',[-.273,2.614,.316],[3.904,.4726])
  label(root,mat,'menu',[-4.985,1.554,.296],[.908,1.180])
  label(root,mat,'notice',[5.31,1.806,.274],[.503,.7865])
  const sunshade=patch(12,4,(u,v,i,j)=>{
    const x=-5.396+10.976*u
    const [y,z,t]=[[3.563,.431,1],[3.181,1.387,.578],[2.939,2.342,.184],[2.898,2.374,.152],[2.634,2.362,0]][j]
    return [x,y,z,(x+.043)/.94,t]
  },true)
  add(root,sunshade,stripes)
  dye(peg(root,color,[-5.57,3.022,.216],[-5.57,3.022,2.811],.035,7),metal)
  for(const side of [-1,1])pole(metal,-5.57,2.964,2.523+.146*side,.015,.218,6)
  pole(cream,-5.57,2.594,2.523,.322,.058,16).rotation.z=PI*.5
  for(const [x,y] of [[-2.75,2.14],[-.224,2.232],[2.362,2.138]]){
    pole(metal,x,y+.073,-.282,.228,.143,11,.043)
    cyl(root,lamp,[x,y+.001,-.282],.217,.010,11)
  }

  paint(0x846a4d,-2.716,1.078,.19,1.427,.276,.56)
  paint(0x483b30,-2.716,1.316,.19,1.427,.039,.56)
  for(let j=0;j<7;j++){
    paint(0xc18b52,-3.285+j*.187,1.057,.485,.127,.071,.058)
    paint(0xd1baa1,-3.285+j*.187,1.172,.482,.079,.083,.056)
  }
  pole(copper,1.147,1.240,.192,.153,.442,14)
  pole(0xb97545,1.147,1.444,.192,.157,.072,12,.048)
  pole(0xebdbb9,1.147,1.322,.37,.064,.033,12).rotation.x=PI*.5
  paint(timber,1.147,.963,.266,.577,.046,.515)
  paint(oak,2.364,1.002,.372,.976,.127,.397)
  paint(0xd68f42,2.364,1.070,.372,.943,.044,.370)
  paint(dark,-.86,1.071,.42,.126,.247,.057)
  pole(enamel,-1.59,1.053,.072,.063,.226,8,.026)
  paint(cream,1.634,.808,.607,.261,.308,.016)
  paint(dark,1.667,.646,1.692,.695,1.013,.188,[0,-.224,0])
  label(root,mat,'board',[1.641,.65,1.802],[.58,.77],[0,-.224,0])
  for(const x of [1.377,1.958])pole(timber,x,.118,1.691,.025,.236,5)
  for(const [x,z,r] of tables){
    pole(oak,x,.720,z,r,.036,20)
    pole(metal,x,.361,z,.063,.682,9,.039)
    pole(metal,x,.035,z,.241,.07,12,.123)
    for(const side of [-1,1]){
      pole(cream,x+.176*side,.778,z-.044,.042,.08,6)
      pole(timber,x+.176*side,.758,z+.091,.068,.04,6)
    }
  }
  for(const [x,y,z] of seats){
    pole(oak,x,.431,z,.175,.038,12)
    for(const dx of [-1,1])for(const dz of [-1,1]){
      paint(timber,x+.109*dx,.209,z+.109*dz,.03,.418,.03)
    }
  }
  const {group:batched}=batchRoom(root)
  batched.removeFromParent()
  batched.name='Second Bloom • distant'
  return batched
}
