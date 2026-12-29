import * as T from 'three';
import {HOME,clamp} from '../base/space.js';
import {entranceX,bathZ} from '../controls/physics.js';

const local=(x,y,z)=>new T.Vector3(x,HOME+y,z);
const transform=(g,p)=>g.localToWorld(new T.Vector3(...p));
const indoors=user=>user.local&&user.p.z<4.23&&user.p.z> -3.72&&!(user.p.x< -1.05&&user.p.z>2.74);
function eitherSide(user){
  return user.local && user.p.z>1.621 && !(user.p.x< -1.025);
}
export function controlsForHome(actions,home,rig,sound) {
  const {state:s,kitchen,breakfast,desk,scope}=home;
  const act=(a)=>actions.add({enabled:indoors,...a});
  function flip(id,key,name,point,options={}){
    const {when=()=>s[key],...others}=options;
    act({id,point,label:()=>when()?name[1]:name[0],use:()=>{s[key]=!s[key]},...others});
  }
  function lamp(id,point,radius){
    const lit=()=>s.lamps==null?rig.uniforms.uNight.value>.4:s.lamps;
    act({id,point,radius,reach:1.83,label:()=>lit()?'Turn lights off':'Turn lights on',sound:'switch',use:()=>{s.lamps=!lit()}});
  }
  lamp('bedside',local(-1.728,.867,2.499),.173);
  lamp('west-switch',local(-.75,1.06,4.156),.13);
  lamp('east-switch',local(1.19,1.06,4.156),.13);
  const receiver=local(-1.41963,.65381,2.40147);
  flip('radio','radio',['Play Orchard at Night','Turn radio off'],receiver,{reach:1.863,radius:.196,sound:'switch'});
  act({id:'sleeve',label:'Read album sleeve',sound:'paper',volume:.46,point:local(-1.701,.539,2.288),reach:1.45,radius:.117,
    inspect:{eye:local(-1.676,1.007,2.162),target:local(-1.701,.539,2.288),vertical:27,horizontal:27}});
  const mainClose=()=>Math.abs(actions.user.p.z-4.282)<.36&&Math.abs(actions.user.p.x-entranceX)<.72;
  function toggle(key,threshold){
    if(s[key]&&threshold()){actions.notice('Step clear of the doorway');return false}
    s[key]=!s[key];
  }
  act({
    id:'entrance',label:()=>s.door?'Close front door':actions.user.p.z>4.28?'Open apartment':'Open front door',
    point:()=>local(entranceX+s.front*.36,1.385,4.282),enabled:eitherSide,radius:.56,reach:2.67,sound:'door',use:()=>toggle('door',mainClose)
  });
  act({
    id:'wash',label:()=>s.bathOpen?'Close washroom':'Open washroom',
    enabled:u=>u.local&&u.p.z>2.696&&u.p.z<4.223,
    point:local(-1.074,1.374,bathZ),radius:.527,reach:2.247,sound:'slide',volume:.63,
    use:()=>toggle('bathOpen',()=>Math.abs(actions.user.p.x+1.074)<.382&&Math.abs(actions.user.p.z-bathZ)<.642)
  });
  const windowClose=()=>Math.abs(actions.user.p.z+3.745)<.425&&Math.abs(actions.user.p.x)<1.49;
  for(const side of [-1,1]){
    act({id:'glazing'+side,point:()=>local(side*(.025+1.289*s.slide),1.176,-3.731),
      label:()=>s.slider?'Close balcony doors':'Open balcony doors',enabled:user=>user.local&&user.p.z< -1.43,
      sound:'slide',radius:.238,reach:2.32,use:()=>toggle('slider',windowClose)});
    const edge=side<0?1.37:1.62;
    act({id:'sheer'+side,point:()=>local(side*(.197+edge+(3.93-edge)*.61*s.gather),1.485,-3.445),
      enabled:u=>indoors(u)&&u.p.z< -1.03,label:()=>s.drawn?'Release curtains':'Draw curtains back',
      radius:.492,reach:2.446,use:()=>{s.drawn=!s.drawn}});
  }
  act({id:'balcony',point:local(0,1.351,-3.745),enabled:u=>u.local&&u.p.z< -1.321&&!s.slider,
    label:'Open balcony doors',sound:'slide',radius:1.038,reach:2.417,use:()=>{s.slider=true}});
  // The worktop and the tap move in the same local frame, including
  // the 335 mm drawer travel. Aim at the handle edge to close it.
  const tap=kitchen.group.localToWorld(kitchen.tap.clone());
  const handle=new T.Vector3();
  flip('tap','waterOn',['Run tap','Turn tap off'],tap,{sound:'switch',radius:.313,reach:2.13,weight:1.13});
  flip('drawer','drawer',['Open cutlery drawer','Close cutlery drawer'],()=>kitchen.group.localToWorld(handle.copy(kitchen.drawer)),{
    radius:.217,weight:1.28,reach:1.91});
  const diary=transform(desk,desk.userData.diary);
  const plate=transform(desk,desk.userData.plate);
  act({id:'journal',label:'Read Lian’s journal',point:diary,sound:'paper',radius:.238,
    inspect:{target:diary,eye:transform(desk,[-.275,1.435,.554]),vertical:29,horizontal:39.8}});
  act({id:'pear',label:'Study the orchard plate',point:plate,sound:'paper',volume:.34,radius:.322,
    inspect:{target:plate,eye:transform(desk,[-.45,1.669,.878]),vertical:59,horizontal:42}});
  const gauge=local(4.003,1.719,-.672);
  act({id:'gauge',point:gauge,label:'Inspect the pressure gauge',reach:1.803,radius:.196,
    inspect:{eye:local(3.524,1.769,-.645),target:gauge,vertical:29,horizontal:33}});
  act({id:'bench',point:local(3.73,.587,-.97),label:'Sit by the window',radius:.562,reach:1.846,
    inspect:{eye:local(3.86,1.18,-1.396),target:local(-1.49,1.447,-5.453),vertical:62,horizontal:56,back:'Stand up'}});
  if(home.bell){
    const clapper=new T.Vector3();
    act({id:'bell',point:()=>home.bell.room.localToWorld(clapper.copy(home.bell.clapper)),label:'Touch the wind bell',
      radius:.224,reach:1.757,enabled:u=>u.local&&u.p.z< -3.85,use:()=>home.bell.strike()});
  }
  const printTarget=local(-2.914,1.688,2.62);
  act({id:'gardens',label:'Look at the two gardens',point:printTarget,radius:.51,reach:3.062,
    inspect:{target:printTarget,eye:local(-2.932,1.687,1.317),vertical:33,horizontal:47.48}});
  const book=transform(breakfast.table,[.285,.467,.057]);
  act({id:'breakfast',point:book,label:'Read the little book',radius:.25,sound:'paper',
    inspect:{eye:transform(breakfast.table,[.335,.923,-.148]),target:book,vertical:29,horizontal:39}});
  const tea=breakfast.table.localToWorld(breakfast.tea.clone());
  act({id:'tea',point:tea,label:'Sit for tea',radius:.143,sound:'glass',volume:.624,
    inspect:{eye:transform(breakfast.chair,[0,1.118,.15]),target:tea,vertical:62,horizontal:56,back:'Stand up'}});
  act({id:'armchair',point:transform(breakfast.chair,[0,.538,.014]),label:'Sit in the armchair',radius:.36,reach:2.124,
    inspect:{eye:transform(breakfast.chair,[0,1.136,.122]),target:local(.022,.724,-.19),vertical:61,horizontal:54,back:'Stand up'}});
  if(scope){
    const ocular=scope.room.localToWorld(scope.ocular.clone());
    const objective=scope.room.localToWorld(scope.objective.clone());
    const direction=objective.clone().sub(ocular).normalize();
    const target=objective.clone().addScaledVector(direction,12);
    act({id:'egret',point:ocular,radius:.287,enabled:u=>u.local&&u.p.z<-3.836,reach:1.92,label:'Look through telescope',sound:'latch',volume:.42,
      inspect:{eye:objective.clone().addScaledVector(direction,.04),target,
        ocular:ocular.clone().addScaledVector(direction,-.076),vertical:4.27,horizontal:4.27}});
  }
  // Return real sockets for the sound field and the vapour simulation.
  return {tap,tea,book,plate,diary};
}
