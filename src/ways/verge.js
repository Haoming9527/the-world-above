import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {groundQuat,toXYZ,rng,Y} from '../base/space.js';
import {streetAt} from './survey.js';
import {vergeSites} from './verges.js';

// Three castings are shared along the valley. The lip above the diffuser
// masks the top of the light. The taller version has a short outreach arm.
function casting(type){
  const xyz=[],normals=[],uv=[],colors=[],coat=[],index=[];
  const shade=[0x1d332d,1.32,.16],green=[0x385c50,1.07,.138];
  const brass=[0xc1935a,.846,.75],stone=[0xc8b495,2.36,.005];
  const lens=[0xffe4b6,1.05,.07,2.8],dark=[0x39352c,1.89,.099];
  const color=new T.Color();
  function collect(g,[hex,rough,metal,glow=0],x,y,z,w,h){
    const {position:p,normal:n,uv:t}=g.attributes;
    const start=xyz.length/3;
    color.set(hex).multiplyScalar(1.718);
    for(let i=0;i<p.count;i++){
      xyz.push(x+p.getX(i),y+p.getY(i),z+p.getZ(i));
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      uv.push(t.getX(i)*w+.47,t.getY(i)*h+.189);
      colors.push(color.r,color.g,color.b);
      // Light on the housing is baked once from its own head. Use the
      // fourth channel as a response coefficient to the night schedule.
      const xx=x+p.getX(i),yy=y+p.getY(i),zz=z+p.getZ(i);
      const rise=(type===1?2.61:.9)-yy,arm=(type===1?-.53:0)-zz;
      const d=Math.hypot(xx,rise,arm),incidence=(-xx*n.getX(i)+rise*n.getY(i)+arm*n.getZ(i))/d;
      const bounce=type<2&&rise>-.065?Math.max(0,incidence)*.366+.066:0;
      coat.push(rough,metal,glow,bounce);
    }
    if(g.index)for(const v of g.index.array)index.push(start+v);
    else for(let i=0;i<p.count;i++)index.push(start+i);
    g.dispose();
  }
  const barrel=(finish,y,r,h,z=0,taper=1,x=0,n=24)=>{
    collect(new T.CylinderGeometry(r*taper,r,h,n,1,false),finish,x,y,z,Math.PI*2*r,h);
  };
  const slab=(finish,x,y,z,w,h,d,r=0,roll=0)=>{
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
    if(roll)g.rotateZ(roll);
    collect(g,finish,x,y,z,w,h);
  };
  if(type===2){
    // A survey peg carries a cast reference cross at the old instrument datum.
    slab(stone,0,.286,0,.312,.806,.239,.027);
    slab(shade,0,.526,-.124,.214,.198,.023,.007);
    slab(brass,0,.526,-.14,.157,.016,.012);
    slab(brass,0,.526,-.14,.016,.141,.012);
    barrel(dark,.687,.079,.012);
    barrel(brass,.699,.071,.014);
    slab(dark,0,.707,0,.099,.003,.006);
    slab(dark,0,.707,0,.006,.003,.099);
  }else{
    const tall=type===1;
    const h=tall?2.655:.771;
    barrel(stone,-.062,.167,.204);
    barrel(shade,.044,.137,.028);
    barrel(green,.128,.096,.164,0,.87);
    barrel(brass,.201,.088,.021);
    barrel(shade,.232,.084,.042,0,.855);
    barrel(green,(h+.22)*.5,.069,h-.22,0,tall?.702:.922);
    for(let i=0;i<4;i++){
      const a=(i+.5)*Math.PI*.5;
      barrel(brass,.064,.011,.019,.115*Math.cos(a),1,.115*Math.sin(a),6);
    }
    if(tall){
      barrel(brass,h-.029,.058,.067);
      barrel(shade,h+.069,.066,.13);
      slab(green,0,h+.107,-.249,.095,.078,.572,.016);
      barrel(green,h+.099,.094,.119,-.53);
      barrel(brass,h+.152,.082,.027,-.53,.861);
      barrel(brass,h+.023,.219,.067,-.53,.348);
      barrel(shade,h-.018,.24,.031,-.53,.933);
      barrel(lens,h-.044,.182,.025,-.53);
      barrel(shade,h-.066,.135,.02,-.53,1.08);
    }else{
      barrel(brass,h+.019,.087,.057,0,.949);
      barrel(shade,h+.064,.091,.034);
      barrel(lens,h+.13,.074,.105);
      barrel(shade,h+.195,.113,.046,0,.94);
      barrel(green,h+.229,.106,.024,0,.733);
      barrel(brass,h+.248,.078,.017,0,.917);
      for(const sign of [-1,1])slab(green,.077*sign,h+.133,0,.011,.108,.017);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('normal',new T.Int16BufferAttribute(normals.map(v=>Math.round(v*32767)),3,true));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Uint16BufferAttribute(colors.map(v=>Math.min(65535,Math.round(v*65535))),3,true));
  g.setAttribute('worksFinish',new T.Float32BufferAttribute(coat,4));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

export function verges(app,parent,mat,map){
  const {woods,land:{height},barriers}=app;
  const cast=[0,1,2].map(()=>[]);
  const rnd=rng(9307),trees=[];
  const here=new T.Vector3(),q=new T.Quaternion(),spin=new T.Quaternion(),m=new T.Matrix4();
  const unit=new T.Vector3(1,1,1);
  const sites=vergeSites;
  let rejected=0;
  for(let j=0;j<sites.length;j+=4){
    const s=sites[j]*.25,z=sites[j+1]*.25,yaw=sites[j+2]*Math.PI/128,kind=sites[j+3];
    const radius=[.166,.166,.193,2.35,5.28,.78][kind];
    // Door paths are regenerated independently from these survey pegs.
    const slot=map.items*4+j;
    if(!map.xy[slot+2]&&!map.xy[slot+3]){rejected++;continue}
    const h=height(s,z);
    if(kind<3){
      barriers.post(s,z,radius,h-.24,h+[1.03,2.84,.71][kind]);
      toXYZ(s,h,z,here);groundQuat(s,q).multiply(spin.setFromAxisAngle(Y,yaw));
      m.compose(here,q,unit);
      cast[kind].push(...m.elements);
      continue;
    }
    if(!woods||woods.forest.query(s,z,radius)>0){
      map.xy[slot+2]=map.xy[slot+3]=0;
      continue;
    }
    const species=['pear','plane','shrub'][kind-3];
    const size=kind===3?rnd(.778,.9):kind===4?rnd(.683,.785):rnd(.471,.974);
    const plant=(species,x,y,size)=>woods.plant(species,x,y,{
      h:height(x,y),size,theta:rnd(-Math.PI,Math.PI),variant:rnd()>.5?1:0,shade:rnd(.855,1.052)
    });
    plant(species,s,z,size);
    trees.push({s,z,h,species,size});
    // The mower leaves a narrow bank of seed heads around the trunks.
    const n=kind===3?4:kind===4?6:3;
    for(let i=0;i<n;i++){
      const a=yaw+(i+rnd(-.345,.345))*Math.PI*2/n;
      const d=rnd(.324,.687),x=s+d*Math.sin(a),y=z+d*Math.cos(a);
      if(streetAt(map,x,y,.49)<0)plant('grass',x,y,rnd(.384,.739));
    }
  }
  const assemblies=cast.map((data,type)=>{
    const model=casting(type);
    const mesh=new T.InstancedMesh(model,mat,data.length/16);
    mesh.name=['Path lanterns','Town lights','Survey benchmarks'][type];
    mesh.count=0;mesh.matrixAutoUpdate=false;mesh.visible=false;mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(mesh);
    return {mesh,matrices:new Float32Array(data),type};
  });
  const last=new T.Vector3(1e6,0,0);
  let tier=app.settings.tier;
  function setQuality(q){tier=q;last.x=1e6}
  function update({position:p}){
    if(last.distanceToSquared(p)<4)return;
    last.copy(p);
    const max=[156,231,305,412][tier];
    for(const {mesh,matrices:a,type} of assemblies){
      let count=0,min=Infinity;
      const maxSq=(max*(type===1?1.4:1))**2;
      const buf=mesh.instanceMatrix.array;
      for(let i=0;i<a.length;i+=16){
        const d=(a[i+12]-p.x)**2+(a[i+13]-p.y)**2+(a[i+14]-p.z)**2;
        if(d>maxSq)continue;
        buf.set(a.subarray(i,i+16),count++*16);
        if(d<min)min=d;
      }
      mesh.count=count;
      mesh.visible=count!==0;
      mesh.castShadow=min<43*43;
      if(count){
        mesh.computeBoundingSphere();
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0,count*16);
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
  }
  return {assemblies,trees,rejected,setQuality,update};
}
