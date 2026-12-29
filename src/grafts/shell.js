import {group,cyl,peg,wire} from '../base/form.js';
import {rng} from '../base/space.js';
import {box,turn,both,H,dye,paint,slip,timber} from './common.js';

export function timberHall(root,p){
  const g=group(root,'East pump house • Grafting Room');
  const rand=rng(3382);
  box(g,p.plaster,[0,1.923,-5.238],[5.998,3.846,.124]);
  box(g,p.soffit,[0,3.971,-2.679],[5.998,.25,5.242],0,{name:'Lintel slab'});
  for(const s of both){
    box(g,p.plaster,[s*2.9485,1.923,-2.617],[.101,3.846,5.118]);
    box(g,p.limestone,[s*2.723,1.923,-.178],[.350,3.846,.24],.003);
    box(g,p.cinder,[s*2.718,.106,-.183],[.360,.212,.25],.003);
    box(g,p.green,[s*2.885,.62,-2.737],[.026,1.24,4.878]);
    box(g,p.cinder,[s*2.86,.071,-2.74],[.034,.142,4.866],.003);
    box(g,p.fumed,[s*2.86,1.259,-2.737],[.067,.038,4.878],.003,{swap:'z'});
    box(g,p.oil,[s*2.856,1.223,-2.737],[.042,.022,4.878],.002);
  }
  // The paving extends under the timber stands. The white mortar is
  // recessed two millimetres. Wall piers straddle the perimeter course.
  box(g,p.cinder,[0,-.037,-2.617],[5.796,.070,5.118]);
  const w=5.796/12,d=5.118/15;
  for(let j=0;j<15;j++){
    const count=j%2?13:12,z=-.058-d*(j+.5);
    for(let i=0;i<count;i++){
      const cut=count===13&&(i===0||i===12);
      const width=w*(cut?.5:1);
      const x=cut?Math.sign(i-6)*(2.898-width*.5):w*(i-(count-1)*.5);
      const border=j===1||j===13||Math.abs(x)>2.57;
      const col=border?0x9b988e:[0xeae2d5,0xeadfcd,0xf2ebde,0xe7e0d5,0xeddfcb][Math.floor(rand(0,5))];
      dye(box(g,p.quarry,[x,-.0085,z],[width-.0035,.017,d-.0035],0,
        {u:rand(-1,1),v:rand(-1,1),name:'Quarry course'}),col);
    }
  }
  for(const s of both)box(g,p.dark,[s*2.877,3.824,-2.738],[.042,.044,4.878],0,{swap:'z'});
  box(g,p.dark,[0,3.824,-5.154],[5.708,.044,.044],0,timber);
  const beamZ=[-.492,-2.354,-4.206];
  for(let i=0;i<3;i++){
    const z=beamZ[i];
    box(g,p.fumed,[0,3.706,z],[5.796,.280,.237],.006,{...timber,u:.46*i,v:.71*i});
    for(const s of both){
      box(g,p.fumed,[2.797*s,3.108,z],[.202,.916,.212],.005,{u:.651*i,v:.341*s});
      box(g,p.dark,[2.78*s,2.678,z],[.236,.058,.251],.003);
      box(g,p.fumed,[2.434*s,3.304,z],[.139,.944,.143],.004,{rot:[0,0,s*Math.PI/4],v:i*.57});
      for(const a of both)for(const [x,y] of [[2.781,2.845],[2.117,3.675]]){
        const f=y>3.5?.121:.108;
        cyl(g,p.oil,[x*s,y,z+a*f],.034,.01,14,.034,[H,0,0]);
        cyl(g,p.metal,[x*s,y,z+a*(f+.011)],.022,.022,6,.022,[H,0,0]);
      }
    }
  }
  for(let i=0;i<10;i++){
    const x=(i-4.5)*.561;
    for(const z of [-1.423,-3.28]){
      box(g,p.fumed,[x,3.788,z],[.062,.116,1.62],.003,{swap:'z',v:i*.39});
    }
  }
  // The two lighting circuits are carried visibly along the beam.
  for(const i of [-1,1]){
    peg(g,p.bronze,[i*2.898,3.637,-2.484],[i*.612,3.637,-2.484],.011,12);
    for(const x of [.89,1.719,2.536]){
      box(g,p.oil,[i*x,3.637,-2.48],[.03,.039,.047],.004);
    }
    wire(g,p.bronze,[[i*.618,3.637,-2.484],[i*.575,3.632,-2.484],
      [i*.556,3.573,-2.483],[i*.556,3.536,-2.454],[i*.556,3.536,-2.36]],.0108,9,10);
    pendant(g,p,i*.556,-2.354);
  }
  for(const x of [-1.04,1.04]){
    box(g,p.metal,[x,3.266,-4.835],[.04,.042,.682]);
    box(g,p.metal,[x,3.394,-5.144],[.04,.225,.064]);
    box(g,p.oil,[x,3.382,-4.941],[.026,.438,.028],0,{rot:[-1.021,0,0]});
  }
  box(g,p.dark,[0,3.246,-4.608],[2.547,.074,.172],.005,timber);
  box(g,p.bronze,[0,3.216,-4.52],[2.549,.011,.012],.002);
  box(g,p.grow,[0,3.204,-4.605],[2.439,.01,.147],.004);
}

function pendant(parent,p,x,z){
  const g=group(parent,'Milk glass • bench light',[x,2.309,z]);
  cyl(g,p.metal,[0,1.238,0],.062,.038,18,.071);
  cyl(g,p.bronze,[0,1.214,0],.041,.01,20);
  cyl(g,p.seal,[0,.772,0],.0047,.881,9);
  cyl(g,p.metal,[0,.305,0],.03,.074,18,.019);
  cyl(g,p.bronze,[0,.271,0],.041,.021,22);
  const profile=[[.204,.051],[.209,.055],[.208,.061],[.152,.128],[.114,.169],
    [.093,.206],[.083,.249],[.075,.257],[.045,.263],[.024,.265],[.024,.258],
    [.072,.251],[.079,.245],[.088,.203],[.109,.165],[.199,.055],[.204,.051]];
  const shade=turn(g,p.enamelware,[0,0,0],profile,44);
  const attr=shade.geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
    const n=i%profile.length;
    if(n<3||n>6)continue;
    const r=Math.floor(i/profile.length)%2?.994:1;
    attr.setXYZ(i,attr.getX(i)*r,attr.getY(i),attr.getZ(i)*r);
  }
  shade.geometry.computeVertexNormals();
  dye(shade,(x,y,z,i)=>i%profile.length>9?0xf8e8cc:0x254d43);
  turn(g,p.bronze,[0,0,0],[[.201,.048],[.209,.049],[.210,.053],[.209,.056],[.206,.057]],38);
  turn(g,p.enamel,[0,0,0],[[.18,.052],[.202,.052],[.206,.057]],36);
  turn(g,p.opal,[0,0,0],[[0,0],[.076,.003],[.121,.013],[.163,.034],[.182,.052],[.185,.078]],36);
}
