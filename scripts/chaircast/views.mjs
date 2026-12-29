// Repeatable close approach, loose cuff and inspection transitions in the running world.
// From the project root, with a Vite server already running:
//   node scripts/chaircast/views.mjs http://127.0.0.1:5178/ /tmp/sweater [--touch]
import {launch,capture} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const touch=process.argv.includes('--touch');
const base=process.argv[2]||'http://127.0.0.1:5178/';
const out=process.argv[3]||'../private/chaircast/checks/baked';
const url=new URL(base);
for(const [k,v] of Object.entries({freeze:'',q:touch?0:2}))url.searchParams.set(k,v);
await mkdir(out,{recursive:true});
const {page,browser,errors}=await launch({url:url.href,width:touch?390:1920,
    height:touch?844:1080,touch,dpr:touch?2:1});
const result={touch,poses:{},uses:{}};
try{
    const bed=await page.evaluate(()=>{
        const a=window.app;
        a.settings.freeze=false;a.settings.adaptive=false;a.settings.reduce=false;
        a.display.resize();a.time.meter=true;a.time.snap=true;a.user.reset();a.draw(0);
        a.time.snap=false;a.time.rate=1;
        for(let i=0;i<24;i++)a.step(1/60);
        a.time.freeze=true;
        return {hash:a.indirect.hash,stale:a.indirect.stale,eye:a.camera.position.toArray(),
                data:a.renderer.domElement.toDataURL().split(',')[1]};
    });
    await writeFile(out+'/bed.png',Buffer.from(bed.data,'base64'));
    delete bed.data;result.bed=bed;
    assert(!bed.stale,'Preview must retain indirect illumination');
    const shots={
        wake:[[-1.663,1.605,1.544],[1.628,.701,-1.467]],
        approach:[[.07,1.617,-2.575],[2.18,.627,-2.163]],
        seat:[[.042,1.62,.707],[.109,.636,-.103],0],
        arm:[[1.047,1.29,.492],[.14,.558,-.09],0],
        behind:[[.5529,1.39,-.7474],[.112,.538,-.235],0],
        reverse:[[-.353,1.62,-.9422],[.164,.523,-.230],0],
        cuff:[[.712,.643,.693],[.401,.461,.281],26],
        mend:[[.864,.794,-.024],[.394,.528,.100],21],
        knit:[[.6414,1.023,-.0509],[.172,.782,-.265],29],
        daylight:[[.772,1.598,.172],[.151,.589,-.174],0,9.44],
        evening:[[.4892,1.598,.6513],[.151,.589,-.174],0,22.8],
    };
    function room([x,y,z]){
        const c=Math.cos(-.75),s=Math.sin(-.75);
        return [2.336+c*x+s*z,.0095+y,-2.2-s*x+c*z];
    }
    for(const [name,[from,to,detail,hour=6.30011]] of Object.entries(shots)){
        const eye=detail==null?from:room(from),target=detail==null?to:room(to);
        const [x,y,z]=target.map((v,i)=>v-eye[i]);
        const pose=[[eye[0],54,eye[2]],Math.atan2(-x,-z),Math.atan2(y,Math.hypot(x,z)),eye[1]];
        const fov=detail?(touch?detail*1.42:detail):touch?78:57.79;
        const time={hour,elapsed:2.01,snap:true};
        result.poses[name]=await capture(page,out+'/'+name+'.png',{pose,time,fov});
        const blocked=await page.evaluate(()=>{
            const u=app.user,candidate=u.p.clone();
            u.barriers.resolve(candidate);
            return u.p.distanceTo(candidate);
        });
        assert(blocked<.0001,name+' lies inside the furniture clearance');
    }
    for(const id of ['armchair','tea','breakfast']){
        const test=await page.evaluate(id=>{
            const {user,actions,time,camera,draw}=app;
            const a=actions.all.get(id);
            const eye=[1.726,54,-1.764];
            const target=a.p().clone();
            const h=1.586,dx=target.x-eye[0],dz=target.z-eye[2];
            user.pose(eye,Math.atan2(-dx,-dz),Math.atan2(target.y-eye[1]-h,Math.hypot(dx,dz)),h);
            time.hour=6.3;time.snap=true;
            const vector=user.p.clone();user.barriers.resolve(vector);
            if(vector.distanceTo(user.p)>.0001)throw Error('Chosen approach obstructed');
            const fov=camera.aspect<1?78:57.79;
            actions.frame(0,fov);
            const gaze=actions.gaze()?.id,origin=camera.position.clone();
            const ok=actions.use();
            if(!ok||gaze!==id)return {ok,gaze};
            for(let i=0;i<42;i++)actions.frame(1/60,fov);
            const dist=camera.position.distanceTo(actions.focus.eye);
            draw(0);
            const data=app.renderer.domElement.toDataURL().split(',')[1];
            actions.back();
            for(let i=0;i<42;i++)actions.frame(1/60,fov);
            const reset=camera.position.distanceTo(origin);
            return {ok,gaze,dist,reset,focus:!!actions.focus,data};
        },id);
        console.log(id,test.ok,test.gaze,test.dist,test.reset);
        assert.equal(test.gaze,id);
        assert(test.ok&&test.dist<1e-6&&test.reset<1e-6&&!test.focus);
        await writeFile(out+'/'+id+'.png',Buffer.from(test.data,'base64'));
        delete test.data;result.uses[id]=test;
    }
    result.gl=await page.evaluate(()=>app.renderer.getContext().getError());
    assert.equal(result.gl,0);assert.deepEqual(errors,[]);
    console.log(result.bed);
}finally{
    await writeFile(out+'/checks.json',JSON.stringify({...result,errors},null,2));
    await browser.close();
}
