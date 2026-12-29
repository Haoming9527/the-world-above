import * as T from 'three';
import {add,group,cyl,peg,wire,ring} from '../base/form.js';
import {rng,TAU} from '../base/space.js';
import {box,turn,both,H,dye,paint,print,wood,timber,grid,registerUV} from './common.js';

export function pineCase(g,p,pos,yaw,w,d,h,stock=-1){
  const o=group(g,'Return crate',pos,yaw);
  wood(o,p,0xe6ccae,[0,.009,0],[w,.018,d],.002);
  for(const s of both){
    for(const t of both)wood(o,p,0xead9bc,[s*(w/2-.025),h*.5+.009,t*(d/2-.025)],
      [.026,h-.018,.026],0,{v:s*.27+t*.31});
    for(let j=0;j<3;j++){
      const h0=(h-.039)/3,y=.025+h0/2+(h0+.007)*j;
      box(o,p.light,[0,y,s*(d/2-.006)],[w,h0,.012],0,{...timber,v:d+j*.2,u:.246*s});
      box(o,p.oak,[s*(w/2-.006),y,0],[.012,h0,d-.024],0,{swap:'z',v:h+j*.22,u:.147*s});
      for(const t of both)add(o,new T.CircleGeometry(.0026,7),p.oil,
        [t*(w/2-.024),y,s*(d/2+.0002)],[0,s>0?0:Math.PI,0]);
    }
  }
  if(stock>=0)print(o,p,'box'+stock,[0,h*.5+.009,d/2+.00028],[.105,.039]);
  return o;
}

export function potStack(g,p,pos,size=1,n=1,soil=false){
  const o=group(g,'Washed pots',pos);o.scale.setScalar(size);
  for(let j=0;j<n;j++){
    const profile=[
      [.003,0],[.042,0],[.044,.003],[.061,.093],[.065,.095],[.067,.118],[.065,.121],
      [.058,.121],[.056,.116],[.037,.013],[.003,.013]
    ];
    const last=j+1===n;
    if(!last)profile.splice(8,3);
    const pot=turn(o,p.claypot,[0,.039*j,0],profile,last?20:15);
    const uv=pot.geometry.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)/(.067*TAU),[.02,.02,.038,.671,.694,.753,.779,.81,.84,.96,.978][k%profile.length]);
    pot.rotation.y=1.523+j*1.419;
    dye(pot,(x,y,z,i)=>newColor(i%profile.length,j,x,z));
  }
  if(soil){
    const earth=cyl(o,p.compost,[0,.102+.039*(n-1),0],.054,.006,16);
    const {uv,position:q}=earth.geometry.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,q.getX(i)*2.4,q.getZ(i)*2.4);
  }
  return o;
}
function newColor(n,j,x,z){
  const salt=Math.sin(57*x+4*j)+Math.cos(84*z-j);
  if(n===3&&salt>-.1||n===6)return 0xffecc8;
  if(n<3)return j%2?0xc7b4a8:0xefbd9e;
  return salt>.8?0xffdfb8:j%2?0xefceb6:0xdfad99;
}

export function bottle(g,p,pos,size=1,c=0x395a40){
  const o=group(g,'Seed bottle',pos);o.scale.setScalar(size);
  dye(turn(o,p.enamelware,[0,0,0],[[0,0],[.038,0],[.041,.006],[.041,.106],
    [.039,.12],[.029,.132],[.019,.136],[.018,.159],[.021,.162],[.021,.171],[.014,.172]],15),c);
  cyl(o,p.fumed,[0,.178,0],.0154,.012,10,.0183);
  return o;
}

export function cup(g,p,pos,c=0xe8dfcd){
  const o=group(g,'Enamel cup',pos,.168);
  dye(turn(o,p.enamelware,[0,0,0],[[0,0],[.036,0],[.039,.006],[.045,.091],[.042,.091],
    [.036,.009],[0,.009]],25),c);
  dye(turn(o,p.enamelware,[0,0,0],[[.044,.089],[.046,.09],[.046,.093],[.041,.093],[.041,.091]],
    26),0x263942);
  dye(wire(o,p.enamelware,[[.042,.078,0],[.069,.077,0],[.072,.047,0],[.061,.027,0],[.039,.023,0]],
    .0048,7,13),c);
  dye(cyl(o,p.enamelware,[0,.068,0],.0402,.001,24),0x442313);
  return o;
}

export function stems(g,p,pos,key,seed,size=1,n=14){
  const o=group(g,'Tied nursery stock',pos);o.scale.setScalar(size);
  const rand=rng(seed);
  dye(turn(o,p.enamelware,[0,0,0],[[0,0],[.077,0],[.081,.006],[.092,.18],
    [.082,.18],[.074,.147],[0,.147]],23),key%2?0xa3b4a6:0xeee1c4);
  dye(turn(o,p.enamelware,[0,0,0],[[.091,.171],[.094,.173],[.094,.181],
    [.091,.183],[.081,.183],[.081,.18]],24),0x293b3d);
  cyl(o,p.oil,[0,.15,0],.074,.004,19);
  for(let i=0;i<n;i++){
    const a=TAU*i/n,w=rand(.022,.066),f=i===0?.58:rand(.387,.649);
    const x=Math.sin(a),z=Math.cos(a);
    const e=rand(.070,.152),ux=x*e,uz=z*e;
    const color=rand()>.42?0xfed8b6:0xbf8e74;
    dye(peg(o,p.bark,[x*w,.151,z*w],[ux,f,uz],.0052,7,.00328),color);
    for(let j=0;j<3;j++){
      const t=rand(.22,.91),b=(i+j)*2.419,d=i%4===0&&j===1?.049:.006;
      const bx=x*(w+(e-w)*t),by=.151+(f-.151)*t,bz=z*(w+(e-w)*t);
      dye(peg(o,p.paint,[bx,by,bz],[bx+Math.sin(b)*d,by+d*1.361,bz+Math.cos(b)*d],.0021,5,.00061),
        d>.03?0x604732:0x874e26);
    }
    if(i===0){
      const tag=group(o,'Hanging scion label',[.016,.352,(e+w)/2+.026],-.136);tag.rotation.z=-.316;
      paint(tag,p,0xdfd2b8,[0,0,0],[.131,.05,.0011]);
      print(tag,p,'slip'+key,[0,0,.0006],[.131,.05]);
      dye(wire(o,p.paint,[[0,.435,w+(e-w)*.663],[-.009,.415,(e+w)/2+.032],[0,.369,(e+w)/2+.028]],
        .00121,5,7),0xcdad83);
    }
  }
  grid(o,p.paper,6,1,(u,t)=>{
    const a=(u-.5)*1.066,y=.078+.033*t,r=.08145+(y-.006)*.011/.174;
    return [Math.sin(a)*r,y,Math.cos(a)*r,...registerUV('slip'+key,u,t)];
  },'Gummed crock label');
  return o;
}

export function brassLabel(g,p,pos,key,w=.097,h=.035){
  const [x,y,z]=pos;
  box(g,p.bronze,[x,y,z+.0015],[w+.009,h+.009,.004]);
  print(g,p,key,[x,y,z+.00391],[w,h]);
}
