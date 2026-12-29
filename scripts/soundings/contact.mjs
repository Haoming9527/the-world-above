// Connectivity of the actual small fittings and the swept rotors. Run
// separately from the quick mass and projection checks. Uses metric units.
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {airframe} from '../../src/soundings/airframe.js';
import {Yard} from '../../src/soundings/forms.js';
import {place,state,motor,outlet,podMatrix} from '../../src/soundings/flight.js';

const gap=.00001,phases=91;
const axis=new T.Matrix4(),rot=new T.Matrix4(),v=(...a)=>new T.Vector3(...a);
const unit=new T.Group(),st=state(68);
place(unit,st);
const sonde=podMatrix(st,new T.Matrix3());
const datum=v(outlet.x,outlet.y,outlet.z).add(st.cable);
const shapes=[];
let busy=false;
// Observe each completed primitive before Yard combines them. The seamed
// envelope goes from its first vertex to its first explicit connect().
for(const method of ['quad','grid','box','egg','strut','connect']){
  const original=Yard.prototype[method];
  Yard.prototype[method]=function(...args){
    if(busy)return original.call(this,...args);
    busy=true;
    const first=method==='connect'?0:this.p.length/3,index=this.i.length;
    const r=original.call(this,...args);
    busy=false;
    if(this.p.length/3===first)return r;
    const g=new T.BufferGeometry();
    const attr=new T.Float32BufferAttribute(this.p.slice(first*3),3);
    const drive=this.drive;
    if(drive===2||drive===3){
      const p=v(),offset=st.cable.clone().add(v(0,1,0));
      for(let i=0;i<attr.count;i++){
        p.fromBufferAttribute(attr,i);
        if(drive===3)p.applyMatrix3(sonde).add(datum);
        else p.addScaledVector(offset,outlet.y-p.y);
        attr.setXYZ(i,p.x,p.y,p.z);
      }
    }
    g.setAttribute('position',attr);g.setIndex(this.i.slice(index).map(x=>x-first));
    g.computeBoundingBox();
    const box=g.boundingBox.clone().expandByScalar(gap);
    const id=shapes.length,center=box.getCenter(v());
    g.boundsTree=new MeshBVH(g);
    shapes.push({id,drive,box,center,g,links:[]});
    return r;
  };
}

function test(level){
  shapes.length=0;
  const g=airframe(level);
  axis.identity();
  for(const a of shapes){
    for(let j=0;j<a.id;j++){
      const b=shapes[j];
      if(!a.box.intersectsBox(b.box))continue;
      const hit=b.g.boundsTree.closestPointToGeometry(a.g,axis,{},null,gap,gap);
      if(hit&&hit.distance<=gap){a.links.push(b);b.links.push(a)}
    }
  }
  const joined=new Set();
  function visit(a){
    if(joined.has(a.id))return;
    joined.add(a.id);for(const b of a.links)visit(b);
  }
  visit(shapes[0]);
  assert.equal(joined.size,shapes.length,'floating component at level '+level);

  // Compare moving blades to all static solids. Only the shaft they
  // intentionally enter may intersect. Sampling half a turn suffices
  // for this pair of diametrically opposed blades.
  const clearance=[];
  if(level)for(const side of [-1,1]){
    const centre=v(motor.x,motor.y,side*motor.z);
    const base=new T.Matrix4().makeTranslation(...centre.toArray()),rev=base.clone().invert();
    const blades=shapes.filter(a=>a.drive===side);
    assert.equal(blades.length,2);
    let min=.08;
    const shaft=shapes.find(p=>p.drive===0&&p.center.distanceTo(centre)<.05&&p.box.getSize(v()).x>.39);
    assert(shaft&&blades.every(b=>b.links.includes(shaft)));
    for(let i=0;i<phases;i++){
      const angle=i*Math.PI/phases*side;
      axis.copy(base).multiply(rot.makeRotationX(angle)).multiply(rev);
      for(const blade of blades){
        const box=blade.box.clone().applyMatrix4(axis).expandByScalar(min);
        for(const fixed of shapes){
          if(fixed.drive||fixed===shaft||!box.intersectsBox(fixed.box))continue;
          const test=fixed.g.boundsTree.closestPointToGeometry(blade.g,axis,{},null,0,min);
          if(test)min=Math.min(min,test.distance);
        }
      }
    }
    assert(min>.006&&min<.02,'rotor margin '+min);
    clearance.push(min);
  }
  g.dispose();
  return {level,components:shapes.length,joined:joined.size,clearance};
}
console.log(JSON.stringify({gap,phases,levels:[0,1,2].map(test)},null,2));
