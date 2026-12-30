// Exercise the installed walking surfaces, furniture and release marks
// with the same collision resolver used by keyboard and touch controls.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {launch} from './browser.mjs';
import {R} from '../src/base/space.js';

export function inspectCourt(page){
  return page.evaluate(R=>{
    const {user,world,ward,district,actions,camera,barriers}=app;
    const frame=ward.access.floor;
    // Intersect actual renderer triangles with the radial line through
    // each survey mark. This catches missing faces and smoothing at a
    // joint even where the CPU floor record is continuous.
    const faces=[];
    for(const part of district.ways.root.children){
      const {index,attributes}=part.geometry;
      const position=attributes.position;
      const vertices=[];
      for(let i=0;i<position.count;i++){
        const p=user.p.clone().fromBufferAttribute(position,i).applyMatrix4(part.matrixWorld);
        if(p.x>=-85&&p.x< -7&&p.z>=59&&p.z<121)vertices[i]=p;
      }
      for(let i=0;i<index.count;i+=3){
        const a=vertices[index.getX(i)],b=vertices[index.getX(i+1)],c=vertices[index.getX(i+2)];
        if(!a||!b||!c)continue;
        faces.push({a,b,c,lo:Math.min(a.x,b.x,c.x)-.052,hi:Math.max(a.x,b.x,c.x)+.052,
          south:Math.min(a.z,b.z,c.z),north:Math.max(a.z,b.z,c.z)});
      }
    }
    let samples=0,peakDelta=0,peakStep=0,total=0;
    const errors=[];
    function check(x,z,h){
      const cosine=Math.cos(x/R),sine=Math.sin(x/R);
      const u=p=>p.x*cosine+(p.y-R)*sine;
      const y=p=>R+(p.y-R)*cosine-p.x*sine;
      let top=-Infinity;
      for(const {a,b,c,lo,hi,south,north} of faces){
        if(x<lo||x>hi||z<south||z>north)continue;
        const ax=u(a),bx=u(b)-ax,cx=u(c)-ax,bz=b.z-a.z,cz=c.z-a.z,d=bx*cz-bz*cx;
        if(Math.abs(d)<1e-13)continue;
        const ub=(-ax*cz-(z-a.z)*cx)/d,uc=(bx*(z-a.z)+ax*bz)/d;
        if(ub< -1e-8||uc< -1e-8||ub+uc>1.00000001)continue;
        top=Math.max(top,(1-ub-uc)*y(a)+ub*y(b)+uc*y(c));
      }
      const floor=frame(x,z,h)?.h,error=Math.max(Math.abs(h-top),Math.abs(h-floor));
      if(!(error<.00126)){
        if(errors.length<10)errors.push({x,z,h,top,floor});
      }
      peakDelta=Math.max(peakDelta,error);
      samples++;
    }
    for(const strip of district.ways.patches){
      if(!['Pear Court','South Steps','Chestnut','Another Spring'].includes(strip.title))continue;
      const n=Math.ceil(strip.length/.331);
      for(let j=0;j<n;j++)for(const side of [-.946,-.37,0,.37,.946]){
        const {x,y,z}=strip.sample((j+.557)/n,side);
        check(x,z,y);
      }
    }
    const door=district.lanes.connections.find(l=>l.name==='South Steps');
    for(let i=0;i<=36;i++){
      const {x,z}=door.access.sample(1,i/18-1);
      check(x+.049,z,door.support.grade(x+.049,z));
    }
    // Leave the foot at the end of each leg. Heading changes keep
    // velocity, so cuts across the corners test the finite pavement.
    const routes=[
      [[-31.361,65.6],[-31.361,74.18],[-39.429,74.18],[-39.429,79.785],[-38.591,82.247],
        [-38.591,86.307],[-35.616,89.218],[-35.616,97.227],[-34.501,97.227],[-34.501,110.842],
        [-13.852,110.842],[-13.852,74.18],[-40.57,74.18],[-76.93,75.183],[-76.93,97.227],[-35.616,97.227]],
      [[-69.49,97.227],[-69.49,107.417],[-39.761,107.417],[-38.971,97.227],[-69.49,97.227]],
      [[-47.671,107.417],[-47.671,105.762]]
    ];
    const arrivals=[];
    for(const [run,rate] of [[false,60],[true,30]])for(const [start,...rest] of routes){
      const [sx,sz]=start;
      user.pose([sx,frame(sx,sz,.08).h,sz],0,-.14);
      for(const [x,z] of rest){
        let error;
        for(let i=0;i<36*rate;i++){
          const p=user.p;
          error=Math.hypot(p.x-x,p.z-z);
          if(error<(run?.156:.031))break;
          user.yaw=Math.atan2(p.x-x,p.z-z);
          const y=p.y;
          user.tick(1/rate,{x:0,z:-1,run},world);
          total+=user.distance;
          peakStep=Math.max(peakStep,Math.abs(p.y-y));
          if(!frame(p.x,p.z,p.y)&&errors.length<10)errors.push(['lost deck',p.x,p.z]);
        }
        if(error>.156)errors.push(['blocked',x,z,error,user.p.toArray()]);
        arrivals.push(error);
      }
    }
    const use=[];
    for(const [id,x,z] of [['pear-seat-0',-39.401,84.666],['pear-seat-1',-39.401,83.726],['pear-tap',-47.671,105.762]]){
      const target=actions.all.get(id),h=frame(x,z,.08).h;
      user.pose([x,h,z],0,0);
      const q=user.p.clone();barriers.resolve(q,world.obstacles(q));
      if(q.distanceTo(user.p)>.001)errors.push(['blocked approach',id,q.toArray()]);
      const v=target.point.clone().sub(camera.position);
      user.yaw=Math.atan2(-v.x,-v.z);user.pitch=Math.atan2(v.y,Math.hypot(v.x,v.z));
      user.align(0,true);
      const a=actions.gaze(),touch=actions.projected(innerWidth*.5,innerHeight*.5);
      const ok=a?.id===id&&touch?.id===id&&actions.use(a);
      actions.frame(.7,camera.fov);
      use.push([id,a?.id,touch?.id,ok]);
      if(!ok||!!actions.focus!==id.startsWith('pear-seat'))errors.push(['action',id,a?.id,touch?.id,ok]);
      actions.back(true);
    }
    user.pose([-31.361,12,71],0,-.55);
    const flight=user.fly(true,world)&&user.fly(false,world);
    if(!flight||Math.abs(user.p.y-.08)>.001)errors.push(['landing',user.p.toArray()]);
    return {faces:faces.length,samples,peakDelta,legs:arrivals.length,total,peakStep,use,flight,errors,
      assets:app.depot.failures};
  },R);
}

