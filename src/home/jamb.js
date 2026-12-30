import {BoxGeometry,DoubleSide,Mesh,MeshBasicMaterial} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {depthLayer} from '../light/rigid.js';
import {box} from '../base/form.js';

export function castJamb(parent,material,side){
  return box(parent,material,[side*4.09,1.509,-3.892],[.32,3.08,.62],.005);
}

// The plaster intersects the inside of each concrete pier. Back faces keep
// shallow light from mottling the outside, but a few filter taps on the
// plaster can land behind that nearest back face. Record a second depth
// inside the closed section, well clear of the two exposed surfaces.
// Its 8 mm outer margin is in the solid return shared with the party wall.
export function pierDepth(parent){
  const parts=[-1,1].map(side=>
    new BoxGeometry(.244,2.94,.48).translate(side*4.12,1.509,-3.892));
  const g=mergeGeometries(parts,false);
  for(const p of parts)p.dispose();
  const mesh=new Mesh(g,new MeshBasicMaterial({side:DoubleSide}));
  mesh.name='Light · jamb interiors';
  mesh.castShadow=true;
  mesh.layers.set(depthLayer);
  mesh.userData.depthOnly=true;
  mesh.userData.skipBake=true;
  parent.add(mesh);
  return mesh;
}
