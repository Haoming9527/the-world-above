import * as T from 'three';
import {rng,TAU} from '../../../../base/space.js';

// The market plants are sold as rooted divisions. Each has a basal
// rosette and one to three curved, unbranched scapes. A head consists
// of a green involucre, two staggered ranks of ray florets and a dome
// of much shorter disc florets. All dimensions here are metres.
export function gerberas(app,b){
  const positions=[],colors=[],uv=[],indices=[];
  const p=new T.Vector3(),tint=new T.Color(),rand=rng(377521);
  const {sin,cos,sqrt,PI}=Math;
  function vertex(x,y,z,u,v,tone){
    b.frame.point(x,y,z,p);
    positions.push(p.x,p.y,p.z);uv.push(u,v);
    colors.push(tint.r*tone,tint.g*tone,tint.b*tone);
  }
  function sheet(n,m,c,form){
    tint.setHex(c);
    const start=positions.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      form(i/n,j/m);
      if(i===n||j===m)continue;
      const k=start+i+j*(n+1),l=k+n+1;
      indices.push(k,k+1,l,k+1,l+1,l);
    }
  }
  function leaf(x,y,z,a,len,curl){
    const dx=cos(a),dz=-sin(a),s=rand(12,22),skew=rand(-.11,.11);
    const lobes=rand(7.16,10.23),width=rand(.131,.221);
    sheet(4,14,rand()<.58?0x548037:0x6c9148,(u,t)=>{
      const side=2*u-1,angle=PI*t,fold=sin(angle);
      const dent=.65+.35*cos(lobes*angle+u*.534);
      const wide=len*width*(.035+1.15*t*sqrt(Math.max(0,fold)))*dent;
      const r=t*len-.014*side*side*(1-dent);
      const w=wide*side+skew*len*t*t;
      const h=len*(curl*t+.53*fold)+wide*side*(.19*side+.156*sin(s*t));
      vertex(x+r*dx-w*dz,y+h,z+r*dz+w*dx,w,t*len,
        (.528+.423*t)*(u===.5?1.377:.984+.18*dent));
    });
  }
  function bloom(x,y,z,h,a,r,dye){
    const dx=cos(a),dz=-sin(a),lean=rand(.057,.076),tilt=rand(.386,.989);
    const bend=(h*Math.tan(tilt)-lean)/14;
    const neck=.0101;
    // Closely sample the bend just before the head. Orient the last
    // ring perpendicular to the supporting axis of the receptacle.
    sheet(7,13,0x69823d,(u,v)=>{
      const t=1-(1-v)**1.545;
      const q=lean*t+bend*(t**15-t),slope=(lean+bend*(15*t**14-1))/h;
      const radius=.00493-.0015*t;
      const ax=1/sqrt(1+slope*slope),d=cos(u*TAU)*ax*radius,w=sin(u*TAU)*radius;
      vertex(x+(q+d)*dx-w*dz,y+t*h-d*slope,z+(q+d)*dz+w*dx,u*.027,t*h,.537+.517*t);
    });
    const cx=x+lean*dx,cz=z+lean*dz,cy=y+h,ct=cos(tilt),st=sin(tilt);
    function disk(u,v,d,w=0){
      const across=cos(u)*v-sin(u)*w;
      const along=sin(u)*v+cos(u)*w;
      const radial=ct*across+st*d;
      return [cx+radial*dx-along*dz,cy+ct*d-st*across,cz+radial*dz+along*dx];
    }
    sheet(32,3,0x709341,(u,v)=>{
      const radius=.00255+v*r*.31;
      vertex(...disk(u*TAU,radius,neck*v*v),.084*u,.016*v,.7+.158*v+.195*cos(32*PI*u));
    });
    for(const row of [0,1]){
      const count=row?13:17,phase=.156*row;
      for(let i=0;i<count;i++){
        const theta=TAU*i/count+phase+rand(-.033,.033);
        const length=r*rand(.908,1.078)*(row?.859:1);
        const curl=r*rand(-.186,.317)+(row?.006:0);
        const width=r*rand(.124,.168),tone=rand(.717,1.097);
        sheet(2,6,dye,(u,t)=>{
          const side=u*2-1;
          const w=side*(.31+.689*sin(PI*t*.823))*width;
          const d=neck+r*.089*sin(PI*t)+curl*t*t+.0021*side*side+.002*row;
          const at=(.18+.82*t)*length-.0044*side*side*t**5;
          vertex(...disk(theta,at,d,w),w,at,tone*(.663+.42*t)*(u===.5?1.066:.949));
        });
      }
    }
    sheet(24,4,0x542b1a,(u,v)=>{
      vertex(...disk(u*TAU,r*(.004+.279*v),neck+.004-.0027*v*v),r*u,r*v,.719+.23*v);
    });
    // Tiny cup-shaped florets overlap by the golden angle. A raised
    // amber ring surrounds the darker centre of younger florets.
    const count=71;
    for(let i=0;i<count;i++){
      const theta=i*2.3999632297,t=sqrt(i/count),q=.238*r*t;
      const tip=neck+.005-.002*t*t+.003*Math.sin(2.83*t);
      const s=r*rand(.022,.038);
      tint.setHex(t<.47?0x55301f:i%3===1?0xe19219:0xffc24a);
      const k=positions.length/3;
      for(const [radial,axial] of [[-s,-s],[s,-s],[0,s]]){
        vertex(...disk(theta,q+radial,tip-.004,axial),q,axial,.75);
      }
      vertex(...disk(theta,q,tip),q,0,1.04);
      indices.push(k,k+1,k+3,k+1,k+2,k+3,k+2,k,k+3);
    }
  }

  function plant(x,y,z,dye,count){
    const start=rand(0,TAU);
    const n=count===1?5:10;
    for(let j=0;j<n;j++){
      const length=rand(.11,.162)*(count===1?.753:1);
      leaf(x,y,z,start+2.3999632297*j,length,rand(.158,.714));
    }
    for(let j=0;j<count;j++){
      const a=start+j*TAU/count;
      const h=rand(.281,.403)*(count===1?.816:1);
      bloom(x+.019*cos(a),y,z-.019*sin(a),h,a,rand(.041,.054),dye);
    }
  }
  function finish(){
    if(!indices.length)return;
    const g=new T.BufferGeometry();
    for(const [k,a,n] of [['position',positions,3],['color',colors,3],['uv',uv,2]]){
      g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    }
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    const mat=app.depot.surface('linen',{roughness:.892,normalScale:.187,side:T.DoubleSide,vertexColors:true});
    const mesh=new T.Mesh(g,mat);
    mesh.name='Hot House · gerberas';
    mesh.boundingBox=g.boundingBox;
    mesh.castShadow=mesh.receiveShadow=true;
    b.group.add(mesh);b.parts.push({mesh,limit:102,level:3});
  }
  return {plant,finish};
}
