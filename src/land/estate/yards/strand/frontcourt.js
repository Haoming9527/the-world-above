import {cisternPlan} from './cistern.js';
import {exchangePlan} from './exchange.js';
import {clockPlan} from './watchpost.js';
import {haulOut} from './cutter.js';
import {bypassPlan} from './spillway.js';
import {shadeWalk} from './pergola.js';
import {cableStore} from './cable.js';
import {Frame} from '../../../../quay/works.js';
import {estate} from '../../plans.js';
import {cutting} from './scarp.js';

// A second row of landings between the old garden plots and the public
// walk. The street still reaches the original front doors, even where
// the buildings have acquired another shopfront facing the river.
const limestone=1,brick=2,gravel=2.5,flags=3;
export function frontcourt(survey,ribbon,panel){
  const run=(name,kind,w,p)=>ribbon(kind,w,p,'front '+name);
  function landing(id,finish,width,length,side,offset=0){
    const q=estate(survey,id);
    side??=q.door;
    const a=q.yaw+side*Math.PI*.5;
    const edge=.5*(side&1?q.sw:q.sd);
    const f=new Frame(q.x,q.level,q.z,a).offset(offset,0,edge);
    const middle=f.intrinsic(0,0,length*.5-.25);
    panel(finish,middle.x,middle.z,width,length,a,.314);
    const p=f.intrinsic(0,0,1.062);
    return [p.x,p.z];
  }
  panel(flags,147.441,-398.31,5.398,3.727,-.421,.578);
  const door=landing(28536,brick,9.763,5.292,2,-2*estate(survey,28536).sw/7);
  const fork=[181,-371.37];
  run('garden',limestone,3.32,[door,[169.5,-375.51],[170.96,-374.19],[178.69,-373.86],fork]);
  panel(flags,174.797,-374.006,12.84,4.682,.033,.341);
  run('tea',flags,2.341,[landing(36028,brick,5.738,3.472),[181.1,-368.5],fork]);
  run('lane',flags,3.274,[fork,[184.75,-371.59],[193.03,-375.5],[200.93,-377.83],[203,-370.57],[202.432,-365.409]]);
  panel(brick,200.084,-376.533,6.49,7.83,-.219,.526);
  run('inn',flags,2.68,[landing(10487,brick,6.537,3.488),[208.72,-344.9]]);
  run('rigging',limestone,3.259,[landing(14005,brick,6.442,4.733),[254.08,-324.83],[253.667,-327]]);
  run('school',gravel,2.324,[landing(26816,brick,4.04,3.748),[293.4,-302.75],[295.52,-305.6],
    [297.675,-303.256],[299.396,-301.192]]);
  // The old willow belt breaks around two pears. Bring the market
  // supply route through this gap, around the shelter and its seats.
  // The two shorter pitches sit in clearings among the water shrubs.
  run('arcade',limestone,3.38,[[126.16,-368.251],[127.75,-358],[124.4,-351.43],
    [122.1,-348.1],[114.2,-346.9],[111.54,-345.64],[110,-342]]);
  panel(gravel,126.07,-358.667,10.414,15.288,-.157,2.334);
  const tents=[
    {s:114.83,z:-337.36,yaw:-.051,w:7.762,d:3.921,peak:5.834,edge:3.084,cloth:0xfff5d8,trim:0xad5028},
    {s:126.5,z:-336.98,yaw:-.021,w:5.779,d:3.618,peak:4.352,edge:2.873,cloth:0xe5c28f,trim:0x4d6756}
  ];
  panel(brick,114.846,-338.551,9.154,7.835,-.05,.645);
  panel(flags,126.854,-338.439,7.822,7.218,-.019,.42);
  const stalls=[
    [[-1.231,.809,4.428,.916,.819],[1.938,.883,1.655,.757,.748],[3.232,.92,.826,.84,.913]],
    [[-1.465,.761,1.974,.912,.726],[.898,.757,2.562,.911,.793]]
  ];
  for(const [i,tent] of tents.entries()){
    const {s,z,w,d,yaw,edge,peak}=tent;
    panel(100+edge+(peak-edge)*.32,s,z,w,d,yaw);
    const frame=new Frame(s,survey.height(s,z),z,yaw);
    tent.tables=stalls[i].map(([x,z,width,depth,h])=>{
      const p=frame.intrinsic(x,0,z);
      panel(8+h,p.x,p.z,width,depth,yaw);
      panel(6,p.x,p.z,width,depth,yaw);
      return {x,z,width,depth,h};
    });
    for(const i of [-1,1])for(const j of [-1,1]){
      const p=frame.intrinsic(.5*i*w,0,.5*j*d);
      panel(6,p.x,p.z,.512,.512,yaw);
    }
  }
  run('trading',flags,2.86,[[110,-342],[112.72,-340.046],[113.98,-338.124],[117.828,-337.995],
    [120.582,-337.808],[123.333,-337.721],[124.771,-337.581],[127.573,-337.6],[128.114,-340.614]]);
  // Cable store above the stone-faced embankment. The pear stays in
  // the verge to the west of the entrance from the upper street.
  const a=-Math.PI*.25;
  panel(gravel,...cutting(71.793,-25.284),20.682,14.771,a,.671);
  panel(flags,...cutting(72.342,-23.39),18.735,8.871,a,.791);
  run('delivery',limestone,4.179,[cutting(76.118,-36.652),cutting(73.2,-32),cutting(73,-24),cutting(79,-24)]);
  // A stone maintenance stair breaks through the pitching to the
  // lower bench. Its slab and register replace the path level here.
  const path=points=>points.map(([u,v])=>cutting(u,v));
  run('keeper',limestone,2.316,path([[92.3,1.91],[93.145,4.14],[94.071,6.88],[94.071,19.31],
    [91.4,19.066],[87.3,17.5],[78.1,17.2]]));
  run('tailrace',flags,2.36,path([[94.071,19.31],[95.61,19.54],[107.391,19.483],[108.631,17.31],
    [110.723,13.29],[109.147,10.086],[107.829,9.206],[107.095,7.744],[99.181,7.454]]));
  panel(gravel,...cutting(84.461,16.69),14.664,4.5,a-.098,.566);
  panel(flags,...cutting(110.783,12.873),5.952,7.211,a,.771);
  panel(brick,...cutting(94.201,19.386),5.668,4.519,a,.592);
  const berth=haulOut(survey,panel,run);
  const clock=clockPlan(survey,panel,run);
  const shelter=exchangePlan(survey,panel,run);
  const cistern=cisternPlan(survey,panel,run);
  return {tents,berth,clock,shelter,cistern,bypass:bypassPlan(panel),winders:cableStore(survey,panel),shade:shadeWalk(survey,panel)};
}
