// Walk from every right of way to the door, in real browser physics,
// including the tapered splice to the turning paths and the shallow steps.
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
const touch=process.argv.includes('--touch');
const {browser,page,errors}=await launch({url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2),touch,width:touch?402:1440,height:touch?855:810});
try{
 const report=await page.evaluate(()=>{
   const {lanes,residents,ways}=app.district;
   const {user,barriers,world}=app,problems=[],changes=[];
   let greatest=0,maxStep=0,visits=0,count=0,maxError=0,stumbles=[];
   for(let i=0;i<lanes.connections.length;i++){
     const {name,start,p0,p1,access}=lanes.connections[i];
     const lot=residents.addresses.find(l=>l.name===name);
     const x=lot.entry.x,s=lot.entry.frame.intrinsic(x,0,.418);
     const end=access.sample(1,0);
     const a=lot.yaw;
     for(const [n,rate] of [[1,30],[0,60]]){
       const p1=lot.step.intrinsic(0,0,access.length+(name==='Pool Road'&&!app.lido?-.002:.276));
       user.pose([p1.x,end.y,p1.z],a,-.143);
       let D=Math.hypot(p1.x-s.x,p1.z-s.z);
       let prev=end.y;
       for(let j=0;j<(D/(n?4.28:1.54)+.94)*rate;j++){
         user.tick(1/rate,{x:0,z:-1,run:!!n},world);
         const {p}=user;
         if(Math.abs(prev-p.y)>maxStep){
           maxStep=Math.abs(prev-p.y);changes.push([name,maxStep,p.x,p.z,prev,p.y]);
         }
         prev=p.y;
       }
       const q=lot.entry.frame.intrinsic(x,0,.29);
       const error=Math.hypot(user.p.x-q.x,user.p.z-q.z);
       greatest=Math.max(greatest,error);
       if(error>.061)problems.push([name,rate,error,user.p.toArray(),q.toArray()]);
       visits++;
     }
   }
   const junctions=[];
   for(const [i,strip] of ways.patches.entries()){
     const steps=Math.max(4,Math.ceil(strip.length/.098));
     let moved=0;
     for(let j=0;j<=steps;j++){
       const t=j/steps;
       for(const u of [-.8,-.39,0,.39,.8]){
         const pt=strip.sample(t,u);const {x,y,z}=pt;
         const actual=app.ward.access.floor(x,z,y)?.h;
         if(!Number.isFinite(actual))problems.push([strip.title,i,'no support',x,z]);
         const error=Math.abs(y-actual);
         if(error>.0013)junctions.push([i,strip.title,x,z,y,actual]);
         maxError=Math.max(maxError,error);
         if(u===0){
           const q={x,y,z};
           barriers.resolve(q,world.obstacles(q));
           moved=Math.max(moved,Math.hypot(q.x-x,q.z-z));
         }
         count++;
       }
     }
     if(moved>.018)stumbles.push([i,strip.title,moved]);
   }
   return {visits,count,maxError,maxStep,changes:changes.slice(-3),greatest,problems:problems.slice(-7),stumbles,junctions:junctions.slice(-5),assets:app.depot.failures};
 });
 console.log(JSON.stringify(report,null,1));
 assert.deepEqual(report.assets,[]);assert.deepEqual(errors,[]);
 assert.equal(report.visits,72);
 assert.equal(report.problems.length,0,'unreachable threshold');
 assert.equal(report.junctions.length,0,'height mismatch');
 assert.ok(report.maxStep<.022,'rise per step');
}finally{await browser.close()}

