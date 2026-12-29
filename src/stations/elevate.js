import * as T from 'three';
import {group,box} from '../base/form.js';
import {toXYZ} from '../base/space.js';
import {Frame,works} from '../quay/works.js';
import {stationLevel} from './piazza.js';
import {connectLift} from '../controls/drive.js';
import {cabins} from '../quay/lift.js';
import {cabinStreams} from './lift-batches.js';
import {sides,platformId,squareTurn} from './axis.js';

export function liftSocket(app,st,side){
  const x=side*st.mouth,t=st.shaft;
  const p=st.bearing(x,t),yaw=st.angle+side*squareTurn;
  const floor=stationLevel(app,st,side);
  const frame=new Frame(p.x,0,p.z,yaw);
  return {socket:p,yaw,frame,floor};
}
function housing(K,m,st,side){
  const {floor:a,frame}=st.sockets.get(side);
  const b=st.H,h=b-a,mid=(a+b)*.5;
  K.set(frame);
  for(const x of sides){
    for(const z of [.075,2.631])K.box(m.steelBlue,x*1.531,mid+1.976,z,.217,h+4.689,.18);
    K.pane(m.glass,x*1.536,mid+1.957,1.352,2.57,h+4.325,squareTurn);
    K.box(m.ribbed,x*1.522,b+3.75,1.297,.119,1.063,2.413);
  }
  K.pane(m.glass,0,mid+1.679,2.677,3,h+3.61);
  K.box(m.ribbed,0,mid+1.58,.008,3.062,h+3.339,.109);
  K.box(m.ribbed,0,b+3.733,2.645,3.011,1.125,.157);
  K.box(m.rail,0,b+4.342,1.372,3.322,.229,2.91);
  for(const y of [a,b]){
    K.box(m.steelBlue,0,y+1.356,-.074,1.623,2.704,.113);
    K.box(m.rail,0,y+1.148,-.124,1.343,2.346,.046);
    K.box(m.lamp,0,y+2.707,-.146,2.076,.069,.085);
  }
}
export function raiseStationLift(app,st,side,root){
  const {quay:{light,m},world,actions,user,barriers,sound}=app;
  const {socket:p,frame,floor,yaw}=st.sockets.get(side);
  const f=side<0?1:2;
  const title='Platform '+f;
  const titles=[st.primary?'Tamarind Quay':st.name+' Station',st.brand+' • '+f];
  const prefix=platformId(st,side);
  const stops=[floor,st.H];
  const well=connectLift({prefix,stops,x:p.x,z:p.z,yaw,user,actions,barriers,sound,titles,initial:0,point:toXYZ});
  world.wells.push(well);
  const proxy=works(app,{parent:root,name:st.name+' • lift tower '+f,depth:true});
  housing(proxy,m,st,side);proxy.commit();
  // The cabin and machinery are constructed only at walking distances.
  // The guide tower is retained for off-screen and distant cast shadows.
  let lift,rendered=false;
  const titlesShort=[st.primary?'Quay':'Street',title];
  function ensure(){
    if(lift)return;
    lift=cabins(root,m,well.motor,{titles:titlesShort,place:st.name.toUpperCase(),levels:['G',String(f)]});
    frame.align(lift.group);
    lift.group.updateMatrixWorld(true);
    light.decorate(lift.group);
    cabinStreams(lift.group,m);
  }
  const a=frame.point(0,floor,1.325),axis=frame.point(0,st.H+3.1,1.325).sub(a);
  const inv=1/axis.lengthSq(),v=new T.Vector3();
  function update(camera){
    v.subVectors(camera.position,a);
    const f=Math.min(1,Math.max(0,v.dot(axis)*inv));
    const d=v.addScaledVector(axis,-f).length();
    const use=d<(app.settings.tier<1?23:34)+(rendered?5.5:0);
    if(use){ensure();lift.update()}
    proxy.group.visible=!use;
    if(lift)lift.group.visible=use;
    rendered=use;
  }
  return {well,frame,floor,prefix,proxy,ensure,update,get lift(){return lift}};
}