// Test the loaded box sections in the tap's tangent frame, including
// their true rotations and the culled instance order for this camera.
export function inspectTap(page){
  return page.evaluate(()=>{
    const {district,time,user,quay}=app;
    const datum=district.streetSites.find(site=>site.id==='pear-tap').frame.mat;
    const inv=datum.clone().invert();
    const point=(x,y,z)=>user.p.clone().set(x,y,z);
    function measure(hour){
      user.pose([-47.278,.08,105.886],.565,-.36);
      Object.assign(time,{hour,elapsed:7.32,meter:true,snap:true});
      app.draw(0);
      const boxes=[];
      for(const {mesh} of district.kit.parts){
        if(!mesh.visible||mesh.geometry.attributes.position.count!==24)continue;
        const frame=datum.clone();
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,frame);
          frame.premultiply(mesh.matrixWorld).premultiply(inv);
          const p=user.p.clone().setFromMatrixPosition(frame);
          if(Math.abs(p.x)>5.1||Math.abs(p.z)>1.93)continue;
          const size=user.p.clone().setFromMatrixScale(frame);
          boxes.push({p,size,matrix:frame.clone().invert(),material:mesh.material,casts:mesh.castShadow});
        }
      }
      const lamp=boxes.find(q=>q.material.userData.lantern&&Math.abs(q.p.x)<.5&&q.p.y>2.1);
      const roof=boxes.find(q=>q.size.x>6.5&&q.size.y<.017&&q.size.z>2.9);
      if(!lamp||!roof)throw Error('Missing opal glass or standing-seam canopy');
      function clip(q,p,delta){
        const start=p.clone().applyMatrix4(q.matrix);
        const dir=p.clone().add(delta).applyMatrix4(q.matrix).sub(start);
        let first=-Infinity,last=Infinity;
        for(const k of ['x','y','z']){
          if(Math.abs(dir[k])<1e-10){if(Math.abs(start[k])>.5)return null;continue}
          const a=(-.5-start[k])/dir[k],b=(.5-start[k])/dir[k];
          first=Math.max(first,Math.min(a,b));last=Math.min(last,Math.max(a,b));
        }
        return first<=last&&last>0?[first,last]:null;
      }
      const {x,z}=lamp.p;
      // The opal and housing meet the crossbar near its middle. Only
      // the two ends of the crossbar bear on the deck joists.
      const bearings=[.34,-.34,.6,-.6].map((offset,i)=>{
        const origin=point(x+offset*lamp.size.x,0,z),up=point(0,1,0);
        const hits=boxes.map(box=>clip(box,origin,up)).filter(h=>h&&h[0]>2.4).sort((u,v)=>u[0]-v[0]);
        const n=i<2?3:4;
        if(hits.length<n)return null;
        return Math.max(...hits.slice(1,n).map((h,j)=>h[0]-hits[j][1]));
      });
      const axis=quay.light.u.uLocalKey.value.clone().transformDirection(inv);
      const button=point(0,.997,.18),light=lamp.p.clone().sub(button);
      const path=boxes.filter(q=>q!==lamp).map(q=>clip(q,button,light)).filter(Boolean);
      return {hour,emission:lamp.material.emissiveIntensity,casts:roof.casts,bearings,
        shade:clip(roof,button,axis),outside:clip(roof,point(0,.11,3.68),axis),
        clear:path.every(hit=>hit[0]>=1)};
    }
    return [measure(11.8),measure(22.3)];
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const touch=process.argv.includes('--touch');
  const {browser,page,errors}=await launch({
    width:touch?390:1440,height:touch?844:810,dpr:touch?2:1,touch,
    url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2)
  });
  try{
    const report=await inspectCourt(page);
    const [day,night]=await inspectTap(page);
    console.log(JSON.stringify({report,day,night},null,2));
    assert.ok(day.casts&&day.shade?.[0]>1.6&&!day.outside,'shelter shadow');
    assert.ok(day.clear&&night.clear&&night.emission>day.emission,'tap light');
    assert.ok(day.bearings.every(x=>Number.isFinite(x)&&x<=.0002),'lamp supports');
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.assets,[]);
    assert.deepEqual(errors,[]);
    assert.ok(report.samples>2200&&report.total>410&&report.peakStep<.015);
  }finally{await browser.close()}
}
