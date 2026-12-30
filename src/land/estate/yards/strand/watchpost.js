import * as T from 'three';
import {Frame} from '../../../../quay/works.js';
import {paper} from '../../../../base/form.js';
import {flower,label,line} from '../../../../quay/wayfinding.js';

const radius=.736,axis=5.548,rim=.947;
const west={x:-3.094,z:1.425,length:2.397};
const east={x:3.619,z:.02,length:2.772};
const both=[-1,1];
const quarter=Math.PI*.5;
const green=0x375553,sea=0x305350,gold=0xb88748;

export function clockPlan(survey,panel,run){
  const s=263.8,z=-301.8,yaw=-.56;
  const f=new Frame(s,survey.height(s,z),z,yaw);
  function at(x,t){
    const p=f.intrinsic(x,0,t);
    return [p.x,p.z];
  }
  // The two recesses stop at the privet canopy. The mineral bands
  // run out into the limestone at the turn in the esplanade.
  panel(3,...at(.2,1.237),6.492,6.481,yaw,3.216);
  panel(2,...at(0,0),4.087,4.087,yaw,2.039);
  panel(1,...at(0,0),2.973,2.973,yaw,1.478);
  panel(6,s,z,1.898,1.898,yaw,.945);
  panel(10.981,s,z,.534,.534,yaw,.254);
  panel(105.654,s,z,1.769,1.769,yaw,.207);
  for(const {x,z:t,length} of [west,east]){
    panel(2,...at(x,t+.483),length+1.361,2.389,yaw,.364);
  }
  const benches=[west,east].map(({x,z})=>at(x,z));
  run('clock',1,1.632,[[263,-298],at(1.317,2.542),at(.111,2.057),at(-1.677,2.637),at(west.x+.241,west.z+1.247)]);
  run('watch',3,1.546,[[263,-298],at(2.421,2.571),at(east.x,east.z+1.356)]);
  return {f,benches};
}

// Local hour is the same simulation clock used by residents, services
// and daylight. The hands turn clockwise as seen from each outside face.
export function handsAt(hour){
  return [-Math.PI*hour/6,-Math.PI*2*(hour%1)];
}

function chapter(g){
  g.fillStyle='#e9e4cc';g.fillRect(0,0,768,768);
  g.save();
  g.translate(384,384);
  for(let i=0;i<60;i++){
    g.save();
    const a=Math.PI*i/30;
    g.rotate(a);
    if(i%5)line(g,'#293a37',5.2,0,-341,0,-361);
    else{
      g.fillStyle='#193234';
      g.beginPath();g.moveTo(0,-367);g.lineTo(11,-348);g.lineTo(0,-328);g.lineTo(-11,-348);
      g.fill();
    }
    g.restore();
    if(i%5===0)label(g,String(i/5||12),268*Math.sin(a),-268*Math.cos(a)+31,99,'#1f312f','center',544,'Newsreader',131);
  }
  flower(g,0,-124,62,'#997549');
  label(g,'N O R T H    S T R A N D',0,147,21,'#253834','center',657,'Manrope',247);
  g.restore();
}

