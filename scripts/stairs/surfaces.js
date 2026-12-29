import {Raycaster,Triangle,Vector3} from 'three';
import {upAt,toXYZ} from '../../src/base/space.js';
import {COURT} from '../../src/quay/address.js';
import {axis} from '../../src/stations/stairs/plan.js';

// Independent radial ray tests against the built Three.js faces. A centre
// line support check alone cannot see a backing slab clipping a tread.
export function verifyGeometry(app,plans,meshes){
  const ray=new Raycaster(),hits=[],up=new Vector3(),from=new Vector3();
  let maxMisalignment=0,rays=0,walkway=Infinity,checked=0;
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  function cast(p,x,u,h,reach,dir){
    const s=p.coord(u),z=p.st.z-p.side*axis-p.end*x;
    upAt(s,up);up.multiplyScalar(dir);
    toXYZ(s,h,z,from);
    ray.set(from,up);
    ray.far=reach;
    hits.length=0;
    ray.intersectObjects(meshes,false,hits);rays++;
    return hits[0]?.distance??Infinity;
  }
  for(const mesh of meshes)mesh.updateWorldMatrix(true,false);
  for(const p of plans){
    for(const leg of p.legs){
      for(const e of leg.edges){
        for(const dx of [-.622,0,.622]){
          for(const offset of [.078,.231]){
            const u=e.t+offset/p.scale(e.y);
            const top=cast(p,dx,u,e.y+.35,.371,-1);
            const d=Math.abs(top-.35);
            check(d<.001,'Exposed slab at '+[dx,u,e.y]+' miss '+d);
            maxMisalignment=Math.max(maxMisalignment,d);
          }
          const u=e.t+.14/p.scale(e.y);
          const overhead=cast(p,dx,u,e.y+.13,2.18,1);
          check(!Number.isFinite(overhead),'Intrusion over '+[dx,u,e.y]);
        }
      }
    }
    // Sample the open street beyond the closet on both sides of each pier.
    for(let t=p.legs[1].first+2.12;t<p.tail;t+=.317){
      for(const x of [-.776,.776]){
        const s=p.coord(t),z=p.st.z-p.side*axis-p.end*x;
        const a=new Vector3(s,COURT,z);
        app.barriers.resolve(a);
        if(Math.hypot(a.x-s,a.z-z)>.0001)continue;
        const ceiling=cast(p,x,t,COURT+.235,12,1)+.235;
        walkway=Math.min(walkway,ceiling);
        if(Number.isFinite(ceiling))checked++;
        check(ceiling>2.30,'Underpass blocked at '+[s,z]+' by '+ceiling);
      }
    }
  }
  check(checked>280,'Insufficient underpass coverage');
  // Compare the full curved profile with its analytic circumference ×
  // arc length. A missing or inverted section is visible at hand distance.
  const returns=meshes.find(m=>m.name==='Tamarind • handrail returns');
  check(returns?.count===16,'Expected a pair of rail returns at all eight ends');
  const {attributes,index}=returns.geometry,face=new Triangle();
  let area=0,alignment=1;
  for(let k=0;k<index.count;k+=3){
    const i=index.getX(k),j=index.getX(k+1),l=index.getX(k+2);
    face.setFromAttributeAndIndices(attributes.position,i,j,l);
    area+=face.getArea();
    alignment=Math.min(alignment,face.getNormal(up).dot(from.fromBufferAttribute(attributes.normal,i)));
  }
  const expected=2*Math.PI*.023*(.927-.656-.14+2*(.319-.245)+Math.PI*.07);
  const areaRatio=area/expected;
  check(alignment>.97&&Math.abs(areaRatio-1)<.01,'Open or reversed handrail bend');
  return {rays,maxMisalignment,walkway,checked,handrails:returns.count,areaRatio,alignment};
}
