import * as T from 'three';
import {group,quad,box,peg,cyl,material,leaf,wire} from '../base/form.js';

export function prints(room,m,assets){
  const slip=assets.surface('linen',{normalScale:.185,color:0xfffffa});
  for(const [i,id] of ['kamata','kameido'].entries()){
    const center=-2.914+(i-.5)*.58;
    const g=group(room,id,[center,1.688+(1-i)*.003,2.641],Math.PI);
    const width=.465,height=.657;
    // Two flush hangers and soft stops set the stand-off from the oak wall.
    for(const side of [-1,1]){
      box(g,m.metal,[.136*side,.203,.003],[.023,.063,.008],.002);
      box(g,m.rubber,[.166*side,-.255,.003],[.012,.014,.006],.001);
    }
    box(g,m.fumed,[0,0,.009],[width-.004,height-.003,.006],.002);
    box(g,slip,[0,0,.012],[width-.021,height-.021,.004],.0007);
    for(const side of [-1,1]){
      box(g,m.dark,[side*(width/2-.008),0,.025],[.016,height,.038],.0018,{u:i*.674,v:side+.203});
      box(g,m.dark,[0,side*(height/2-.008),.025],[width-.032,.016,.038],.0018,{swap:'x',u:i*.332,v:side-.166});
      box(g,m.champagne,[side*(width/2-.0177),0,.028],[.003,height-.032,.008],.0007);
      box(g,m.champagne,[0,side*(height/2-.0176),.028],[width-.038,.003,.008],.0007);
    }
    const map=assets.loader.load('/home/'+id+'.webp');
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const print=material(0xffffff,.315,0,{map});
    print.userData.albedo=i===0?[.45,.318,.204]:[.32,.23,.165];
    const h=.495,w=i===0?.3313:.3379;
    box(g,m.white,[0,.006,.01468],[w+.001,h+.001,.0014],.0004);
    leaf(g,print,[0,.006,.0154],[w,h],undefined,'Lian’s two gardens');
    g.rotation.z=i===0?.003:-.006;
  }
}