function faces(b,frames){
  const material=paper(768,768,chapter,{roughness:.48,metalness:.023});
  material.emissive.set(0xffedc9);
  material.emissiveMap=material.map;
  material.emissiveIntensity=.921;
  material.userData.lantern=.032;
  // Single print, four distinct sight lines. The opaque clockwork
  // housing behind the dials shades the back of each acrylic plate.
  const vertices=[],uv=[],indices=[],point=new T.Vector3();
  for(const frame of frames){
    const first=vertices.length/3;
    frame.point(0,0,rim,point);
    vertices.push(...point.toArray());uv.push(.5,.5);
    for(let i=0;i<64;i++){
      const a=2*Math.PI*i/64,x=Math.cos(a),y=Math.sin(a);
      frame.point(radius*x,radius*y,rim,point);
      vertices.push(...point.toArray());uv.push(.5+.5*x,.5+.5*y);
      indices.push(first,first+1+i,first+1+(i+1)%64);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,material);
  mesh.name='Promenade clock · four dials';
  mesh.boundingBox=g.boundingBox;
  mesh.receiveShadow=true;
  b.group.add(mesh);b.parts.push({mesh,limit:1173,level:1});
}

export function movement(b,frames){
  const blade=new T.Shape();
  blade.moveTo(0,-.153);
  blade.quadraticCurveTo(.026,-.128,.012,-.092);
  blade.lineTo(.016,.159);
  blade.bezierCurveTo(.066,.241,.018,.317,.016,.389);
  blade.lineTo(.016,.464);
  blade.quadraticCurveTo(.064,.512,.013,.558);
  blade.lineTo(0,.687);
  blade.lineTo(-.013,.558);
  blade.quadraticCurveTo(-.064,.512,-.016,.464);
  blade.lineTo(-.016,.389);
  blade.bezierCurveTo(-.018,.317,-.066,.241,-.016,.159);
  blade.lineTo(-.012,-.092);
  blade.quadraticCurveTo(-.026,-.128,0,-.153);
  const g=new T.ExtrudeGeometry(blade,{depth:.012,bevelSegments:1,curveSegments:8,
    bevelSize:.002,bevelThickness:.002});
  const m=new T.MeshStandardMaterial({color:0x192522,metalness:.154,roughness:.693});
  const mesh=new T.InstancedMesh(g,m,8);
  mesh.name='Promenade clock · hands';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.boundingBox=new T.Box3();
  for(const f of frames)for(const x of both)for(const y of both)for(const z of [.958,1.041]){
    mesh.boundingBox.expandByPoint(f.point(.716*x,.716*y,z));
  }
  mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere());
  mesh.receiveShadow=true;
  b.group.add(mesh);b.parts.push({mesh,limit:243,level:1});
  const rotation=new T.Matrix4(),place=new T.Matrix4();
  const sizes=[new T.Vector3(1.339,.681,1),new T.Vector3(1,1,1)];
  let previous=Infinity;
  return hour=>{
    if(!mesh.visible||Math.abs(hour-previous)<.000005)return;
    const angles=handsAt(hour);
    for(let j=0;j<2;j++){
      rotation.makeRotationZ(angles[j]).setPosition(0,0,.967+j*.029).scale(sizes[j]);
      for(let i=0;i<4;i++)mesh.setMatrixAt(2*i+j,place.multiplyMatrices(frames[i].mat,rotation));
    }
    mesh.instanceMatrix.needsUpdate=true;previous=hour;
  };
}

function pedestal(b,m,paint){
  // Socketed castings on a three-course limestone plinth. The collar
  // covers the ends of the flutes above the bolted inspection door.
  for(const [y,r,h,tone] of [[.016,.933,.269,.673],[.218,.796,.142,.73],[.361,.678,.154,.849]]){
    b.post(m.limestone,0,y,0,r,h,{seg:48,tone});
  }
  b.solidPost(0,.111,0,.934,.674);
  b.solidPost(0,2.381,0,.426,4.113);
  b.post(paint,0,1.046,0,.359,1.217,{seg:48,color:green});
  b.post(paint,0,2.899,0,.239,2.589,{seg:48,color:sea});
  for(let i=0;i<24;i++){
    const angle=2*Math.PI*i/24;
    b.post(paint,.233*Math.cos(angle),2.878,.233*Math.sin(angle),.018,2.334,
      {seg:12,color:green,level:2});
  }
  for(const [y,r,h,c] of [
    [.47,.433,.078,sea],[.539,.397,.066,gold],[.608,.374,.076,green],
    [1.467,.371,.054,green],[1.511,.389,.047,gold],[1.572,.379,.093,green],
    [1.661,.304,.105,sea],[1.742,.276,.069,gold],[1.801,.259,.05,green],
    [3.969,.263,.083,green],[4.041,.303,.074,gold],[4.124,.389,.108,green],
    [4.22,.473,.091,sea],[4.296,.589,.064,gold]
  ])b.post(paint,0,y,0,r,h,{seg:48,color:c});
  b.box(paint,0,1.021,.346,.286,.616,.057,{color:sea,level:2});
  b.box(paint,0,1.019,.373,.235,.56,.018,{color:green,level:2});
  b.box(m.brass,.078,1.011,.394,.031,.062,.026,{level:2});
  for(let i=0;i<10;i++){
    const a=i*Math.PI*.2;
    b.post(m.rail,.403*Math.cos(a),.52,.403*Math.sin(a),.019,.033,{seg:8,level:3});
  }
}

