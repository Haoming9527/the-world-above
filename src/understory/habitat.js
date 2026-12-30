import {Vector3,DataUtils} from 'three'
import {C,L,R,TAU,WATER,clamp,mix,smooth,toXYZ,wrap} from '../base/space.js'
import {seedCell} from './sowing.js'
import {streetAt,touches} from '../ways/survey.js'
import {contactGrid} from './contact.js'

// Use an integer number of cells around the entire ring. Every cell is
// seeded by its own intrinsic coordinates, independent of the visitor.
export const columns=8042,stepS=C/columns,stepZ=2
export const stride=12
const point=new Vector3()
function hash(n){
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}
function field(x,y,key){
  const i=Math.floor(x),j=Math.floor(y)
  const t=smooth(0,1,x-i),v=smooth(0,1,y-j)
  const k=i+j*65536+key
  return mix(mix(hash(k),hash(k+1),t),mix(hash(k+65536),hash(k+65537),t),v)
}

export function rectangle(record){
  let {s,z,width,depth,angle=0,r,pad=r===undefined?.1:0}=record
  if(r!==undefined){
    if(![s,z,r,pad].every(Number.isFinite)||!(r>0&&r+pad>0))throw TypeError('Invalid planting radius')
    return {x:s,z,r:r+pad}
  }
  if(Array.isArray(record)){
    const [x0,z0,x1,z1]=record
    s=(x0+x1)*.5;z=(z0+z1)*.5
    width=x1-x0;depth=z1-z0
  }
  if(![s,z,width,depth,angle,pad].every(Number.isFinite)||!(width>0&&depth>0&&width+2*pad>0&&depth+2*pad>0)){
    throw TypeError('Invalid planting boundary')
  }
  return {x:s,z,a:width*.5+pad,b:depth*.5+pad,s:Math.sin(angle),c:Math.cos(angle)}
}
export function clearance(rect,s,z){
  const dx=wrap(s-rect.x,C),dz=z-rect.z
  if(rect.r!==undefined)return Math.sqrt(dx*dx+dz*dz)-rect.r
  return Math.max(Math.abs(dx*rect.c-dz*rect.s)-rect.a,Math.abs(dx*rect.s+dz*rect.c)-rect.b)
}

// Broad bins keep an avenue of several hundred individual tree pits
// from slowing the whole district. The seam has identical neighbours
// in either direction. Larger tracts need no subdivision.
export function boundaries(records,margin){
  const bins=new Map(),broad=[],list=[]
  const ix=s=>Math.floor(s*(1024/C)),iz=z=>Math.floor(z/16)
  function add(record){
    const box=rectangle(record)
    list.push(box)
    const u=Math.abs(box.c),v=Math.abs(box.s)
    const w=margin+(box.r??(u*box.a+v*box.b))
    const h=margin+(box.r??(u*box.b+v*box.a))
    const a=ix(box.x-w),b=ix(box.x+w),c=iz(box.z-h),d=iz(box.z+h)
    if((b-a+1)*(d-c+1)>192){broad.push(box);return}
    for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
      const k=(i&1023)+j*1024
      let bin=bins.get(k)
      if(!bin)bins.set(k,bin=[])
      bin.push(box)
    }
  }
  function sample(s,z,out){
    out.length=0
    const bin=bins.get((ix(s)&1023)+iz(z)*1024)
    if(bin)for(const box of bin)if(clearance(box,s,z)<margin)out.push(box)
    for(const box of broad)if(clearance(box,s,z)<margin)out.push(box)
  }
  for(const record of records)add(record)
  return {add,sample,list}
}

// Habitat fractions need only neighbourhood resolution. Never retain a
// copy of the full digital colour map or read pixels from the renderer.
function coverSample(texture){
  const side=768
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(texture.userData.habitat||texture.image,0,0,side,side)
  const data=ctx.getImageData(0,0,side,side).data
  canvas.width=canvas.height=0
  return (s,z,out)=>{
    const coord=(s/C+.5)*side-.5
    const row=clamp((z/L+.5)*side-.5,0,side-1.001)
    const a=Math.floor(coord),b=Math.floor(row)
    const left=((a+side)%side+side*b)*4,right=((a+1)%side+side*b)*4
    const x=coord-a,t=row-b
    for(let k=0;k<3;k++){
      out[k]=mix(mix(data[left+k],data[right+k],x),
        mix(data[left+4*side+k],data[right+4*side+k],x),t)/255
    }
  }
}

