// Verify that the four young pear crowns stay in their allotted strip,
// and that the ties grip both trunk resolutions at their fitted heights.
import {Box3,Matrix4,Vector3,Triangle} from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {decodeGrove} from '../../src/grove/decode.js';
import {outer} from '../../src/stations/stairs/plan.js';

export async function inspectGardens(app,K){
  const geometry=await decodeGrove(readFileSync('public/grove/grove.bin'));
  const saplings=[];
  let plan;
  app.depot={field:()=>app.quay.m.cinder};
  app.woods={grove:{add(id,p,q,size,variant){
    if(id==='pear')saplings.push({plan,variant,matrix:new Matrix4().compose(p,q,size)});
  }}};
  const box=K.box;
  K.box=function(m,x,y,z,w,h,d,options){
    if(w===.183&&h===.044){
      const diagonal=new Vector3(w,h,d).multiplyScalar(.5);
      const tie=new Box3(diagonal.clone().negate(),diagonal);
      const relative=K.frame.mat.clone().invert().multiply(saplings.at(-1).matrix);
      relative.premultiply(new Matrix4().makeTranslation(-x,-y,-z));
      Object.assign(saplings.at(-1),{tie,relative});
    }
    return box(m,x,y,z,w,h,d,options);
  };
  function check(){
    assert.equal(saplings.length,4);
    let narrow=Infinity,ties=0;
    const p=new Vector3(),tri=new Triangle();
    for(const {matrix,relative,tie,variant,plan} of saplings){
      assert(relative&&tie);
      for(const i of [0,1]){
        const g=geometry.get('pear'+variant+'-'+i);
        const points=g.attributes.position;
        let contact=false;
        for(let j=0;j<points.count;j++){
          p.fromBufferAttribute(points,j).applyMatrix4(matrix);
          const outside=(plan.st.z-p.z)*plan.side;
          narrow=Math.min(narrow,outside-outer,13.85-outside);
        }
        for(let j=0;j<g.index.count&&!contact;j+=3){
          tri.setFromAttributeAndIndices(points,g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2));
          tri.a.applyMatrix4(relative);tri.b.applyMatrix4(relative);tri.c.applyMatrix4(relative);
          contact=tie.intersectsTriangle(tri);
        }
        assert(contact,'Tie missed pear '+variant+' resolution '+i);
        ties++;
      }
    }
    assert(narrow>.07,'Pear conflicts with station strip');
    return {trees:saplings.length,ties,minimumLateralClearance:narrow};
  }
  return {start(p){plan=p},check};
}
