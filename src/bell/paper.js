import * as T from 'three';
import {rng,TAU} from '../base/space.js';
import {add,material} from '../base/form.js';
import {width,height,eye,tether} from './motion.js';

function mulberry(loader){
  const map=loader.load('/bell/shinseiki.webp');
  map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;
  const mat=material(0xf7f4eb,.87,0,{name:'Shinseiki • brush and paper',map,side:T.DoubleSide});
  // Thin fibre transmits a small part of the direct beam after its
  // shadow query. Ink attenuates the beam on its way out of the sheet.
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_pars_fragment>',`
      #include <lights_physical_pars_fragment>
      void throughPaper(const in IncidentLight beam,const in vec3 p,
        const in vec3 N,const in vec3 V,const in vec3 coat,
        const in PhysicalMaterial m,inout ReflectedLight result){
        RE_Direct_Physical(beam,p,N,V,coat,m,result);
        float back=max(0.,-dot(N,beam.direction));
        vec3 sheet=vec3(.282,.263,.238)*sqrt(max(vec3(0.),m.diffuseContribution));
        result.directDiffuse+=beam.color*back*sheet*BRDF_Lambert(m.diffuseContribution);
      }
      #undef RE_Direct
      #define RE_Direct throughPaper
    `);
  };
  return mat;
}

export function tanzaku(parent,assets){
  const g=new T.BufferGeometry(),points=[],uv=[],indices=[];
  const R=rng(1704),n=40,head=.015;
  const x=[-width/2,-.016,-.010,-.005,0,.005,.010,.016,width/2],cols=x.length;
  const dy=(height-eye-head)/n;
  const vertex=(a,b)=>{
    points.push(a,b,0);uv.push(.5+a/width,1+(b-eye)/height);
    return points.length/3-1;
  };
  const row=(j,y)=>{
    for(let i=0;i<cols;i++){
      const k=vertex(x[i]+(i===0||i===cols-1?R(-.00019,.00019):0),y);
      if(!i||!j)continue;
      if((j===2||j===3)&&(i===4||i===5))continue;
      indices.push(k-cols-1,k-1,k,k-cols-1,k,k-cols);
    }
  };
  [eye,.005,0,-.005,-.010,-head].forEach((y,j)=>row(j,y));
  for(let j=1;j<=n;j++)row(5+j,-head-j*dy);
  // Square patch with an actual punched opening. The brass eyelet
  // wraps both faces and the cord returns through the open centre.
  const square=[13,12,21,30,31,32,23,14];
  const base=points.length/3-1;
  const ring=i=>i%24===0?22:base+i%24;
  for(let j=0;j<24;j++){
    const a=j*TAU/24;
    if(j===0){points[22*3+1]=.00248;uv[22*2+1]=1+(.00248-eye)/height}
    else vertex(-.00248*Math.sin(a),.00248*Math.cos(a));
    const i=Math.floor(j/3),v=ring(j),next=ring(j+1);
    if(j%3===1)indices.push(square[i],square[(i+1)%8],next);
    indices.push(square[(i+Number(j%3===2))%8],next,v);
  }
  g.setIndex(indices);
  const position=new T.Float32BufferAttribute(points,3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',position);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  g.attributes.normal.setUsage(T.DynamicDrawUsage);
  g.boundingSphere=new T.Sphere(new T.Vector3(0,-.102,0),.135);
  const sheet=add(parent,g,mulberry(assets.loader),[0,-tether,0]);
  // Integrate a bending tangent along the grain, holding centreline
  // arclength fixed. The full punched header remains rigid at the eye.
  function ripple({phase,flutter}){
    let y=-head,z=0;
    for(let j=1;j<=n;j++){
      const f=j/n,tip=f*f;
      const wave=Math.sin(phase*1.19-10.8*f);
      const slope=f*(.085*Math.sin(f*8)+.093+flutter*(.28*wave+.098*Math.sin(11*f-2.4*phase)));
      const roll=f*(-.071+flutter*(.22*Math.sin(phase-5*f)+.106*wave));
      const cy=Math.cos(slope),sy=Math.sin(slope),cr=Math.cos(roll),sr=Math.sin(roll);
      y-=dy*cy;z+=dy*sy;
      for(let i=0;i<cols;i++){
        const k=cols*(5+j)+i;
        const q=points[k*3],bow=(q/.022)**2*(.0006*f+.00074*tip*wave*flutter);
        const dz=-q*sr+bow*cr;
        position.setXYZ(k,q*cr+bow*sr,y+dz*sy,z+dz*cy);
      }
    }
    position.needsUpdate=true;g.computeVertexNormals();
  }
  return {sheet,ripple};
}
