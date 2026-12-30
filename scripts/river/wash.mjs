// Run against a development server. Draw the actual hull shader to a
// floating-point chart, so display exposure cannot affect the checks.
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';

const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const {browser,page,errors}=await launch({url:null});
try{
  await page.route(base+'wake-chart',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Wake chart</title>'}));
  await page.goto(base+'wake-chart');
  const data=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {surfaceGLSL,maxVessels}=await import('/src/river/surface.js');
    const {current,wakeField}=await import('/src/river/fields.js');
    const {rollers}=await import('/src/river/rollers.js');
    const {express,tender}=await import('/src/flotilla/navigation.js');
    const r=new T.WebGLRenderer(),gl=r.getContext();
    const field=await wakeField(),tracer=rollers();
    const flow=current([[-550,0,100],[550,0,100]]);
    const nx=1280,ny=640;
    const hull=new T.Vector4(),shape=new T.Vector3(),pose=new T.Vector4();
    const target=new T.WebGLRenderTarget(nx,ny,{type:T.FloatType,depthBuffer:false});
    const u={
      vesselCount:{value:1},vesselShape:{value:Array(maxVessels).fill(shape)},
      vesselHull:{value:Array(maxVessels).fill(hull)},vesselPose:{value:Array(maxVessels).fill(pose)},
      uTime:{value:6.74166666667},canalQuality:{value:2},canalWake:{value:field},
      canalFoam:{value:tracer},canalCurrent:{value:flow},part:{value:0},
      pixel:{value:new T.Vector3()},pixelMetres:{value:.1},offset:{value:new T.Vector2()}
    };
    const mat=new T.ShaderMaterial({
      uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,blending:T.NoBlending,
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        precision highp sampler3D;
        const float worldR=2560.,worldL=20480.;
        uniform float uTime,pixelMetres;
        uniform vec2 offset;
        uniform vec3 pixel;
        uniform int part;
        ${surfaceGLSL}
        void main(){
          vec2 sz=(gl_FragCoord.xy-vec2(160.,320.))*pixelMetres*vec2(-1.,1.)+offset;
          if(part==2){
            gl_FragColor=vec4(stripe(sz.x,.29,0.),stripe(sz.x,.29,1.72*1.72),
                              footprint2(pixel,vec2(1.,0.)),footprint2(pixel,vec2(0.,1.)));
            return;
          }
          HullWave h=trailingWaves(sz,pixel,280.);
          gl_FragColor=part==0?vec4(h.height,h.slope,h.foam):vec4(h.drift,h.micro,h.occlusion);
        }`
    });
    const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat),camera=new T.Camera();
    mesh.frustumCulled=false;
    const values=()=>new Float32Array(nx*ny*4);
    const area=values(),motion=values();
    function sample(model,speed,pixel=[0,0,.1],quality=2){
      const {length,beam,demiOffset=0,demiBeam=0,entrance=0}=model;
      hull.set(beam,length,speed,length+29*speed);
      pose.set(u.offset.value.x,u.offset.value.y,1,0);shape.set(demiOffset,.5*demiBeam,entrance);
      u.pixel.value.fromArray(pixel);u.canalQuality.value=quality;
      r.setRenderTarget(target);
      for(const part of [0,1]){
        u.part.value=part;
        r.render(mesh,camera);
        r.readRenderTargetPixels(target,0,0,nx,ny,part?motion:area);
      }
      if(gl.getError())throw Error('Float readback failed');
    }
    const square=x=>x*x;
    function measure(model){
      const n=nx*ny*4;
      let top,maximum=0,min=0,slope=0,drift=0,foam=0,variance=0,energy=0;
      let ahead=0,wide=0,shoulder=0,trail=0,streak=0,near=0,far=0;
      let gradient=0,power=0,measured=0,reference=0,interior=0;
      const jets=[0,0],mass=[0,0],lateral=[0,0];
      const count={shoulder:0,trail:0,streak:0,near:0,far:0};
      for(let k=0;k<n;k+=4){
        const a=(k/4%nx-159.5)*.1,z=(Math.floor(k/(4*nx))-319.5)*.1;
        const bow=a+model.length*.5,tail=a-model.length*.5;
        const h=area[k],f=area[k+3],sx=area[k+1],sz=area[k+2];
        const d2=square(motion[k])+square(motion[k+1]),m=motion[k+2],ao=motion[k+3];
        if(!Number.isFinite(h+f+sx+sz+d2+m+ao)||f<0||f>1||m<0||ao<0||ao>1)throw Error('Invalid water sample');
        const s2=sx*sx+sz*sz;
        if(h>maximum)top=[a,z];
        maximum=Math.max(maximum,h);min=Math.min(min,h);
        slope=Math.max(slope,s2);drift=Math.max(drift,d2);
        foam+=f;variance+=m;energy+=s2+m;
        if(bow< -1.71)ahead+=Math.abs(h)+s2+d2+m+f;
        if(bow>4&&bow<7&&Math.abs(z)>23&&Math.abs(z)<31)wide+=s2+m;
        if(bow>1&&bow<6&&Math.abs(z)>3.6&&Math.abs(z)<5.6){
          shoulder+=Math.abs(h);count.shoulder++;
        }
        if(tail>.7&&tail<4.5){
          if(Math.abs(z)<.65){streak+=f;count.streak++}
          if(Math.abs(z)>1.15&&Math.abs(z)<4.12){
            const j=z<0?0:1;
            jets[j]+=f;mass[j]+=f*Math.abs(z);lateral[j]++;
          }
        }
        if(tail>5&&tail<20&&Math.abs(z)<6){trail+=f;count.trail++}
        if(tail>44&&tail<85&&Math.abs(z)>11&&Math.abs(z)<26){
          const dx=(area[k-4]-area[k+4])*5,dz=(area[k+4*nx]-area[k-4*nx])*5;
          gradient+=dx*sx+dz*sz;power+=s2;measured+=dx*dx+dz*dz;
          reference+=s2+m;interior++;
        }
        if(tail>5&&tail<15&&Math.abs(z)<9){near+=f;count.near++}
        if(tail>70&&tail<80&&Math.abs(z)<9){far+=f;count.far++}
      }
      return {
        top,min,maximum,slope:Math.sqrt(slope),drift:Math.sqrt(drift),
        ahead,wide,energy:energy*4/n,variance:variance*4/n,foam:foam*4/n,
        shoulder:shoulder/count.shoulder,trail:trail/count.trail,
        jets:jets.map((j,k)=>j/lateral[k]),centres:mass.map((m,k)=>m/(jets[k]||1)),
        gap:streak/count.streak,near:near/count.near,far:far/count.far,
        wings:reference/interior,gradient:gradient/Math.sqrt(power*measured||1)
      };
    }
    try{
      const observations={};
      for(const [name,model,speed,pixel,quality] of [
        ['rest',express,.43],['slow',express,2.8],['critical',express,5.424],
        ['heron',express,8.49859],['egret',express,9.13124],
        ['gannet',express,12.4],['pilot',tender,8.49859],
        ['grazing',express,8.49859,[.27,1.27,.28],2],
        ['compact',express,8.49859,[.32,1.68,.49],0],
      ]){
        sample(model,speed,pixel,quality);
        observations[name]=measure(model);
      }
      // Test the anisotropic footprint and integrated area of one
      // narrow crest independently of the more complicated interference.
      u.pixel.value.set(.2,1.7,.3);u.part.value=2;
      r.render(mesh,camera);r.readRenderTargetPixels(target,0,0,nx,ny,area);
      let fine=0,wide=0;
      for(let i=0;i<nx;i++){fine+=.1*area[4*i];wide+=.1*area[4*i+1]}
      const coverage={fine,wide,x:area[2],z:area[3]};
      // Follow the same station on Heron across the advection wrap and
      // for one ordinary frame. Noise driven by each frame number would
      // change about as quickly in both cases.
      function rolling(time){
        u.offset.value.x=(time-8)*8.9;
        u.uTime.value=time;
        sample(express,8.49859);
        let k=0;
        const strip=new Float32Array(200*140);
        for(let j=250;j<390;j++)for(let i=280;i<480;i++)strip[k++]=area[4*(i+j*nx)+3];
        return strip;
      }
      const a=rolling(8-.0001),b=rolling(8+.0001),c=rolling(8+1/60);
      let wrap=0,frame=0;
      for(let i=0;i<a.length;i++){
        wrap+=Math.abs(b[i]-a[i]);frame+=Math.abs(c[i]-a[i]);
      }
      return {observations,coverage,motion:{wrap:wrap/a.length,frame:frame/a.length}};
    }finally{
      target.dispose();mesh.geometry.dispose();mat.dispose();tracer.dispose();flow.dispose();field.dispose();r.dispose();
    }
  });
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(data,null,2));
  const {observations:report,coverage,motion}=data;
  for(const key of ['fine','wide'])assert(Math.abs(coverage[key]-.29*Math.sqrt(Math.PI))<1.e-5);
  assert(Math.abs(coverage.x-.13)<1.e-5&&Math.abs(coverage.z-2.98)<1.e-5);
  assert(motion.frame>0&&motion.wrap<motion.frame/10);
  for(const v of Object.values(report)){
    assert.equal(v.ahead,0);
    assert(v.maximum<.93,'The height must fit the contact bound for this fixture');
  }
  assert(report.critical.wide>0&&report.heron.wide===0);
  assert(report.grazing.variance>report.heron.variance);
  assert.equal(report.rest.energy+report.rest.foam+report.rest.maximum-report.rest.min,0);
  for(const key of ['heron','egret','gannet','compact','grazing']){
    const v=report[key];
    assert(v.shoulder>0&&v.drift>0&&v.wings>0);
    assert(v.gradient>.8,'Far-field slopes should agree with centred differences');
    assert(v.near>v.far&&v.far>=0);
    for(let k=0;k<2;k++){
      assert(v.jets[k]>v.gap);
      assert(Math.abs(v.centres[k]-2.613)<.5);
    }
  }
}finally{await browser.close()}
