import * as T from 'three';
import {toXYZ,toSHZ,upAt} from '../../src/base/space.js';
import {walk} from './walk.js';
import {S,H,Z} from '../../src/lido/site.js';

// [s,z, outward unit vector, metre width, surveyed datum, length]
const mouths={
  west:[115,4,-1,0,5.8,.08,7.696],
  south:[143,34,0,1,4,.08,6.24],
  east:[169,4,1,0,3.12,.012,4.4],
  north:[143,-26,0,-1,4.032,.012,7.536],
  elbowW:[118.302,6.9,0,1,3.292,.08,7.696],
  elbowS:[141,32.15,-1,0,3.7,.08,6.24],
  gardenWest:[116.656,16.876,1,0,2.817,.08,1.823],
  gardenSouth:[132.277,30.3,0,1,2.817,.08,1.823]
};
export const shots={
  western:[111.45,4,120.75,4,.15],
  southern:[142.56,37.59,143.13,30.5,.146],
  eastern:[172.685,4.413,165.57,3.919,.162],
  northern:[143,-29.312,143,-22,.126],
  benchW:[118.439,14.12,115.633,17.064,.616],
  benchS:[135.662,32.649,132.18,29.448,.583],
  elbowW:[118.196,10.356,118.195,5.857,.16],
  elbowS:[137.652,32.196,142.638,32.169,.117],
  eastWalk:[167.205,4.127,176.14,3.984,.112],
  westPath:[118.065,9.111,118.971,21.081,.876],
  southPath:[125.119,32.493,139.154,32.191,.81],
  roof:[123,32,138.746,14.621,.348,24],
};
export function story(app,key){
  const [s,z,x,b,h,high]=shots[key];
  const y=high??app.world.surface(s,z,.411);
  const pitch=Math.atan2(h-y-1.62,Math.hypot(x-s,z-b));
  app.user.pose([s,y,z],Math.atan2(s-x,z-b),pitch);
  app.user.align(0,true);
  Object.assign(app.time,{hour:8.283,snap:true,meter:true,elapsed:7.795});
  app.draw(0);
}
export function inspect(app,trees){
  const {district,lido,world}=app;
  const v=new T.Vector3(),n=new T.Vector3(),ray=new T.Raycaster();
  const record={},routes={},failures=[];
  // Test the same indexed faces as the actual draw. Restrict the triangle
  // set to each joint so the survey need not trace every street in town.
  function survey(x,z,w){
    const near=toXYZ(x,.07,z),corners=[];
    const radius=w*.51+1.21;
    const point=new T.Vector3(),vp=new T.Vector3(),vp1=new T.Vector3(),vp2=new T.Vector3();
    const bounds=new T.Box3(),origin=new T.Box3().setFromCenterAndSize(near,point.set(2*radius,1.5,2*radius));
    for(const root of [district.ways.root,district.kit.group,lido.group]){
      root.updateWorldMatrix(true,true);
      root.traverseVisible(mesh=>{
        if(!mesh.isMesh||mesh.material.transparent)return;
        const {geometry:g,matrixWorld:M}=mesh;
        g.computeBoundingBox();
        const {position:p}=g.attributes,idx=g.index,matrix=M.clone();
        for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
          if(mesh.isInstancedMesh){mesh.getMatrixAt(i,matrix);matrix.premultiply(M)}
          bounds.copy(g.boundingBox).applyMatrix4(matrix);
          if(!bounds.intersectsBox(origin))continue;
          for(let j=0;j<(idx?.count??p.count);j+=3){
            vp.fromBufferAttribute(p,idx?.getX(j)??j).applyMatrix4(matrix);
            vp1.fromBufferAttribute(p,idx?.getX(j+1)??j+1).applyMatrix4(matrix);
            vp2.fromBufferAttribute(p,idx?.getX(j+2)??j+2).applyMatrix4(matrix);
            bounds.makeEmpty().expandByPoint(vp).expandByPoint(vp1).expandByPoint(vp2);
            if(bounds.intersectsBox(origin))corners.push(...vp.toArray(),...vp1.toArray(),...vp2.toArray());
          }
        }
      });
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(corners,3));
    return new T.Mesh(g,new T.MeshBasicMaterial());
  }
  for(const [k,[x,z,u,f,w,h,d]] of Object.entries(mouths)){
    const seat=k.startsWith('garden'),elbow=k.startsWith('elbow');
    story(app,elbow?k:seat?k==='gardenWest'?'benchW':'benchS':k+'ern');
    const rendered=survey(x,z,w);
    const offset=(a,b)=>[x+u*a+f*b,z+f*a-u*b];
    let discontinuity=0,peak=0,sampled=0,missing=0,bad=null,nominal=0;
    const inside=seat?.319:elbow?1.827:d+1.359;
    for(const q of [-.596,0,.596]){
      const first=offset(-inside,w*.5*q),last=offset(.559,w*.5*q);
      const a=first.map((v,j)=>v-[S,Z][j]),b=last.map((v,j)=>v-[S,Z][j]);
      routes[k+q]=[a,b,a];
    }
    for(let i=0;i<47;i++){
      const along=(w-.11)*(i/46-.5);
      let y0;
      for(const a of [-.155,-.010,-.0015,.0015,.010,.155]){
        const [s,b]=offset(a,along);
        const expected=world.surface(s,b,.409);
        if(a<0){
          const grade=h+(seat?0:(H-h)*(elbow?(u<0?34-b:s-115):-a)/d);
          nominal=Math.max(nominal,Math.abs(grade-expected));
        }
        if(a===-.0015)y0=expected;
        if(a===.0015)discontinuity=Math.max(discontinuity,Math.abs(expected-y0));
        ray.set(toXYZ(s,.458,b,v),upAt(s,n).negate());ray.far=.55;
        const hit=ray.intersectObject(rendered,false)[0];
        if(!hit){missing++;bad??=[s,b,'open joint'];continue}
        const gap=Math.abs(.458-hit.distance-expected);
        if(gap>peak){peak=gap;bad=[s,b,expected,.458-hit.distance]}
        sampled++;
      }
    }
    record[k]={peak,discontinuity,missing,nominal,sampled,bad};
    if(peak>.0031||missing>0||discontinuity>.00064||nominal>.00066)failures.push([k,record[k]]);
    rendered.geometry.dispose();rendered.material.dispose();
  }
  const loop=district.ways.patches.filter(a=>a.title==='Bathers Walk'&&a.row0[0]>144);
  if(loop.length)routes.riverSide=[loop[0].row0,...loop.map(a=>a.row1)].map(([s,z])=>[s-S,z-Z]);
  routes.westSouth=[[114.011,4],[118.362,4],[118.362,32.141],[143,32.141],[143,26.627]].map(([s,z])=>[s-S,z-Z]);
  const travel=walk(app,routes);
  const roots=inspectRoots(app,trees);
  if(roots.issues.length||roots.matched!==trees.length)failures.push(['roots',roots]);
  return {record,failures,travel,roots};
}