const halfToMetre=new Float32Array(65536)
for(let i=0;i<65536;i++)halfToMetre[i]=DataUtils.fromHalfFloat(i)
function sampleDEM(image,w,u,v,stride=w,step=1){
  const i=clamp(Math.floor(u),0,w-2),j=clamp(Math.floor(v),0,w-2)
  const a=i*step+j*stride,b=a+stride,x=u-i
  return mix(mix(halfToMetre[image[a]],halfToMetre[image[a+step]],x),
    mix(halfToMetre[image[b]],halfToMetre[image[b+step]],x),v-j)
}

// The terrain shader samples half floats. At summit elevation rounding the
// vertex height in the full precision survey can move a turf root by 12 cm.
// Evaluate the same two triangles at the finest surface spacing instead.
export function makeSurface(survey){
  const {land,quay}=survey,ground=land.half??land.map.image.data,port=quay.half??quay.map.image.data
  const read=(s,z)=>{
    const radius=Math.max(Math.abs(s),Math.abs(z))
    let fine=0
    if(radius<768){
      fine=sampleDEM(port,quay.w,s+768,z+768,quay.stride,quay.pixelStride)
      if(radius<=672)return fine
    }
    const a=s/C+.5
    const coarse=sampleDEM(ground,land.w,(a-Math.floor(a))*land.n,clamp(z/L+.5,0,1)*land.n,land.stride,land.pixelStride)
    return radius<768?mix(fine,coarse,smooth(672,768,radius)):coarse
  }
  return (s,z,out,resolution=0)=>{
    if(!resolution){
      const fine=Math.max(Math.abs(s),Math.abs(z))<812&&read(s,z)<15
      resolution=(fine?16384:2048)*16
    }
    const spanS=C/resolution,spanZ=L/resolution
    let a=Math.floor(s/spanS)*spanS,b=Math.floor(z/spanZ)*spanZ
    let u=(s-a)/spanS,v=(z-b)/spanZ,sign=1
    if(u+v>1){
      a+=spanS;b+=spanZ;u=1-u;v=1-v;sign=-1
    }
    const h=read(a,b),ds=read(a+sign*spanS,b)-h,dz=read(a,b+sign*spanZ)-h
    out[0]=h+ds*u+dz*v
    out[1]=ds*sign/(spanS*(1.-h/R))
    out[2]=dz*sign/spanZ
  }
}

