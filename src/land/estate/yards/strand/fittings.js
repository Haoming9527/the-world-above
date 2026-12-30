import * as T from 'three';
import {boxGeo,roundShape,scaleUV} from '../../../../base/form.js';
import {rng} from '../../../../base/space.js';

const sides=[-1,1],quarter=Math.PI*.5;

// The faces on a 375 mm paving cell cannot resolve a washer or a folded
// drip. Keep the registered piers, gate leaves, footings and timber in
// the transport mesh. These additions receive the same incident field.
function assembly(b){
  const small=new T.Group();
  small.name='Garden · fittings';
  small.userData.peninsulaIgnore=true;
  b.group.add(small);
  const cache=new Map(),pt=new T.Vector3(),n=new T.Vector3(),pose=new T.Matrix4();
  function batch(mat,name,limit){
    const position=[],normal=[],color=[],uv=[],indices=[];
    function fit(shape,x,y,z,gain=1,axis='y'){
      if(axis==='x')pose.makeRotationZ(-quarter);
      else if(axis==='z')pose.makeRotationX(quarter);
      else if(axis==='side')pose.makeRotationY(quarter);
      else pose.identity();
      pose.setPosition(x,y,z).premultiply(b.frame.mat);
      const {position:p,normal:a,uv:t}=shape.attributes;
      const start=position.length/3;
      const reflectance=Math.round(170*gain);
      for(let i=0;i<p.count;i++){
        pt.fromBufferAttribute(p,i).applyMatrix4(pose);
        n.fromBufferAttribute(a,i).transformDirection(pose);
        position.push(pt.x,pt.y,pt.z);normal.push(Math.round(32767*n.x),Math.round(32767*n.y),Math.round(32767*n.z));
        color.push(reflectance,reflectance,reflectance);
        uv.push(t.getX(i)+.3*z,t.getY(i)+.34*x);
      }
      if(shape.index)for(const j of shape.index.array)indices.push(start+j);
      else for(let i=0;i<p.count;i++)indices.push(start+i);
    }
    function box(x,y,z,w,h,d,r=0,tone=1){
      const key=[w,h,d,r].join('/');
      if(!cache.has(key))cache.set(key,boxGeo([w,h,d],r));
      fit(cache.get(key),x,y,z,tone);
    }
    function pin(axis,x,y,z,r,h,count=12,tone=1){
      const key=[r,h,count].join('/');
      if(!cache.has(key)){
        const g=new T.CylinderGeometry(r,r,h,count);
        cache.set(key,scaleUV(g,Math.PI*2*r,h));
      }
      fit(cache.get(key),x,y,z,tone,axis);
    }
    function commit(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(position,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setAttribute('normal',new T.Int16BufferAttribute(normal,3,true));
      g.setAttribute('color',new T.Uint8BufferAttribute(color,3,true));
      mat.color.multiplyScalar(255/170);
      g.setIndex(indices);g.computeBoundingBox();g.computeBoundingSphere();
      mat.vertexColors=true;
      const mesh=new T.Mesh(g,mat);
      mesh.name='Garden · '+name;mesh.boundingBox=g.boundingBox;
      mesh.castShadow=mesh.receiveShadow=true;
      small.add(mesh);b.parts.push({mesh,level:4,limit});
    }
    return {box,pin,fit,commit};
  }
  return batch;
}

function perforatedPlate(w,h,holes){
  const shape=roundShape(w,h,.016);
  for(const [x,y,r] of holes){
    const path=new T.Path();
    path.absarc(x,y,r,0,Math.PI*2,true);
    shape.holes.push(path);
  }
  const g=new T.ExtrudeGeometry(shape,{depth:.011,bevelEnabled:true,
    bevelThickness:.0015,bevelSize:.0015,bevelSegments:1,curveSegments:5});
  return g.translate(0,0,-.0055);
}

// The lower knuckle is on the limestone plinth. Its larger shoulder
// sets the inner face 53.5 mm nearer the pin than the brick above.
function anchors(){
  function at(h,face,height,z,offset,span){
    const holes=[];
    for(const a of sides)for(const c of sides)holes.push([a*span,c*offset,.013]);
    return {h,face,z,holes,shape:perforatedPlate(.216,height,holes)};
  }
  return [at(.444,1.9465,.164,-.079,.055,.056),at(1.684,2,.244,-.139,.089,.069)];
}

// Recess the keyway into the lock face. Light through the keyhole
// reaches the cylinder beneath the bronze cover.
function escutcheon(){
  const plate=new T.Shape();
  plate.absarc(0,0,.022,0,2*Math.PI);
  const hole=new T.Path();
  hole.moveTo(-.004,-.012);
  hole.lineTo(-.0022,.001);hole.bezierCurveTo(-.011,.003,-.008,.012,0,.012);
  hole.bezierCurveTo(.008,.012,.011,.003,.0022,.001);
  hole.lineTo(.004,-.012);hole.closePath();
  plate.holes.push(hole);
  const g=new T.ExtrudeGeometry(plate,{depth:.004,bevelEnabled:true,
    bevelSize:.00058,bevelThickness:.00058,bevelSegments:1,curveSegments:8});
  return g.translate(0,0,-.002);
}

function ironwork(iron,bronze,gate){
  // Four anchors hold each plate to its pier. Both bosses turn
  // about the registered pin. The centre knuckle is forked by two
  // bronze thrust collars, with a separate end to the hinge pin.
  const hinges=anchors(),cover=escutcheon();
  const lock=perforatedPlate(.254,.137,[[.068,0,.017],[-.059,.028,.021]]);
  const drop=new T.TorusGeometry(.055,.0068,8,28).scale(.85,1,1);
  const eye=new T.TorusGeometry(.0135,.005,6,16);
  for(const t of sides){
    const jamb=t*(gate-.332),inner=offset=>jamb-t*offset;
    // Hem the edges of the folded coping over the cap and return
    // its drip a little below the lip of the original flashing.
    iron.box(t*gate,2.216,0,.625,.015,.681,.0045);
    iron.box(t*gate,2.17,0,.616,.012,.672,.003,.864);
    for(const {h,face,z,holes,shape} of hinges){
      iron.fit(shape,t*(face-.006),h,z,.94,'side');
      for(const [u,v] of holes){
        iron.pin('x',t*(face-.014),h+v,z-u,.019,.005,14,.59);
        iron.pin('x',t*(face-.022),h+v,z-u,.013,.014,6,1.33);
      }
      iron.pin('y',jamb,h,-.221,.061,.104,24);
      bronze.pin('y',jamb,h+.12,-.221,.027,.02,20,.884);
      for(const k of sides){
        bronze.pin('y',jamb,h+k*.061,-.221,.055,.011,24,.76);
        bronze.pin('y',jamb,h+k*.107,-.221,.053,.012,24,.843);
        iron.pin('y',jamb,h+k*.054,-.221,.053,.004,24,.44);
        // Half-round arris on the side of the horizontal rail.
        iron.pin('z',inner(k*.034),h+.028,-1.179,.0044,1.751,8);
        iron.pin('x',inner(k*.036),h,-2.037,.014,.009,14,.823);
        iron.pin('x',inner(k*.041),h,-2.037,.009,.005,6,1.14);
      }
    }
    for(const z of [-.257,-2.037]){
      iron.box(jamb,1.871,z,.073,.024,.084,.004);
      iron.box(jamb,.267,z,.067,.022,.077,.003,.822);
      for(const k of sides)iron.pin('y',jamb,1.066,z+.034*k,.0048,1.599,8);
    }
    for(let i=0;i<12;i++){
      const z=-.396-i*.138;
      iron.box(jamb,1.73,z,.034,.014,.055);
      iron.box(jamb,.401,z,.034,.011,.055,0,.783);
      iron.box(jamb,1.798,z,.025,.013,.047,.003);
    }
    // Drop ring through a bronze eye. The backplate has two real
    // openings, one over the spindle, one over the recessed lock.
    iron.fit(lock,inner(.059),1.076,-1.952,1.238,'side');
    for(const s of sides)for(const k of sides)
      bronze.pin('x',inner(.067),1.076+s*.044,-1.952+k*.102,.006,.005,10,.628);
    bronze.pin('x',inner(.073),1.105,-1.893,.032,.017,24,.862);
    bronze.pin('x',inner(.119),1.105,-1.893,.025,.017,20);
    bronze.pin('x',inner(.128),1.105,-1.893,.012,.005,6,.702);
    bronze.fit(eye,inner(.108),1.075,-1.893,.823);
    bronze.fit(drop,inner(.108),1.02,-1.893,.946,'side');
    iron.pin('x',inner(.059),1.076,-2.02,.014,.012,16,.225);
    bronze.fit(cover,inner(.068),1.076,-2.02,.875,'side');
  }
}

function joinery(iron,oak,posts){
  const split=rng(15297);
  for(const z of [-.639,-3.186])for(const x of posts){
    // Hold-down shoe under the post, with a socket and four anchors
    // on the plinth. The through bolts clamp the upright above grade.
    iron.box(x,.343,z,.322,.016,.329,.002);
    for(const s of sides){
      for(const k of sides){
        iron.pin('y',x+s*.136,.356,z+k*.139,.014,.015,6,1.27);
      }
      iron.pin('z',x,.411,z+s*.13,.022,.009,12,.709);
      iron.pin('z',x,.411,z+s*.139,.015,.013,6,1.264);
    }
    // Peg the header tenon, then the shorter tenons at both ends of
    // each knee brace. Leave a few millimetres proud of the shoulder.
    const peg=(u,y,d)=>{
      oak.pin('z',u,y,z,.0143,d+.002,12,.413);
      oak.pin('z',u,y,z,.0127,d+split(.009,.016),10,split(.562,.742));
    };
    peg(x,2.671,.138);
    for(const k of sides){
      if((x===posts.at(-1)&&k>0)||(x===posts[0]&&k<0))continue;
      peg(x+.041*k,2.066,.177);
      peg(x+.697*k,2.612,.143);
    }
  }
}

export function gardenFittings(b,m,paint,patina,gate,posts){
  const batch=assembly(b);
  const enamel=paint.clone();
  enamel.color.setHex(patina);enamel.normalScale.setScalar(.61);
  const metal=batch(enamel,'enamel and sockets',29);
  const bronze=batch(m.brass.clone(),'pins and rings',26);
  const oak=batch(m.oak.clone(),'drawbores',17);
  ironwork(metal,bronze,gate);
  joinery(metal,oak,posts);
  metal.commit();bronze.commit();oak.commit();
}
