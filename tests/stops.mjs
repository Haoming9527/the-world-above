import {launch} from './browser.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=2';
const {browser,page,errors}=await launch({url,width:1072,height:603});
try{
 const data=await page.evaluate(()=>{
   const {stations,barriers,world,user,land,actions}=app;
   const {p}=user,v=p.clone(),foot=p.clone();
   const failed=[],numbers={n:0,high:0};
   const alerts=new Set();
   const record=(id,msg,data=[])=>{
     const k=id+' '+msg;
     if(alerts.has(k))return;
     failed.push([k,...data]);alerts.add(k);
   };
   const n=(p)=>p.toArray().map(x=>Math.round(x*1e3)/1e3);
   const patch=(st,id,x,t,y,check=true,level=0)=>{
     const p=st.bearing(x,t);
     const h=world.surface(p.x,p.z,y+.038);
     const f=foot.set(p.x,h,p.z);
     numbers.n++;
     if(Math.abs(h-y)>.06){
       record(id,'support',[x,t,n(f),y]);return;
     }
     if(!check)return;
     v.copy(f);barriers.resolve(v,world.obstacles?.(f));
     if(v.distanceTo(f)>.004)record(id,'barrier',[x,t,n(f),n(v)]);
   };
   const traverse=(id,path)=>{
     const [x,h,z]=path[0];
     user.pose([x,h,z],0,0);
     for(let i=1;i<path.length;i++){
       const [tx,tip,tz]=path[i],l=Math.max(1,Math.ceil(Math.hypot(tx-p.x,tz-p.z)/.046));
       const dx=(tx-p.x)/l,dz=(tz-p.z)/l;
       for(let j=0;j<l;j++){
         const sx=p.x,sy=p.y,sz=p.z;
         p.x+=dx;p.z+=dz;
         v.copy(p);barriers.resolve(p,world.obstacles?.(p));
         numbers.n++;
         if(v.distanceTo(p)>.007){
           record(id,'roadblock',[i,n(v),n(p)]);return;
         }
         if(!world.support(p,sx,sy,sz)){
           record(id,'step',[i,n(p),world.surface(p.x,p.z,p.y+1.8)]);return;
         }
       }
     }
   };
   let k=0;
   for(const st of stations.list){
     const body=stations.ensure(st);
     for(const pl of body.platforms){
       const {id,side,elevator}=pl;
       const {floor,well}=elevator;
       k++;
       const t=st.shaft;
       for(const portal of body.ports){
         for(let s=4.21;s<6.749;s+=.073)patch(st,id,side*s,portal.t,st.H);
       }
       for(let u=-st.half+.51;u<st.half-.505;u+=.064)
         patch(st,id,side*5.767,u,st.H);
       for(let u=5.986;u<st.mouth-.319;u+=.056)patch(st,id,side*u,t,st.H);
       const pos=st.bearing(side*(st.mouth-1.656),t);
       user.pose([pos.x,floor,pos.z],st.angle+side*Math.PI/2+Math.PI,-.084);
       const station=actions.gaze();
       if(!station?.id.includes(id+'-call-0'))record(id,'call',[station?.id]);
       for(let u=0;u<=1;u++){
         const Y=u?st.H:floor;
         well.motor.reset(u,true);
         const a=elevator.frame.point(0,Y,-1.454);
         const path=[];
         for(let r=-1.483;r<1.97;r+=.057){
           const q=elevator.frame.intrinsic(0,Y,r);
           path.push([q.x,Y,q.z]);
         }
         traverse(id+' opening '+u,path);
         if(!well.aboard())record(id,'boarding',[u,n(p)]);
         traverse(id+' door exit '+u,path.reverse());
       }
       well.motor.reset(0);
     }
   }
   const outer=stations.get('express-east'),inner=stations.get('rim-east');
   const from=(st,x,t)=>{
     const q=st.bearing(x,t);
     return [q.x,world.surface(q.x,q.z,st.H-2),q.z];
   };
   const path=[from(inner,-6.692,17.7),from(inner,-2.498,20.706),from(inner,-2.498,35.993),
     [490.267,3.75,-11.603],[497.201,3.75,-12.575],
     from(outer,-13.22,-2.89),from(outer,-6.568,-2.895),from(outer,-6.52,0)];
   traverse('Interchange east',path);
   traverse('Interchange west',path.reverse());
   return {k,failed,numbers,path};
 });
 console.log(JSON.stringify(data));
 if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(data,null,1));
 assert.equal(data.failed.length,0);assert.deepEqual(errors,[]);
}finally{await browser.close()}

