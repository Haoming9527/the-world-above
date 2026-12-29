import * as T from 'three';
import {group,box,peg,cyl,quad} from '../base/form.js';
import {civicLight} from '../light/civic.js';
import {architecture,join} from './finish.js';
import {connectGallery,AXIS,FRONT,COURT,HALL} from './address.js';
import {topDeck,topLayout} from './top.js';
import {streetIntegral} from '../light/street-bake.js';
import {createGallery,galleryActions} from './gallery.js';

export function createQuay(app,quality,cache){
  const {scene,depot,home,shadows,rig,renderer,sun,user,camera,world,time,actions,barriers}=app;
  const light=civicLight(scene,rig,shadows,renderer,sun,quality);
  Object.assign(light.u,app.windows,app.yard?.u);
  const {well}=connectGallery(app);
  const m=architecture(depot);
  const root=group(scene,'Tamarind Quay');
  const {shaft,gallery,roots}=topDeck(root,m,home.plants,well.motor);
  const transfer=streetIntegral(roots,topLayout,cache,rig,{base:.316,gain:1.06});
  galleryActions(actions);
  const base=group(root,'Under the house');
  barriers.post(-4.45,7.393,.27,HALL-.1,HALL+1);
  barriers.post(-3.913,7.58,.214,HALL-.1,HALL+1);
  light.decorate(root);
  home.room.traverse(node=>{if(node.material?.userData.outdoor)light.decorate(node)});
  shadows.register(shaft.plant.posts,o=>!o.material.transparent);
  const hv=home.room.position;
  light.hidden.push(home.room);
  const update=()=>{
    const p=camera.position;
    const building=p.distanceToSquared(hv)<170**2;
    const indoors=p.z<4.118&&p.z>-7.21&&p.y>53.57&&p.y<57.12&&Math.abs(p.x)<4.5;
    const entry=home.state.front>.0002||home.state.door;
    gallery.root.visible=building&&(!indoors||entry);
    base.visible=building;
    shaft.group.visible=building&&(!indoors||entry);
    if(shaft.group.visible)shaft.update();
    light.update(well);transfer.update();
  };
  return {well,shaft,gallery,m,light,root,transfer,base,update,setQuality:light.setQuality};
}