// Sample actual uploaded instance transforms, not just the planting list.
// At the packed root both dynamic movement weights must pin to zero.
function inspectRoots(app,trees){
  const {woods,lido,land}=app;
  const dirt=lido.group.children.filter(o=>o.material?.name==='Root and gravel');
  const camera=new T.PerspectiveCamera(75,1,.03,90),matrix=new T.Matrix4();
  const ray=new T.Raycaster(),p=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3();
  const map=new Map(),issues=[];
  let maxError=0,minCover=Infinity,shallowest=Infinity,maxMotion=0;
  const key=(a,b)=>Math.round(a*1e3)+','+Math.round(b*1e3);
  for(const t of trees)map.set(key(t.s,t.z),t);
  let matched=0,beds=0;
  for(let x=-24;x<=24;x+=8)for(let z=-28;z<=28;z+=8){
    camera.position.copy(toXYZ(S+x,9,Z+z));
    camera.up.set(0,0,-1);
    camera.lookAt(toXYZ(S+x,0,Z+z));
    woods.grove.update(camera);
    for(const mesh of woods.grove.group.children){
      const {position:a,twig}=mesh.geometry.attributes;
      if(!mesh.visible||!mesh.isInstancedMesh||!twig)continue;
      let base=0;
      for(let j=1;j<a.count;j++)if(a.getY(j)<a.getY(base))base=j;
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,matrix);
        toSHZ(p.setFromMatrixPosition(matrix),v);
        const t=map.get(key(v.x,v.z))||trees.find(f=>Math.abs(v.x-f.s)<.00005&&Math.abs(v.z-f.z)<.00005);
        if(!t||t.checked||Math.abs(v.x-t.s)>.00005||Math.abs(v.z-t.z)>.00005)continue;
        const error=Math.abs(v.y-t.h);
        maxError=Math.max(maxError,error);
        let grade=land.height(t.s,t.z);
        if(t.h>0){
          ray.set(toXYZ(t.s,1.424,t.z,p),upAt(t.s,n).negate());ray.far=1.44;
          const hit=ray.intersectObjects(dirt,false)[0];
          if(hit)grade=1.424-hit.distance;
          beds++;
        }
        const cover=grade-t.h;
        const root=toSHZ(p.fromBufferAttribute(a,base).applyMatrix4(matrix)).y;
        const motion=twig.getX(base)+twig.getY(base);
        if(error>.00003||cover<.006||cover>.021||root>=grade||motion>0)issues.push({id:t.id,s:t.s,z:t.z,h:t.h,grade,root,motion,error});
        minCover=Math.min(minCover,cover);maxMotion=Math.max(maxMotion,motion);
        shallowest=Math.min(shallowest,grade-root);
        matched++;t.checked=true;
      }
    }
  }
  for(const t of trees)if(!t.checked)issues.push(['unrendered',t.id,t.s,t.z]);
  woods.grove.update(app.camera);
  return {matched,beds,shallowest,minCover,maxError,maxMotion,issues};
}
