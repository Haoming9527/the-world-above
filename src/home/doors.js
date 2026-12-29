import * as T from 'three';
import {group,box,cyl,panel,peg,ball,mobile,axisLabel} from '../base/form.js';
import {HOME} from '../base/space.js';
import {entranceX,bathZ,BODY} from '../controls/physics.js';

export function interiorDoors(room,m,state,barriers){
  const back=mobile(group(room,'Fire door',[entranceX,0,4.282]));
  const w=1.049;
  box(back,m.dark,[0,1.148,0],[w,2.286,.05],.005);
  let exteriorStart;
  for(const s of [-1,1]){
    if(s===1)exteriorStart=back.children.length;
    box(back,m.fumed,[0,1.15,s*.028],[w-.038,2.24,.01],.003);
    box(back,m.metal,[-w*.406,1.082,s*.033],[.082,.333,.006],.002);
    box(back,m.champagne,[-w*.399,1.08,s*.036],[.028,.266,.004],.001);
    box(back,m.dark,[-w*.396,1.079,s*.038],[.013,.226,.002]);
    box(back,m.oil,[0,.093,s*.034],[w-.046,.127,.003],.001);
    for(const x of [-1,1])for(const y of [.049,.132])cyl(back,m.brass,[x*(w/2-.042),y,s*.036],.0043,.002,12,undefined,[Math.PI/2,0,0]);
  }
  axisLabel(back,'17    D',[0,1.64,.0333],.192,'#dac695','#3e352f',undefined,.073);
  // Use the gallery daylight probe for the outside skin. The home's
  // moving-object probes end at the pocket of the door.
  const copy=new Map();
  for(const node of back.children.slice(exteriorStart)){
    const mat=node.material;
    if(!mat?.isMeshStandardMaterial)continue;
    if(!copy.has(mat)){
      const m=mat.clone();
      m.userData.outdoor=true;
      copy.set(mat,m);
    }
    node.material=copy.get(mat);
    node.name='17D • outside';
  }
  const entry=barriers.box(entranceX,4.282,1.049,.067,HOME,HOME+2.5,0,()=>true);

  const bath=group(room,'Two-track pocket • washroom');
  for(const x of [-1.093,-1.057]){
    box(bath,m.seal,[x,.002,bathZ],[.031,.005,.96]);
    box(bath,m.champagne,[x,.005,bathZ],[.017,.005,.96],.001);
    box(bath,m.oil,[x,2.299,bathZ],[.032,.076,.96],.002);
  }
  // A pair of nearly touching rounded collision caps must remain a single
  // obstacle until the physical clearance is greater than a person's width.
  barriers.box(-1.057,bathZ,.03,.035,HOME,HOME+2.3,0,()=>2*(.1134+.4526*state.bath)-.2274<2*BODY);
  const panels=[];
  for(const side of [-1,1]){
    for(let i=0;i<2;i++){
      const x=i===0?-1.057:-1.093;
      const part=mobile(group(bath,'Biparting leaf',[x,0,bathZ],Math.PI/2));
      const start=.1134+i*.2225;
      box(part,m.light,[0,1.144,0],[.2274,2.272,.026],.0025,{u:i*.283+side*.701,v:1.07});
      box(part,m.fumed,[side*.104,1.137,0],[.02,2.253,.028],.002);
      for(const s of [-1,1]){
        box(part,m.champagne,[0,.073,s*.013],[.222,.097,.002],.0008);
        box(part,m.oil,[side*.0845,1.075,s*.013],[.02,.178,.002],.0006);
      }
      const block=barriers.box(x,bathZ,.03,.2274,HOME,HOME+2.5,0,()=>true);
      panels.push({part,block,side,start,i});
    }
  }
  return ()=>{
    back.position.x=entry.x=entranceX+1.031*state.front;
    for(const {part,block,side,start,i} of panels){
      part.position.z=block.z=bathZ+side*(start*(1.-state.bath)+(.566+i*.005)*state.bath);
    }
  };
}
