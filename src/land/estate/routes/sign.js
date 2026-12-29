import * as T from 'three';
import {Frame} from '../../../quay/works.js';
import {paint,label,line,arrow,plaque,flower} from '../../../quay/wayfinding.js';
import {join} from '../../../quay/finish.js';
import {group,cyl,box,visualOnly,turn} from '../../../base/form.js';

// The same split seed is stamped on the western end of the waterworks.
// From the garden path an upward arrow means continue over the bridge.
// Coming off the bridge, the two walking arms begin just past the sign.
const pin=Math.PI*.5;
export const post={s:79.49,z:-354.23,yaw:Math.PI-.038,width:1.117,depth:.166};
function letter(inland){
  return (g,w,h)=>{
    const {ivory,enamel,brass}=paint;
    g.fillStyle=enamel;g.fillRect(0,0,w,h);
    const k=w/736;
    g.scale(k,k);
    flower(g,63,57,48);
    label(g,inland?'Spindle Bridge':'North Bank',109,72,34,brass,'left',578);
    line(g,brass,2,38,99,693,99);
    if(inland){
      label(g,'Tamarind Quay',36,185,78,ivory,'left',513,'Newsreader',523);
      arrow(g,643,152,63,-pin);
    }else{
      arrow(g,80,154,58,2*pin);
      label(g,'Garden walks',368,185,76,ivory,'center',503,'Newsreader',415);
      arrow(g,653,154,58);
    }
  };
}

export function markPromenade(app){
  if(app.northBoard)return app.northBoard;
  const {s,z,yaw,width,depth}=post;
  const h=app.land.height(s,z);
  const {m,light}=app.quay;
  const f=new Frame(s,h,z,yaw);
  const holder=f.align(visualOnly(new T.LOD()));
  const root=group(null,'Spindle Bridge · garden turn');
  holder.addLevel(root,0);holder.addLevel(new T.Group(),134,.065);
  app.scene.add(holder);
  const mid=1.641;
  cyl(root,m.cinder,[0,-.042,0],.207,.148,28,.192);
  turn(root,m.guard,[0,0,0],[[.001,.019],[.145,.019],[.146,.048],[.139,.058],
    [.091,.058],[.089,.075],[.075,.091],[.069,.231],[.064,.276],[.054,.292],[.041,.292],[.041,.019]],32);
  cyl(root,m.powder,[0,.979,0],.052,1.823,28,.047);
  cyl(root,m.champagne,[0,.297,0],.065,.017);
  for(let i=0;i<4;i++){
    const a=(i+.5)*pin;
    cyl(root,m.champagne,[.116*Math.sin(a),.063,.116*Math.cos(a)],.013,.015,6);
  }
  cyl(root,m.guard,[0,1.902,0],.063,.043);
  cyl(root,m.champagne,[0,1.932,0],.065,.019,32,.038);
  for(const y of [mid-.094,mid+.094]){
    cyl(root,m.guard,[0,y,0],.062,.046);
    box(root,m.guard,[0,y,0],[.294,.037,.134],.003);
  }
  for(const a of [-1,1]){
    const face=plaque(root,m,[0,mid,a*.074],[width,.357],letter(a>0),
      a>0?0:2*pin,{resolution:app.depot.compact?512:736,plate:m.champagne,radius:.005,thick:.018});
    for(const x of [-.118,.118])for(const y of [-.094,.094]){
      // Studs are retained by the brackets behind the enamel.
      // A sealed rear fixing leaves the screen-printed face uninterrupted.
      cyl(face,m.sable,[x,y,-.012],.011,.007,6,.011,[pin,0,0]);
    }
  }
  join(root);
  light.decorate(root);
  holder.updateWorldMatrix(true,true);
  root.traverse(o=>{if(o.isMesh&&o.castShadow)app.shadows.add(o)});
  app.barriers.post(s,z,.147,h-.168,h+1.947);
  app.barriers.box(s,z,width,depth,h+mid-.184,h+mid+.184,yaw);
  app.northBoard={holder,frame:f,h,...post};
  return app.northBoard;
}