// Dry intake compound, waterside cistern and the approach to the north crossing.
export const reservedSites=[[-166,-118,-78,-65],[-164,-144,-89,-132],[73,-350,92,-132]]
const origin=[0,0,0],cover=[0,0,0]
const empty=new Float32Array(0)
const sweep=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)])
export function nursery(app,options){
  const {land,barriers}=app
  const exclusion=boundaries(reservedSites.concat(options.exclude||[]),2.5)
  // Wide sweeps need the same boundaries over the diagonal of a cell.
  const cropBorders=boundaries(reservedSites.concat(options.exclude||[]),7.7)
  const lawns=boundaries(options.lawn||[],5)
  const verges=boundaries(options.verge||[],2.5)
  const habitat=coverSample(land.survey.cover),elevation=makeSurface(land.survey)
  const contact=contactGrid(land.ground?.parts,elevation,stride)
  const posts=[],nearby=[],forbidden=[],mown=[],uncut=[]
  function saveTrunk(species,x,z,r){posts.push({x,z,r})}
  const gather=(s,z,r=2.85)=>{
    posts.length=nearby.length=0
    if(!(s>-219&&s<169&&z>-127&&z<147)){
      app.woods?.forest?.query(s,z,r,saveTrunk)
    }
    for(const rect of barriers.huge){
      // A rotated box plus its margin cannot reach farther along the
      // axis than both half-extents and two margins.
      if(rect.active||Math.abs(rect.z-z)>(rect.r??rect.a+rect.b)+2*r)continue
      if(clearance(rect,s,z)<r)nearby.push(rect)
    }
  }
  // Check the whole planting cell once. Expand the square in both
  // directions for the road margin and the eight-point drill clearance.
  // Most remote cells then need no street lookup for individual stems.
  function nearRoad(s,z,radius){
    const map=app.ways?.roads?.map
    if(!map)return
    const half=(radius+.78)/C
    if(touches(map,s/C+.5-half,z/L+.5-half,2*half))return map
  }
  function reserved(s,z,h,margin,roads,tall=.69){
    const bin=barriers.grid.get(Math.floor(s/8)*65536+Math.floor(z/8))
    if(bin)for(const rect of bin){
      if(h+tall>=rect.low&&h-.05<=rect.high&&clearance(rect,s,z)<margin)return true
    }
    for(const rect of nearby){
      if(h+tall>=rect.low&&h-.05<=rect.high&&clearance(rect,s,z)<margin)return true
    }
    for(const post of posts)if(clearance(post,s,z)<margin)return true
    const deck=app.ward?.access?.floor(s,z,h+.59,true)
    if(deck&&deck.h>h-.11)return true
    if(roads&&streetAt(roads,s,z,margin)>=0)return true
    return false
  }
  // One-time siting aid for authored tree pits. Test the projected base
  // against every hard mask. Sample the actual public floor solver at the
  // centre and around the footprint, including narrow rotated paths.
  function allows(s,z,margin=.2,height=.69){
    if(!Number.isFinite(s+z+margin+height)||margin<0||height<0)return false
    if(Math.abs(z)+margin>L*.5-2)return false
    s=wrap(s,C)
    elevation(s,z,origin)
    const h=origin[0],top=h+height
    if(h<WATER-.067||h>601||origin[1]**2+origin[2]**2>1.34)return false
    const hard=Math.max(.018,margin)
    for(const box of exclusion.list)if(clearance(box,s,z)<hard)return false
    if(land.city?.parcel?.clearance(s,z)<hard||land.survey.fieldTracks?.(s,z)>.55)return false
    if(app.woods?.forest?.query(s,z,margin))return false
    for(const box of barriers.huge){
      if(top>=box.low&&h-.05<=box.high&&clearance(box,s,z)<=margin&&(!box.active||box.active()))return false
    }
    const i0=Math.floor((s-margin)/8),i1=Math.floor((s+margin)/8)
    const j0=Math.floor((z-margin)/8),j1=Math.floor((z+margin)/8)
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
      const bin=barriers.grid.get(i*65536+j)
      if(bin)for(const box of bin){
        if(top>=box.low&&h-.05<=box.high&&clearance(box,s,z)<=margin)return false
      }
    }
    const roads=app.ways?.roads?.map,access=app.ward?.access
    if(roads&&streetAt(roads,s,z,margin)>=0)return false
    const deck=access?.floor(s,z,top-.17,true)
    if(deck&&deck.h>h-.11)return false
    if(!access&&margin<.78)return true
    const rings=Math.ceil(margin/.41)
    for(let j=1;j<=rings;j++){
      const r=margin*j/rings
      const count=Math.max(8,4*Math.ceil(TAU*r/1.56))
      for(let i=0;i<count;i++){
        const a=i*TAU/count,x=s+r*Math.cos(a),y=z+r*Math.sin(a)
        const slab=access?.floor(x,y,top-.17,true)
        if(slab&&slab.h>h-.11)return false
        if(roads&&margin>.78&&streetAt(roads,x,y,.02)>=0)return false
        if(margin>1.2&&land.city?.parcel?.clearance(x,y)<.018)return false
      }
    }
    return true
  }
  function tile(i,j,quality,partial=false,detailed=false){
    const s=(i+.5)*stepS,z=(j+.5)*stepZ
    const h=land.height(s,z),centre=toXYZ(s,h+.18,z)
    const beds=[[],[],[],[],[],[],[]]
    const range={centre,radius:1.90,partial,detailed,rows:[empty,empty,empty,empty,empty,empty,empty]}
    if(z< -L*.5+2||z>L*.5-2)return range
    exclusion.sample(s,z,forbidden)
    for(const box of forbidden)if(clearance(box,s,z)<-1.44)return range
    const lots=land.city?.parcel
    if(lots?.clearance(s,z)<-1.62)return range
    gather(s,z)
    lawns.sample(s,z,mown)
    verges.sample(s,z,uncut)
    const roads=nearRoad(s,z,.5*Math.max(stepS,stepZ))
    const floor=land.height
    let flat=h===0&&Math.abs(s)<672&&Math.abs(z)<672
    if(flat){
      for(let b=-1;b<=1&&flat;b++)for(let a=-1;a<=1;a++){
        if(floor(s+a*1.62,z+b*1.62)!==0){flat=false;break}
      }
    }
    if(!flat)contact.watch(range,i*stepS,j*stepZ,stepS,stepZ)
    habitat(s,z,cover)
    const [built,forest,wet]=cover
    const climate=field(s*.022,z*.022,222376)
    const cold=smooth(152,514,h)
    const rain=clamp(.42+.38*climate+.17*wet+.18*forest-.35*cold,0,1)
    const density=[.739,.851,1,1][quality]
    const block=(i*16384+j)|0
    let state=0
    function rand(){
      state=(state+0x6d2b79f5)|0
      return hash(state)
    }
    function grow(kind,x,y,z,breadth,height,form,dry,shade,dx,dz){
      toXYZ(x,y,z,point)
      const theta=TAU*rand()
      beds[kind].push(point.x,point.y,point.z,breadth,
        height,Math.cos(theta),Math.sin(theta),form, dx,dz,dry,shade)
    }
    // Stable random points drive several independent age classes.
    // Worn turf, annuals and seed heads are correlated in small colonies.
    // The local plate carries the bearing of the real parcel and the
    // state of the crop. Keep down the tall tuft layer after cultivation.
    const tracks=land.survey.fieldTracks
    const plan=[0,0,0]
    const fieldState=tracks?.parcel?.(s,z,plan)??0
    if(fieldState>.016&&built<.51&&forest<.73&&h>-.51&&h<166){
      const compact=!!app.depot?.compact
      const shear=field(s*.116,z*.116,31759)
      const shadow=1.-.24*forest-.11*built
      const local=[]
      function sow(detail){
        const pad=detail?.254:.47
        seedCell(s,z,stepS,stepZ,plan,detail,compact,(x,y,prob,theta,width,rise,tint,id)=>{
          const level=tracks.parcel(x,y,local)
          if(level<.023||local[2]!==plan[2]||prob>smooth(.019,.545,level))return
          if(lots?.clearance(x,y)<pad)return
          for(const box of forbidden)if(clearance(box,x,y)<pad)return
          if(!flat)elevation(x,y,origin)
          const height=flat?0:origin[0],dx=flat?0:origin[1],dz=flat?0:origin[2]
          if(height<WATER+.55||dx*dx+dz*dz>.12||reserved(x,y,height,pad,roads,1.07))return
          const size=rise*(.712+.288*smooth(.08,.65,level))*(.951+.10*shear)
          toXYZ(x,height-.0055,y,point)
          beds[detail?5:6].push(point.x,point.y,point.z,width,
            size,Math.cos(theta),Math.sin(theta),id,dx,dz,tint,shadow)
          range.radius=Math.max(range.radius,2.15+Math.abs(h-height))
          return true
        })
      }
      if(detailed)sow(true)
      sow(false)
    }
    const rowCount=partial?16:100
    for(let k=0;k<rowCount;k++){
      state=Math.imul(block,0x85ebca6b)+Math.imul(k+1,0x9e3779b9)
      if(rand()>density)continue
      const x=(i+rand())*stepS
      const y=(j+rand())*stepZ
      // The crop decision uses this seed and plot alone. Reject covered
      // ground before surveying elevation, traffic and foundations.
      if(fieldState!==0){
        const planted=Math.abs(tracks.parcel(x,y,plan))
        const amount=smooth(.015,.49,planted)
        if(hash(state^239047)<amount*(fieldState>0?.966:.90))continue
      }
      if(!flat)elevation(x,y,origin)
      const H=flat?0:origin[0],dx=flat?0:origin[1],dz=flat?0:origin[2]
      if(H<WATER-.067||H>601)continue
      const slope=dx*dx+dz*dz
      if(slope>1.34)continue
      const shore=1-smooth(WATER+.24,WATER+1.84,H)
      const margin=.125+.087*shore
      let edge=lots?.clearance(x,y)??Infinity
      for(const box of forbidden)edge=Math.min(edge,clearance(box,x,y))
      if(edge<.018||reserved(x,y,H,margin,roads))continue
      const wear=land.survey.fieldTracks?.(x,y)??0
      if(wear>.55)continue
      let border=Infinity
      for(const box of mown)border=Math.min(border,clearance(box,x,y))
      let verge=Infinity
      for(const box of uncut)verge=Math.min(verge,clearance(box,x,y))
      const wild=1.-smooth(-.238,.42,verge)
      const cut=Math.max(1.-smooth(-.74,2.84,border),.76*built,1.-smooth(.31,1.77,edge))*(1.-shore)*(1.-wild)
      const patch=field(x*.40,y*.40,65432)
      const colony=field(x*.88,y*.88,894488)
      const fertility=clamp(-.08+.39*rain+.80*patch+.27*colony+.147*wild,.065,1)
      const shade=1-.24*forest-.11*built-.15*(1-smooth(.15,.76,edge))
      const dry=clamp(.72-.65*rain+.26*(.5-patch)+.29*(.5-rand())-.34*shore+.12*dx,0,1)
      const wetland=shore>.16&&patch+rand()*.3>.48
      const limit=clamp((.476+.851*fertility-.24*forest-.46*cold-.167*slope)*(.972+.028*cut),.08,1)
      const height=mix(.125+.177*fertility+.032*wild,.047+.069*fertility,cut)
      const mass=(1.-.93*wear)*(.68+.66*rand())*(1-.42*cold)*(.56+.44*smooth(.05,.65,edge))
      const root=H-.0055
      range.radius=Math.max(range.radius,1.92+Math.abs(h-H))
      if(rand()<limit*(wetland?.473:1-.39*shore)){
        const length=wetland?(.29+.39*fertility)*mass:height*mass
        const broad=wetland?.297+.202*rand():mix(.358+.109*rand(),.273+.125*rand(),cut)
        const spread=Math.min(broad,.081+1.53*edge)
        const id=(wetland?12:cut>.52?0:6)+Math.floor(rand()*6)
        if(k<16&&slope<.885&&edge>.22){
          if(!roads||streetAt(roads,x,y,.225)<0){
            // Keep the entire wind-swept tuft inside the verge. Even the
            // second, offset spray must clear paving at maximum deflection.
            const width=spread*1.24,rise=length*.979
            const radius=1.15*width+.34*rise
            let room=Math.min(.765,edge)
            if(roads&&streetAt(roads,x,y,Math.min(room,radius+.006))>=0){
              room=streetAt(roads,x,y,.47)<0?Math.min(.47,room):.22
            }
            const taper=Math.min(1,(room-.005)/radius)
            grow(4,x,root,y,width*taper,rise*taper,id,dry,shade,dx,dz)
          }
        }
        if(!partial){
          grow(0,x,root,y,spread,length,id,dry,shade,dx,dz)
        }
      }
      if(partial)continue
      if(slope<.31&&shore<.71&&rand()<.92-.52*cold-.19*forest){
        const surface=clamp(edge*1.56,.08,.43+.19*rand())
        const blades=(.051+.056*fertility)*mix(1.29,.94,cut)*(.78+.42*rand())
        grow(1,x,root,y,surface,blades,0,dry,shade,dx,dz)
      }
      const flower=smooth(.44,.83,patch+.58*(colony-.49))
      const accent=(.013+.437*flower*flower+wild*(.026+.146*flower))*limit*(1-.79*forest)*(1-.94*shore)
      const flowerClass=field(x*.116,y*.116,663366)+.18*(rand()-.5)
      if(rand()<accent){
        const kind=flowerClass<.228?2:flowerClass<.339?1:flowerClass>.824?3:0
        const bloomHeight=(.135+.157*(1-cut)+.08*fertility)*mass*(kind===0?1.21:.94)
        grow(2,x,root,y,(.032+.019*rand())*(kind===0?1.025:.81),bloomHeight,kind,dry,shade,dx,dz)
      }else if(rand()<(forest*.091+shore*.067+.021+.021*flower)*limit){
        grow(2,x,root,y,.043+.035*rand(),height*mass,4+Math.floor(rand()*4),dry,shade,dx,dz)
      }
      if(rand()<(.016+.142*(1-cut)+.124*shore)*fertility*limit){
        const height=(.266+.37*(1-cut)+.21*shore)*mass
        const form=18+Math.floor(rand()*6)
        grow(3,x,root,y,.15+.149*rand(),height,form,dry,shade,dx,dz)
      }
    }
    for(let b=0;b<beds.length;b++)if(beds[b].length)range.rows[b]=new Float32Array(beds[b])
    return range
  }
  // Group distant drills into eight-metre cells. Keep the same planted
  // surfaces and service lanes as the close walk, and put the feet of
  // every group on the tessellation currently under it.
  function fieldTile(i,j,level,sparse=false){
    const x0=i*4*stepS,y0=j*4*stepZ
    const s=x0+2*stepS,z=y0+2*stepZ
    const h=land.height(s,z),centre=toXYZ(s,h+.23,z)
    const cell={centre,radius:6.78,rows:[empty],sparse}
    const tracks=land.survey.fieldTracks
    if(!tracks?.parcel||h<-.57||h>164||Math.abs(z)>L*.5-4)return cell
    const plan=[0,0,0]
    let seed=tracks.parcel(s,z,plan)
    if(seed<.016){
      for(const side of [-1,1])for(const sideZ of [-1,1]){
        seed=Math.max(seed,tracks.parcel(s+3.7*side,z+3.7*sideZ,plan))
      }
      if(seed<.016)return cell
    }
    cropBorders.sample(s,z,forbidden)
    for(const box of forbidden)if(clearance(box,s,z)<-5.9)return cell
    gather(s,z,7.7)
    const pad=level<2?1.58:1.34
    const roads=nearRoad(s,z,2*Math.max(stepS,stepZ)+pad-.47)
    const items=[],lots=land.city?.parcel
    const count=level<2?6:8
    const scale=4/count
    for(let iy=0;iy<count;iy++)for(let ix=0;ix<count;ix++){
      // Keep one of each four sprays for low lines of sight through
      // the remote canopy. These are the same stems when we approach.
      const choice=Math.imul(i*count+(ix&~1),0x47ab1421)^Math.imul(j*count+(iy&~1),0xaf910c6d)
      const tail=Math.floor(hash(choice^177201)*4)===(ix&1)+2*(iy&1)
      if(sparse&&!tail)continue
      const key=Math.imul(i*count+ix,0x85ebca6b)^Math.imul(j*count+iy,0x9e3779b9)
      const x=x0+(ix+.08+.84*hash(key))*stepS*scale
      const y=y0+(iy+.08+.84*hash(key^913301))*stepZ*scale
      const density=tracks.parcel(x,y,plan)
      if(density<=.02||hash(key^57391)>smooth(.011,.462,density)||tracks(x,y)>.35)continue
      // Keep the full breadth of the broadest, tilted spray off paths,
      // utility reservations, occupied parcels and neighbouring trunks.
      if(lots?.clearance(x,y)<pad)continue
      if(forbidden.some(box=>clearance(box,x,y)<pad))continue
      elevation(x,y,origin)
      const [height,dx,dz]=origin
      if(height<WATER+.51||dx*dx+dz*dz>.12||reserved(x,y,height,pad,roads,1.07))continue
      if(roads){
        let blocked=false
        const q=pad-.47
        for(let k=0;k<8&&!blocked;k++){
          const dir=sweep[k]
          if(streetAt(roads,x+q*dir[0],y+q*dir[1],.77)>=0)blocked=true
        }
        if(blocked)continue
      }
      const rot=Math.atan2(plan[1],plan[0])+hash(key^7751)*1.046-.523
      const width=(1.31+.37*hash(key^371204))*(level<2?1.19:1.)
      const rise=(.912+.178*hash(key^194036))*(.686+.314*smooth(.09,.619,density))
      toXYZ(x,height-.0055,y,point)
      items.push(point.x,point.y,point.z,width,
        rise,Math.cos(rot),Math.sin(rot),Math.floor(hash(key^12852)*8),
        dx,dz,hash(key^913699),tail?-.986:.986)
      cell.radius=Math.max(cell.radius,6.78+Math.abs(h-height))
    }
    if(items.length){
      cell.rows[0]=new Float32Array(items)
      contact.watch(cell,x0,y0,4*stepS,4*stepZ)
    }
    return cell
  }
  return {tile,fieldTile,allows,fit:contact.fit,exclude(record){exclusion.add(record);cropBorders.add(record)},lawn:lawns.add,verge:verges.add}
}

