import {launch,capture} from '../../tests/browser.mjs';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
// Reserve a 12.9 m wide, 6.34 m deep continuous corridor below rail top.
// Pillars and cabinets are also in the live collision grid.
function plantingClearance(beds,points){
  let checked=0,clearance=Infinity;
  for(const b of beds){
    const radius=b.size*(b.tree?3.45:1.218),height=b.size*(b.tree?7.1:1.9);
    for(let i=1;i<points.length;i++){
      const [x,z,y]=points[i-1],[u,v,w]=points[i];
      if(Math.abs(b.z-z)>Math.abs(v-z)+radius+6.45)continue;
      const d=(u-x)**2+(v-z)**2;
      const q=Math.min(1,Math.max(0,((b.s-x)*(u-x)+(b.z-z)*(v-z))/d));
      if(Math.hypot(x+q*(u-x)-b.s,z+q*(v-z)-b.z)>radius+6.45)continue;
      clearance=Math.min(clearance,Math.min(y,w)-6.34-height-b.h);
      checked++;
    }
  }
  assert.ok(checked>0&&clearance>.35);
  return {checked,clearance};
}
// COMPARE points to an earlier --views output directory. The checks
// are geometric. The paired images are for visual inspection.
async function pair(page,report,out,reference){
  const prior=JSON.parse(await readFile(reference+'/service.json','utf8'));
  assert.deepEqual(prior.errors,[]);
  assert.deepEqual(report.links,prior.links);
  assert.deepEqual(report.beds,prior.beds);
  for(const [name,pose] of Object.entries(prior.shots))assert.deepEqual(report.shots[name],pose);
  const data=[];
  for(const shot of ['access','high','curve'])for(const root of [reference,out]){
    const png=await readFile(root+'/'+shot+'.png');
    data.push('data:image/png;base64,'+png.toString('base64'));
  }
  const result=await page.evaluate(async frames=>{
    const images=await Promise.all(frames.map(async source=>{
      const image=new Image();
      image.src=source;
      await image.decode();
      return image;
    }));
    const {width:w,height:h}=images[0];
    const scale=Math.min(1,670/w);
    const width=Math.round(w*scale),height=Math.round(h*scale);
    const canvas=document.createElement('canvas');
    canvas.width=2*width;canvas.height=3*height;
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    images.forEach((im,i)=>{
      if(im.width!==w||im.height!==h)throw Error('Capture dimensions changed');
      ctx.drawImage(im,(i%2)*width,Math.floor(i/2)*height,width,height);
    });
    return canvas.toDataURL('image/png').split(',')[1];
  },data);
  await writeFile(out+'/pair.png',Buffer.from(result,'base64'));
}

