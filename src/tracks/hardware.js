import { CanvasTexture, SRGBColorSpace, InstancedMesh, InstancedBufferAttribute,
  DynamicDrawUsage, Vector3, Frustum, Matrix4, Sphere } from 'three';
import { Stream, straightFrame, coat as m, stationFrame, offsetFrame } from './mesh.js';
import { eachStation, spacing, fixtureClear } from './course.js';
import { railcar } from '../transit/form.js';

const sides=[-1,1],face='#ede8d5',dark='#223d3b';
const signs={
  orchard:'ORCHARD   /   01',ridge:'RIDGE   /   02',exit:'EXIT',direction:'EXIT',reverse:'EXIT',
  express:'EX',rim:'RM',warning:'INDUCTION',rescue:'SOS',fire:'FIRE POINT'
};
const layout=Object.keys(signs);
export function plates(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  ctx.textBaseline='middle';
  for(let k=0;k<layout.length;k++) {
    const id=layout[k];
    const egress=id==='exit'||id==='direction'||id==='reverse';
    const bg=egress?'#287b57':id==='warning'?'#eec162':id==='rescue'||id==='fire'?'#a94235':dark;
    const color=id==='warning'?dark:face;
    ctx.save();
    ctx.translate(k%2*512,Math.floor(k/2)*144);
    ctx.fillStyle=bg;ctx.fillRect(0,0,512,144);
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.strokeRect(9,9,494,126);
    ctx.fillStyle=color;
    if(id==='exit'){
      // Paired paths distinguish the refuge door from approach arrows.
      ctx.strokeStyle=face;ctx.lineWidth=8;ctx.strokeRect(58,34,67,76);
      ctx.beginPath();ctx.moveTo(84,107);ctx.lineTo(84,51);ctx.lineTo(125,34);ctx.lineTo(125,110);
      ctx.closePath();ctx.fill();
    }else if(egress){
      ctx.save();ctx.translate(99,72);
      if(id==='reverse')ctx.scale(-1,1);
      ctx.beginPath();ctx.moveTo(-52,-11);ctx.lineTo(4,-11);
      ctx.lineTo(-13,-28);ctx.lineTo(2,-42);ctx.lineTo(44,0);ctx.lineTo(2,42);
      ctx.lineTo(-13,28);ctx.lineTo(4,11);ctx.lineTo(-52,11);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    const serial=id==='express'||id==='rim';
    ctx.font='700 '+(serial?80:egress?84:54)+'px sans-serif';
    ctx.textAlign='center';
    ctx.fillText(signs[id],serial?104:egress?316:256,74,egress?288:476);
    ctx.restore();
  }
  for(let j=0;j<10;j++){
    ctx.fillStyle=dark;ctx.fillRect(j*100,768,100,144);
    ctx.font='700 122px sans-serif';ctx.fillStyle=face;ctx.textAlign='center';
    ctx.fillText(String(j),j*100+50,846,99);
  }
  const atlas=new CanvasTexture(canvas);
  atlas.name='Guideway • enamel plaques';atlas.colorSpace=SRGBColorSpace;atlas.anisotropy=4;
  return atlas;
}
function label(g,f,x,y,z,w,h,cx,cy,tw,th){
  g.quad(f,m.print,[x-w/2,y-h/2,z],[w,0,0],[0,h,0],1,
    [(cx+2)/1024,1-(cy+th-2)/1024,(tw-4)/1024,(th-4)/1024]);
}
export function mark(g,f,id,num=0,route='rim'){
  const code=id==='pier'||id==='post';
  const k=layout.indexOf(code?route:id);
  const w=id==='pier'?.67:id==='post'?.48:(id==='direction'||id==='reverse')?.53:id==='exit'?.95:
    id==='rescue'?.42:id==='fire'?.382:id==='warning'?.58:3.37;
  const h=w*(id==='post'||id==='pier'?.356:.282);
  g.box(f,m.iron,0,0,0,w+.017,h+.018,.039,.83);
  const print=frame=>{
    label(g,frame,0,0,.021,w,h,k%2*512,Math.floor(k/2)*144,512,144);
    if(code){
      const seq=String(Math.max(0,num)%10000).padStart(4,'0');
      for(let i=0;i<4;i++)label(g,frame,w*(-.085+.144*i),0,.0225,w*.143,h*.796,100*Number(seq[i]),768,100,144);
    }
  };
  print(f);
  if(id==='post'||id==='warning')print(offsetFrame(f,0,0,0,Math.PI));
}

export function safety(g,page,tier) {
  if(!tier)return;
  const {course}=page;
  for(const segment of page.segments) {
    if(segment.bore||segment.station)continue;
    const {a,b}=segment;
    for(const s of sides) {
      eachStation(a,b,24,s<0?6:18,d=>{
        if(!fixtureClear(course,d,1.78))return;
        const f=stationFrame(course,d);
        const x=4.972*s;
        g.box(f,m.green,x,1.115,0,.119,.433,.144,.92);
        g.box(f,m.strip,x,1.344,0,.141,.098,.189);
        g.box(f,m.green,x,.687,0,.084,.526,.092);
        if(tier===2) {
          g.box(f,m.zinc,x,1.404,0,.157,.034,.206);
          g.box(f,m.green,x-s*.023,1.419,0,.198,.027,.225);
          g.box(f,m.iron,x,.447,0,.153,.061,.181);
          g.box(f,m.zinc,x,1.285,0,.144,.021,.187);
          g.box(f,m.iron,x+s*.063,1.347,0,.027,.085,.176);
          g.box(f,m.iron,x-s*.062,1.083,0,.023,.125,.082);
        }
      });
      eachStation(a,b,100,s>0?24:74,d=>{
        if(!fixtureClear(course,d,2.38))return;
        const f=stationFrame(course,d);
        g.box(f,m.zinc,4.988*s,1.225,0,.052,1.63,.052);
        if(tier===2)g.box(f,m.iron,4.988*s,.437,0,.126,.058,.156);
        g.box(f,m.cream,4.916*s,2.025,0,.309,.088,.062);
        mark(g,offsetFrame(f,4.833*s,2.024,.051*s,s>0?0:Math.PI),'post',Math.round(d/10),course.line.route);
      });
      eachStation(a,b,260,s>0?93:217,d=>{
        if(!fixtureClear(course,d,2.66))return;
        const f=stationFrame(course,d);
        g.box(f,m.iron,4.973*s,.474,0,.362,.123,.764,.79);
        g.rings(f,m.weather,[[.511,.161,.37,4.973*s,0,.67],[2.287,.161,.37,4.973*s,0,.97]],0,.034);
        g.box(f,m.seal,4.805*s,1.64,0,.031,1.031,.67,.74);
        g.box(f,m.oxide,4.787*s,1.64,0,.046,1.009,.658);
        g.box(f,m.iron,4.984*s,2.306,0,.392,.053,.808);
        mark(g,offsetFrame(f,s*4.768,1.968,0,-s*Math.PI/2),'rescue');
        if(tier===2) {
          g.box(f,m.seal,4.752*s,1.567,0,.043,.318,.319);
          g.box(f,m.stripe,4.723*s,1.579,0,.039,.142,.176);
          g.rod(f,m.seal,[s*4.706,1.574,-.058],[s*4.706,1.574,.058],.027,12);
          g.box(f,m.iron,4.795*s,2.192,0,.067,.083,.175);
          g.box(f,m.jade,4.752*s,2.192,0,.046,.049,.117);
          for(const side of sides){
            g.box(f,m.zinc,s*4.781,1.651+side*.297,.313*s,.05,.112,.029);
            g.box(f,m.zinc,s*4.843,2.342,side*.341,.053,.029,.077);
          }
          g.box(f,m.zinc,s*4.76,1.581,-.273*s,.054,.137,.03);
          g.box(f,m.seal,s*4.808,.791,0,.034,.297,.592,.77);
          for(let i=-2;i<=2;i++)
            g.box(f,m.green,s*4.792,.794+i*.051,0,.053,.034,.589,.85);
        }
      });
    }
  }
  for(const entry of page.starts){
    const f=stationFrame(course,entry.d+entry.sign*1.956);
    for(const s of sides) {
      g.box(f,m.green,4.968*s,1.148,0,.088,1.471,.088);
      g.box(f,m.iron,4.968*s,.437,0,.166,.061,.163);
      mark(g,offsetFrame(f,4.918*s,1.961,0,entry.sign>0?Math.PI:0),'warning');
    }
  }
}

// One cast bearer and its fastenings per running line. The rail foot is
// 171 mm below rail top. The rubber seat carries the foot down to 203 mm.
function sleeper(detail) {
  const g=new Stream(2048),f=straightFrame();
  for(const s of sides) {
    const x=s*(railcar.gauge/2+.035);
    if(!detail) {
      g.box(f,m.tie,x,-.253,0,.811,.099,.264,.88,2);
      g.box(f,m.shoe,x,-.185,0,.332,.034,.204,.77,2);
      continue;
    }
    g.rings(f,m.tie,[[-.307,.419,.146,x,0,.66],[-.22,.40,.142,x,0,.9],
      [-.203,.378,.128,x,0,1]],0,.035,1);
    g.box(f,m.seal,x,-.193,0,.356,.021,.211,.66,2);
    g.box(f,m.foot,x,-.177,0,.322,.011,.19,.88,2);
    for(const dir of sides) {
      const b=x+dir*.129;
      g.box(f,m.shoe,b,-.154,0,.096,.036,.142,.84,2);
      g.rings(f,m.iron,[[-.137,.024,.024,b,0,.84],[-.111,.024,.024,b,0,.94]],6,0,1);
      for(const side of sides) {
        const z=side*.049;
        g.rod(f,m.web,[x+dir*.056,-.144,z],[b,-.114,z],.012,6);
      }
      g.rod(f,m.web,[b,-.114,-.05],[b,-.114,.05],.012,6);
    }
  }
  return g.geometry(detail?'Fitted sleeper':'Sleeper');
}

export function tiePool(group,materials,quality){
  const matrix=new Matrix4(),at=new Matrix4(),vp=new Matrix4(),frustum=new Frustum(),sphere=new Sphere(new Vector3(),1.5);
  const levels=[0,1].map(i=>{
    const max=i?1536:4096,mesh=new InstancedMesh(sleeper(i),materials[i?2:1],max);
    mesh.name=i?'Track sockets • cast clamps':'Track sockets • concrete';
    mesh.instanceColor=new InstancedBufferAttribute(new Float32Array(3*max),3);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.castShadow=!!i;mesh.visible=false;mesh.count=0;
    group.add(mesh);return mesh;
  });
  function update(camera,pages,scale) {
    const near=[14,24,36,51][quality]*scale;
    const far=[49,82,117,162][quality]*scale;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
    for(const m of levels)m.count=0;
    for(const page of pages) {
      if(page.distance>far)continue;
      const {line,boreAt}=page.course;
      const pitch=spacing;
      eachStation(page.a,page.b,pitch,pitch*.5,d=>{
        if(!line.closed&&line.crossovers.some(t=>d>=t.d0&&d<t.d1))return;
        line.matrix(d,0,matrix);
        for(const x of [-2.15,2.15]) {
          sphere.center.set(x,0,0).applyMatrix4(matrix);
          const r=sphere.center.distanceTo(camera.position);
          if(r>far||r>12&&!frustum.intersectsSphere(sphere))continue;
          const mesh=levels[r<near?1:0];
          if(mesh.count>=mesh.instanceColor.count)continue;
          const k=mesh.count++;
          mesh.setMatrixAt(k,line.matrix(d,x,at));
          mesh.instanceColor.setXYZ(k,x,d,boreAt(line.route,d));
        }
      });
    }
    let triangles=0;
    for(const mesh of levels) {
      mesh.visible=!!mesh.count;
      if(!mesh.count)continue;
      for(const a of [mesh.instanceColor,mesh.instanceMatrix]){
        a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true;
      }
      triangles+=mesh.count*mesh.geometry.index.count/3;
    }
    return triangles;
  }
  return {levels,update,setQuality(n){quality=n}};
}
