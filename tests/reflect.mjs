// Interrogate the actual HDR environment maps on the GPU. The fixture
// uses uniform-solid-angle rays at six GGX roughnesses. It also reads
// pixels from the forward pass before exposure, AA or the display curve.
import {launch,capture} from './browser.mjs';
import {installFrameProbe} from './raw-frame.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const touch=process.argv.includes('--touch');
const out=(process.env.OUT||'../private/checks/reflections')+(touch?'/touch':'/desktop');
const {browser,page,errors}=await launch({width:touch?389:880,height:touch?844:495,touch,url:base+'?freeze&q='+(touch?0:2)});
await mkdir(out,{recursive:true});
try{
  await page.evaluate(installFrameProbe);
  const result=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {renderer:r,studio:s,indirect:i,user,time,home,view,draw,rig,camera}=app;
    const {state:h}=home;
    const {room,wash}=s.history;
    const before=r.getRenderTarget();
    const size=8192,w=128,height=size/w*6;
    const rt=new T.WebGLRenderTarget(w,height,{type:T.FloatType,depthBuffer:false});
    const a=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{cube:{value:null}},depthTest:false,depthWrite:false,toneMapped:false,
      vertexShader:'void main(){gl_Position=vec4(position.xy,.5,1.);}',
      fragmentShader:`
        uniform samplerCube cube;
        void main(){
          ivec2 p=ivec2(gl_FragCoord.xy);
          int id=p.y*128+p.x;
          float j=float(id%8192)+.5;
          float y=2.*j*(1./8192.)-1.;
          float phi=2.39996323*j;
          float v=sqrt(max(0.,1.-y*y));
          vec3 ray=vec3(v*cos(phi),y,v*sin(phi));
          gl_FragColor=vec4(textureLod(cube,ray,float(id/8192)).rgb,1.);
        }`
    }));
    const lens=new T.OrthographicCamera(-1,1,1,-1,0,2);
    const read=new Float32Array(size*6*4);
    const summary=map=>{
      const texture=map.uStudio.value;
      if(!texture?.isCubeTexture||texture.mipmaps.length!==6)throw Error('Missing GGX levels');
      a.material.uniforms.cube.value=texture;
      r.setRenderTarget(rt);r.render(a,lens);r.readRenderTargetPixels(rt,0,0,w,height,read);r.setRenderTarget(before);
      const means=[],deviations=[],peaks=[];
      for(let m=0;m<6;m++){
        let sum=0,sq=0,peak=0;
        for(let j=0;j<size;j++){
          const k=(m*size+j)*4,v=.2126*read[k]+.7152*read[k+1]+.0722*read[k+2];
          if(!Number.isFinite(v)||v<-.0003)throw Error('Invalid probe '+m+' '+v);
          sum+=v;sq+=v*v;peak=Math.max(peak,v);
        }
        means.push(sum/size);peaks.push(peak);deviations.push(Math.sqrt(Math.max(0,sq/size-(sum/size)**2)));
      }
      return {means,deviations,peaks};
    };
    const report={cases:{},samples:{},issues:[]};
    const {cases,samples,issues}=report;
    const check=(v,n)=>{if(!v)issues.push(n)};
    const grid=i.uniforms.movingLight.value;
    const gridEnergy=()=>{
      const x=grid.image.data;
      let value=0;
      for(let j=0;j<x.length;j+=4)value+=T.DataUtils.fromHalfFloat(x[j+1]);
      return value/(x.length/4);
    };
    function stamp(name,lights=true){
      const row=cases[name]={room:{...room},wash:{...wash},hour:time.hour,elapsed:time.elapsed,grid:gridEnergy()};
      if(lights)row.room.response=summary(s.uniforms);
      if(lights&&h.bathOpen)row.wash.response=summary(s.bath);
    }
    function forward(){
      const {width,height}=view.target,p=new Uint16Array(width*height*4);
      drawForwardFrame(p);
      return p;
    }
    function compare(a,b){
      let total=0,peak=0,n=0,invalid=0;
      for(let j=0;j<a.length;j+=4){
        let e=0;
        for(let k=j;k<j+3;k++){
          if(((a[k]&31744)===31744)||((b[k]&31744)===31744))invalid++;
          e+=Math.abs(T.DataUtils.fromHalfFloat(a[k])-T.DataUtils.fromHalfFloat(b[k]));
        }
        if(e>.003)n++;
        total+=e;peak=Math.max(peak,e);
      }
      return {mean:total*4/(3*a.length),peak,affected:n*4/a.length,invalid};
    }
    function triplet(key,weight){
      const before=forward();
      weight.value=0;const dark=forward();weight.value=1;
      const after=forward();
      samples[key]={difference:compare(before,dark),recovered:compare(before,after)};
    }
    time.meter=time.snap=true;
    time.rate=0;
    user.reset();draw(0);stamp('morning');
    triplet('room',s.uniforms.uStudioWeight);triplet('bounce',i.uniforms.bounceGain);
    const total=room.count;
    h.drawn=true;h.gather=.51;draw(0);stamp('gathering',false);
    check(room.count===total,'reflected a drape still in motion');
    h.gather=1;draw(0);stamp('tied');
    check(room.count===total+1,'failed to refresh tied drape');
    const lit=gridEnergy(),solar=rig.solar;
    rig.solar=.03;i.update();
    const shadow=gridEnergy();rig.solar=solar;i.update();
    report.transient={lit,shadow,returned:gridEnergy()};
    check(shadow<lit-.0005,'probe lattice ignored passing cloud');
    h.bathOpen=true;h.bath=1;
    const bathPose=(x=-2.072)=>user.pose([x,54,3.253],Math.atan2(x+1.789,3.253-4.12),-.143);
    bathPose();draw(0);stamp('washMorning');
    const earlier=app.reflection.draws;
    bathPose(-2.16);draw(0);
    check(app.reflection.draws>earlier,'mirror was not tracking eye');
    const first=wash.count;
    time.choose(22.1,0);draw(0);stamp('night');
    check(wash.count===first+1,'washroom kept dawn');
    check(room.count===total+2,'main room kept dawn');
    user.pose([-2.445,54,3.236],1.762,-.245);
    triplet('wash',s.bath.uStudioWeight);
    user.reset();h.lamps=false;draw(0);stamp('lampsOff');
    check(room.count===total+3,'room lamp switch ignored');
    h.lamps=true;draw(0);stamp('lampsOn');
    time.freeze=false;
    const c0=room.count;
    for(const hour of [2,4.5,5.9,6.3,10.1,11.8]){
      time.scrub(hour);time.advance(.05);draw(.05);
    }
    check(room.count===c0,'scrub requested extra cube views');
    time.advance(.155);draw(.155);stamp('noon');
    check(room.count===c0+1,'scrub failed to settle');
    user.pose([3,.1,-47],0,0);time.choose(17.7,0);draw(0);
    check(room.count===c0+1,'regenerated distant glass');
    user.reset();draw(0);stamp('return');
    check(room.count===c0+2,'glass failed to catch up');
    check(r.shadowMap.autoUpdate&&home.room.visible&&home.bath.mirror.visible,'state restoration');
    report.gl=r.getContext().getError();
    time.freeze=true;time.rate=1;
    a.geometry.dispose();a.material.dispose();rt.dispose();
    return report;
  });
  await writeFile(out+'/check.json',JSON.stringify(result,null,2));
  for(const [name,row] of Object.entries(result.cases))console.log(name,row.hour,row.room.count,row.wash.count,row.grid,row.room.response?.means[0],row.wash.response?.means[0]);
  console.log('differences',result.samples,'grid',result.transient,'problems',result.issues);
  if(!process.argv.includes('--numbers')){
    for(const [key,hour] of [['dawn',6.3],['night',22.1]]){
      const time={hour,elapsed:7.25},home={lamps:null,drawn:false,gather:0,bathOpen:true,bath:1};
      await capture(page,out+'/mirror-'+key+'.png',{pose:[[-2.072,54,3.253],-2.826,-.143],time,home});
      await capture(page,out+'/return-'+key+'.png',{pose:[[-2.445,54,3.236],1.762,-.245],time,home});
      await capture(page,out+'/floor-'+key+'.png',{start:true,time,home});
    }
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.issues,[]);assert.equal(result.gl,0);
  for(const [key,test] of Object.entries(result.samples)){
    assert.equal(test.difference.invalid,0);
    assert.ok(test.difference.mean>1e-5,key+' signal');
    assert.ok(test.recovered.mean<2e-5,key+' restoration');
  }
  for(const row of Object.values(result.cases)){
    for(const rec of [row.room,row.wash]){
      if(!rec.response)continue;
      const {deviations:d,means:m}=rec.response;
      assert.ok(m.every(v=>v>0));
      assert.ok(d[5]<d[0]*.85,'GGX spread');
    }
  }
  const brightness=row=>row.room.response.means[0],c=result.cases;
  assert.ok(brightness(c.morning)>brightness(c.lampsOff)*2);
  assert.ok(brightness(c.lampsOn)>brightness(c.lampsOff)*1.2);
  assert.ok(c.tied.grid>c.morning.grid);
}finally{await browser.close()}
