import * as T from 'three';
import {add, box, group, ring} from '../base/form.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

// The plate and the key are cut from sheet stock. Coordinates in mm in
// their original drawings, with the centre of the ring hole as the origin.
function blank(parent, name, mat, contour, thickness, bevel) {
  const hole=new T.Path();
  hole.absarc(0,0,3.39,0,2*Math.PI,true);
  contour.holes.push(hole);
  const geo=new T.ExtrudeGeometry(contour,{
    depth:thickness-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,
    bevelSegments:2,curveSegments:11,
  });
  geo.translate(0,0,bevel-thickness/2);
  geo.scale(.001,.001,.001);
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const x=uv.getX(i),y=uv.getY(i);
    uv.setXY(i,.00388*x+.00043*y,.00388*y-.00043*x);
  }
  geo.clearGroups();
  return add(parent,mergeVertices(geo,1e-7),mat,undefined,undefined,name);
}

// A punched stencil. Leave a bridge in each counter of the eight.
function perforate(plate,x,y,rx,ry,start,length) {
  const a=new T.Path();
  const point=(theta,thickness)=>{
    const rad=theta*Math.PI/180;
    return [x+(rx+thickness)*Math.cos(rad),y+(ry+thickness)*Math.sin(rad)];
  };
  a.moveTo(...point(start,.552));
  for(let i=1;i<=17;i++)a.lineTo(...point(start+length*i/17,.552));
  for(let i=17;i>=0;i--)a.lineTo(...point(start+length*i/17,-.552));
  a.closePath();
  plate.holes.push(a);
}

function checkTag(parent,m) {
  const contour=new T.Shape();
  contour.moveTo(0,6.43);
  contour.bezierCurveTo(12.4,6.43,15.34,-12.53,16.25,-26.66);
  contour.bezierCurveTo(16.32,-42.3,10.7,-49.3,0,-49.3);
  contour.bezierCurveTo(-10.7,-49.3,-16.32,-42.3,-16.25,-26.66);
  contour.bezierCurveTo(-15.34,-12.53,-12.4,6.43,0,6.43);
  perforate(contour,-4.9,-22.04,3.18,3.03,-77,222);
  perforate(contour,-4.9,-29.37,3.43,3.44,-145,225);
  perforate(contour,4.1,-22.04,3.18,3.03,-69,318);
  perforate(contour,4.1,-29.67,3.49,3.44,111,318);
  blank(parent,'Thirty-eight • tool check',m.brass,contour,1.48,.14);
}

function key(parent,m) {
  const contour=new T.Shape();
  contour.moveTo(-5.83,6.45);
  contour.lineTo(5.83,6.45);
  contour.quadraticCurveTo(11.04,6.45,11.04,1.03);
  contour.lineTo(11.04,-7.95);
  for(const p of [
    [5.46,-13],[5.46,-15.1],[3.6,-15.1],[3.6,-21.9],[1.98,-23.5],[3.6,-25.03],
    [3.6,-26.24],[1.04,-28.36],[3.6,-30.02],[3.6,-31.53],[2.47,-32.71],[3.6,-34.18],
    [.52,-36.75],[3.6,-39.25],[3.6,-40.3],[.27,-43.2],[-3.73,-42.33],[-3.73,-15.1],
    [-5.68,-15.1],[-5.68,-13],[-11.04,-7.95],[-11.04,1.03],
  ])contour.lineTo(...p);
  contour.quadraticCurveTo(-11.04,6.45,-5.83,6.45);
  blank(parent,'Old orchard • spare',m.steel,contour,2.22,.2);
  box(parent,m.steel,[-.00223,-.02873,.00128],[.00136,.0269,.00034],.00014);
  box(parent,m.steel,[-.00076,-.02403,.00128],[.00081,.0173,.00034],.00014);
}

export function keyring(parent,m) {
  const g=group(parent,'Spare to the tool house',[.257,1.74604,.127]);
  ring(g,m.champagne,[0,0,0],.02269,.00123,[0,0,0],36).name='split ring';
  for(const sign of [-1,1]){
    const x=.00672*sign;
    const high=-Math.sqrt((.02269-.00123-.00096)**2-x*x);
    const y=high-.00871+.000101;
    ring(g,m.champagne,[x,y,0],.00871,.00096,[0,Math.PI/2,0],26).name=sign<0?'key loop':'tag loop';
    const offset=.00196;
    const highEdge=Math.sqrt((.00871-.00096)**2-(offset+(sign>0?.00062:.00093))**2);
    const held=group(g,'',[x,y-highEdge-.00308,-offset*sign]);
    held.rotation.z=.118*sign;
    held.rotation.y=.046*sign;
    if(sign>0)checkTag(held,m);
    else key(held,m);
  }
}
