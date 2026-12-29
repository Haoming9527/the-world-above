import * as T from 'three';
import {group,turn,cyl,material,peg,ball,wire} from '../base/form.js';
import {rng,TAU} from '../base/space.js';
import {glaze,grid,tint} from './fabrication.js';

// A small cut spray matching the pressed blossom in the April journal.
// Short stalks divide at a single node. Petals cup around dark anthers.
export function blossom(shelf,m){
  const g=group(shelf,'Bloom sample 38',[.226,0,.089]);
  const vase=group(g,'Glazed bud vase');
  const pot=turn(vase,m.celadon,[0,0,0],[
    [.0001,.004],[.038,.004],[.040,0],[.046,0],[.047,.004],[.047,.011],
    [.056,.024],[.0645,.039],[.069,.054],[.0712,.067],[.072,.079],[.071,.096],[.0692,.107],[.066,.119],[.0601,.133],[.052,.147],
    [.036,.167],[.029,.181],[.0268,.191],[.026,.202],[.0265,.217],
    [.029,.223],[.028,.226],[.025,.227],[.022,.225],[.0215,.22],[.0205,.203],
    [.024,.178],[.031,.161],[.048,.141],[.063,.109],[.065,.079],
    [.059,.045],[.046,.018],[.032,.013],[.0001,.013]
  ],42);
  glaze(pot,7.16);
  for(const y of [.197,.203]){
    const r=y===.197?.0269:.0261;
    turn(vase,m.shade,[0,y,0],[[r+.00015,-.001],[r+.0005,-.0007],[r+.00042,.00071],[r-.00043,.001]],42);
  }
  // A heavy ceramic pin holder seats the stem against the bottom.
  cyl(vase,m.oil,[0,.022,0],.029,.018,16);
  const b=group(g,'Sample cutting');
  const rand=rng(38119);
  const petal=material(0xffffff,.76,0,{vertexColors:true,side:T.DoubleSide});
  petal.name='Pear flower and shoots';
  function twig(from,to,r,taper=.76){return peg(b,m.bark,from,to,r,9,r*taper)}
  function spray(points,n,r0,r1){
    const points3=points.map(p=>new T.Vector3(...p));
    const curve=new T.CatmullRomCurve3(points3);
    const fr=curve.computeFrenetFrames(n,false);
    const joint=grid(b,m.bark,8,n,(s,t)=>{
      const j=Math.round(t*n),dir=fr.normals[j].clone().multiplyScalar(Math.cos(s*TAU));
      dir.addScaledVector(fr.binormals[j],Math.sin(s*TAU));
      const radius=(r0+(r1-r0)*t)*(1+.041*Math.sin(j*7.41));
      return curve.getPointAt(t).addScaledVector(dir,radius).toArray();
    },(s,t)=>[s*TAU*r0,t*curve.getLength()],'Year-old wood');
    const normals=joint.geometry.attributes.normal;
    for(let j=0;j<=n;j++){
      const l=j*9,r=l+8;
      const p=new T.Vector3().fromBufferAttribute(normals,l);
      p.add(new T.Vector3().fromBufferAttribute(normals,r)).normalize();
      normals.setXYZ(l,p.x,p.y,p.z);normals.setXYZ(r,p.x,p.y,p.z);
    }
  }
  const path=[[-.009,.024,-.003],[.007,.185,.008],[.014,.266,.009],[.048,.318,.007],[.044,.352,.013],[.117,.425,.015],[.125,.455,.021]];
  spray(path,28,.0056,.0012);
  const fork=[-.076,.338,.013],bud=[-.12,.384,.016],tip=[-.157,.392,.024];
  spray([path[2],[-.015,.287,.003],fork,bud,tip],16,.0037,.00088);
  ball(b,m.bark,path.at(-1),[.0022,.0036,.0021],7);
  ball(b,m.bark,tip,[.0028,.0018,.0018],6);
  twig(path[3],[.083,.344,.005],.0021,.45);
  twig(path[5],[.152,.437,.009],.00164,.52);
  function leaf(point,theta,roll,L,base){
    const h=group(b,'Young leaf',point);h.rotation.set(roll,0,theta,'ZXY');
    tint(peg(h,petal,[0,0,0],[0,.014,0],.0007,5),0x73803c);
    const w=L*.24;
    const p=grid(h,petal,6,9,(u,t)=>{
      const a=2*u-1;
      return [w*(.014+Math.pow(Math.sin(Math.PI*t),.87))*a+.029*L*Math.sin(TAU*t),t*L+.012,
        L*(.156*Math.sin(Math.PI*t)-.205*t+.082*Math.abs(a)*Math.sin(Math.PI*t)+.032*a*t)];
    });
    tint(p,base);
    const col=p.geometry.attributes.color;
    for(let j=0;j<col.count;j++){
      const k=(j%7===3?1.31:(j%7>3?.85:1))*rand(.83,1.11);
      col.setXYZ(j,col.getX(j)*k,col.getY(j)*k,col.getZ(j)*k);
    }
  }
  function bloom(parent,i,open){
    const theta=i*2.49+1.18,dir=[Math.cos(theta),rand(-.38,.89),Math.sin(theta)];
    const pos=dir.map((v,k)=>v*(k===1?.027:.022));
    const stem=tint(peg(parent,petal,[0,0,0],pos,.00083,6,.00061),0x758247);
    const fl=group(parent,'Calyx',pos);
    fl.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...dir).normalize());
    tint(ball(fl,petal,[0,0,0],[.0036,.0036,.0046],6),0x82943c);
    if(!open){
      tint(ball(fl,petal,[0,0,.0047],[.00415,.00415,.0051],7),0xfff3e1);
      return;
    }
    for(let j=0;j<5;j++){
      const f=group(fl,'Petal');
      f.rotation.z=j*TAU/5+rand(-.048,.074);
      const k=rand(.71,1.0);
      const p=grid(f,petal,4,4,(u,v)=>{
        const t=2*u-1,w=.008*(.11+Math.pow(Math.sin(Math.PI*v*.87),.65));
        return [w*t*k,(.002+.013*v-.003*t*t*v)*k,.002+(.0065*v*v+.0013*Math.abs(t)*v)*k];
      });
      tint(p,[0xe7dacb,0xeee7e0,0xf4e6d8,0xf6eee5,0xe7d8d7][j]);
    }
    for(let j=0;j<7;j++){
      const x=.0042*Math.sin(j*2.44),y=.0042*Math.cos(j*2.44);
      tint(peg(fl,petal,[0,0,.003],[x,y,.008],.00027,4),0xe9cf7e);
      tint(peg(fl,petal,[x,y,.0075],[x,y,.0087],.00069,4),j%3?0x7c3631:0x352e29);
    }
  }
  const clusters=[path[5],fork,path[3]];
  for(const [i,v] of clusters.entries()){
    const c=group(b,'Corymb',v,[-.63,.17,.814][i]);
    for(let j=0;j<3;j++)bloom(c,j,(i+j)%2===0);
  }
  leaf(path[4],.51,.745,.072,0x797a34);
  leaf(path[3],-1.644,-.56,.061,0x6e8036);
  leaf(path[6],-.88,.12,.053,0x69712d);
  leaf(fork,1.845,-.37,.075,0x748736);
  leaf(tip,.39,.31,.052,0x8d9136);
  leaf(path[2],1.613,.478,.049,0x5d7637);
  leaf(bud,1.11,-.37,.049,0x95a13a);
  leaf(path[5],.16,.42,.036,0x7c8e3f);
  leaf(path[4],-1.21,.827,.057,0x607235);
  leaf(fork,.379,-.18,.071,0x80953a);
}
