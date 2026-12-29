import * as T from 'three';
import {shareDepthPages} from './pages.js';

// Layer 30 is reserved for the light's camera. In the opaque, rigid
// assemblies only positions, winding and side selection affect visibility.
// Reuse identical indices for the depth pass regardless of surface finish.
export const depthLayer=30;
export function uniteDepth(group,streams){
  const bySide=new Map();
  for(const child of group.children){
    if(!child.isMesh||!child.castShadow||child.customDepthMaterial||child.userData.depthOnly)continue;
    const mat=child.material;
    if(!mat.isMeshStandardMaterial||mat.transparent||mat.displacementMap||mat.alphaTest||mat.alphaToCoverage)continue;
    const side=mat.shadowSide===null?mat.side:mat.shadowSide;
    if(!bySide.has(side))bySide.set(side,[]);
    bySide.get(side).push(child);
  }
  for(const [side,parts] of bySide){
    if(parts.length<5)continue;
    if(streams){shareDepthPages(group,side,parts,streams,depthLayer);continue}
    const counts=parts.reduce(([p,n],o)=>[p+o.geometry.attributes.position.count,n+o.geometry.index.count],[0,0]);
    const position=new Float32Array(counts[0]*3);
    const elements=counts[0]<65536?new Uint16Array(counts[1]):new Uint32Array(counts[1]);
    let j=0,k=0;
    for(const mesh of parts){
      const {attributes,index}=mesh.geometry;
      position.set(attributes.position.array,k*3);
      for(let i=0;i<index.count;i++)elements[j++]=index.array[i]+k;
      k+=attributes.position.count;
      mesh.castShadow=false;
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(position,3));
    g.setIndex(new T.BufferAttribute(elements,1));g.computeBoundingSphere();
    const proxy=new T.Mesh(g,new T.MeshBasicMaterial({side}));
    proxy.layers.set(depthLayer);proxy.castShadow=true;proxy.matrixAutoUpdate=false;
    proxy.name='Light · '+parts.length+' finishes';proxy.userData.depthOnly=true;
    group.add(proxy);
  }
}
