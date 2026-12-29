import * as T from 'three';
import {group,box,cyl,turn} from '../base/form.js';
import {TOP} from './stand.js';

export function readingLamp(room,m){
  const g=group(room,'Opal • reading light',[.158,TOP,.141],-.261);
  const pad=cyl(g,m.rubber,[0,.0011,0],.070,.0022,48);
  turn(g,m.lacquer,[0,0,0],[
    [0,.0022],[.076,.0022],[.079,.0032],[.080,.006],[.080,.011],
    [.0796,.014],[.078,.0164],[.074,.0185],[.068,.0198],[.061,.020],
    [.015,.020],[0,.020]],52);
  turn(g,m.brass,[0,0,0],[
    [.0797,.0061],[.0805,.0064],[.0805,.0082],[.0797,.0085]],48);
  turn(g,m.champagne,[0,0,0],[
    [0,.020],[.017,.020],[.0167,.0215],[.013,.0245],[.010,.030],[.009,.042],
    [.008,.044],[.0068,.044],[.0068,.261],[.0072,.267],[.0093,.274],[.0095,.285]],32);
  box(g,m.oil,[0,.0209,.054],[.029,.0018,.013],.0007);
  box(g,m.brass,[0,.0229,.054],[.023,.0033,.0084],.00098);
  box(g,m.metal,[.006,.0246,.054],[.0016,.00025,.0051]);
  turn(g,m.brass,[0,0,0],[
    [.009,.277],[.014,.281],[.023,.282],[.028,.284],[.029,.285],[.029,.288],
    [.025,.289],[0,.289]],40);
  // A rolled basal edge meets the collar. On the other side of the broad
  // diffuser, the finial obscures its small opening and retaining nut.
  const profile=[
    [.0225,.288],[.038,.2885],[.063,.293],[.084,.299],[.101,.308],
    [.111,.316],[.116,.324],[.117,.333],[.116,.344],[.112,.354],
    [.104,.365],[.093,.376],[.079,.386],[.063,.394],[.041,.401],
    [.021,.4043],[.0078,.405],[.0062,.4047]];
  const path=new T.CatmullRomCurve3(profile.map(([r,y])=>new T.Vector3(r,y,0)));
  const curve=path.getPoints(34).map(p=>[p.x,p.y]);
  const globe=turn(g,m.opal,[0,0,0],curve,76);
  const uv=globe.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const y=globe.geometry.attributes.position.getY(i);
    uv.setXY(i,.5,(y-.288)/.117);
  }
  turn(g,m.brass,[0,0,0],[
    [0,.404],[.0108,.404],[.011,.4054],[.0101,.4064],[.008,.4068],
    [.0075,.4116],[.0065,.4125],[0,.4125]],32);
  const light=g.localToWorld(new T.Vector3(0,.343,0));
  const max=m.opal.emissiveIntensity;
  const update=(factor)=>{m.opal.emissiveIntensity=max*factor};
  return {g,pad,globe,light,update};
}