function casing(b,m,paint,frames){
  b.box(paint,0,axis,0,1.606,2.117,1.606,{color:green});
  for(const [y,w,h,c] of [[4.359,1.278,.083,green],[4.427,1.429,.076,gold],
      [4.481,1.694,.094,sea],[6.631,1.669,.072,sea],[6.683,1.808,.041,gold],
      [6.734,1.913,.077,green],[6.815,1.63,.127,sea],[6.912,1.41,.089,green]]){
    b.box(paint,0,y,0,w,h,w,{color:c});
  }
  b.post(paint,0,6.972,0,.633,.088,{seg:48,color:green});
  b.post(paint,0,7.048,0,.492,.087,{seg:48,color:sea});
  b.post(paint,0,7.13,0,.327,.092,{seg:48,color:green});
  b.post(m.brass,0,7.254,0,.133,.212,{seg:16});
  for(const f of frames){
    b.set(f);
    // Twin raised mouldings, overlapping the edges of the opening
    // in the square housing. Four separate bezels carry the same dial.
    for(const [z,r,d,c] of [[.731,.824,.198,sea],[.832,.839,.066,green],
        [.874,.796,.069,sea],[.919,.77,.048,gold]]){
      b.post(paint,0,0,z,r,d,{seg:48,color:c,rot:[quarter,0,0]});
    }
    b.post(m.rail,0,0,.988,.05,.104,{seg:16,rot:[quarter,0,0],level:2});
    b.post(m.brass,0,0,1.042,.032,.021,{seg:16,rot:[quarter,0,0],level:2});
    // The return casting conceals the box joint. Its edge flutes
    // align at the corner beneath the projecting cornice.
    b.post(paint,.773,0,.778,.083,2.05,{seg:12,color:sea});
    for(const h of [-.959,.948])b.post(paint,.773,h,.778,.108,.073,{seg:12,color:gold,level:2});
    for(const k of both){
      b.peg(paint,[k*.28,-1.064,.821],[k*.67,-.423,.821],.034,{color:sea,level:2});
      b.peg(paint,[k*.442,.966,.814],[k*.72,.572,.814],.023,{color:gold,level:2});
      for(let i=0;i<5;i++){
        const t=i/4;
        b.post(m.brass,k*(.272+.299*t),-.889+.305*t,.828,.037-.003*i,.045,
          {seg:12,rot:[quarter,0,0],level:3});
      }
    }
    // A curved knee supports each projecting corner of the capital.
    const rail=[[.195,-1.626],[.302,-1.605],[.369,-1.558],[.407,-1.481],
      [.434,-1.383],[.492,-1.302],[.609,-1.256],[.681,-1.186],[.729,-1.063]];
    for(let j=1;j<rail.length;j++){
      const [u,y]=rail[j-1],[v,t]=rail[j];
      b.peg(paint,[u,y,u],[v,t,v],.069,{seg:12,color:green,level:2});
      b.peg(paint,[u,y-.052,u],[v,t-.052,v],.03,{seg:12,color:gold,level:3});
    }
  }
}

export function frameClock(app,b,clock){
  const m=app.quay.m,paint=m.steel.clone();
  paint.metalness=.129;paint.roughness=.739;
  const frames=Array.from({length:4},(_,i)=>clock.f.offset(0,axis,0,i*quarter));
  b.set(clock.f).detail(1);
  pedestal(b,m,paint);casing(b,m,paint,frames);
  return frames;
}

export function clockPost(app,b,clock){
  const frames=frameClock(app,b,clock);
  faces(b,frames);
  const set=movement(b,frames);
  set(app.time.hour);
  return ()=>set(app.time.hour);
}
