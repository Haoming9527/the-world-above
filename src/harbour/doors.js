import {group,box,leaf,panel,material} from '../base/form.js';
import {join} from '../quay/finish.js';
import {both,deck} from './plan.js';

// Two sliding leaves share the ship's safety relay. Keep the sliding
// surface entirely ashore of the furthest tip of the boarding shoe.
export function safetyGate(app,K){
  const {m}=app.quay;
  const base=deck(13,-140.561);
  const cradle=base.align(group(app.scene,'Reed Line · shore interlock'));
  const light=material(0x2e6273,.254,.17,{emissive:0x42c5ff,emissiveIntensity:2.17});
  K.set(base);
  const leaves=both.map(s=>{
    const g=group(cradle,'Gannet · closing leaf');
    box(g,m.steelBlue,[0,.152,0],[1.242,.149,.065],.004);
    box(g,m.champagne,[0,1.061,0],[1.24,.068,.069],.01);
    box(g,m.rail,[0,1.004,0],[1.228,.046,.052],.004);
    box(g,m.seal,[-s*.603,.611,0],[.031,.877,.049],.003);
    box(g,m.ochre,[-s*.579,.607,0],[.049,.821,.039],.005);
    box(g,m.powder,[s*.586,.597,0],[.048,.829,.052],.002);
    leaf(g,m.glass,[0,.597,0],[1.132,.797]);
    for(let j=0;j<4;j++)box(g,m.cream,[(j-1.5)*.256,.883,0],[.102,.018,.014],.001);
    join(g);
    const x=s*1.277;
    K.box(m.powder,x,.614,.063,.125,1.057,.049,{level:2});
    K.box(m.steelBlue,x,.141,.021,.164,.212,.186,{level:2});
    K.box(m.steelBlue,x,1.028,.021,.164,.156,.185,{level:2});
    K.block(x,.581,.006,.158,1.19,.167);
    K.block(x+s*.65,.619,0,1.342,1.04,.134);
    K.box(m.rail,x+s*.64,.062,0,1.368,.093,.128,{level:2});
    K.box(m.steelBlue,x+s*1.254,.157,-.087,.083,.231,.248,{level:2});
    panel(cradle,light,[x,1.036,.116],[.109,.082,.022],.023,.003);
    return {g,s};
  });
  app.quay.light.decorate(cradle);
  function update(camera){
    cradle.visible=camera.position.distanceToSquared(base.p)<128**2;
    if(!cradle.visible)return;
    const v=app.fleet.vessels[0],closure=v.gate;
    for(const {g,s} of leaves)g.position.x=s*(.625+(1-closure)*1.253);
    light.emissive.setHex(closure>.007?0xff5b17:0x2492fb);
    light.emissiveIntensity=closure>.99?.54:2.48;
  }
  return {update,leaves};
}
