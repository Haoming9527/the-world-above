import * as T from 'three';
import {groundQuat,Y,toXYZ} from '../../../base/space.js';
import {plaque,flower,label,paint,line} from '../../../quay/wayfinding.js';

// Adjacent to 1022–1024. Column doors face the step-off side of the
// maintenance walk. Only the concrete plinth continues into the soil.
export const stations=[
  [110.53,-3.89,2.081,1.68,3.744,'1022','Feeder'],
  [143.305,-3.37,2.669,1.923,3.764,'1023','Return'],
  [181.98,-3.37,1.443,1.39,3.658,'1024','Control']
];
const seal=0x222b28,bronze=0xc6975d,iron=0x31463f;
const enamel=[0x60766a,0x446e66,0x826e58];

function address(app,parent,r,t,q,h,name,role){
  const p=r.shz(t,q);
  const at=r.shz(t+.1,q);
  const q0=groundQuat(p.s);
  q0.multiply(new T.Quaternion().setFromAxisAngle(Y,-Math.atan2(at.z-p.z,at.s-p.s)));
  const frame=new T.LOD();
  frame.name='Express · '+name;
  toXYZ(p.s,h,p.z,frame.position);
  frame.quaternion.copy(q0);
  const root=new T.Group();
  plaque(root,app.quay.m,[0,0,0],[.426,.159],(ctx,w,h)=>{
    ctx.fillStyle=paint.ivory;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=paint.express;ctx.fillRect(0,0,w*.244,h);
    flower(ctx,w*.123,h*.51,h*.384,paint.ivory);
    label(ctx,'EX '+name,w*.309,h*.488,h*.341,paint.ink,'left',720);
    line(ctx,paint.brass,h*.014,w*.306,h*.584,w*.932,h*.584);
    label(ctx,'Traction   /   '+role,w*.311,h*.824,h*.164,paint.ink);
  },0,{plate:null,thick:.001,radius:0,resolution:384});
  frame.addLevel(root,0);frame.addLevel(new T.Group(),74,.09);
  parent.add(frame);
}

export function enclosures(app,parent,b,r,m,cap){
  for(let i=0;i<stations.length;i++){
    const [t,q,w,H,h,name,role]=stations[i];
    const datum=r.shz(t,q).h;
    const axis={
      point(x,z,y,p){return r.point(t+x,q+z,h-datum+y,p)}
    };
    b.r=axis;
    function box(mat,tone,x,y,z,width,rise,depth){
      const a=x-.5*width,d=x+.5*width;
      const f=z+.5*depth,k=z-.5*depth;
      const j=y+rise;
      b.section(mat,[a,d],[
        [k,y,y,.723],[k,j,j,.884],[f,j,j+depth],[f,y,y,.748],[k,y,y-depth,.653]
      ],tone);
      cap(b,axis,mat,a,k,f,true,y,j,tone);
      cap(b,axis,mat,d,k,f,false,y,j,tone);
    }
    const stone=(...params)=>box(m.stone,...params);
    const panel=(...params)=>box(m.iron,...params);
    const slab=w+.28;
    stone(0xbcb5a5,0,-.248,.238,slab,.245,1.63);
    stone(0xe2d9c7,0,-.041,.238,slab,.041,1.634);
    stone(0x9d9783,0,.0,0,w+.102,.12,.815);
    panel(iron,0,.121,0,w+.036,.078,.776);
    panel(iron,0,.193,-.023,w,H-.263,.68);
    panel(seal,0,.201,.312,w-.014,H-.293,.038);
    panel(seal,0,H-.096,0,w+.035,.091,.749);
    panel(enamel[i],0,H-.041,.018,w+.102,.079,.816);
    const count=i===1?3:2;
    const pitch=(w-.087)/count;
    const height=H-.353;
    for(let j=0;j<count;j++){
      const x=((j+.5)/count-.5)*(w-.087),side=j%2?-1:1;
      panel(enamel[i],x,.218,.337,pitch-.027,height,.061);
      const edge=x+side*(pitch*.5-.073);
      for(const low of [.29,H-.291]){
        panel(iron,x-side*(pitch*.5-.023),low,.369,.049,.106,.03);
        panel(bronze,x-side*(pitch*.5-.022),low+.015,.383,.031,.076,.038);
      }
      panel(seal,edge,.241+height*.39,.371,.054,.225,.022);
      panel(bronze,edge,.264+height*.39,.393,.027,.162,.03);
      const grille=pitch*.681;
      panel(seal,x,.344,.368,grille,.246,.014);
      for(let k=0;k<7;k++)panel(iron,x,.359+k*.033,.386,grille+.016,.016,.034);
      if(j!==0)continue;
      panel(iron,x,H-.481,.369,.448,.18,.019);
      address(app,parent,r,t+x,q+.384,h+H-.391,name,role);
    }
  }
  b.r=r;
}

export function cabinetFootings(app,r,exclude){
  for(const [t,q,w,H,h] of stations){
    const centre=r.shz(t,q);
    const next=r.shz(t+.5,q);
    const angle=-Math.atan2(next.z-centre.z,next.s-centre.s);
    const slab=r.shz(t,q+.238);
    app.barriers.box(centre.s,centre.z,w+.158,.823,h-.294,h+H+.047,angle);
    exclude.push({s:slab.s,z:slab.z,width:w+.28,depth:1.634,angle,pad:.096});
    const c=Math.cos(angle),s=Math.sin(angle);
    const radius=.5*(w+.28)+1;
    app.ward.access.register(slab.s-radius,slab.s+radius,slab.z-radius,slab.z+radius,
      (x,z)=>{
        const ds=x-slab.s,dz=z-slab.z;
        if(Math.abs(ds*c-dz*s)>.5*(w+.28)||Math.abs(dz*c+ds*s)>.817)return -Infinity;
        return h;
      },'Viaduct walk','concrete',2);
  }
}
