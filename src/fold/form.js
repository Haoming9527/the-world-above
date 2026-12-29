// Sweep a fabrication profile in actual chart coordinates. Preserve sharp
// breaks across folds, interpolate the normals along the deck and ribs.
import * as T from 'three';
import {absolute} from './route.js';

const p=new T.Vector3(),c=new T.Color();
const frontFace=(g,i,j,k,reverse)=>{
  if(reverse)g.indices.push(i,k,j);
  else g.indices.push(i,j,k);
};

// Material records: linear brightness multiplier, roughness scale, metalness,
// emission in warm light and received night light from the shielded fittings.
export function coat(hex,brightness=1,rough=1.06,metal=.09,emit=0,lit=0) {
  c.set(hex).multiplyScalar(brightness);
  return {r:c.r,g:c.g,b:c.b,rough,metal,emit,lit};
}

export class Shell {
  constructor(){
    this.positions=[];
    this.colours=[];
    this.uv=[];
    this.indices=[];
    this.finish=[];
  }
  vertex(v,u,w,coat,shade=1){
    this.positions.push(v.x,v.y,v.z);
    this.colours.push(coat.r*shade,coat.g*shade,coat.b*shade);
    this.uv.push(u,w);
    this.finish.push(coat.rough,coat.metal,coat.emit,coat.lit);
  }
  // Coordinates in a row are [x,h,ordinate,shade]. Row order runs clockwise
  // from the lower left as seen from the southern bank.
  sweep(ts,make,paint,{reverse=false,caps=false,smooth=false}={}){
    const profiles=ts.map(make);
    const count=profiles[0].length;
    const colors=Array.isArray(paint)?paint:[paint];
    for(let k=0;k<count-1;++k){
      if(smooth&&k)break;
      const last=smooth?count:k+2;
      for(let j=0;j<ts.length;++j){
        const profile=profiles[j],i=this.positions.length/3;
        for(let f=k;f<last;++f){
          const [x,h,w,shade]=profile[f],color=colors[(smooth?f:k)%colors.length];
          this.vertex(absolute(ts[j],x,h,p),ts[j],w??x,color,shade);
        }
        if(j>0){
          const n=last-k;
          for(let q=i;q<i+n-1;q++){
            frontFace(this,q-n,q-n+1,q,reverse);
            frontFace(this,q,q-n+1,q+1,reverse);
          }
        }
      }
    }
    if(caps){
      for(const idx of [0,ts.length-1]){
        const profile=profiles[idx];
        const poly=profile.map(([x,h])=>new T.Vector2(x,h));
        const faces=T.ShapeUtils.triangulateShape(poly,[]);
        const i=this.positions.length/3;
        for(const v of poly)this.vertex(absolute(ts[idx],v.x,v.y,p),v.x,v.y,caps===true?colors[0]:caps);
        for(const [a,b,d] of faces)frontFace(this,i+a,i+b,i+d,idx!==0);
      }
    }
  }
  add(parent,mat,label,{cast=true,depth=true,finish=true}={}){
    if(!this.indices.length)throw Error('Empty profile '+label);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colours,3));
    if(finish)g.setAttribute('millFinish',new T.Float32BufferAttribute(this.finish,4));
    g.setIndex(this.indices);
    if(!this.normals)g.computeVertexNormals();
    const normals=Int16Array.from(this.normals??g.attributes.normal.array,v=>Math.round(v*32767));
    g.setAttribute('normal',new T.Int16BufferAttribute(normals,3,true));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,mat);mesh.name=label;
    mesh.matrixAutoUpdate=false;
    mesh.castShadow=cast;
    mesh.receiveShadow=depth;
    parent.add(mesh);
    return mesh;
  }
}

// Continuous ordinates on the rolled edge keep grain and scratches aligned.
export function section(profile){
  let v=0,previous;
  return profile.map(([x,h,shade])=>{
    if(previous)v+=Math.hypot(x-previous[0],h-previous[1]);
    previous=[x,h];
    return [x,h,v,shade];
  });
}