const touch=process.argv.includes('--touch');
const {page,browser,errors}=await launch({url:base+'?freeze&q='+(touch?0:2),width:touch?390:1440,height:touch?844:810,touch,dpr:touch?2:1});
const suffix=touch?'/touch':'/desktop';
const out=(process.env.OUT||'../private/estate/review')+suffix;
await mkdir(out,{recursive:true});
try{
  const report=await page.evaluate(async()=>{
    const {openings,radius:w}=await import('/src/land/estate/yards/service.js');
    const {land,barriers,world,time}=app;
    const {route:r,meshes,planting}=land.city.service;
    const {length,shz,bed}=r;
    const {west,east}=await import('/src/land/estate/yards/threshold.js');
    const mass=meshes.map(({geometry:g})=>({
      count:g.index.count/3,bytes:g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
    }));
    time.meter=time.snap=true;
    const errors=[],shots={},surfaces={},cases={};
    let total=0,reach=-Infinity,clear=Infinity,diff=0,slope=0,bump=0;
    const fail=(...why)=>{if(errors.length<20)errors.push(why)};
    function check(points,caseName){
      let prev,pitch=0;
      const hits={};
      for(const [t,q,y=0] of points){
        const {s:x,z,h}=bed(t,q,y),ground=land.height(x,z);
        const expected=y===null?ground:t<0||t>length?Math.max(ground,h):h;
        const input=prev?.y??expected;
        const p={x,y:input,z};
        barriers.resolve(p,world.obstacles(p));
        const move=Math.hypot(p.x-x,p.z-z);
        if(move>.0001)fail('collision',caseName,t,q,move);
        bump=Math.max(move,bump);
        if(!world.support(p,prev?.x??x,input,prev?.z??z))fail('rejected',caseName,t,q);
        if(Math.abs(p.y-expected)>.001)fail('grade',caseName,t,q,expected,p.y);
        if(prev){
          diff=Math.max(diff,Math.abs(p.y-prev.y));
          if(y===0&&Math.abs(q)<1.196&&t>=0&&t<=length&&prev.t>=0&&prev.t<=length&&prev.level===0)
            pitch=Math.max(pitch,Math.abs(p.y-prev.y)/Math.hypot(x-prev.x,z-prev.z));
        }
        if(y===0&&t>=0&&t<=length){
          reach=Math.max(reach,p.y-ground);
          clear=Math.min(clear,p.y-ground);
          if(ground>p.y-.0024)fail('intrusion',caseName,t,q,p.y-ground);
        }
        const where=world.describe({p});
        if(!where)fail('sound',caseName,t,q);
        if(y===0&&Math.abs(q)<1.196&&where.surface!=='gravel')fail('surface',caseName,t,q,where.surface);
        if(y&&where.surface!=='concrete')fail('step',caseName,t,q,where.surface);
        surfaces[where.surface]=(surfaces[where.surface]??0)+1;
        hits[where.surface]=(hits[where.surface]??0)+1;
        prev={...p,t,level:y};
        total++;
      }
      cases[caseName]={checks:points.length,hits,pitch};
      if(pitch>.077)fail('slope',caseName,pitch);
      slope=Math.max(slope,pitch);
    }
    for(const q of [-.592,-.435,-.21,0,.21,.435,.592]){
      const n=Math.ceil(length/.047);
      const line=Array.from({length:n+1},(_,i)=>[i*length/n,q]);
      // Continue 275 mm beyond each datum in 5 mm increments.
      for(let j=1;j<=55;j++){
        const d=.005*j;
        line.unshift([-d,q,d<west?0:null]);
        line.push([length+d,q,d<east?0:null]);
      }
      check(line,'up '+q);
      check(line.reverse(),'down '+q);
    }
    for(const {start:a,end:b,count,drop} of openings){
      const middle=.5*(a+b);
      for(const t of [middle-.56,middle,middle+.56]){
        const steps=[];
        for(let k=0;k<w+.367*count+.34;k+=.042){
          const j=Math.ceil((k-w)/.367);
          steps.push([t,-k,j<=0?0:j<=count?-drop*j:null]);
        }
        check(steps,'out '+t);
        check(steps.reverse(),'in '+t);
      }
    }
    const {crossing,crossingPlan,camber}=await import('/src/land/estate/yards/steps.js');
    for(const sign of [1,-1]){
      const {rows,rail,length}=crossingPlan(r,sign);
      for(const x of [-.504,-.38,-.17,0,.17,.38,.504]){
        const line=[];
        for(let d=1.17;d<length+.18;d+=.024){
          const q=sign*d;
          // At a shared nosing the dry-deck registry chooses the higher face.
          const row=rows.filter(t=>t.a-.0001<=d&&d<=t.b+.0001)
            .sort((a,b)=>b.low-a.low)[0];
          let h=d<1.197?0:null;
          if(row){
            h=row.low+(row.high-row.low)*(d-row.a)/(row.b-row.a)+camber(q,x);
            const y=shz(crossing+x,q,h).h;
            const p=shz(crossing+x,q);
            const dist=y-land.height(p.s,p.z);
            if(dist<.01)fail('overlap',x,q,dist);
          }
          line.push([crossing+x,q,h]);
        }
        check(line,'stairs '+sign+' '+x);
        check(line.reverse(),'return '+sign+' '+x);
      }
    }
    // Compare the actual curved triangles, after Float32 packing, to
    // body support and the half-float terrain seen at walking distance.
    const {toSHZ}=await import('/src/base/space.js');
    const {makeSurface}=await import('/src/understory/habitat.js');
    const terrain=makeSurface(land.survey),sample=[0,0,0];
    const {attributes:{position,uv},index}=meshes.find(m=>m.material.name==='Cut grade').geometry;
    const mesh={points:0,worst:0,threshold:0,toe:-Infinity,clearance:Infinity};
    for(let i=0;i<index.count;i+=3){
      const [a,b,c]=index.array.subarray(i,i+3);
      const n=14;
      for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
        const wa=1-(j+k)/n,wb=j/n,wc=k/n;
        const read=(attr,r)=>wa*attr.getComponent(a,r)+wb*attr.getComponent(b,r)+wc*attr.getComponent(c,r);
        const t=read(uv,0),q=read(uv,1);
        const {x:s,y:h,z}=toSHZ({x:read(position,0),y:read(position,1),z:read(position,2)});
        const d=Math.min(t,length-t);
        if(d<1.6){
          terrain(s,z,sample);
          if(d<-.26)mesh.toe=Math.max(mesh.toe,h-sample[0]);
          if(d>=-.0001)mesh.clearance=Math.min(mesh.clearance,h-sample[0]);
        }
        if(Math.abs(q)>.606)continue;
        const level=d<.01?Math.max(h,sample[0]):h;
        const p={x:s,y:level,z};
        if(!world.support(p,s,level,z))fail('mesh support',t,q);
        const dy=Math.abs(p.y-level);
        mesh.worst=Math.max(mesh.worst,dy);
        if(d<.43)mesh.threshold=Math.max(mesh.threshold,dy);
        mesh.points++;
      }
    }
    if(mesh.toe>=0||mesh.clearance<0||mesh.worst>.006||mesh.threshold>.002)
      fail('triangle support',mesh);
    const {Player}=await import('/src/controls/physics.js');
    const walker=new Player(app.camera.clone(),barriers);
    const trips=[];
    function walk(nodes,name,hz,run,onDeck=false){
      const dt=1/hz;
      const start=nodes[0];
      walker.pose([start.s,onDeck?start.h:land.height(start.s,start.z),start.z],0,0);
      let i=1,maxRise=0,stalled=0,seconds=0,motion=0,nearest=0;
      const labels={};
      while(i<nodes.length&&seconds<260){
        const {p}=walker;
        const distance=v=>Math.hypot(v.s-p.x,v.z-p.z);
        while(i<nodes.length-1&&distance(nodes[i+1])<=distance(nodes[i]))i++;
        if(i===nodes.length-1&&distance(nodes[i])<.145)break;
        nearest=Math.max(nearest,distance(nodes[i]));
        const target=nodes[Math.min(nodes.length-1,i+(run?5:3))];
        walker.yaw=Math.atan2(p.x-target.s,p.z-target.z);
        const prev=p.y;
        walker.tick(dt,{x:0,z:-1,run},world);
        maxRise=Math.max(maxRise,Math.abs(walker.p.y-prev));
        const where=world.describe(walker).surface;
        labels[where]=(labels[where]??0)+1;
        motion+=walker.distance;
        if(walker.distance<.003){stalled++;if(stalled>12)break}
        seconds+=dt;
      }
      const end=nodes[nodes.length-1];
      const offset=Math.hypot(end.s-walker.p.x,end.z-walker.p.z);
      if(stalled>12||offset>.156||nearest>.498)fail('controls',name,run,i,offset,stalled,nearest);
      trips.push({name,run,hz,seconds,offset,maxRise,stalled,motion,nearest,labels});
    }
    const main=[],steps=[];
    for(let t=-1.38;t<length+.67;t+=.106)main.push(shz(t));
    for(let d=-56.86;d<12.484;d+=.106)steps.push(shz(crossing,d));
    for(const [line,id] of [[main,'walk'],[steps,'stairs']])for(const run of [true,false]){
      walk(line,id,60,run);
      walk(line.reverse(),id+' back',30,run);
    }
    // Drive a sharp turn from each direction through both openings.
    // The arc runs entirely on the shared deck before the first tread.
    for(const from of [-1,1])for(const side of [-1,1]){
      const a=[],rho=.763;
      for(let t=6.42;t>rho;t-=.106)a.push(shz(crossing+from*t));
      for(let i=0;i<=12;i++){
        const theta=i*Math.PI/24;
        a.push(shz(crossing+rho*from*(1-Math.sin(theta)),side*rho*(1-Math.cos(theta))));
      }
      for(let d=.851;d<2.76;d+=.106)a.push(shz(crossing,d*side));
      const name=(from===1?'east':'west')+' to '+(side===1?'market':'hill');
      for(const run of [true,false]){
        walk(a,name,60,run,true);
        walk(a.slice().reverse(),name+' back',30,run,true);
      }
    }
    const {streetAt}=await import('/src/ways/survey.js');
    const links=[];
    for(const [name,expected,approach] of [
      ['west',1,d=>shz(-d)],
      ['east',6,d=>shz(length+d)],
      ['market',1,d=>shz(crossing,10.431+d)],
      ['hill',5,d=>shz(crossing,-56.15-d)]
    ]){
      let kind=-1,d=0;
      for(;d<.25;d+=.001){
        const {s,z}=approach(d);
        kind=streetAt(app.ways.roads.map,s,z);
        if(kind===expected)break;
      }
      if(kind!==expected||d>.205)fail('road',name,kind,d);
      const {s,z}=approach(0);
      links.push({name,s,z,kind,vergeMm:Math.round(d*1000)});
    }
    const view=(name,t,q,a,b,height,pitch,hour=6.3)=>{
      const p=shz(t,q),d=shz(a,b);
      shots[name]={pose:[[p.s,p.h+height,p.z],Math.atan2(p.s-d.s,p.z-d.z),pitch],time:{hour,elapsed:1.625}};
    };
    view('ramp',12,.08,41,.05,0,-.09);
    view('pier',104,.22,110,-2.9,0,-.28,9.12);
    view('curve',209,-.23,225,1,0,-.18,6.45);
    view('bend',224,.11,239,.35,0,-.18,19.43);
    view('access',length+1.76,.04,length-4.72,.1,-.15,-.265);
    view('service',118,135,136,0,35,-.223);
    view('roof',139,82,132,1,113,-.91,8.1);
    view('signal',109.38,-1.912,110.51,-3.98,-.241,-.24,11.14);
    view('cabinet',146.19,.43,143.17,-3.5,0,-.28,9.19);
    view('foot',183.81,-1.046,181.98,-3.37,0,-.45,15.48);
    view('market',crossing,.34,crossing,13,0,-.35,11.12);
    view('climb',crossing,-3.04,crossing,-12,.006,.076,7.1);
    view('stairs',crossing,-12,crossing,7,1.907,-.19,7.7);
    view('high',crossing,-43,crossing,-11,4.114,-.21,8.4);
    view('throat',length+.531,-.594,length-.412,-1.067,-.026,-.445,8.17);
    view('left',-.76,.658,.678,1.015,.041,-.467,15.9);
    view('fire',54,-.58,56,-1.428,.01,-.496,18.12);
    view('crown',crossing-.572,-56.674,crossing-.81,-55.828,5.608,-.545,6.14);
    return {errors,shots,trips,links,beds:planting.beds,metrics:{mesh,pears:planting.tall,bushes:planting.short,length,total,reach,clear,diff,bump,slope,surfaces,mass},cases};
  });
  const track=new URL('../../public/network/express.json',import.meta.url);
  report.metrics.rail=plantingClearance(report.beds,JSON.parse(await readFile(track,'utf8')).points);
  console.log('checked',report.metrics);
  if(report.errors.length)console.log('issues',report.errors.slice(0,9));
  await writeFile(out+'/service.json',JSON.stringify(report,null,2));
  if(process.argv.includes('--views')||process.env.COMPARE)for(const [name,pose] of Object.entries(report.shots)){
    await page.evaluate(shot=>{app.user.pose(...shot.pose);app.time.hour=shot.time.hour;app.draw(0);app.draw(0)},pose);
    console.log(name,await capture(page,out+'/'+name+'.png',pose));
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(report.errors,[]);
  if(process.env.COMPARE)await pair(page,report,out,process.env.COMPARE+suffix);
}finally{await browser.close()}

