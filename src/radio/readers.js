import {placement} from './contact.js';
import {group,box,cyl,wire,ring,ball} from '../base/form.js';
import {lens} from './receiver.js';
import {TOP} from './stand.js';

// Front wire and two upward curving temples resting upside down. Seat each
// temple against the table at its bend. The hinge end remains in its pivot.
function settle(mesh,zPin){
  const p=mesh.geometry.attributes.position;
  let k=Infinity;
  for(let i=0;i<p.count;i++){
    const dz=zPin-p.getZ(i);
    if(dz>1e-6)k=Math.min(k,p.getY(i)/dz);
  }
  for(let i=0;i<p.count;i++){
    p.setY(i,p.getY(i)-k*(zPin-p.getZ(i)));
  }
  mesh.geometry.computeVertexNormals();
  return k;
}

export function readers(room,m){
  const g=group(room,'Lian • readers',[placement.x,TOP,placement.z],placement.yaw);
  const z=.055,rad=.02428,wireSize=.00109,squash=.836,y=(rad+wireSize)*squash;
  wire(g,m.brass,[[-.0102,.014,z],[-.005,.0114,z+.001],[0,.0107,z+.0013],
    [.005,.0114,z+.001],[.0102,.014,z]],.001,8,12);
  const frames=[],bends=[];
  for(const sign of [-1,1]){
    const cx=sign*.033;
    const rim=ring(g,m.oil,[cx,y,z],rad,wireSize,[0,0,0],40);
    rim.scale.y=squash;frames.push(rim);
    const glass=lens(g,m.lens,[cx,y,z],rad-wireSize+.0002,.00186,36);
    glass.scale.y=squash;
    wire(g,m.brass,[[.0092*sign,.017,z],[.0108*sign,.019,z-.0035],
      [.0085*sign,.0217,z-.0072]],.00064,7,7);
    const pad=ball(g,m.white,[.008*sign,.022,z-.0083],[.00125,.00534,.0028],11);
    pad.rotation.z=-sign*.142;
    const px=.063*sign,py=.014,pz=z-.0038;
    box(g,m.oil,[.059*sign,py,z],[.0089,.0035,.0032],.0011);
    cyl(g,m.brass,[px,py,pz],.0026,.0046,12);
    cyl(g,m.oil,[px,py+.0023,pz],.00135,.0005,10);
    // The acetate sleeves begin before the bends.
    const sheath=wire(g,m.lacquer,[[px,.0039,-.025],[px,.00197,-.041],
      [.062*sign,.00201,-.050],[.060*sign,.0044,-.060],[.054*sign,.018,-.081]],.00177,8,17);
    const k=settle(sheath,pz);
    bends.push(sheath);
    wire(g,m.champagne,[[px,py,pz],[.0637*sign,.0091-k*(pz-.014),.014],
      [px,.0039-k*(pz+.025),-.025]],.00102,8,9);
    ball(g,m.lacquer,[.054*sign,.018-k*(pz+.081),-.081],.00178,10);
  }
  return {g,frames,bends};
}
