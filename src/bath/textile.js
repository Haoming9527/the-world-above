import * as T from 'three';
import {add,group,box,cyl} from '../base/form.js';
import {nearZ} from './lining.js';

const half=Math.PI/2;
function sheet(parent,mat,n,m,vertex,name){
  const p=[],t=[],colors=[],indices=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const [x,y,z,u,v,r=1,g=1,b=1]=vertex(i/n,j/m,i,j);
    p.push(x,y,z);t.push(u,v);colors.push(r,g,b);
    if(i&&j){
      const k=i+j*(n+1);
      indices.push(k-n-2,k-n-1,k-1,k-n-1,k,k-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(t,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return add(parent,geo,mat,undefined,undefined,name);
}

// Each packing fold is a rounded rectangular loop. A change in the pattern
// height ripples along the shelf and vanishes at loaded contact surfaces.
export function folded(parent,m,pos,yaw){
  const group0=group(parent,'Pressed bath linen',pos,yaw);
  const left=pos[0]<-1.8;
  const n=left?3:2;
  let up=0;
  for(let j=0;j<n;j++){
    const w=(left?.326:.304)-j*.008;
    const h=left?.041:.059,d=(left?.306:.292)-j*.01;
    const pile=group(group0,'Packet',[j*.005,up,j*.006],.021*Math.sin(1+j*4));
    const a=w*.5,b=h*.5;
    const c=left?j===1?m.sage:m.whey:j===1?m.whey:m.cloth(0xb7755b);
    const corners=[
      [-a+.017,0],[-a+.005,.001],[-a+.001,.004],[-a,b*.58],
      [-a+.002,b*.82],[-a+.013,b],[-a+.002,b*1.2],[-a+.001,b*1.54],
      [-a+.005,h-.003],[-a+.014,h],[-a+.029,h],[0,h],
      [a-.029,h],[a-.012,h],[a-.004,h-.004],[a-.001,h-.014],
      [a,b],[a-.002,.012],[a-.005,.003],[a-.013,0],[0,0],[-a+.017,0]
    ];
    const count=corners.length-1;
    const path=[0];
    for(let k=1;k<corners.length;k++)path.push(path[k-1]+Math.hypot(
      corners[k][0]-corners[k-1][0],corners[k][1]-corners[k-1][1]));
    // The two end rings turn under the seam. Both share their root
    // with the body, so a grazing view never looks between separate caps.
    const points=[],uv=[],indices=[];
    const layers=[
      [-d/2+.008,.914,.105],[-d/2,.962,.531],[-d/2+.00173,.985,.862],
      [-d/2+.012,1,1],[0,1,1],[d/2-.012,1,1],[d/2-.00173,.985,.862],
      [d/2,.962,.531],[d/2-.008,.914,.105]
    ];
    for(let l=0;l<layers.length;l++){
      const [z,sx,sy]=layers[l];
      for(let k=0;k<count;k++){
        const [x,y]=corners[k];
        const press=Math.sin(y*Math.PI/h)**2;
        const wave=.0023*Math.sin(j+z*30+x*20)+.0013*Math.sin(z*84+1.36*j);
        const s=.0017*Math.sin(1.+j+x*23)+.0013*Math.sin(75*x+11*y+j*.44);
        const lip=Math.exp(-((z+.5*d)**2)*1800);
        points.push(x*sx+press*wave,b+sy*(y-b+press*.001*Math.sin(z*19+j)),z+lip*s);
        uv.push(path[k],z);
        const a=count*l+k,adj=l*count+(k+1)%count;
        if(l>0)indices.push(a-count,a,adj-count,adj-count,a,adj);
      }
    }
    for(const front of [true,false]){
      const center=points.length/3;
      const base=front?0:(layers.length-1)*count;
      points.push(0,b,(front?-1:1)*(d*.5-.0085));
      uv.push(a,b);
      for(let k=0;k<count;k++){
        const x=base+k,y=base+(k+1)%count;
        if(front)indices.push(center,x,y);
        else indices.push(center,y,x);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    add(pile,geo,c,undefined,undefined,'Stacked folds');
    up+=h;
  }
}

export function bathSheet(room,m,barriers){
  const center=-2.080,span=.74,Y=1.353,Z=nearZ+.089;
  const bar=group(room,'Heated rail',[center,Y,Z]);
  barriers.box(center,nearZ+.087,span+.033,.161,54.40,55.405);
  for(const side of [-1,1]){
    const x=side*span/2;
    cyl(bar,m.rim,[x,0,-.086],.025,.006,24,undefined,[half,0,0]);
    cyl(bar,m.bronze,[x,0,-.044],.009,.085,18,undefined,[half,0,0]);
  }
  cyl(bar,m.bronze,[0,0,0],.0105,span+.021,22,undefined,[0,0,half]);
  // Construct two hanging leaves around a half-circle. Each cross-row is
  // shortened in X by the length of linen consumed by its folds in Y and Z.
  // The longer right-hand corner on one side costs length on the other side.
  const n=56,width=.501,ds=width/n;
  const r=.0105/Math.cos(Math.PI/16)+.000001;
  const drops=[0,.026,.074,.143,.231,.329,.422,.513,.559,.574,.579,.583,
    .587,.599,.604,.608,.612,.621,.628,.631,.634,.638];
  const rows=[];
  function leaf(side,L,f){
    const q=f/.638;
    const k=q*(1.84-.84*q);
    const line=[];
    const ink=f===.579||f===.583||f===.604||f===.608;
    const code=ink?[.319,.339,.296]:f>=.628?[.74,.79,.73]:[1,1,1];
    const v=side>0?-f:Math.PI*r+f;
    const turnunder=f>=.634;
    for(let i=0;i<=n;i++){
      const u=i/n;
      const lean=.026*(u-.5)+.0108*Math.sin(5.7*u+.93)+.0039*Math.sin(15.6*u);
      const corrugation=.0112*Math.sin(22.71*u+.76*q+.41*Math.sin(7*u))+
        .0042*Math.sin(35.81*u-.66*q)+.0023*Math.sin(49.6*u+2.351*q);
      const ridge=(i===0||i===n)?.0017:0;
      const weave=f>=.628?.0012*Math.sin(u*27.8):0;
      const z=side*(r+k*(.020+ridge+corrugation)+weave-(turnunder?.0032:0));
      const y=-q*(L+side*lean)+.0016*q*Math.sin(u*16.5)+(turnunder?.009:0);
      const p=line[i-1];
      const x=i===0?0:p[0]+Math.sqrt(Math.max(0,ds*ds-(z-p[2])**2-(y-p[1])**2));
      line.push([x,y,z,u*width,v,...code]);
    }
    for(const p of line)p[0]+=.043-line[n][0]*.5-.0084*q;
    rows.push(line);
  }
  for(const drop of drops.slice().reverse())leaf(1,.624,drop);
  for(let i=1;i<8;i++){
    const a=Math.PI*i/8;
    rows.push(Array.from({length:n+1},(_,j)=>[
      .043+(j-.5*n)*ds,r*Math.sin(a),r*Math.cos(a),ds*j,r*a
    ]));
  }
  for(const drop of drops)leaf(-1,.672,drop);
  sheet(bar,m.sage,n,rows.length-1,(u,v,i,j)=>rows[j][i],'Ribbed cotton loop');
}
