// Rebuild the middle-distance cutouts directly from the same Three.js
// plants seen near the eye. The orthographic visibility pass and all
// operations before WebP encoding are independent of the host GPU.
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {Vector3} from 'three'
import {ears} from '../../src/understory/ears.js'

const out=resolve(process.argv[2])
const count=[9,11,8,10,12,9,10,11]
const panelW=1232,panelH=1792
const TAU=2*Math.PI

function drill(cell){
  let seed=(7376+cell*1749)>>>0
  function rnd(a,b){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return a+(b-a)*seed/4294967296
  }
  const position=[],color=[],indices=[]
  // Three drill lines at 1/6 m intervals. Vary the tilt of each clump
  // and the extent of its ripening within the row.
  const per=count[cell]
  const common=rnd(-.029,.029)
  for(let i=0;i<per;i++){
    const seedling=ears(false,1601*cell+117*(i+14),true)
    const root=position.length/3
    const row=i%3,col=Math.floor(i/3),n=Math.ceil((per-row)/3)
    const x=.411*((col+.5)/n-.5)+rnd(-.036,.036)
    const z=(row-1)/6+rnd(-.018,.018)
    const rise=rnd(.936,1.074)
    const width=rnd(.93,1.08)
    const yaw=rnd(0,TAU),c=Math.cos(yaw),s=Math.sin(yaw)
    const bend=common+rnd(-.033,.033)
    const bleach=rnd(.725,1.12),dry=rnd(.865,1.09)
    const {position:src,pigment:albedo}=seedling.attributes
    for(let j=0;j<src.count;j++){
      const h=src.getY(j)*rise,u=src.getX(j)*width,v=src.getZ(j)*width
      const px=x+c*u-s*v+h*h*bend
      position.push(px,h,z+s*u+c*v)
      color.push(albedo.getX(j)*bleach*dry,albedo.getY(j)*bleach,albedo.getZ(j)*bleach/dry)
    }
    for(const j of seedling.index.array)indices.push(root+j)
    seedling.dispose()
  }
  let xMax=0,hMax=0
  for(let i=0;i<position.length;i+=3){
    xMax=Math.max(xMax,Math.abs(position[i]))
    hMax=Math.max(hMax,position[i+1])
  }
  // Keep the outermost beard inside the panel. Preserve both the original
  // height and soil contact when the widest leaves need to gather inward.
  if(hMax>=.923)throw Error('Awn clipped')
  const fit=Math.min(1,.305/xMax)
  for(let i=0;i<position.length;i+=3)position[i]*=fit
  return {position:new Float32Array(position),color:new Float32Array(color),
    indices:new Uint32Array(indices),field:new Float32Array(position.length),fit}
}

function project(data,toward,cx,cy,scaleX,scaleY){
  const xAxis=new Vector3(0,1,0).cross(toward).normalize()
  const yAxis=xAxis.clone().cross(toward)
  const {position:p,field:f}=data
  const tmp=new Vector3()
  for(let i=0;i<p.length;i+=3){
    tmp.fromArray(p,i)
    f[i]=tmp.dot(xAxis)*scaleX+cx-.5
    f[i+1]=tmp.dot(yAxis)*scaleY+cy-.5
    f[i+2]=tmp.dot(toward)
  }
}

// Orthographic z-buffer. A four-times-finer coverage sample than the
// delivery map keeps subpixel whiskers from becoming solid pen strokes.
function raster(data,width,height,depth,ret=null){
  const {indices,field:f,color:c}=data
  depth.fill(-5)
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j]*3,b=indices[j+1]*3,d=indices[j+2]*3
    const ax=f[a],ay=f[a+1],bx=f[b],by=f[b+1],dx=f[d],dy=f[d+1]
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,dx))),x1=Math.min(width-1,Math.floor(Math.max(ax,bx,dx)))
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,dy))),y1=Math.min(height-1,Math.floor(Math.max(ay,by,dy)))
    if(x0>x1||y0>y1)continue
    const ux=bx-ax,uy=by-ay,vx=dx-ax,vy=dy-ay
    const det=ux*vy-vx*uy
    if(Math.abs(det)<1e-8)continue
    const du=vy/det,dv=-uy/det
    for(let y=y0;y<=y1;y++){
      let u=((x0-ax)*vy-vx*(y-ay))/det
      let v=(ux*(y-ay)-(x0-ax)*uy)/det
      for(let x=x0;x<=x1;x++,u+=du,v+=dv){
        const w=1-u-v
        if(u<0||v<0||w<0)continue
        const idx=y*width+x
        const z=w*f[a+2]+u*f[b+2]+v*f[d+2]
        if(z<=depth[idx])continue
        depth[idx]=z
        if(ret){
          for(let k=0;k<3;k++){
            const linear=w*c[a+k]+u*c[b+k]+v*c[d+k]
            ret[idx*4+k]=Math.min(255,Math.round(255*linear))
          }
          ret[idx*4+3]=255
        }
      }
    }
  }
}

function occlusion(data){
  const n=24,res=944
  const {field,position,color}=data
  const depth=new Float32Array(res*res),blocked=new Uint8Array(position.length/3)
  for(let j=0;j<n;j++){
    const t=(j+.5)/n,r=Math.sqrt(1-t*t),a=j*2.39996322972865
    const ray=new Vector3(r*Math.cos(a),t,r*Math.sin(a))
    const scale=res/1.48
    project(data,ray,.5*res,.5*res+.454*r*scale,scale,scale)
    raster(data,res,res,depth)
    for(let i=0;i<field.length;i+=3){
      const x=Math.round(field[i]),y=Math.round(field[i+1])
      if(x<0||x>=res||y<0||y>=res)throw Error('Occluder clipped')
      if(depth[x+res*y]-field[i+2]>.00172)blocked[i/3]++
    }
  }
  // Only the small-scale shelter of the clump is retained. Runtime
  // foliage lighting applies canopy depth, moving key and cloud cover.
  for(let i=0;i<position.length;i+=3){
    const weight=1-.47*blocked[i/3]/n
    color[i]*=weight
    color[i+1]*=weight
    color[i+2]*=weight
  }
}

mkdirSync(out,{recursive:true})
for(let cell=0;cell<8;cell++){
  const data=drill(cell)
  occlusion(data)
  project(data,new Vector3(0,0,1),.5*panelW,panelH,panelW/.64,panelH/.94)
  const rgb=new Uint8Array(panelW*panelH*4)
  raster(data,panelW,panelH,new Float32Array(panelW*panelH),rgb)
  writeFileSync(resolve(out,'panel'+cell+'.rgba'),rgb)
  console.log('Wheat panel',cell,count[cell]*3,'stems',data.indices.length/3,'triangles, fit',data.fit.toFixed(3))
}
