import {BufferGeometry,Float32BufferAttribute} from 'three'
import {TAU,mix,rng,smooth} from '../base/space.js'

// Narrow fans rise from one rhizome. Most green blades have no seed spike
// yet. Taller, bleached stems and the broken heads date to last season.
export function reeds(habit,level) {
  const p=[],uv=[],dye=[],tri=[]
  function tip(x,y,z,u,v,c,value){
    p.push(x,y,z)
    uv.push(u,v)
    dye.push(value*c[0],value*c[1],value*c[2])
    return p.length/3-1
  }
  const tuft=habit===3
  const dry=[.287,.193,.083]
  const fresh=[[.082,.159,.045],[.058,.128,.043],[.096,.145,.056],[.099,.161,.048]][habit]
  const rows=(tuft?[5,3,2]:[6,3,2])[level],wide=level===0
  const count=(tuft?[25,12,7]:[25,14,7])[level]
  for(let i=0;i<count;i++){
    const rand=rng(6728+habit*671+i*703)
    const a=i*2.399963+rand(-.28,.28)
    const c=Math.cos(a),s=Math.sin(a)
    const branch=rand(),depth=rand()
    const dead=branch<(habit===2?.61:tuft?.23:.109)
    const born=dead?rand(.24,.66):depth
    const length=(.46+.548*born)*rand(.88,1.12)*(habit===0?.925:tuft?.83:1)
    const angle=(tuft?.34:.011)+rand(0,.37)*(1-born)
    const bend=(tuft?rand(1.41,3.45):rand(.284,1.78))*(1.18-born*.66)+.85*(dead?1:0)
    const base=rand(.016,.087)
    const width=rand(.0054,.0096)*(tuft?[1.19,2.64,4.5]:[1,1.58,2.72])[level]
    const twist=rand(-1.39,.83)
    const gain=rand(.68,1.27)
    const leaf=dead?dry:fresh
    let x=c*base,y=-.053,z=s*base
    for(let j=0;j<=rows;j++){
      const f=j/rows,q=(j-.5)/rows
      if(j){
        const lean=angle+bend*q*q
        const forward=length*Math.sin(lean)/rows
        x+=c*forward;y+=Math.cos(lean)*length/rows;z+=s*forward
      }
      const a1=a+twist*f
      const u=Math.cos(a1),v=Math.sin(a1)
      const w=width*(.94+.15*Math.sin(Math.PI*f))*(1-.958*smooth(.58,1,f))
      const pigment=f>.94&&!dead&&i%6===0?dry:leaf
      const sun=gain*(.293+.717*smooth(.022,.79,f))
      const stride=wide?3:2
      for(let k=0;k<stride;k++){
        const off=k*2/(stride-1)-1
        const vein=wide&&k===1
        const ridge=vein?w*.345:0
        const at=tip(x+off*w*v+ridge*u,y,z-off*w*u+ridge*v,k/(stride-1),f,pigment,sun*(vein?.945:1.03))
        if(k&&j)tri.push(at-stride-1,at-stride,at,at-stride-1,at,at-1)
      }
    }
  }
  if(!tuft&&habit!==0&&level!==2){
    const side=wide?6:3
    const fall=habit===2
    const height=fall?1.09:1.215
    const angle=fall?-.197:.091
    const centre=y=>[angle*y*y-.064*y,.044*y+.042*y*y]
    const shaft=(profile,colour)=>{
      let seq=0,first=p.length/3
      for(const [fraction,width,gain] of profile){
        const y=height*fraction
        const [x,z]=centre(y)
        for(let j=0;j<=side;j++){
          const a=j*TAU/side
          const size=width*(wide?1:1.68)
          const at=tip(x+Math.cos(a)*size,y,z+Math.sin(a)*size,j/side,fraction,colour,gain)
          if(j&&seq)tri.push(at-side-2,at-1,at,at-side-2,at,at-side-1)
        }
        seq++
      }
      const last=p.length/3-side-1
      for(let j=1;j<side-1;j++){
        tri.push(first,first+j,first+j+1,last,last+j+1,last+j)
      }
    }
    const shaftEnd=fall?.941:1.057
    shaft([[-.045,.0058,.35],[.41,.0046,.76],[.768,.0037,.89],[.86,.0033,.93],[shaftEnd,.0017,.79]],dry)
    const seed=fall?[.168,.081,.031]:[.073,.031,.014]
    shaft([[.768,.004,.79],[.777,.011,.81],[.836,.0131,1.12],[.86,.011,.87],
      [fall?.917:.945,.012,.989],[fall?.926:.953,.0032,1.37]],seed)
    if(wide){
      // A few ragged tufts of the previous year's seed down cling above
      // the intact cylinder. They grow around the stalk in three dimensions.
      const fibre=[.515,.394,.237],rand=rng(8815+habit)
      for(let k=0;k<(fall?42:9);k++){
        const h=rand(.85,fall?.916:.89)
        const y=h*height
        const [x,z]=centre(y)
        const a=rand(0,TAU),c=Math.cos(a),s=Math.sin(a)
        const d=rand(.015,.028),u=rand(-.01,.019),w=rand(.0014,.0048)
        const b=tip(x+.0065*c-w*s,y,z+.0065*s+w*c,0,h,fibre,.52)
        tip(x+.0065*c+w*s,y,z+.0065*s-w*c,1,h,fibre,.78)
        tip(x+d*c,y+u,z+d*s,.5,h,fibre,1.19)
        tri.push(b,b+1,b+2)
      }
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(p,3))
  geo.setAttribute('dye',new Float32BufferAttribute(dye,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  geo.name=['Fresh reedmace','Brown reedmace','Spent reedmace','Tussock sedge'][habit]+' '+level
  return geo
}
