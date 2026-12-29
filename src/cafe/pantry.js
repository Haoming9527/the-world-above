// The visible reserve behind the pass uses fewer radial stations. The small
// profiles preserve the shoulders and gaps that break the shelf silhouette.
import {box,cyl,group,peg,turn} from '../base/form.js'
import {dye,label,PI} from './common.js'
import {preserve} from './harvest.js'
const ivory=0xe6d8b8,blue=0x335450
const face=[PI/2,0,0]
function stack(parent,m,p,n,r,colour){
  const tray=group(parent,'Clean plates',p)
  // Feet hidden between adjacent dishes are omitted. Keep the last bowl open.
  for(let j=0;j<n;j++){
    const top=j===n-1
    const profile=[[.57*r,0],[.77*r,.005],[r,.015],[.992*r,.018]]
    if(top)profile.push([.76*r,.009],[.0002,.003])
    dye(turn(tray,m.glaze,[.0013*Math.sin(j),j*.009,.0011*Math.cos(j)],profile,16),colour)
  }
}

function caddy(parent,m,p,r,h,clr){
  const b=group(parent,'Tea caddy',p)
  const g=turn(b,m.glaze,[0,0,0],[
    [.844*r,0],[r,.091*h],[r,.85*h],[.887*r,.939*h],[.795*r,.95*h]
  ],14)
  dye(g,clr)
  cyl(b,m.oak,[0,.954*h,0],.91*r,h*.095,14)
  cyl(b,m.oil,[0,1.03*h,0],r*.182,h*.075,10)
}

function pourer(parent,m,p,s,clr){
  const b=group(parent,'Milk jug',p,-.27)
  b.scale.setScalar(s)
  dye(turn(b,m.pots,[0,0,0],[
    [.046,0],[.063,.021],[.058,.102],[.045,.131],[.049,.161],[.053,.182],
    [.047,.184],[.043,.134],[.038,.057],[.0001,.021]
  ],15),clr)
  for(const [a,z] of [
    [[.049,.046,0],[.093,.073,0]],
    [[.093,.073,0],[.095,.138,0]],
    [[.095,.138,0],[.044,.143,0]]
  ])dye(peg(b,m.pots,a,z,.007,6),clr)
}

function pans(parent,m){
  const rod=group(parent,'Pan rack',[-2.391,1.536,-2.473])
  cyl(rod,m.brass,[0,0,0],.011,1.362,12,.011,[0,0,PI/2])
  for(const x of [-.609,.609])cyl(rod,m.brass,[x,0,-.046],.014,.128,12,.014,face)
  for(const [x,r,s] of [[-.444,.121,1],[-.123,.144,-1],[.213,.102,1],[.503,.086,1]]){
    const pan=group(rod,'Tinned pan',[x,0,0])
    pan.rotation.z=.028*s
    box(pan,m.dark,[0,-.118,.005],[.029,.226,.017])
    const body=turn(pan,m.copper,[0,-.177-r,0],[
      [r,-.027],[r,.009],[r*.856,.032],[.0001,.032]
    ],22)
    body.rotation.x=PI/2
    cyl(pan,m.brass,[0,-.017,.004],.008,.022,9,.008,face)
    cyl(pan,m.steel,[0,-.177-r,-.028],r+.004,.008,19,r+.004,face)
  }
}

export function pantry(parent,m){
  const b=group(parent,'Prep shelf')
  stack(b,m,[-1.19,1.068,-2.52],7,.112,ivory)
  stack(b,m,[-.88,1.068,-2.531],4,.103,blue)
  pourer(b,m,[.237,1.068,-2.559],.697,ivory)
  for(let i=0;i<6;i++){
    preserve(b,m,[-4.458+i*.181,1.685,-2.417],i%3,.072*Math.sin(3.61*i),1.52,false)
  }
  for(const [x,r,h,c] of [
    [-4.289,.103,.243,blue],[-4.046,.105,.224,ivory],[-3.789,.108,.267,ivory],
    [-2.378,.078,.148,0x894d35],[-2.128,.083,.172,0x835941]
  ])caddy(b,m,[x,2.151,-2.434],r,h,c)
  for(const [x,n,z] of [[-2.891,5,.1],[-2.62,4,.109],[-2.143,6,.095]])stack(b,m,[x,1.685,-2.447],n,z,ivory)
  for(let i=0;i<4;i++){
    const x=.742+.237*i
    caddy(b,m,[x,1.685,-2.422],.078,.158+(i%2)*.031,i%2?blue:ivory)
  }
  pans(b,m)
  // Washed plates stand on edge in the open brass drainer next to the sink.
  const rack=group(b,'Drainer',[2.259,.911,-2.218])
  for(const z of [-.067,.067]){
    box(rack,m.oil,[0,.013,z],[.507,.026,.029])
    for(let i=0;i<=5;i++)box(rack,m.champagne,[(i-2.5)*.073,.057,z],[.007,.061,.013])
  }
  for(let i of [-2,-1,0,2]){
    const dish=turn(rack,m.glaze,[.073*i,.106,0],[[.0001,0],[.072,0],[.104,.016],[.105,.019],[.070,.004],[.0001,.004]],18)
    dish.rotation.z=PI*.5-.063
    dye(dish,i===0?blue:ivory)
  }
  pourer(b,m,[.877,.911,-2.152],.903,blue)
  pourer(b,m,[.566,.911,-2.274],.784,ivory)
  box(b,m.oak,[-2.551,.933,-2.102],[.888,.044,.398],.003,{swap:'x'})
  for(const x of [-2.864,-2.717,-2.57,-2.422]){
    const steel=box(b,m.steel,[x,.969,-2.08],[.113,.027,.185],.003)
    box(b,m.fumed,[x,.966,-1.937],[.019,.018,.114])
  }
  label(b,m,'maker',[-3.915,1.268,-1.965],[.132,.056])
  return b
}
