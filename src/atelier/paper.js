import {add,group,box,cyl,ring,turn,peg} from '../base/form.js';
import {grid,print,sheet,tintedBox,tint,TURN,TOP,alongX,up} from './fabrication.js';

const colors={river:0xc7ac7f,rain:0xa84d31,ledger:0x495f3e};
export function volumes(root,m){
  const pile=group(root,'The inherited books',[-.696,TOP,.259],-.075);
  let y=0;
  for(const [id,w,d,h,x,z,yaw] of [
    ['river',.293,.207,.041,.002,0,.011],
    ['ledger',.267,.196,.031,-.012,-.003,.062],
    ['rain',.229,.176,.032,.013,.016,-.143]
  ]){
    const g=group(pile,id,[x,y,z],yaw);
    for(const s of [-1,1]){
      tintedBox(g,m.binding,[0,h/2+s*(h/2-.0016),0],[w,.0032,d],.0013,colors[id]);
    }
    box(g,m.leaf,[0,h/2,-.001],[w-.009,h-.0064,d-.009],.001);
    // Round spine and tangent seam follow the page block. Printed titles roll
    // across the same curvature, preserving ink scale rather than a flat label.
    const spine=grid(g,m.ink,1,8,(u,v)=>[(u-.5)*w,h*v,d/2-.0004+.0034*Math.sin(v*Math.PI)],undefined,'Book spine');
    print(spine,id);
    for(const s of [-1,1]){
      const cheek=grid(g,m.binding,1,8,(u,v)=>[
        s*w/2,h*v,d/2-.007+(s<0?u:1-u)*(.0066+.0034*Math.sin(v*Math.PI))
      ],(u,v)=>[u*.01,v*h],'Endband');
      tint(cheek,colors[id]);
    }
    y+=h;
  }
}
export function journal(root,m){
  const g=group(root,'Lian · April 6341',[-.295,TOP,.396],.122);
  const W=.31,D=.226;
  for(const s of [-1,1]){
    tintedBox(g,m.binding,[s*(W/4+.0028),.002,0],[W/2,.004,D+.007],.001,0x455a52);
  }
  box(g,m.dark,[0,.0022,0],[.007,.0044,D+.007],.001);
  // One continuous sewn section. Leave a pressed trough at the seam, then a
  // shallow arch and a slight turn at the used outer edge of the right page.
  function rect(u,v,k=1){
    const t=Math.abs(2*u-1),x=.5*W*(2*u-1),z=(.5-v)*D;
    const top=.0147+.0061*Math.sin(Math.PI*t)-.0098*Math.exp(-21*t)+.003*Math.exp(-13*(1-t))*Math.cos(4.41*v-.448);
    const turn=.0078*Math.exp(-28*((1-u)+(1-v)));
    return [x,.004+(top-.004)*k+turn*k,z];
  }
  const pages=grid(g,m.ink,48,9,(u,v)=>rect(u,v),undefined,'21 and 22 April');
  print(pages,'diary');
  for(const s of [-1,1]){
    const side=grid(g,m.leaf,9,2,(u,v)=>rect(s===1?1:0,s===1?u:1-u,v),undefined,'Long edge');
    grid(g,m.leaf,48,2,(u,v)=>rect(s===1?u:1-u,s===1?0:1,v),undefined,'Cut sheets');
    for(const k of [.34,.57,.8]){
      grid(g,m.roll,48,1,(u,v)=>{
        const p=rect(s===1?u:1-u,s===1?0:1,k+.033*v);
        p[2]+=s*.000081;return p;
      },(u,v)=>[u*W,.00029*v],'Witness lines');
    }
  }
  // A pencil placed on the left, separate from the open book.
  const pencil=group(root,'Graphite',[-.492,TOP+.00411,.41],-.092);
  pencil.rotation.order='YXZ';pencil.rotation.x=-.00133;
  const len=.166;
  cyl(pencil,m.oiled,[0,0,0],.004,len,8,.004,[TURN,0,0]);
  cyl(pencil,m.light,[0,0,-.09],.00079,.014,8,.004,[TURN,0,0]);
  cyl(pencil,m.metal,[0,0,-.098],.0001,.002,8,.00079,[TURN,0,0]);
  cyl(pencil,m.shade,[0,0,.08],.0041,.01,8,.0041,[TURN,0,0]);
  cyl(pencil,m.brass,[0,0,.075],.00421,.002,12,.00421,[TURN,0,0]);
  const tab=grid(g,m.binding,2,10,(u,v)=>[
    .087+.014*(u-.5)+.004*Math.sin(2.23*v),
    .004+Math.max(0,.005*(1-1.6*v))+.00045*Math.sin(2.8*v),
    D*.5-.001+.028*v
  ],(u,v)=>[u*.014,v*.028],'Bookmark');
  const indices=tab.geometry.index.array;
  for(let i=0;i<indices.length;i+=3)[indices[i],indices[i+1]]=[indices[i+1],indices[i]];
  tab.geometry.computeVertexNormals();tint(tab,0x873924);
  return g;
}
