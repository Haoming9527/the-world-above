import {cutter} from './cutter.js';
import {Color,BufferGeometry,Float32BufferAttribute,Vector3,Mesh,DoubleSide} from 'three';
import {Frame} from '../../../../quay/works.js';

// The mast-side rack sits in the lee of the old sail loft. The canoes
// rest inverted across their two gunwales. The stems rise beyond the
// lower curve, leaving 125 mm minimum space between neighbouring craft.
const x=251.4,z=-309,a=.41;
export const keels=[
  {length:4.921,beam:.854,depth:.335,pivot:.037,top:.246,dye:0x43675e},
  {length:4.248,beam:.793,depth:.315,pivot:-.17,top:.884,dye:0xc95e34},
  {length:4.61,beam:.801,depth:.364,pivot:.15,top:1.522,dye:0xf3deb2}
];
export function boatStand(survey,plan){
  plan.panel(3,x,z,5.664,1.756,a,.45);
  plan.panel(6,x,z,4.977,1.147,a,.381);
  plan.panel(10.036,x,z,4.436,.92,a,.274);
  return new Frame(x,survey.height(x,z),z,a);
}

export function shell(o,u,theta){
  const x=o.pivot+u*o.length*.5,stem=Math.abs(u);
  const rocker=.119*Math.max(.0,(stem-.739)/.261)**2;
  const depth=o.depth*(1-.761*stem**5);
  const y=o.top+.009+rocker+depth*Math.cos(theta);
  const width=.5*o.beam*(1-.761*stem*stem-.239*stem**5);
  return [x,y,.064+width*Math.sin(theta)];
}
export function canoes(app,b,{dock},berth){
  const m=app.quay.m;
  const signs=[-1,1];
  b.set(dock).detail(1);
  for(const s of signs){
    const at=s*1.273;
    b.box(m.limestone,at,.015,0,.361,.18,1.262,{tone:.68});
    b.box(m.oak,at,1.044,-.531,.134,1.926,.134,{tone:.935});
    b.box(m.steel,at,.237,-.531,.156,.327,.161,{color:0x425453});
    b.box(m.rail,at,2.018,-.531,.151,.042,.155,{color:0x656965});
    for(const {top} of keels){
      b.box(m.oak,at,top-.072,.016,.107,.122,1.079,{tone:1.031});
      b.box(m.sable,at,top-.001,.032,.099,.021,.889);
      b.box(m.rail,at,top+.049,.536,.094,.172,.035,{color:0x7a6754});
      b.peg(m.oil,[at,top-.212,-.483],[at,top-.102,-.203],.025,{level:3,seg:10});
      b.post(m.brass,at,top-.055,-.493,.016,.157,{rot:[0,0,Math.PI*.5],seg:12,level:3});
    }
  }
  for(const h of [.589,1.875])
    b.box(m.oak,0,h,-.528,2.468,.084,.078,{tone:.794});
  b.peg(m.oil,[-1.242,.603,-.582],[1.238,1.876,-.582],.022,{seg:12,level:3});
  b.block(0,1,.016,4.938,1.92,.992);
  const positions=[],colors=[],uv=[],indices=[];
  const tint=new Color(),pt=new Vector3();
  function patch(o,nu,nv,position,dye,strength=1){
    const first=positions.length/3;
    tint.set(dye);
    for(let i=0;i<=nu;i++){
      const u=i*2/nu-1;
      for(let j=0;j<=nv;j++){
        const v=j/nv;
        const p=position(u,v);
        dock.point(...p,pt);
        positions.push(pt.x,pt.y,pt.z);
        uv.push(o.length*u*.5,1.23*v);
        const shadow=(o.top>1.5?.97:.744+.232*(u*u));
        const lum=strength*shadow*(1-.148*(1-Math.abs(v*2-1))**3);
        colors.push(tint.r*lum,tint.g*lum,tint.b*lum);
        if(i<nu&&j<nv){
          const k=first+i*(nv+1)+j,l=k+nv+1;
          indices.push(k,k+1,l,l,k+1,l+1);
        }
      }
    }
  }
  for(const o of keels){
    const angle=Math.PI*.462;
    patch(o,54,18,(u,v)=>shell(o,u,angle*(2*v-1)),o.dye);
    for(const side of signs){
      patch(o,54,2,(u,v)=>shell(o,u,side*(angle+v*(Math.PI*.5-angle))),0x643f27);
      patch(o,54,2,(u,v)=>{
        const p=shell(o,u,side*Math.PI*.5);
        p[2]-=side*v*.032*(1-Math.abs(u)**8);return p;
      },0x805233);
    }
    patch(o,54,2,(u,v)=>shell(o,u,(v-.5)*.102).map((s,k)=>k===1?s+.0013:s),0x6d5535);
    for(const v of signs){
      // A thwart terminates against the inside of the narrower section.
      // Crossing the skin instead would leave two exposed end-grains.
      const u=v*.409;
      const [at,h]=shell(o,u,Math.PI*.5);
      const [, ,t]=shell(o,u+v*.074/o.length,1.336);
      b.box(m.oak,at,h+.046,.064,.074,.046,2*(t-.066),{level:2,tone:.694});
      for(const k of signs){
        const z=.064+k*(t-.091);
        b.box(m.oak,at,h+.021,z,.083,.042,.022,{level:3,tone:.807});
        b.post(m.brass,at,h+.013,z,.007,.031,{level:3,seg:8});
      }
    }
    // Two tension belts follow constant-station hull sections. A lip
    // wraps each outboard end below the transverse cedar arm.
    for(const sign of signs){
      const x=sign*1.273,u=(x-o.pivot)*2/o.length;
      const edge=side=>shell(o,u,Math.PI*.5*side)[2];
      const leads=[[o.top-.072,-.483],[o.top+.004,edge(-1)-.007]];
      for(let i=-10;i<=10;i++){
        const theta=Math.PI*i/20;
        const [,y,z]=shell(o,u,theta);
        leads.push([y+.006*Math.cos(theta),z+.006*Math.sin(theta)]);
      }
      leads.push([o.top+.006,edge(1)+.007],[o.top-.018,.514],[o.top-.057,.516]);
      for(let i=1;i<leads.length;i++){
        const [y,z]=leads[i-1],[h,t]=leads[i];
        b.box(m.rail,x,(y+h)*.5,(z+t)*.5,.039,.007,Math.hypot(y-h,t-z)+.002,
          {rot:[-Math.atan2(h-y,t-z),0,0],color:0x64462c,level:3});
      }
      b.box(m.steel,x,o.top-.056,.52,.064,.052,.028,{color:0xcdbb99,level:3});
    }
  }
  // Hull, deck and coach roof share the existing enamel stream.
  if(berth)cutter(b,m,berth,(nx,ny,form,dye,flip=false)=>{
    const first=positions.length/3;
    tint.setHex(dye);
    for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
      const [x,y,z,u,v,light=1]=form(i/nx,j/ny);
      berth.point(x,y,z,pt);
      positions.push(pt.x,pt.y,pt.z);uv.push(u,v);
      colors.push(tint.r*light,tint.g*light,tint.b*light);
      if(i<nx&&j<ny){
        const k=first+i*(ny+1)+j,l=k+ny+1;
        if(flip)indices.push(k,k+1,l,l,k+1,l+1);
        else indices.push(k,l,k+1,l,l+1,k+1);
      }
    }
  });
  const shape=new BufferGeometry();
  for(const [key,data,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
    shape.setAttribute(key,new Float32BufferAttribute(data,size));
  shape.setIndex(indices);shape.computeVertexNormals();shape.computeBoundingBox();shape.computeBoundingSphere();
  const paint=app.depot.surface('steel',{roughness:.422,metalness:.041,normalScale:.172,side:DoubleSide,vertexColors:true});
  const shellMesh=new Mesh(shape,paint);
  shellMesh.name='Sail loft · canoe cradles';
  shellMesh.boundingBox=shape.boundingBox;
  shellMesh.castShadow=shellMesh.receiveShadow=true;
  b.group.add(shellMesh);
  b.parts.push({mesh:shellMesh,limit:941,level:1});
  app.shadows?.add(shellMesh);
}
