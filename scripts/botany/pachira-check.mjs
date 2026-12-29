// Geometry after quantization, including the joint motion in leaf.js. Call
// from verify.mjs with the private build directory as the second argument.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';

export function checkCrown(geometry,cache,samples=32){
  const labels=JSON.parse(readFileSync(join(cache,'fronds.json'),'utf8'));
  const {position,garden,normal,gauze,pinna}=geometry.attributes;
  assert.equal(labels.length,108);
  assert.equal(gauze.count,position.count);
  assert.equal(pinna.itemSize,4);
  const topology=geometry.index.array;
  const split=5928;
  let first=0;
  let minimumArea=Infinity,minimumAlignment=Infinity;
  let shortest=Infinity,longest=0,leaves=0,stems=0;
  let occupied=0,both=0,peak=0;
  const side=new T.Vector4();
  const group=(shoot,blade,base,vertices,faces)=>{
    const index=topology.slice(first,first+3*faces);
    first+=3*faces;
    for(let i=0;i<index.length;i++){
      assert(index[i]>=base && index[i]<base+vertices);
      index[i]-=base;
    }
    const mesh=new T.BufferGeometry();
    const x=position.array.slice(3*base,3*(base+vertices));
    mesh.setAttribute('position',new T.BufferAttribute(x,3));
    mesh.setIndex(new T.BufferAttribute(index,1));
    const tree=new MeshBVH(mesh,{maxLeafSize:8});
    const label=shoot+'.'+blade;
    if(shoot>=0){
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      let dist=0,last=null;
      for(let i=0;i<vertices;i++){
        const k=base+i;
        const thickness=garden.getZ(k);
        assert(blade<0?thickness<.2:thickness>.58,label+' tissue');
        if(blade<0)continue;
        side.fromBufferAttribute(gauze,k);
        const up=side.x+side.z,down=side.y+side.w;
        if(up+down>0)occupied++;
        if(up*down>0)both++;
        peak=Math.max(peak,up,down);
        if(Math.abs(pinna.getX(k)-.5)<.01){
          const p=new T.Vector3().fromArray(x,3*i);
          if(last)dist+=last.distanceTo(p);
          last=p;
        }
      }
      if(blade>=0){
        leaves++;
        shortest=Math.min(shortest,dist);longest=Math.max(longest,dist);
        assert(Math.abs(.5*pinna.getW(base)-dist)<.0017,label+' rib scale');
        assert(dist>.089&&dist<.313,label+' length');
      }else stems++;
      for(let k=0;k<index.length;k+=3){
        a.fromArray(x,index[k]*3);
        b.fromArray(x,index[k+1]*3);
        c.fromArray(x,index[k+2]*3);
        b.sub(a).cross(c.sub(a));
        minimumArea=Math.min(minimumArea,b.length()*.5);
        b.normalize();
        for(let j=0;j<3;j++){
          c.fromBufferAttribute(normal,base+index[k+j]);
          minimumAlignment=Math.min(minimumAlignment,c.dot(b));
        }
      }
    }
    return {shoot,blade,label,base,vertices,x,tree,box:tree.getBoundingBox(new T.Box3())};
  };
  const all=[group(-1,-1,0,split,10238),...labels.map(([j,k,v,n,f])=>group(j,k,split+v,n,f))];
  assert.equal(first,topology.length);
  assert.equal(leaves,90);assert.equal(stems,18);
  assert(minimumArea>1.e-6 && minimumAlignment>.45,'degenerate foliage or folded normals');
  assert(occupied>3500 && both>250 && peak>.15,'missing scattered illumination');
  function move(part,t){
    const {x,vertices,base}=part;
    for(let i=0;i<vertices;i++){
      const id=base+i;
      const r=position.getX(id),s=position.getY(id),u=position.getZ(id);
      const w=.94*(r-2.824)+.46*(s+54)-.68*(u-2.775);
      const gust=Math.sin(w+t*1.41)+.36*Math.sin(1.88*w+t*2.15);
      const flutter=Math.sin(9.7*w+t*4.1+.94*gust)*Math.sin(11.4*(s+54)+4*(u-2.775)+2*t);
      const g=gust*garden.getX(id),f=flutter*garden.getY(id);
      x[3*i]=r+.014*g+.003*f;
      x[3*i+1]=s-.0016*g+.0055*f;
      x[3*i+2]=u+.009*g-.004*f;
    }
    part.tree.refit();
    part.tree.getBoundingBox(part.box);
  }
  const relative=new T.Matrix4(),line=new T.Line3(),hub=new T.Vector3();
  let roots=0,attachments=0;
  for(let k=-1;k<samples;k++){
    const time=1.41421356*k+2.025;
    if(k>=0)for(const part of all)move(part,time);
    for(let i=1;i<all.length;i++){
      const a=all[i];
      for(let j=0;j<i;j++){
        const b=all[j],same=a.shoot===b.shoot;
        const root=a.blade<0&&j===0;
        const joint=same&&b.blade<0;
        let touches=false;
        if(a.box.intersectsBox(b.box)){
          hub.fromArray(a.x);
          a.tree.bvhcast(b.tree,relative,{intersectsTriangles:(s,t)=>{
            if(!s.intersectsTriangle(t,line,true))return false;
            touches=true;
            if(root)return true;
            // First few mm are joined inside a shared swelling.
            const extent=Math.max(line.start.distanceTo(hub),line.end.distanceTo(hub));
            assert(same&&extent<.012,
              'crossed tissue '+a.label+' x '+b.label+' at sample '+k+', '+extent+'m');
            return false;
          }});
        }
        if(root||joint){
          assert(touches,'detached '+a.label+' at sample '+k);
          if(root)roots++;
          if(joint)attachments++;
        }
      }
    }
  }
  assert.equal(roots,18*(1+samples));
  assert.equal(attachments,90*(1+samples));
  console.log('Pachira',stems,'petioles,',leaves,'blades,',
    Math.round(1000*shortest)+'–'+Math.round(1000*longest),'mm with stalk,',
    roots+attachments,'attachments checked at rest and in',samples,'sway samples,',
    (minimumArea*1e6).toFixed(2),'mm² min triangle,',minimumAlignment.toFixed(3),'min normal alignment,',
    occupied,'aperture samples,',both,'two-sided, peak',(peak*.05).toFixed(4));
}

