import {distantRoom} from './distance.js';
import {yieldTask} from '../cycles/assembly.js';
import {intake} from './intake.js';
import {walls} from './walls.js';
import {worktops} from './bench.js';
import {toolWall} from './tools.js';
import {group} from '../base/form.js';
import {finishes} from './supply.js';
import {shell,services,cabinets} from './joinery.js';
import {repairs} from './stand.js';

export async function createWorkshop(depot,m,cycles){
  const browser=typeof document!=='undefined';
  const p=finishes(depot,m);
  const room=group(null,'LOOP · Wheel Works');
  shell(room,p);
  services(room,p);
  const furniture=cabinets(room,p);
  if(browser)await yieldTask();
  toolWall(furniture.back,p);
  if(browser)await yieldTask();
  const tops=worktops(furniture,p);
  intake(furniture.deskGroup,tops.repair,p);
  if(browser)await yieldTask();
  walls(room,p);
  if(browser)await yieldTask();
  const repair=repairs(room,p,cycles);
  const blocks=[
    [-2.907,-2.603,.18,5.09],[2.907,-2.603,.18,5.09],[0,-5.224,5.998,.152],
    [-2.39,-1.397,.89,1.95],[-.535,-4.74,4.49,.85],[2.064,-1.658,1.412,.747],
    [-.22,-3.07,1.90,.76],[-.518,-3.49,.63,.396],
    [2.276,-4.841,1.034,.535],[2.733,-3.266,.217,.396],
    [2.738,-2.507,.173,.617],[-2.635,-2.679,.226,.335],[-2.697,-4.053,.188,.423],
  ];
  const staff=[[1.997,0,-2.486,0]],guest=[[1.839,0,-.773,Math.PI]];
  const distant=distantRoom(p);
  return {room,distant,blocks,staff,guest,...repair};
}
