import * as T from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBVH} from 'three-mesh-bvh';
import {gunzipSync} from 'node:zlib';
import {teaPoint} from '../../src/breakfast/ceramics.js';
import {knitGeometry} from '../../src/breakfast/worn.js';
const chairFile=process.argv[2];
const {tris,labels}=JSON.parse(readFileSync(chairFile));
const chair=new T.BufferGeometry();
chair.setAttribute('position',new T.Float32BufferAttribute(tris.flat(),3));
const options={indirect:true};
const seat=new MeshBVH(chair,options);
const id=new T.Matrix4();
const line=new T.Line3();
const run=(path)=>{
    const bytes=gunzipSync(readFileSync(path));
    const gar=knitGeometry(Uint8Array.from(bytes).buffer);
    const bvh=gar.boundsTree=new MeshBVH(gar,options);
    const clothHits=[],seatHits=[];
    let nearest={},other={};
    seat.closestPointToGeometry(gar,id,nearest,other);
    bvh.bvhcast(seat,id,{intersectsTriangles(x,y,i,j){
        if(x.intersectsTriangle(y,line,true))seatHits.push([i,j,labels[j],line.start.toArray(),line.end.toArray(),line.distance()]);
        return false;
    }});
    bvh.bvhcast(bvh,id,{intersectsTriangles(x,y,i,j){
        if(i>=j)return false;
        if(x.points.some(a=>y.points.some(b=>a.equals(b))))return false;
        if(x.intersectsTriangle(y,line,true))clothHits.push([i,j,line.start.toArray(),line.end.toArray(),line.distance()]);
        return false;
    }});
    gar.computeBoundingBox();
    const shape=h=>({pairs:h.length,maxMm:Math.max(0,...h.map(k=>k.at(-1)*1000)),total:h.reduce((n,k)=>n+k.at(-1)*1000,0)});
    const name=path.split('/').pop();
    console.log(name,'closest mm',nearest.distance*1e3,'seat',shape(seatHits),'cloth',shape(clothHits));
    if(process.env.DETAIL)console.log(JSON.stringify({name,nearest,seatHits,clothHits}));
    assert.equal(seatHits.length,0,'Intersections with the rigid chair');
    assert.equal(clothHits.length,0,'Non-neighbouring garment triangles intersect');
    assert(nearest.distance>0&&nearest.distance<.001,'Missing sub-millimetre contact');
    assert(gar.boundingBox.min.y>.025,'The cuff should not touch the rug');
    assert(gar.boundingBox.max.x<.48,'Keep the sleeve within the collision margin');
    // Keep the pad clear across its width, including a hand's breadth above 
    // the wool crown. The upper garment is intended to overlap the lumbar pad.
    const sit=new T.Box3(new T.Vector3(-.268,.32,-.191),new T.Vector3(.268,.502,.304));
    assert(!bvh.intersectsBox(sit,id),'The seat pad must stay clear');
    const trigger=bvh.closestPointToPoint(new T.Vector3(0,.538,.014)).distance;
    assert(trigger>.14,'Leave the armchair action centre clear');
    const cup=new T.Vector3(0,1.118,.15),read=new T.Vector3(0,1.136,.122);
    const minEye=Math.min(...[cup,read].map(p=>bvh.closestPointToPoint(p).distance));
    assert(minEye>.24,'Seated eye clearance');
    const chairFrame=new T.Matrix4().makeRotationY(-.75).setPosition(2.336,.0095,-2.2);
    const toChair=chairFrame.clone().invert();
    const tableFrame=new T.Matrix4().makeRotationY(-.255).setPosition(1.32,.0095,-1.11);
    const table=(...p)=>new T.Vector3(...p).applyMatrix4(tableFrame).applyMatrix4(toChair);
    const standing=new T.Vector3(1.726,1.586,-1.764).applyMatrix4(toChair);
    const pickup=[new T.Vector3(0,.538,.014),table(...teaPoint),table(.285,.467,.057)];
    const eyes=[read,cup,table(.335,.923,-.148)];
    const ray=new T.Ray();
    const visible=(eye,target)=>{
        ray.origin.copy(eye);
        ray.direction.subVectors(target,eye).normalize();
        const hit=bvh.raycastFirst(ray,T.DoubleSide);
        return !hit||hit.distance>eye.distanceTo(target);
    };
    let passage=Infinity;
    for(let i=0;i<eyes.length;i++){
        assert(visible(standing,pickup[i]),'Garment blocks a seated action');
        for(let j=0;j<=80;j++){
            const pt=standing.clone().lerp(eyes[i],j/80);
            // A conservative bound all the way along the interpolation.
            passage=Math.min(passage,bvh.closestPointToPoint(pt).distance-standing.distanceTo(eyes[i])/160);
        }
    }
    assert(passage>.25,'Cloth approaches a camera path');
    // The first eye is tangent to the room. Its breakfast service should
    // remain in front of the garment when both overlap in projection.
    const camera=new T.PerspectiveCamera(57.79118661,16/9,.01,100);
    camera.position.set(-2.028,.928,1.666);
    camera.rotation.set(-.119,-.284,0,'YXZ');camera.updateMatrixWorld(true);
    const first=camera.position.clone().applyMatrix4(toChair);
    for(const item of [table(...teaPoint),table(-.093,.513,-.107),table(.285,.467,.057)]){
        assert(visible(first,item),'Garment obstructs breakfast from bed');
    }
    const position=gar.getAttribute('position'),uv=gar.getAttribute('uv');
    const point=new T.Vector3(),hull=new T.Box3();
    for(let i=0;i<position.count;i++)hull.expandByPoint(point.fromBufferAttribute(position,i).applyMatrix4(chairFrame).project(camera));
    const screen=hull.getSize(new T.Vector3()).multiply(new T.Vector3(960,540,1));
    assert(hull.max.x<1&&hull.min.x>0&&screen.x>40&&screen.x<200,'Opening silhouette cropped or too large');
    for(const attribute of [position,uv,gar.getAttribute('normal'),gar.getAttribute('color')]){
        assert(attribute.array.every(Number.isFinite),'Nonfinite garment attribute');
    }
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    const normal=gar.getAttribute('normal');
    let minArea=Infinity,totalArea=0,minNormal=Infinity;
    const indices=gar.index.array;
    for(let i=0;i<indices.length;i+=3){
        a.fromBufferAttribute(position,indices[i]);
        b.fromBufferAttribute(position,indices[i+1]);
        c.fromBufferAttribute(position,indices[i+2]);
        const face=b.sub(a).cross(c.sub(a));
        const area=face.length()*.5;
        face.normalize();
        for(let j=i;j<i+3;j++){
            const n=point.fromBufferAttribute(normal,indices[j]).normalize();
            minNormal=Math.min(minNormal,face.dot(n));
        }
        minArea=Math.min(minArea,area);totalArea+=area;
    }
    assert(minArea>0,'Collapsed triangle');
    assert(minNormal>0,'Shading normal faces away from the incident triangle');
    console.log(JSON.stringify({triangles:indices.length/3,vertices:position.count,minEye,trigger,passage,openingPixels:[screen.x,screen.y],
        totalArea,minArea,minNormal,clearance:nearest.distance,rugDistance:gar.boundingBox.min.y}));
};
for(const n of process.argv.slice(3))run(n);
