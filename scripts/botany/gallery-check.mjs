import assert from 'node:assert/strict'
import {BufferGeometry,Matrix4} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {galleryPlants} from '../../src/quay/gallery.js'

// Use the complete decoded sheets, including any transparent texels. The
// shader displaces vertices before scaling. A point inside a triangle moves
// by a convex combination of its three displacements, so the largest vertex
// bound also covers the whole surface at any time.
function place(collection,bound,side,[id,centre,yaw,size]){
  const src=collection.get(id).geometry
  const {position,garden}=src.attributes
  const p=position.clone()
  const g=new BufferGeometry().setIndex(src.index).setAttribute('position',p)
  const transform=new Matrix4().makeRotationY(yaw).scale({x:size,y:size,z:size}).setPosition(...centre)
  g.applyMatrix4(transform)
  let reach=0,trim=Infinity
  for(let i=0;i<p.count;i++){
    const travel=size*bound(garden.getX(i),garden.getY(i))
    reach=Math.max(reach,travel)
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    // Treat the fluted walls as solid to the face of the fins. Include the
    // ceiling lamps, gallery rail and the post room. Reserve distinct
    // regions on either side of z=6.2 for the wall and window pairs.
    const along=side?Math.min(z-4.391,6.2-z):Math.min(8.1095-z,z-6.2)
    const across=side?side*x-4.05:-x
    trim=Math.min(trim,Math.min(5.3295-Math.abs(x),2.895-y,along,across)-travel)
    // The side plinths recess the rigid pot bases into the resin top.
    if(travel>0||garden.getZ(i)>0)trim=Math.min(trim,y-(side?.471:0)-travel)
  }
  g.boundsTree=new MeshBVH(g,{indirect:true})
  return {g,reach,trim}
}

export function checkGalleryPlants(collection,bound){
  const mm=x=>(Math.floor(x*1e5)/100).toFixed(2)
  for(const [side,name] of [[1,'east'],[-1,'west'],[0,'window']]){
    const [a,b]=galleryPlants(side).map(data=>place(collection,bound,side,data))
    const {distance}=a.g.boundsTree.closestPointToGeometry(b.g,new Matrix4())
    const gap=distance-a.reach-b.reach
    const trim=Math.min(a.trim,b.trim)
    assert(gap>.012,'Gallery '+name+' plant separation including wind')
    assert(trim>.012,'Gallery '+name+' trim clearance including wind')
    console.log('Gallery',name,'including wind, plant separation ≥',mm(gap),
      'mm, trim clearance ≥',mm(trim),'mm')
  }
}
