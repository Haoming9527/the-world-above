import {Vector3} from 'three';
import {HOME} from '../base/space.js';
import {depthLayer} from '../light/rigid.js';

// Camera identity matters. A clone used for a reflection must not inherit this view.
const openings=new WeakMap();
export const activeOpening=camera=>openings.get(camera)?.live??null;

// The opaque shell continues to the ends of the concrete party walls
// beside the loggia. Treat both axial ends as open. The floor extends
// farther than the walls. A ray going lower must pass over its lip or
// above the solid side parapet. Ignore every slat, door and curtain.
const front=-5.24,lip=-6.34,back=4.12,wall=HOME+.88;
const left=-4.24,right=4.24,bottom=HOME-.08,top=HOME+3.04;

// At depth z, any point seen through an end lies inside that end scaled
// about the eye by the ratio of the two axial distances. For a box use
// the largest ratio at either extreme. Never shrink below the room itself.
export function roomCone(){
  let low,high,west,east,forward,rear,down,side;
  function fits(camera){
    if(!camera.isPerspectiveCamera||camera.parent)return false;
    const p=camera.position,e=camera.projectionMatrix.elements;
    // Include 7/16 of a pixel of jitter even on a one-pixel dimension.
    const r=.024+camera.near*Math.hypot(1,(1.875+Math.abs(e[8]))/e[0],(1.875+Math.abs(e[9]))/e[5]);
    if(!(Math.abs(p.x)+r<4.2&&p.y-r>HOME&&p.y+r<HOME+3&&p.z-r> -3.64&&p.z+r<back))return false;
    forward=1/(p.z-front);rear=1/(back-p.z);
    low=p.y-bottom;high=top-p.y;
    west=p.x-left;east=right-p.x;
    down=low/(p.z-lip);side=Math.max(0,p.y-wall)*forward;
    return true;
  }
  function sees(x0,y0,z0,x1,y1,z1){
    const d=Math.max(0,(z1-back)*rear),k=Math.max(d,(front-z0)*forward);
    const drop=Math.max(d*low,(lip-z0)*down,(front-z0)*side+(bottom-wall));
    return y1>=bottom-drop&&y0<=top+high*k&&x1>=left-west*k&&x0<=right+east*k;
  }
  return {fits,sees};
}

// A render hook runs after Three has propagated every moving world
// matrix. Change only the visitor's colour layer for this draw. The
// directional light's camera still sees all casters on the depth layer.
export function apartmentView({camera,scene,home,visitor,renderer}){
  const cone=roomCone(),position=new Vector3(),size=new Vector3();
  const hidden=[],layers=[];
  let count=0;
  const before=scene.onBeforeRender,after=scene.onAfterRender;
  function check(o){
    if(!o.isMesh||!o.frustumCulled||!(o.layers.mask&1)||o.isSkinnedMesh||o.isBatchedMesh)return;
    const g=o.geometry;
    if(g.isInstancedBufferGeometry||g.morphAttributes.position||o.material.displacementMap)return;
    // Use the enclosing boxes of complete public works batches. With a
    // moving instance stream, only its aggregate sphere could be valid.
    const bound=o.isInstancedMesh?o.boundingBox:g.boundingBox;
    const e=o.matrixWorld.elements;
    let dx,dy,dz;
    if(bound&&(!o.isInstancedMesh||g.hasAttribute('panelFinish'))){
      if(bound.isEmpty())return;
      bound.getCenter(position);bound.getSize(size).multiplyScalar(.5);
      const {x,y,z}=size;
      dx=Math.abs(e[0])*x+Math.abs(e[4])*y+Math.abs(e[8])*z;
      dy=Math.abs(e[1])*x+Math.abs(e[5])*y+Math.abs(e[9])*z;
      dz=Math.abs(e[2])*x+Math.abs(e[6])*y+Math.abs(e[10])*z;
    }else{
      const sphere=o.boundingSphere===undefined?g.boundingSphere:o.boundingSphere;
      if(!sphere||sphere.isEmpty())return;
      position.copy(sphere.center);
      const r=sphere.radius;
      dx=r*Math.sqrt(e[0]*e[0]+e[4]*e[4]+e[8]*e[8]);
      dy=r*Math.sqrt(e[1]*e[1]+e[5]*e[5]+e[9]*e[9]);
      dz=r*Math.sqrt(e[2]*e[2]+e[6]*e[6]+e[10]*e[10]);
    }
    // Each row of the world transform gives one projected half-width,
    // even for non-uniform parent scaling. Allow another metre for motion.
    const {x,y,z}=position.applyMatrix4(o.matrixWorld);
    if(cone.sees(x-dx-1,y-dy-1,z-dz-1,x+dx+1,y+dy+1,z+dz+1))return;
    hidden[count]=o;layers[count++]=o.layers.mask;
    o.layers.set(depthLayer);
  }
  function release(){
    while(count){
      const i=--count;
      hidden[i].layers.mask=layers[i];hidden[i]=null;
    }
  }
  // A logarithmic fragment depth can disagree with geometric occlusion
  // at the edge of thin, multisampled triangles. Keep the full original
  // submission on that renderer, including distant foliage and terrain.
  const logDepth=renderer?.capabilities.logarithmicDepthBuffer;
  const inside=()=>!logDepth&&view.enabled&&home.room.visible&&camera.layers.mask===1&&cone.fits(camera);
  const view={enabled:true,objects:true,terrain:true,trees:true,count:0,active:false,live:null,
    track(){
      view.count=0;
      view.live=view.trees&&inside()?cone:null;
    },
    begin(){
      view.active=inside();
      return view.active&&view.terrain?cone:null;
    },
    restore(){view.active=false;release()}
  };
  scene.onBeforeRender=function(r,s,c,t){
    before.call(this,r,s,c,t);
    if(!view.active||!view.objects||c!==camera)return;
    for(const child of scene.children){
      if(child!==home.room&&child!==visitor.body)child.traverseVisible(check);
    }
    view.count=count;
  };
  scene.onAfterRender=function(r,s,c){
    if(c===camera)release();
    after.call(this,r,s,c);
  };
  openings.set(camera,view);
  return view;
}
