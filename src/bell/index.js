import * as T from 'three';
import {group,mobile,add,peg,wire,cyl,turn,ball} from '../base/form.js';
import {batchRoom} from '../light/batch.js';
import {pendulum,pivot,suspension,tongue,radius,below,tether,limit} from './motion.js';
import {casting,spun} from './iron.js';
import {tanzaku} from './paper.js';

const yaw=.51,eyeAngle=.435;
const mms=points=>points.map(p=>p.map(x=>x*.001));

function eyePlate(room,m){
  const plate=group(room,'Eye plate',[0,0,0],yaw+eyeAngle);
  turn(plate,m.oil,[0,0,0],mms([
    [0,-6.87],[3.23,-6.87],[3.55,-6.47],[3.68,-4.04],[4.37,-3.1],[5.26,-2.75],
    [13.83,-2.75],[15.21,-2.45],[15.78,-1.93],[15.93,-1.25],[15.93,0],[0,0]
  ]),56);
  add(plate,new T.TorusGeometry(.005,.0015,16,40),m.oil,[0,-.0115,0],[0,Math.PI/2,0]);
  // The heads have a real screwdriver slot. The recessed floor continues
  // through the shoulder so a grazing view cannot see into the plate.
  const cut=new T.Shape(),angle=Math.asin(.00032/.00223);
  cut.absarc(0,0,.00223,angle,Math.PI-angle,false);cut.closePath();
  const half=new T.ExtrudeGeometry(cut,{
    depth:.00025,bevelThickness:.000054,bevelSize:.000052,bevelSegments:1,curveSegments:10
  });
  half.clearGroups();
  for(const sign of [-1,1]){
    const x=sign*.0107;
    cyl(plate,m.metal,[x,-.00286,0],.00229,.00033,34,.00256);
    for(const a of [0,Math.PI])
      add(plate,half,m.metal,[x,-.003053,0],[Math.PI/2,0,.62*sign+a]);
  }
  return plate;
}

function lanyard(swing,m){
  const lines=group(swing,'Doubled silk',[0,0,0],eyeAngle);
  // Two bights of line seat over the lower bar of the eye.
  wire(lines,m.seal,mms([
    [-1.84,-2.3,0],[-2.08,1.49,0],[-1.63,2.93,0],[-.58,3.53,0],
    [.53,3.57,0],[1.68,2.88,0],[2.08,1.49,0],[1.84,-2.3,0]
  ]),.000665,8,18);
  for(const s of [-1,1])
    peg(lines,m.seal,[s*.00184,-.0022,0],[s*.00068,-suspension+.012,0],.00068,8);
  const tie=group(lines,'Crown knot',[0,-suspension,0]);
  wire(tie,m.seal,mms([
    [-.68,12.24,0],[-1.9,11.87,.61],[-1.48,10.8,1.46],[.08,10.1,1.93],
    [1.88,9.52,.4],[1.26,8.89,-1.34],[-.35,8.57,-1.79],[-1.65,9.05,-.52],
    [-1.97,9.52,.87],[.12,10.36,1.86],[1.89,11.16,1.0],[1.41,12.14,-.72],[.68,12,0]
  ]),.00079,7,30);
  cyl(tie,m.seal,[0,.0062,0],.00104,.0127,10);
  ball(tie,m.seal,[0,.00056,0],[.00234,.00182,.00214],10);
  batchRoom(lines);
  return lines;
}

function striker(pivot,m,sand){
  const weight=group(pivot,'Spun brass striker');
  cyl(weight,m.seal,[0,-tongue/2,0],.00058,tongue,9);
  const {surface,angle}=spun(sand);
  const meridian=[-1.39,-1.28,-1.12,-.96,-.8,-.64,-.48,-.365,-limit,-.192,-.077,-.016,0,
    .016,.077,.192,limit,.365,.48,.64,.8,.96,1.12,1.28,1.39];
  const section=meridian.map(a=>[radius*Math.cos(a)-(a===0?.00007:0),radius*Math.sin(a)]);
  section.unshift([0,-.00984]);section.push([0,.00984]);
  const bead=turn(weight,surface,[0,-tongue,0],section,36);
  bead.name='Clapper';
  for(const side of [-1,1]){
    cyl(weight,surface,[0,-tongue+side*.00993,0],.00187,.00061,14);
    ball(weight,m.seal,[0,-tongue+side*.01114,0],[.00178,.00122,.00163],10);
  }
  batchRoom(weight);
  return {weight,angle};
}

function binding(cord,m){
  const thread=group(cord,'Sheet binding',[0,-tether,0]);
  peg(thread,m.seal,[0,tether,0],[0,.013,0],.00054,8);
  wire(thread,m.seal,mms([
    [0,13.4,0],[.18,10.4,1.45],[.01,3,1.33],[.05,1.96,1.02],
    [0,1.52,.4],[0,1.51,-.37],[0,1.91,-1],[.05,2.9,-1.28],
    [0,10.62,-1.45],[.1,13.4,0]
  ]),.00054,7,28);
  wire(thread,m.seal,mms([
    [0,13.5,0],[-1,13,.2],[-.8,13.4,.97],[.25,14,1.32],
    [1.28,14.75,.47],[.73,15.23,-.96],[-.68,15.11,-.74],
    [-1.27,14.49,.65],[-1.68,16.1,.46],[-4.82,20.44,1.79],[-5.7,23.09,3.17]
  ]),.00055,7,26);
  const brass=turn(thread,m.brass,[0,0,0],mms([
    [2.03,-.42],[2.51,-.48],[3.17,-.38],[3.41,-.21],[3.4,-.13],
    [2.49,-.07],[2.49,.07],[3.27,.13],[3.42,.19],[3.25,.41],[2.37,.59],
    [1.98,.45],[1.84,.23],[1.84,-.2],[2.03,-.42]
  ]),24);
  brass.rotation.x=Math.PI/2;
  batchRoom(thread);
  return thread;
}

export function createBell(assets,m){
  const room=group(null,'Shinseiki • wind bell');
  const plate=eyePlate(room,m);
  const support=mobile(group(room,'Lower eye',[0,-pivot,0],yaw));
  const swing=mobile(group(support,'Suspension'));
  const lines=lanyard(swing,m);
  const crown=group(swing,'Crown',[0,-suspension,0]);
  const shell=casting(crown,assets);
  const hinge=mobile(group(crown,'Striker pivot'));
  const {weight,angle}=striker(hinge,m,shell.material.normalMap);
  const knot=mobile(group(hinge,'Sheet pivot',[0,-tongue-below,0]));
  const cord=mobile(group(knot,'Twist'));
  const thread=binding(cord,m);
  const {sheet,ripple}=tanzaku(cord,assets);
  const clapper=new T.Vector3(0,-pivot-suspension-tongue,0);
  const model=pendulum(),p=model.state;
  const x=Math.sin(yaw),z=Math.cos(yaw);
  function update(t,dt,wind=1){
    if(dt<=0)return 0;
    const strength=model.update(t,dt,wind);
    swing.rotation.x=-p.x;
    angle.value=hinge.rotation.x=p.x-p.y;
    knot.rotation.x=p.y-p.z;
    cord.rotation.y=p.twist;
    const span=suspension*Math.sin(p.x)+tongue*Math.sin(p.y);
    clapper.set(x*span,-pivot-suspension*Math.cos(p.x)-tongue*Math.cos(p.y),z*span);
    ripple(p);
    return strength;
  }
  ripple(p);
  return {room,update,strike:model.strike,clapper,
    parts:{plate,support,lines,crown,shell,weight,thread,sheet}};
}
